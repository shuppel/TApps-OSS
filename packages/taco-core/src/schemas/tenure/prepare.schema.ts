/**
 * Tenure Prepare Schema - Resume Intelligence System
 *
 * Manages master resume, variants, and AI-powered resume optimization.
 *
 * @module schemas/tenure/prepare
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import {
  WorkExperience,
  WorkExperienceSchema,
  Education,
  EducationSchema,
  QuantifiableMetric,
  QuantifiableMetricSchema,
  Project,
  ProjectSchema,
  zDate,
} from './common.schema';
// =============================================================================
// MUTATION RESPONSE (moved from mutation.service to avoid circular dependency)
// =============================================================================

export interface MutationResponse {
  success: boolean;
  analysis: {
    jdKeywords: {
      skills: string[];
      knowledge: string[];
      tools: string[];
      requirements: string[];
    };
    matchedKeywords: string[];
    missingKeywords: string[];
    matchScoreBefore: number;
    matchScoreAfter: number;
  };
  mutations: {
    summary: {
      original: string | null;
      mutated: string;
      reason: string;
    } | null;
    experiences: {
      experienceId: string;
      bullets: {
        original: string;
        mutated: string;
        keywordsAdded: string[];
        reason: string;
      }[];
    }[];
    skillsReordered: string[];
    skillsToAdd: string[];
  };
  processingTime: number;
  aiTokensUsed: number;
}

// =============================================================================
// RESUME SOURCE
// =============================================================================

export interface ResumeSourceFile {
  name: string;
  type: 'pdf' | 'docx' | 'txt';
  uploadedAt: Date;
  extractedText: string;
}

export const ResumeSourceFileSchema = z.object({
  name: z.string(),
  type: z.enum(['pdf', 'docx', 'txt']),
  uploadedAt: zDate,
  extractedText: z.string(),
});

// =============================================================================
// PARSED SECTIONS
// =============================================================================

export interface VolunteerWork {
  organization: string;
  role: string;
  description: string;
  dates: string;
}

export const VolunteerWorkSchema = z.object({
  organization: z.string(),
  role: z.string(),
  description: z.string(),
  dates: z.string(),
});

export interface ResumeContact {
  email?: string;
  phone?: string;
  address?: string;
  linkedin?: string;
  github?: string;
  portfolio?: string;
}

export const ResumeContactSchema = z.object({
  email: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  linkedin: z.string().optional(),
  github: z.string().optional(),
  portfolio: z.string().optional(),
});

export interface PersonalInfo {
  name?: string;
  title?: string;
}

export const PersonalInfoSchema = z.object({
  name: z.string().optional(),
  title: z.string().optional(),
});

export interface Certification {
  id: string;
  name: string;
  body?: string;
  dateObtained?: Date;
  expirationDate?: Date;
  credentialId?: string;
  url?: string;
}

export const CertificationSchema = z.object({
  id: z.string(),
  name: z.string(),
  body: z.string().optional(),
  dateObtained: zDate.optional(),
  expirationDate: zDate.optional(),
  credentialId: z.string().optional(),
  url: z.string().optional(),
});

export interface ParsedResumeSections {
  summary?: string;
  personalInfo?: PersonalInfo;
  contact?: ResumeContact;
  experience: WorkExperience[];
  education: Education[];
  skills: string[];
  certifications: Certification[];
  projects?: Project[];
  awards?: string[];
  languages?: string[];
  volunteerWork?: VolunteerWork[];
}

export const ParsedResumeSectionsSchema = z.object({
  summary: z.string().optional(),
  personalInfo: PersonalInfoSchema.optional(),
  contact: ResumeContactSchema.optional(),
  experience: z.array(WorkExperienceSchema),
  education: z.array(EducationSchema),
  skills: z.array(z.string()),
  certifications: z.array(CertificationSchema),
  projects: z.array(ProjectSchema).optional(),
  awards: z.array(z.string()).optional(),
  languages: z.array(z.string()).optional(),
  volunteerWork: z.array(VolunteerWorkSchema).optional(),
});

// =============================================================================
// EXTRACTED KEYWORDS
// =============================================================================

export interface ExtractedKeywords {
  technical: string[];
  soft: string[];
  industry: string[];
  tools: string[];
}

export const ExtractedKeywordsSchema = z.object({
  technical: z.array(z.string()),
  soft: z.array(z.string()),
  industry: z.array(z.string()),
  tools: z.array(z.string()),
});

// =============================================================================
// MASTER RESUME
// =============================================================================

export interface MasterResume {
  id: string;
  userId: string;

  // Source data
  rawText?: string;
  sourceFile?: ResumeSourceFile;

  // Parsed sections (AI-extracted)
  parsedSections: ParsedResumeSections;

  // Metrics library
  metricsLibrary: QuantifiableMetric[];

  // Keywords extracted for matching
  extractedKeywords: ExtractedKeywords;

  // Metadata
  createdAt: Date;
  updatedAt: Date;
  lastParsedAt?: Date;
  parseVersion: number;
}

export const MasterResumeSchema = z.object({
  id: z.string(),
  userId: z.string(),
  rawText: z.string().optional(),
  sourceFile: ResumeSourceFileSchema.optional(),
  parsedSections: ParsedResumeSectionsSchema,
  metricsLibrary: z.array(QuantifiableMetricSchema),
  extractedKeywords: ExtractedKeywordsSchema,
  createdAt: zDate,
  updatedAt: zDate,
  lastParsedAt: zDate.optional(),
  parseVersion: z.number().int().min(1),
});

// =============================================================================
// RESUME VARIANT
// =============================================================================

export interface VariantExperience {
  experienceId: string;
  includedProjects: string[];
  customBullets?: string[];
  /** Whether this experience is included in the variant export. Default true. */
  isIncluded?: boolean;
  /** Whether to include the description paragraph. Default true. */
  includeDescription?: boolean;
  /** Whether to include resume bullets. Default true. */
  includeBullets?: boolean;
  /** Whether to include key achievements. Default true. */
  includeAchievements?: boolean;
}

