/**
 * Enrichment Service — Converts GapAnalysis + ParsedRequirements into an EnrichmentSession,
 * and applies user enrichment answers to produce an enriched MasterResume copy.
 *
 * @module services/enrichment
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type {
  MasterResume,
  EnrichmentGap,
  EnrichmentSession,
  Certification,
} from '../../../../schemas/tenure/prepare.schema';
import type { GapAnalysis } from './gap-analyzer.service';
import type { ParsedRequirement } from './requirement-parser.service';
import { logger } from '@shared/auth'
import { createEmptyEnrichmentSession } from '../../../../schemas/tenure/prepare.schema';

const log = logger.create('EnrichmentService');

// ============================================================================
// CATEGORY INFERENCE HELPERS
// ============================================================================

const YEARS_KEYWORDS = ['year', 'years', 'minimum of', 'at least', 'experience with'];
const DEGREE_KEYWORDS = [
  'degree',
  'bachelor',
  'master',
  'phd',
  'mba',
  'bs',
  'ba',
  'ms',
  'graduate',
];
const CERT_KEYWORDS = ['certification', 'certified', 'certificate', 'cert', 'license', 'licensed'];
const CLEARANCE_KEYWORDS = [
  'clearance',
  'secret',
  'top secret',
  'ts/',
  'sci',
  'public trust',
  'security clearance',
];
const EXPERIENCE_VERBS = [
  'lead',
  'drive',
  'own',
  'manage',
  'build',
  'develop',
  'create',
  'execute',
  'shape',
  'analyze',
];

function inferCategoryFromText(rawText: string): EnrichmentGap['category'] | null {
  const lower = rawText.toLowerCase();
  if (DEGREE_KEYWORDS.some((k) => lower.includes(k))) return 'education';
  if (CERT_KEYWORDS.some((k) => lower.includes(k))) return 'certification';
  if (CLEARANCE_KEYWORDS.some((k) => lower.includes(k))) return 'other';
  if (YEARS_KEYWORDS.some((k) => lower.includes(k))) return 'experience';
  return null;
}

function inferCategoryFromSkills(
  req: ParsedRequirement,
  masterResume: MasterResume
): EnrichmentGap['category'] | null {
  const allResumeSkills = new Set([
    ...masterResume.extractedKeywords.technical.map((s) => s.toLowerCase()),
    ...masterResume.extractedKeywords.tools.map((s) => s.toLowerCase()),
  ]);

  const hasMatchingSkill = req.impliedSkills.some((skill) =>
    Array.from(allResumeSkills).some(
      (r) => skill.toLowerCase().includes(r) || r.includes(skill.toLowerCase())
    )
  );

  if (hasMatchingSkill) return 'skill';
  return null;
}

function inferCategoryFromVerb(verb: string): EnrichmentGap['category'] | null {
  if (EXPERIENCE_VERBS.includes(verb.toLowerCase())) return 'experience';
  return null;
}

function buildEnrichmentTarget(
  category: EnrichmentGap['category']
): EnrichmentGap['enrichmentTarget'] {
  switch (category) {
    case 'experience':
      return { type: 'experience_bullet' };
    case 'skill':
      return { type: 'skill' };
    case 'certification':
      return { type: 'certification' };
    case 'education':
      return { type: 'summary' };
    case 'tool':
      return { type: 'skill' };
    case 'other':
    default:
      return { type: 'summary' };
  }
}

function determineGapCategory(
  req: ParsedRequirement,
  masterResume: MasterResume
): EnrichmentGap['category'] {
  if (req.actionBadge === 'strong-match') {
    return 'skill';
  }

  const textCategory = inferCategoryFromText(req.rawText);
  if (textCategory) return textCategory;

  const skillCategory = inferCategoryFromSkills(req, masterResume);
  if (skillCategory) return skillCategory;

  const verbCategory = inferCategoryFromVerb(req.verb);
  if (verbCategory) return verbCategory;

  return 'other';
}

// ============================================================================
// SESSION BUILDER
// ============================================================================

/**
 * Creates an `EnrichmentSession` from the gap analysis results and parsed requirements.
 *
 * @param gapAnalysis - The output of the gap analyzer.
 * @param parsedRequirements - Sentence-level requirements extracted from the JD.
 * @param masterResume - The current master resume (used for skill matching inference).
 * @returns A new `EnrichmentSession` populated with inferred gaps.
 */
export function buildEnrichmentSession(
  gapAnalysis: GapAnalysis,
  parsedRequirements: ParsedRequirement[],
  masterResume: MasterResume
): EnrichmentSession {
  const session = createEmptyEnrichmentSession();
  const now = new Date();

  // 1. Create gaps from parsed requirements
  for (const req of parsedRequirements) {
    const category = determineGapCategory(req, masterResume);
    const status: EnrichmentGap['status'] =
      req.actionBadge === 'strong-match' ? 'confirmed_met' : 'unverified';

    const gap: EnrichmentGap = {
      id: req.id,
      requirementText: req.rawText,
      category,
      status,
      enrichmentTarget: buildEnrichmentTarget(category),
      createdAt: now,
      updatedAt: now,
    };

    session.gaps.push(gap);
  }

  // 2. Create gaps for critical missing keywords not already covered
  const coveredKeywords = new Set(
    parsedRequirements.flatMap((r) => r.impliedSkills.map((s) => s.toLowerCase()))
  );

  for (const keyword of gapAnalysis.missingKeywords.critical) {
    if (coveredKeywords.has(keyword.toLowerCase())) continue;

    const gap: EnrichmentGap = {
      id: crypto.randomUUID(),
      requirementText: `Missing keyword: ${keyword}`,
      category: 'skill',
      status: 'unverified',
      enrichmentTarget: { type: 'skill' },
      createdAt: now,
      updatedAt: now,
    };

    session.gaps.push(gap);
  }

  log.debug('Built enrichment session', {
    totalGaps: session.gaps.length,
    fromRequirements: parsedRequirements.length,
    fromMissingKeywords: gapAnalysis.missingKeywords.critical.length,
  });

  return session;
}

