/**
 * Parallel Resume Parser - Multi-model, streaming, concurrent section parsing
 *
 * Splits a resume into sections and parses each in parallel using Fireworks.ai.
 * Reduces total parse time from ~15-30s (single Claude call) to ~3-5s
 * (max of parallel section calls).
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { generateCompletion, generateStream } from './provider';
import { resolveModelForFeature, FEATURE_MODELS, getModel, ANTHROPIC_MODELS } from './model-registry';
import { createLogger } from '../logger';
import type { StreamChunkHandler } from './provider';

const log = createLogger('AI:ParseResume');

// ============================================================================
// SECTION DEFINITIONS
// ============================================================================

interface ParseSection {
  id: string;
  label: string;
  prompt: string;
  weight: number; // For progress calculation
}

function buildSections(resumeText: string): ParseSection[] {
  // Targeted slices: each section gets the part of the resume where that info lives.
  // Header/experience are usually in the top/middle; education/skills/certifications at the bottom.
  const top = resumeText.slice(0, 4000);
  const middle = resumeText.slice(0, 12_000);
  const bottom = resumeText.slice(-4000);
  const full = resumeText.slice(0, 20_000);

  return [
    {
      id: 'header',
      label: 'Contact Info',
      weight: 0.1,
      prompt: `From the TOP of this resume, extract the candidate's name, contact details, and professional summary.

Return ONLY JSON:
{ "summary": "...", "contact": { "name": "...", "email": "...", "phone": "...", "location": "...", "linkedin": "...", "portfolio": "...", "github": "..." } }

RESUME TOP:
${top}`,
    },
    {
      id: 'experience',
      label: 'Work Experience',
      weight: 0.35,
      prompt: `Extract every work experience entry from this resume. Include ALL jobs listed.

CRITICAL DATE RULES:
- startDate MUST be a valid date string in YYYY-MM-DD format.
- endDate MUST be a valid date string in YYYY-MM-DD format OR the JSON literal null.
- If a job is current / ongoing / present, endDate MUST be null. Do NOT use the strings "present", "current", "ongoing", or "now".
- Missing or ambiguous dates should be the best reasonable guess or null.

Return ONLY JSON:
{ "experience": [ { "id": "exp-1", "company": "...", "title": "...", "location": "...", "locationType": "remote|hybrid|onsite|null", "startDate": "YYYY-MM-DD", "endDate": "YYYY-MM-DD|null", "description": "...", "skills": [], "achievements": [], "bulletPoints": [] } ] }

RESUME:
${middle}`,
    },
    {
      id: 'education',
      label: 'Education',
      weight: 0.15,
      prompt: `From the END (bottom) of this resume, extract ALL education entries: degrees, schools, graduation dates, GPA if listed.

Note: Some resumes list the DEGREE first, then the SCHOOL (e.g. "Master of Science in Technology Management / George Mason University — Apr 2020").

CRITICAL DATE RULES:
- graduationDate MUST be a valid date string in YYYY-MM-DD format OR the JSON literal null.
- If the education is in progress or no graduation date is listed, graduationDate MUST be null. Do NOT use strings like "present", "current", "ongoing", or "expected".

Return ONLY JSON:
{ "education": [ { "id": "edu-1", "institution": "...", "degree": "...", "field": "...", "graduationDate": "YYYY-MM-DD|null", "gpa": null } ] }

RESUME BOTTOM:
${bottom}`,
    },
    {
      id: 'skills',
      label: 'Skills',
      weight: 0.15,
      prompt: `From the END (bottom) of this resume, extract ALL skills, certifications, and languages.

- skills: EVERY technical skill, tool, framework, platform, and domain expertise. Be exhaustive — list every single one you see in the skills section AND any mentioned in job descriptions. Do not deduplicate.
- certifications: list every certification name as a plain string in a simple array. Example: ["Certified ScrumMaster", "AWS Solutions Architect"].
- languages: list languages and proficiency. Example: ["English (Native)", "Spanish (Conversational)"].

Return ONLY JSON:
{ "skills": ["skill1", "skill2", "skill3", ...], "certifications": ["cert1", "cert2", ...], "languages": ["lang1", "lang2", ...] }

RESUME BOTTOM:
${bottom}`,
    },
    {
      id: 'keywords',
      label: 'Keywords',
      weight: 0.15,
      prompt: `Analyze the FULL resume and categorize keywords, projects, and awards.

Return ONLY JSON:
{ "keywords": { "technical": [], "soft": [], "industry": [], "tools": [] }, "projects": [ { "id": "proj-1", "name": "...", "description": "...", "role": "lead|contributor|owner|collaborator", "technologies": [], "highlights": [], "canShowPublicly": true } ], "awards": [] }

RESUME:
${full}`,
    },
  ];
}

// ============================================================================
// SINGLE SECTION PARSE
// ============================================================================

interface SectionResult {
  sectionId: string;
  label: string;
  success: boolean;
  data: Record<string, unknown>;
  error?: string;
  durationMs: number;
}

/**
 * Try to parse a section using the configured AI models.
 * Retry logic:
 *   1. Try primary Fireworks model
 *   2. If fails, try next Fireworks fallback (up to 2 total Fireworks attempts)
 *   3. If all Fireworks fail, try Anthropic Claude as final fallback
 */