export interface AIGeneratedBullets {
  experienceId: string;
  bullets: string[];
}

export interface ResumeVariant {
  id: string;
  masterResumeId: string;
  name: string;

  // Target context
  targetRole?: string;
  targetCompany?: string;
  targetJobDescription?: string;

  // Customizations
  customSummary?: string;
  includedExperiences: VariantExperience[];
  includedSkills: string[];
  includedMetrics: string[];

  // AI-generated content
  aiGeneratedSummary?: string;
  aiSuggestedBullets?: AIGeneratedBullets[];
  keywordMatchScore?: number;
  missingKeywords?: string[];

  // Export
  lastExportedAt?: Date;
  exportFormat?: 'pdf' | 'docx' | 'txt' | 'markdown';

  // Metadata
  createdAt: Date;
  updatedAt: Date;
}

// =============================================================================
// STORED FILE VARIANT (User-uploaded PDF/DOCX/MD files)
// =============================================================================

export type StoredFileType = 'pdf' | 'docx' | 'doc' | 'md' | 'txt';

export interface StoredFileVariant {
  id: string;
  masterResumeId?: string; // Optional link to master resume
  name: string;
  description?: string;

  // File metadata
  fileName: string;
  fileType: StoredFileType;
  fileSize: number; // bytes
  mimeType: string;

  // Content (optional extracted text)
  extractedText?: string;

  // Target context (for organization)
  targetRole?: string;
  targetCompany?: string;
  tags: string[];

  // Blob storage reference (actual file stored in IDB as ArrayBuffer)
  blobStorageKey: string;

  // Metadata
  createdAt: Date;
  updatedAt: Date;
}

export const StoredFileVariantSchema = z.object({
  id: z.string(),
  masterResumeId: z.string().optional(),
  name: z.string(),
  description: z.string().optional(),
  fileName: z.string(),
  fileType: z.enum(['pdf', 'docx', 'doc', 'md', 'txt']),
  fileSize: z.number().int().min(0),
  mimeType: z.string(),
  extractedText: z.string().optional(),
  targetRole: z.string().optional(),
  targetCompany: z.string().optional(),
  tags: z.array(z.string()),
  blobStorageKey: z.string(),
  createdAt: zDate,
  updatedAt: zDate,
});