// ============================================================================
// APPLY ENRICHMENT
// ============================================================================

/**
 * Applies user enrichment answers from an `EnrichmentSession` to a deep-cloned
 * `MasterResume`, producing an enriched copy without mutating the original.
 *
 * @param masterResume - The original master resume.
 * @param enrichmentSession - The session containing user-provided enrichment answers.
 * @returns A new `MasterResume` with enrichment answers applied.
 */
export function applyEnrichmentToMasterResume(
  masterResume: MasterResume,
  enrichmentSession: EnrichmentSession
): MasterResume {
  // Deep clone since the schema data is plain JSON-serializable
  const enriched: MasterResume = JSON.parse(JSON.stringify(masterResume));

  for (const gap of enrichmentSession.gaps) {
    if (gap.status !== 'user_enriched' || !gap.userAnswer) continue;

    const target = gap.enrichmentTarget;
    if (!target) continue;

    switch (target.type) {
      case 'experience_bullet': {
        const experiences = enriched.parsedSections.experience;
        let targetExperience = target.experienceId
          ? experiences.find((e) => e.id === target.experienceId)
          : experiences[0];

        if (!targetExperience && experiences.length === 0) {
          // Create a fallback experience so the bullet has a home
          targetExperience = {
            id: crypto.randomUUID(),
            company: 'Additional Experience',
            title: 'Relevant Skills',
            startDate: new Date(),
            description: '',
            skills: [],
            achievements: [],
            bulletPoints: [],
          };
          experiences.push(targetExperience);
        }

        if (targetExperience) {
          targetExperience.bulletPoints = targetExperience.bulletPoints || [];
          targetExperience.bulletPoints.push(gap.userAnswer);
        }
        break;
      }

      case 'skill': {
        const skills = enriched.parsedSections.skills;
        const answer = gap.userAnswer.trim();
        if (answer && !skills.some((s) => s.toLowerCase() === answer.toLowerCase())) {
          skills.push(answer);
        }
        break;
      }

      case 'certification': {
        const certs = enriched.parsedSections.certifications;
        const answer = gap.userAnswer.trim();
        if (answer && !certs.some((c) => c.name.toLowerCase() === answer.toLowerCase())) {
          const newCert: Certification = {
            id: crypto.randomUUID(),
            name: answer,
          };
          certs.push(newCert);
        }
        break;
      }

      case 'summary': {
        const currentSummary = enriched.parsedSections.summary || '';
        enriched.parsedSections.summary = currentSummary
          ? `${currentSummary} ${gap.userAnswer.trim()}`
          : gap.userAnswer.trim();
        break;
      }

      case 'project': {
        // Projects not currently enriched directly; append to summary as fallback
        const currentSummary = enriched.parsedSections.summary || '';
        enriched.parsedSections.summary = currentSummary
          ? `${currentSummary} ${gap.userAnswer.trim()}`
          : gap.userAnswer.trim();
        break;
      }

      default:
        log.warn('Unknown enrichment target type', {
          type: (target as Record<string, unknown>).type,
        });
    }
  }

  enriched.updatedAt = new Date();

  log.debug('Applied enrichment to master resume', {
    enrichedGaps: enrichmentSession.gaps.filter((g) => g.status === 'user_enriched').length,
  });

  return enriched;
}

// ============================================================================
// SESSION UPDATES
// ============================================================================

/**
 * Returns a new `EnrichmentSession` with the specified gap updated.
 *
 * @param session - The current enrichment session.
 * @param gapId - The ID of the gap to update.
 * @param status - The new status to assign.
 * @param userAnswer - Optional user-provided answer text.
 * @param enrichmentTarget - Optional enrichment target override.
 * @returns A new session instance with the updated gap.
 */
export function updateGapStatus(
  session: EnrichmentSession,
  gapId: string,
  status: EnrichmentGap['status'],
  userAnswer?: string,
  enrichmentTarget?: EnrichmentGap['enrichmentTarget']
): EnrichmentSession {
  const now = new Date();

  const updatedGaps = session.gaps.map((gap) => {
    if (gap.id !== gapId) return gap;

    return {
      ...gap,
      status,
      userAnswer: userAnswer !== undefined ? userAnswer : gap.userAnswer,
      enrichmentTarget: enrichmentTarget !== undefined ? enrichmentTarget : gap.enrichmentTarget,
      updatedAt: now,
    };
  });

  return {
    ...session,
    gaps: updatedGaps,
    updatedAt: now,
  };
}

// ============================================================================
// SUMMARY STATS
// ============================================================================

/**
 * Computes summary statistics for the enrichment session UI header.
 *
 * @param session - The enrichment session to summarize.
 * @returns Counts of total, confirmed, missing, enriched, and pending gaps.
 */
export function getEnrichmentSummary(session: EnrichmentSession): {
  total: number;
  confirmed: number;
  missing: number;
  enriched: number;
  pending: number;
} {
  const total = session.gaps.length;
  const confirmed = session.gaps.filter((g) => g.status === 'confirmed_met').length;
  const missing = session.gaps.filter((g) => g.status === 'confirmed_missing').length;
  const enriched = session.gaps.filter((g) => g.status === 'user_enriched').length;
  const pending = session.gaps.filter((g) => g.status === 'unverified').length;

  return { total, confirmed, missing, enriched, pending };
}