async function parseSection(
  section: ParseSection,
  env: Record<string, string | undefined>,
  onProgress?: (sectionId: string, status: string) => void
): Promise<SectionResult> {
  const start = Date.now();

  onProgress?.(section.id, 'parsing');

  // Build attempt chain: Fireworks primary → Fireworks fallback → Claude fallback
  const attempts: Array<{ provider: 'fireworks' | 'anthropic'; modelId: string; isFallback: boolean }> = [];

  // Add Fireworks models (primary + fallbacks, excluding Anthropic ones)
  const fwConfig = FEATURE_MODELS['resume_parse'];
  if (fwConfig) {
    const fwIds = [fwConfig.primary, ...fwConfig.fallbacks];
    let fwAttemptCount = 0;
    for (const id of fwIds) {
      const model = getModel(id);
      if (model && model.provider === 'fireworks' && fwAttemptCount < 2) {
        attempts.push({ provider: 'fireworks', modelId: id, isFallback: fwAttemptCount > 0 });
        fwAttemptCount++;
      }
    }
  }

  // Add Anthropic models as ultimate fallback
  const anthropicFallbacks = Object.keys(ANTHROPIC_MODELS);
  for (const id of anthropicFallbacks) {
    attempts.push({ provider: 'anthropic', modelId: id, isFallback: true });
  }

  let lastError = '';

  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    const model = getModel(attempt.modelId);
    if (!model) continue;

    // Skip if API key not available
    const apiKey = attempt.provider === 'fireworks' ? env.FIREWORKS_API_KEY : env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      log.info(`Skipping ${attempt.modelId}: no API key`);
      continue;
    }

    log.info(`Attempt ${i + 1}/${attempts.length}: ${attempt.modelId} (${attempt.provider}) for ${section.id}`);

    try {
      const response = await generateCompletion(
        {
          model,
          messages: [
            {
              role: 'system',
              content:
                'You are a precise resume parsing assistant. You MUST respond with ONLY valid JSON. No markdown, no code blocks, no explanations.',
            },
            { role: 'user', content: section.prompt },
          ],
          jsonMode: model.capabilities.jsonMode,
          temperature: 0.1,
          maxTokens: model.id.includes('405b') ? 4096 : model.provider === 'anthropic' ? 4096 : 2048,
        },
        env
      );

      // Extract JSON from response
      let jsonText = response.content.trim();
      log.info(`Raw ${section.id} response (${attempt.modelId})`, {
        chars: jsonText.length,
        preview: jsonText.slice(0, 300).replace(/\n/g, ' '),
      });

      const jsonMatch =
        jsonText.match(/```json\s*\n?([\s\S]*?)\n?```/) ||
        jsonText.match(/```\s*\n?([\s\S]*?)\n?```/);
      if (jsonMatch) jsonText = jsonMatch[1].trim();

      const jsonStart = jsonText.indexOf('{');
      const jsonEnd = jsonText.lastIndexOf('}');
      if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
        jsonText = jsonText.substring(jsonStart, jsonEnd + 1);
      }

      const data = JSON.parse(jsonText) as Record<string, unknown>;
      log.info(`Parsed ${section.id} data keys (${attempt.modelId})`, {
        keys: Object.keys(data),
        hasEducation: Array.isArray(data.education),
        educationCount: Array.isArray(data.education) ? data.education.length : 0,
        hasContact: !!data.contact,
        hasSummary: !!data.summary,
        hasCertifications: Array.isArray(data.certifications),
        certificationsCount: Array.isArray(data.certifications) ? data.certifications.length : 0,
      });

      onProgress?.(section.id, 'complete');

      return {
        sectionId: section.id,
        label: section.label,
        success: true,
        data,
        durationMs: Date.now() - start,
      };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      log.warn(`Attempt ${i + 1} failed for ${section.id}: ${lastError.slice(0, 200)}`);
      // Continue to next attempt
    }
  }

  // All attempts exhausted
  log.error(`Section parse failed after ${attempts.length} attempts: ${section.id}`, lastError);
  onProgress?.(section.id, 'error');

  return {
    sectionId: section.id,
    label: section.label,
    success: false,
    data: {},
    error: lastError || 'All AI providers failed',
    durationMs: Date.now() - start,
  };
}