export const ResumeVariantSchema = z.object({
  id: z.string(),
  masterResumeId: z.string(),
  name: z.string(),
  targetRole: z.string().optional(),
  targetCompany: z.string().optional(),
  targetJobDescription: z.string().optional(),
  customSummary: z.string().optional(),
  includedExperiences: z.array(
    z.object({
      experienceId: z.string(),
      includedProjects: z.array(z.string()),
      customBullets: z.array(z.string()).optional(),
      isIncluded: z.boolean().optional(),
      includeDescription: z.boolean().optional(),
      includeBullets: z.boolean().optional(),
      includeAchievements: z.boolean().optional(),
    })
  ),
  includedSkills: z.array(z.string()),
  includedMetrics: z.array(z.string()),
  aiGeneratedSummary: z.string().optional(),
  aiSuggestedBullets: z
    .array(
      z.object({
        experienceId: z.string(),
        bullets: z.array(z.string()),
      })
    )
    .optional(),
  keywordMatchScore: z.number().optional(),
  missingKeywords: z.array(z.string()).optional(),
  lastExportedAt: zDate.optional(),
  exportFormat: z.enum(['pdf', 'docx', 'txt', 'markdown']).optional(),
  createdAt: zDate,
  updatedAt: zDate,
});

// =============================================================================
// WIZARD STATE
// =============================================================================

export type WizardStep =
  | 'upload'
  | 'parse-review'
  | 'experience'
  | 'projects'
  | 'skills'
  | 'summary'
  | 'complete';

export interface WizardState {
  currentStep: WizardStep;
  completedSteps: WizardStep[];
  hasUploadedResume: boolean;
  hasManualEntry: boolean;
}

export const WizardStateSchema = z.object({
  currentStep: z.enum([
    'upload',
    'parse-review',
    'experience',
    'projects',
    'skills',
    'summary',
    'complete',
  ]),
  completedSteps: z.array(
    z.enum(['upload', 'parse-review', 'experience', 'projects', 'skills', 'summary', 'complete'])
  ),
  hasUploadedResume: z.boolean(),
  hasManualEntry: z.boolean(),
});

// =============================================================================
// MUTATION (AI Tailoring)
// =============================================================================

export interface ResumeMutationRequest {
  masterResumeId: string;
  targetJobDescription: string;
  targetCompany?: string;
  targetRole?: string;
  emphasize?: string[];
  deemphasize?: string[];
}

export interface MutationChange {
  section: string;
  original: string;
  suggested: string;
  reason: string;
}

export interface ResumeMutationResult {
  variantId: string;
  changes: MutationChange[];
  keywordMatchBefore: number;
  keywordMatchAfter: number;
  suggestedSkillsToAdd: string[];
  suggestedMetricsToHighlight: string[];
}

export const ResumeMutationRequestSchema = z.object({
  masterResumeId: z.string(),
  targetJobDescription: z.string(),
  targetCompany: z.string().optional(),
  targetRole: z.string().optional(),
  emphasize: z.array(z.string()).optional(),
  deemphasize: z.array(z.string()).optional(),
});

export const ResumeMutationResultSchema = z.object({
  variantId: z.string(),
  changes: z.array(
    z.object({
      section: z.string(),
      original: z.string(),
      suggested: z.string(),
      reason: z.string(),
    })
  ),
  keywordMatchBefore: z.number(),
  keywordMatchAfter: z.number(),
  suggestedSkillsToAdd: z.array(z.string()),
  suggestedMetricsToHighlight: z.array(z.string()),
});

// =============================================================================
// MUTATION HISTORY
// =============================================================================

export interface MutationHistoryEntry {
  id: string;
  variantId?: string;
  timestamp: Date;
  targetRole?: string;
  targetCompany?: string;
  jobDescription?: string;
  changesSummary?: string;
  keywordMatchScore?: number;
  matchScoreBefore?: number;
  matchScoreAfter?: number;
}

export const MutationHistoryEntrySchema = z.object({
  id: z.string(),
  variantId: z.string().optional(),
  timestamp: zDate,
  targetRole: z.string().optional(),
  targetCompany: z.string().optional(),
  jobDescription: z.string().optional(),
  changesSummary: z.string().optional(),
  keywordMatchScore: z.number().optional(),
  matchScoreBefore: z.number().optional(),
  matchScoreAfter: z.number().optional(),
});

// =============================================================================
// HELPERS
// =============================================================================