// ============================================================================
// MERGE SECTIONS
// ============================================================================

function mergeResults(results: SectionResult[]): {
  parsed: Record<string, unknown>;
  keywords: Record<string, unknown[]>;
  confidence: number;
  errors: string[];
} {
  const parsed: Record<string, unknown> = {
    summary: null,
    experience: [],
    education: [],
    skills: [],
    certifications: [],
    projects: [],
    awards: [],
    languages: [],
  };

  const keywords: Record<string, unknown[]> = {
    technical: [],
    soft: [],
    industry: [],
    tools: [],
  };

  const errors: string[] = [];
  let successCount = 0;

  for (const result of results) {
    if (!result.success) {
      errors.push(`${result.label}: ${result.error}`);
      continue;
    }
    successCount++;

    const data = result.data;

    switch (result.sectionId) {
      case 'header':
        if (data.summary) parsed.summary = data.summary;
        if (data.contact) {
          // Merge contact into parsed structure
          const contact = data.contact as Record<string, string>;
          parsed.contact = contact;
        }
        break;

      case 'experience':
        if (Array.isArray(data.experience)) {
          parsed.experience = data.experience;
        }
        break;

      case 'education':
        if (Array.isArray(data.education)) {
          parsed.education = data.education;
        }
        break;

      case 'skills':
        if (Array.isArray(data.skills)) parsed.skills = data.skills;
        if (Array.isArray(data.certifications)) parsed.certifications = data.certifications;
        if (Array.isArray(data.languages)) parsed.languages = data.languages;
        break;

      case 'keywords':
        if (data.keywords && typeof data.keywords === 'object') {
          const kw = data.keywords as Record<string, unknown[]>;
          if (Array.isArray(kw.technical)) keywords.technical = kw.technical;
          if (Array.isArray(kw.soft)) keywords.soft = kw.soft;
          if (Array.isArray(kw.industry)) keywords.industry = kw.industry;
          if (Array.isArray(kw.tools)) keywords.tools = kw.tools;
        }
        if (Array.isArray(data.projects)) parsed.projects = data.projects;
        if (Array.isArray(data.awards)) parsed.awards = data.awards;
        break;
    }
  }

  // Confidence based on section success rate
  const confidence = Math.round((successCount / results.length) * 100);

  return { parsed, keywords, confidence, errors };
}

// ============================================================================
// PUBLIC API
// ============================================================================

export interface ParallelParseResult {
  success: boolean;
  parsed: Record<string, unknown>;
  keywords: Record<string, unknown[]>;
  confidence: number;
  extractedText: string;
  errors: string[];
  error?: string;
  durations: Record<string, number>;
  totalDurationMs: number;
  model: string;
}

/**
 * Parse a resume using parallel section parsing.
 *
 * Splits the resume into 5 sections, sends each to the AI in parallel,
 * then merges results. Total time = max(section time) ≈ 3-5s.
 */
export async function parseResumeParallel(
  resumeText: string,
  env: Record<string, string | undefined>,
  onProgress?: (sectionId: string, status: string) => void
): Promise<ParallelParseResult> {
  const totalStart = Date.now();

  log.info('Starting parallel resume parse', {
    textLength: resumeText.length,
  });

  const sections = buildSections(resumeText);

  // Parse all sections in parallel
  const results = await Promise.all(
    sections.map((section) => parseSection(section, env, onProgress))
  );

  const merged = mergeResults(results);

  const durations: Record<string, number> = {};
  for (const r of results) {
    durations[r.sectionId] = r.durationMs;
  }

  const resolved = resolveModelForFeature('resume_parse', env.RESUME_PARSE_MODEL);

  log.info('Parallel parse complete', {
    totalDurationMs: Date.now() - totalStart,
    sectionDurations: durations,
    confidence: merged.confidence,
    errors: merged.errors.length,
  });

  const allFailed = merged.errors.length >= sections.length;
  return {
    success: !allFailed, // At least some sections parsed
    parsed: merged.parsed,
    keywords: merged.keywords,
    confidence: merged.confidence,
    extractedText: resumeText,
    errors: merged.errors,
    error: allFailed ? merged.errors.join('; ') || 'All parse sections failed' : undefined,
    durations,
    totalDurationMs: Date.now() - totalStart,
    model: resolved?.resolvedId ?? 'unknown',
  };
}

/**
 * Legacy single-call parse (for fallback or small resumes).
 * Uses the model registry to pick the right provider.
 */
export async function parseResumeSingle(
  resumeText: string,
  env: Record<string, string | undefined>
): Promise<ParallelParseResult> {
  const start = Date.now();

  const resolved = resolveModelForFeature('resume_parse', env.RESUME_PARSE_MODEL);
  if (!resolved) {
    throw new Error('No model configured for resume_parse');
  }

  const response = await generateCompletion(
    {
      model: resolved.model,
      messages: [
        {
          role: 'system',
          content:
            'You are a precise resume parsing assistant. You MUST respond with ONLY valid JSON. No markdown, no code blocks, no explanations.',
        },
        {
          role: 'user',
          content: `Parse the following resume and return ONLY a valid JSON object.

CRITICAL DATE RULES:
- All dates MUST be valid ISO 8601 date strings (YYYY-MM-DD) or the JSON literal null.
- For experience entries: if a job is current / ongoing / present, endDate MUST be null. Do NOT use strings like "present", "current", "ongoing", or "now".
- For education entries: if no graduation date is listed or the degree is in progress, graduationDate MUST be null. Do NOT use strings like "expected", "present", or "ongoing".

RESUME TEXT:
${resumeText.slice(0, 12000)}

Return JSON with this structure:
{
  "parsed": {
    "summary": "string or null",
    "experience": [{ "id": "exp-1", "company": "", "title": "", "location": "", "locationType": "remote|hybrid|onsite|null", "startDate": "YYYY-MM-DD", "endDate": "YYYY-MM-DD or null", "description": "", "skills": [], "achievements": [], "bulletPoints": [] }],
    "education": [{ "id": "edu-1", "institution": "", "degree": "", "field": "", "graduationDate": "YYYY-MM-DD or null", "gpa": null }],
    "skills": ["skill1"],
    "certifications": ["cert1"],
    "projects": [{ "id": "proj-1", "name": "", "description": "", "role": "lead|contributor|owner|collaborator", "technologies": [], "highlights": [], "canShowPublicly": true }],
    "awards": ["award1"],
    "languages": ["English (Native)"]
  },
  "keywords": { "technical": [], "soft": [], "industry": [], "tools": [] },
  "confidence": 85
}`,
        },
      ],
      jsonMode: resolved.model.capabilities.jsonMode,
      temperature: 0.1,
      maxTokens: resolved.model.defaultMaxTokens,
    },
    env
  );

  // Extract JSON
  let jsonText = response.content.trim();
  const jsonMatch =
    jsonText.match(/```json\s*\n?([\s\S]*?)\n?```/) ||
    jsonText.match(/```\s*\n?([\s\S]*?)\n?```/);
  if (jsonMatch) jsonText = jsonMatch[1].trim();

  const jsonStart = jsonText.indexOf('{');
  const jsonEnd = jsonText.lastIndexOf('}');
  if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
    jsonText = jsonText.substring(jsonStart, jsonEnd + 1);
  }

  const data = JSON.parse(jsonText) as {
    parsed?: Record<string, unknown>;
    keywords?: Record<string, unknown[]>;
    confidence?: number;
  };

  return {
    success: true,
    parsed: data.parsed ?? {},
    keywords: data.keywords ?? { technical: [], soft: [], industry: [], tools: [] },
    confidence: data.confidence ?? 80,
    extractedText: resumeText,
    errors: [],
    durations: { single: Date.now() - start },
    totalDurationMs: Date.now() - start,
    model: resolved.resolvedId,
  };
}