export function createEmptyMasterResume(userId: string): MasterResume {
  return {
    id: crypto.randomUUID(),
    userId,
    parsedSections: {
      experience: [],
      education: [],
      skills: [],
      certifications: [],
    },
    metricsLibrary: [],
    extractedKeywords: {
      technical: [],
      soft: [],
      industry: [],
      tools: [],
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    parseVersion: 1,
  };
}

// =============================================================================
// WIZARD SESSION (JD-based Tailoring Persistence)
// =============================================================================

export interface WizardSession {
  id: string;
  createdAt: Date;
  updatedAt: Date;

  // Input state
  jobDescription: string;
  jobUrl?: string;
  targetRole?: string;
  targetCompany?: string;

  // Progress state
  currentWizardStep: 'input' | 'analyzing' | 'qualifying' | 'results' | 'complete';
  enrichmentSession?: EnrichmentSession;
  extractedKeywords?: {
    skills: string[];
    knowledge: string[];
    tools: string[];
    requirements: string[];
    mustHaves: {
      text: string;
      type: 'years' | 'degree' | 'cert' | 'clearance' | 'citizenship' | 'other';
      yearsMin?: number;
      yearsMax?: number | null;
      degreeType?: string;
    }[];
    shouldHaves: {
      text: string;
      type: 'years' | 'degree' | 'cert' | 'clearance' | 'citizenship' | 'other';
      yearsMin?: number;
      yearsMax?: number | null;
      degreeType?: string;
    }[];
    raw: string[];
  };

  // Results (if completed) - using MutationResponse from mutation.service
  mutationResult?: MutationResponse;

  // Metadata
  strategy: 'standard' | 'cv' | 'force';
}

const StructuredRequirementSchema = z.object({
  text: z.string(),
  type: z.enum(['years', 'degree', 'cert', 'clearance', 'citizenship', 'other']),
  yearsMin: z.number().optional(),
  yearsMax: z.number().nullable().optional(),
  degreeType: z.string().optional(),
});

// =============================================================================
// ENRICHMENT SESSION (Resume Wizard Gap Qualification)
// =============================================================================

export interface EnrichmentGap {
  id: string;
  requirementText: string;
  category: 'skill' | 'experience' | 'certification' | 'education' | 'tool' | 'other';
  status: 'unverified' | 'confirmed_met' | 'confirmed_missing' | 'user_enriched';
  userAnswer?: string;
  enrichmentTarget?: {
    type: 'experience_bullet' | 'skill' | 'certification' | 'summary' | 'project';
    experienceId?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

export const EnrichmentGapSchema = z.object({
  id: z.string(),
  requirementText: z.string(),
  category: z.enum(['skill', 'experience', 'certification', 'education', 'tool', 'other']),
  status: z.enum(['unverified', 'confirmed_met', 'confirmed_missing', 'user_enriched']),
  userAnswer: z.string().optional(),
  enrichmentTarget: z
    .object({
      type: z.enum(['experience_bullet', 'skill', 'certification', 'summary', 'project']),
      experienceId: z.string().optional(),
    })
    .optional(),
  createdAt: zDate,
  updatedAt: zDate,
});

export interface EnrichmentSession {
  id: string;
  gaps: EnrichmentGap[];
  strategy: 'standard' | 'cv' | 'force';
  createdAt: Date;
  updatedAt: Date;
}

export const EnrichmentSessionSchema = z.object({
  id: z.string(),
  gaps: z.array(EnrichmentGapSchema),
  strategy: z.enum(['standard', 'cv', 'force']),
  createdAt: zDate,
  updatedAt: zDate,
});

export const WizardSessionSchema = z.object({
  id: z.string(),
  createdAt: zDate,
  updatedAt: zDate,
  jobDescription: z.string(),
  jobUrl: z.string().optional(),
  targetRole: z.string().optional(),
  targetCompany: z.string().optional(),
  currentWizardStep: z.enum(['input', 'analyzing', 'qualifying', 'results', 'complete']),
  enrichmentSession: EnrichmentSessionSchema.optional(),
  extractedKeywords: z
    .object({
      skills: z.array(z.string()),
      knowledge: z.array(z.string()),
      tools: z.array(z.string()),
      requirements: z.array(z.string()),
      mustHaves: z.array(StructuredRequirementSchema),
      shouldHaves: z.array(StructuredRequirementSchema),
      raw: z.array(z.string()),
    })
    .optional(),
  mutationResult: z.any().optional(),
  strategy: z.enum(['standard', 'cv', 'force']),
});

export function createEmptyEnrichmentSession(): EnrichmentSession {
  return {
    id: crypto.randomUUID(),
    gaps: [],
    strategy: 'standard',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export function createEmptyWizardSession(): WizardSession {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date(),
    updatedAt: new Date(),
    jobDescription: '',
    currentWizardStep: 'input',
    strategy: 'standard',
  };
}

export function isWizardSessionExpired(session: WizardSession): boolean {
  const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
  return Date.now() - session.updatedAt.getTime() > SESSION_TTL_MS;
}

export function createEmptyWizardState(): WizardState {
  return {
    currentStep: 'upload',
    completedSteps: [],
    hasUploadedResume: false,
    hasManualEntry: false,
  };
}

/**
 * Migrate old string[] certifications to structured Certification[].
 * Run this when loading data from legacy storage (pre-structured certifications).
 */
export function migrateCertifications(certifications: unknown): Certification[] {
  if (!Array.isArray(certifications)) return [];
  if (certifications.length === 0) return [];
  // Already migrated — first item has an id field
  if (
    typeof certifications[0] === 'object' &&
    certifications[0] !== null &&
    'id' in certifications[0]
  ) {
    return certifications as Certification[];
  }
  // Legacy string[] — convert to Certification objects
  return (certifications as string[]).map((name) => ({
    id: crypto.randomUUID(),
    name,
  }));
}

// Re-export common types used by prepare
export type { WorkExperience, Education, QuantifiableMetric, Project };

// =============================================================================
// JOB TARGET (Arsenal) — Phase 2: ATS Weapon
// =============================================================================

export interface JobTarget {
  id: string;
  name: string;
  source: 'pipeline' | 'manual';
  pipelineApplicationId?: string;
  jobDescription?: string;
  jobTitle?: string;
  companyName?: string;
  sourceUrl?: string;

  extractedKeywords: {
    skills: string[];
    knowledge: string[];
    tools: string[];
    requirements: string[];
  };

  variantIds: string[];
  comparisonSessionId?: string;

  createdAt: Date;
  updatedAt: Date;
}

export const JobTargetSchema = z.object({
  id: z.string(),
  name: z.string(),
  source: z.enum(['pipeline', 'manual']),
  pipelineApplicationId: z.string().optional(),
  jobDescription: z.string().optional(),
  jobTitle: z.string().optional(),
  companyName: z.string().optional(),
  sourceUrl: z.string().optional(),
  extractedKeywords: z.object({
    skills: z.array(z.string()),
    knowledge: z.array(z.string()),
    tools: z.array(z.string()),
    requirements: z.array(z.string()),
  }),
  variantIds: z.array(z.string()),
  comparisonSessionId: z.string().optional(),
  createdAt: zDate,
  updatedAt: zDate,
});

// =============================================================================
// COMPARISON SESSION (Arsenal)
// =============================================================================

export interface ComparisonSession {
  id: string;
  jobTargetId: string;
  masterResumeId: string;
  candidates: ComparisonCandidate[];
  winnerVariantId?: string;
  createdAt: Date;
}

export interface ComparisonCandidate {
  variantId: string;
  strategyId: string;
  strategyName: string;
  scores: {
    overall: number;
    skills: number;
    knowledge: number;
    tools: number;
    keywordCoverage: number;
    keywordDensity: number;
    humanReadability: number;
  };
  diffSummary: {
    summaryChanged: boolean;
    bulletsChangedCount: number;
    skillsAddedCount: number;
    skillsReordered: boolean;
  };
}

export const ComparisonSessionSchema = z.object({
  id: z.string(),
  jobTargetId: z.string(),
  masterResumeId: z.string(),
  candidates: z.array(
    z.object({
      variantId: z.string(),
      strategyId: z.string(),
      strategyName: z.string(),
      scores: z.object({
        overall: z.number(),
        skills: z.number(),
        knowledge: z.number(),
        tools: z.number(),
        keywordCoverage: z.number(),
        keywordDensity: z.number(),
        humanReadability: z.number(),
      }),
      diffSummary: z.object({
        summaryChanged: z.boolean(),
        bulletsChangedCount: z.number(),
        skillsAddedCount: z.number(),
        skillsReordered: z.boolean(),
      }),
    })
  ),
  winnerVariantId: z.string().optional(),
  createdAt: zDate,
});

// =============================================================================
// HELPERS — Job Target
// =============================================================================

export function createEmptyJobTarget(
  name: string,
  source: 'pipeline' | 'manual' = 'manual'
): JobTarget {
  return {
    id: crypto.randomUUID(),
    name,
    source,
    extractedKeywords: { skills: [], knowledge: [], tools: [], requirements: [] },
    variantIds: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}
