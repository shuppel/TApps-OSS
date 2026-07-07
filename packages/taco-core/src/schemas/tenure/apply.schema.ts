/**
 * Tenure Apply Schema - Agentic Job Application System
 *
 * Portal scanning, 6-block evaluation, batch processing, and credit tracking.
 *
 * @module schemas/tenure/apply
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { zDate } from './common.schema';

// =============================================================================
// PORTAL SCANNER TYPES
// =============================================================================

export type ScanSource = 'playwright_direct' | 'greenhouse_api' | 'websearch_broad';
export type ScanStatus = 'pending' | 'scanning' | 'completed' | 'failed' | 'partial';
export type PortalType = 'greenhouse' | 'lever' | 'workday' | 'ashby' | 'custom' | 'unknown';

export interface ScanTarget {
  id: string;
  portalUrl?: string;
  companyName: string;
  portalType: PortalType;
  lastScannedAt?: Date;
  scanFrequency?: 'daily' | 'weekly' | 'manual';
  isActive: boolean;
  createdAt: Date;
}

export const ScanTargetSchema = z.object({
  id: z.string(),
  portalUrl: z.string().url().optional(),
  companyName: z.string(),
  portalType: z.enum(['greenhouse', 'lever', 'workday', 'ashby', 'custom', 'unknown']),
  lastScannedAt: zDate.optional(),
  scanFrequency: z.enum(['daily', 'weekly', 'manual']).optional(),
  isActive: z.boolean(),
  createdAt: zDate,
});

export interface DiscoveredJob {
  id: string;
  scanId: string;
  source: ScanSource;
  externalId?: string;

  // Job details
  title: string;
  company: string;
  location?: string;
  locationType?: 'remote' | 'hybrid' | 'onsite';
  department?: string;
  jobUrl: string;
  jobDescriptionText?: string;
  postedAt?: Date;
  closingDate?: Date;

  // Metadata
  discoveredAt: Date;
  dedupeKey: string;

  // Processing state
  evaluated: boolean;
  evaluationId?: string;
  addedToPipeline: boolean;
  pipelineApplicationId?: string;

  // User layer
  userNotes?: string;
  userRating?: number;
  userTags?: string[];
  isBookmarked?: boolean;
  isDismissed?: boolean;
}

export const DiscoveredJobSchema = z.object({
  id: z.string(),
  scanId: z.string(),
  source: z.enum(['playwright_direct', 'greenhouse_api', 'websearch_broad']),
  externalId: z.string().optional(),
  title: z.string(),
  company: z.string(),
  location: z.string().optional(),
  locationType: z.enum(['remote', 'hybrid', 'onsite']).optional(),
  department: z.string().optional(),
  jobUrl: z.string().url(),
  jobDescriptionText: z.string().optional(),
  postedAt: zDate.optional(),
  closingDate: zDate.optional(),
  discoveredAt: zDate,
  dedupeKey: z.string(),
  evaluated: z.boolean(),
  evaluationId: z.string().optional(),
  addedToPipeline: z.boolean(),
  pipelineApplicationId: z.string().optional(),
  userNotes: z.string().optional(),
  userRating: z.number().min(0).max(5).optional(),
  userTags: z.array(z.string()).optional(),
  isBookmarked: z.boolean().optional(),
  isDismissed: z.boolean().optional(),
});

export interface ScanSession {
  id: string;
  targetId: string;

  // Execution
  status: ScanStatus;
  sources: ScanSource[];
  currentSource?: ScanSource;
  startedAt: Date;
  completedAt?: Date;

  // Results
  totalDiscovered: number;
  newJobs: number;
  duplicatesSkipped: number;
  errors: { source: ScanSource; message: string }[];

  // Deduplication
  dedupeAgainstHistory: boolean;
}

export const ScanSessionSchema = z.object({
  id: z.string(),
  targetId: z.string(),
  status: z.enum(['pending', 'scanning', 'completed', 'failed', 'partial']),
  sources: z.array(z.enum(['playwright_direct', 'greenhouse_api', 'websearch_broad'])),
  currentSource: z.enum(['playwright_direct', 'greenhouse_api', 'websearch_broad']).optional(),
  startedAt: zDate,
  completedAt: zDate.optional(),
  totalDiscovered: z.number().int().min(0),
  newJobs: z.number().int().min(0),
  duplicatesSkipped: z.number().int().min(0),
  errors: z.array(
    z.object({
      source: z.enum(['playwright_direct', 'greenhouse_api', 'websearch_broad']),
      message: z.string(),
    })
  ),
  dedupeAgainstHistory: z.boolean(),
});

export interface ScanHistory {
  scannedJobKeys: Set<string>;
  lastUpdated: Date;
}

export const ScanHistorySchema = z.object({
  scannedJobKeys: z.set(z.string()),
  lastUpdated: zDate,
});

// =============================================================================
// 6-BLOCK EVALUATION
// =============================================================================

export type EvaluationBlock = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export interface RoleSummaryBlock {
  block: 'A';
  title: string;
  company: string;
  levelEstimate: string;
  teamSize?: string;
  keyResponsibilities: string[];
  redFlags: string[];
  greenFlags: string[];
}

export const RoleSummaryBlockSchema = z.object({
  block: z.literal('A'),
  title: z.string(),
  company: z.string(),
  levelEstimate: z.string(),
  teamSize: z.string().optional(),
  keyResponsibilities: z.array(z.string()),
  redFlags: z.array(z.string()),
  greenFlags: z.array(z.string()),
});

export interface CVMatchBlock {
  block: 'B';
  overallScore: number;

  strongMatches: {
    requirement: string;
    resumeLine: string;
    lineNumber: number;
    confidence: number;
  }[];

  gaps: {
    requirement: string;
    severity: 'critical' | 'important' | 'minor';
    mitigationStrategy?: string;
  }[];

  transferableSkills: string[];
}

export const CVMatchBlockSchema = z.object({
  block: z.literal('B'),
  overallScore: z.number().min(0).max(100),
  strongMatches: z.array(
    z.object({
      requirement: z.string(),
      resumeLine: z.string(),
      lineNumber: z.number().int(),
      confidence: z.number().min(0).max(1),
    })
  ),
  gaps: z.array(
    z.object({
      requirement: z.string(),
      severity: z.enum(['critical', 'important', 'minor']),
      mitigationStrategy: z.string().optional(),
    })
  ),
  transferableSkills: z.array(z.string()),
});

export interface LevelStrategyBlock {
  block: 'C';
  targetLevel: string;
  currentLevelEstimate: string;
  levelJustification: string;
  negotiationLevers: string[];
  levelingAdvice: string;
  titleVariants: string[];
}

export const LevelStrategyBlockSchema = z.object({
  block: z.literal('C'),
  targetLevel: z.string(),
  currentLevelEstimate: z.string(),
  levelJustification: z.string(),
  negotiationLevers: z.array(z.string()),
  levelingAdvice: z.string(),
  titleVariants: z.array(z.string()),
});

export interface CompResearchBlock {
  block: 'D';
  baseSalaryRange: { low: number; mid: number; high: number };
  totalCompRange: { low: number; mid: number; high: number };
  currency: string;
  sources: { name: string; dataPoint: string }[];
  marketPosition: 'below' | 'at' | 'above';
  negotiationRange: { floor: number; target: number; stretch: number };
  equityNotes?: string;
  benefitsHighlights?: string[];
}

export const CompResearchBlockSchema = z.object({
  block: z.literal('D'),
  baseSalaryRange: z.object({
    low: z.number(),
    mid: z.number(),
    high: z.number(),
  }),
  totalCompRange: z.object({
    low: z.number(),
    mid: z.number(),
    high: z.number(),
  }),
  currency: z.string(),
  sources: z.array(
    z.object({
      name: z.string(),
      dataPoint: z.string(),
    })
  ),
  marketPosition: z.enum(['below', 'at', 'above']),
  negotiationRange: z.object({
    floor: z.number(),
    target: z.number(),
    stretch: z.number(),
  }),
  equityNotes: z.string().optional(),
  benefitsHighlights: z.array(z.string()).optional(),
});

export interface PersonalizationBlock {
  block: 'E';
  companyIntel: {
    recentNews: string[];
    techStack?: string[];
    culture?: string;
    growthStage?: string;
  };
  tailoringRecommendations: {
    summaryHook: string;
    keywordsToEmphasize: string[];
    experiencesToHighlight: string[];
    toneSuggestion: string;
  };
  connectionOpportunities: {
    linkedInSearch: string;
    potentialReferrers: string[];
  };
}

export const PersonalizationBlockSchema = z.object({
  block: z.literal('E'),
  companyIntel: z.object({
    recentNews: z.array(z.string()),
    techStack: z.array(z.string()).optional(),
    culture: z.string().optional(),
    growthStage: z.string().optional(),
  }),
  tailoringRecommendations: z.object({
    summaryHook: z.string(),
    keywordsToEmphasize: z.array(z.string()),
    experiencesToHighlight: z.array(z.string()),
    toneSuggestion: z.string(),
  }),
  connectionOpportunities: z.object({
    linkedInSearch: z.string(),
    potentialReferrers: z.array(z.string()),
  }),
});

export interface InterviewPrepBlock {
  block: 'F';
  starStories: {
    situation: string;
    task: string;
    action: string;
    result: string;
    relevantTo: string[];
  }[];
  reflectionPrompts: string[];
  likelyQuestions: {
    question: string;
    category: 'behavioral' | 'technical' | 'situational' | 'values';
    suggestedApproach: string;
  }[];
  questionsToAsk: string[];
}

export const InterviewPrepBlockSchema = z.object({
  block: z.literal('F'),
  starStories: z.array(
    z.object({
      situation: z.string(),
      task: z.string(),
      action: z.string(),
      result: z.string(),
      relevantTo: z.array(z.string()),
    })
  ),
  reflectionPrompts: z.array(z.string()),
  likelyQuestions: z.array(
    z.object({
      question: z.string(),
      category: z.enum(['behavioral', 'technical', 'situational', 'values']),
      suggestedApproach: z.string(),
    })
  ),
  questionsToAsk: z.array(z.string()),
});

export interface JobEvaluation {
  id: string;
  jobId: string;
  createdAt: Date;
  updatedAt: Date;

  // Source data
  jobTitle: string;
  company: string;
  jobDescriptionText: string;

  // Blocks
  roleSummary: RoleSummaryBlock;
  cvMatch: CVMatchBlock;
  levelStrategy: LevelStrategyBlock;
  compResearch: CompResearchBlock;
  personalization: PersonalizationBlock;
  interviewPrep: InterviewPrepBlock;

  // Overall assessment
  fitScore: number;
  recommendation: 'strong_apply' | 'apply' | 'consider' | 'skip';
  aiConfidence: number;
  tokensUsed: number;

  // User layer (preserved on regeneration)
  userNotes?: string;
  userSTARAdditions?: InterviewPrepBlock['starStories'];
}

export const JobEvaluationSchema = z.object({
  id: z.string(),
  jobId: z.string(),
  createdAt: zDate,
  updatedAt: zDate,
  jobTitle: z.string(),
  company: z.string(),
  jobDescriptionText: z.string(),
  roleSummary: RoleSummaryBlockSchema,
  cvMatch: CVMatchBlockSchema,
  levelStrategy: LevelStrategyBlockSchema,
  compResearch: CompResearchBlockSchema,
  personalization: PersonalizationBlockSchema,
  interviewPrep: InterviewPrepBlockSchema,
  fitScore: z.number().min(0).max(100),
  recommendation: z.enum(['strong_apply', 'apply', 'consider', 'skip']),
  aiConfidence: z.number().min(0).max(1),
  tokensUsed: z.number().int().min(0),
  userNotes: z.string().optional(),
  userSTARAdditions: z.array(InterviewPrepBlockSchema.shape.starStories.element).optional(),
});

// =============================================================================
// BATCH PROCESSING
// =============================================================================

export type BatchStatus = 'queued' | 'processing' | 'completed' | 'paused' | 'failed';
export type BatchItemStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'skipped';

export interface BatchItem {
  id: string;
  status: BatchItemStatus;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: string;
  startedAt?: Date;
  completedAt?: Date;
}

export const BatchItemSchema = z.object({
  id: z.string(),
  status: z.enum(['pending', 'processing', 'completed', 'failed', 'skipped']),
  input: z.record(z.unknown()),
  output: z.record(z.unknown()).optional(),
  error: z.string().optional(),
  startedAt: zDate.optional(),
  completedAt: zDate.optional(),
});

export interface BatchJob {
  id: string;
  type: 'scan' | 'evaluate' | 'generate_resume' | 'generate_cover_letter';

  // Configuration
  config: {
    targetIds?: string[];
    jobIds?: string[];
    archetype?: string;
  };

  // State
  status: BatchStatus;
  progress: number;

  // Items
  items: BatchItem[];

  // Timing
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  estimatedTimeRemaining?: number;

  // Credits
  creditsReserved: number;
  creditsUsed: number;

  // Resumability
  checkpoint?: {
    lastProcessedIndex: number;
    state: Record<string, unknown>;
  };
}

export const BatchJobSchema = z.object({
  id: z.string(),
  type: z.enum(['scan', 'evaluate', 'generate_resume', 'generate_cover_letter']),
  config: z.object({
    targetIds: z.array(z.string()).optional(),
    jobIds: z.array(z.string()).optional(),
    archetype: z.string().optional(),
  }),
  status: z.enum(['queued', 'processing', 'completed', 'paused', 'failed']),
  progress: z.number().min(0).max(100),
  items: z.array(BatchItemSchema),
  createdAt: zDate,
  startedAt: zDate.optional(),
  completedAt: zDate.optional(),
  estimatedTimeRemaining: z.number().optional(),
  creditsReserved: z.number(),
  creditsUsed: z.number(),
  checkpoint: z
    .object({
      lastProcessedIndex: z.number().int().min(0),
      state: z.record(z.unknown()),
    })
    .optional(),
});

// =============================================================================
// CREDIT/TOKEN SYSTEM
// =============================================================================

export type CreditTier = 'free' | 'starter' | 'pro' | 'enterprise';

export interface CreditBalance {
  tier: CreditTier;

  // Monthly credits
  monthlyAllocation: number;
  monthlyUsed: number;
  monthlyResetDate: Date;

  // Bonus/purchased credits (never expire)
  bonusCredits: number;

  // Usage tracking
  usageHistory: CreditUsageEntry[];
}

export const CreditBalanceSchema = z.object({
  tier: z.enum(['free', 'starter', 'pro', 'enterprise']),
  monthlyAllocation: z.number().int().min(0),
  monthlyUsed: z.number().int().min(0),
  monthlyResetDate: zDate,
  bonusCredits: z.number().int().min(0),
  usageHistory: z.array(z.lazy(() => CreditUsageEntrySchema)),
});

export interface CreditUsageEntry {
  id: string;
  timestamp: Date;
  operation: 'scan' | 'evaluate' | 'quick_evaluate' | 'resume_gen' | 'cover_letter' | 'ats_pdf';
  creditsUsed: number;
  relatedId?: string;
  description: string;
}

export const CreditUsageEntrySchema = z.object({
  id: z.string(),
  timestamp: zDate,
  operation: z.enum([
    'scan',
    'evaluate',
    'quick_evaluate',
    'resume_gen',
    'cover_letter',
    'ats_pdf',
  ]),
  creditsUsed: z.number(),
  relatedId: z.string().optional(),
  description: z.string(),
});

// Credit costs — Simplified pricing model
// Search is FREE. Only applications and add-ons cost tokens.
export const CREDIT_COSTS = {
  // Applications: 1 token per job application
  // Includes: browser automation + ATS PDF + form fill
  application: 1,

  // Optional add-ons
  cover_letter_addon: 0.5, // Additional cover letter generation per job

  // Legacy operations (deprecated but kept for backward compatibility)
  portal_scan: 0, // Now FREE (search is free)
  job_evaluation: 0, // Now FREE (included in search)
  quick_evaluation: 0, // Now FREE (included in search)
  resume_mutation: 0.5, // Alias for cover_letter_addon
  cover_letter: 0.5, // Alias for cover_letter_addon
  ats_pdf: 0, // Now FREE (included in application)

  // Batch operations
  batch_discount: 1, // No discount (multiplier = 1.0, i.e., no change)

  // Promotions
  free_every_n: 10, // Every 10th application is free
} as const;

// Tier limits and features
// Monthly token allocations per tier:
//   free       → search only (no applications)
//   starter    → not used (legacy, maps to tenure_extras base)
//   pro        → tenure_extras: 100 tokens/month = ~100 applications
//   enterprise → taco_club: 200 tokens/month (2× pro) = ~200 applications
//
// Note: TaCo Club is NOT unlimited — it gives 2× pro allocation (200/month).
// Every 10th application is free, so actual applications = tokens × 1.11
export const TIER_LIMITS = {
  free: {
    monthly: 0,
    features: ['search'], // Can search but not apply
  },
  starter: {
    monthly: 50,
    features: ['search', 'apply'],
  },
  pro: {
    // tenure_extras subscribers
    monthly: 100,
    features: ['search', 'apply', 'cover_letter_addon'],
  },
  enterprise: {
    // taco_club members — 2× pro
    monthly: 200,
    features: ['search', 'apply', 'cover_letter_addon'],
  },
} as const;

// =============================================================================
// ARCHETYPES (for ATS-optimized framing)
// =============================================================================

export type ResumeArchetype =
  | 'ai_platform'
  | 'agentic_workflows'
  | 'technical_pm'
  | 'solutions_architect'
  | 'fde'
  | 'transformation_lead';

export interface ArchetypeProfile {
  id: ResumeArchetype;
  name: string;
  description: string;

  // Framing guidance
  toneKeywords: string[];
  emphasizeVerbs: string[];
  structurePreference: 'achievement' | 'responsibility' | 'hybrid';
  summaryTemplate: string;

  // Keyword priorities
  mustInclude: string[];
  shouldInclude: string[];
  avoidTerms: string[];

  // Target roles
  typicalTitles: string[];
  industryFocus: string[];
}

export const ArchetypeProfileSchema = z.object({
  id: z.enum([
    'ai_platform',
    'agentic_workflows',
    'technical_pm',
    'solutions_architect',
    'fde',
    'transformation_lead',
  ]),
  name: z.string(),
  description: z.string(),
  toneKeywords: z.array(z.string()),
  emphasizeVerbs: z.array(z.string()),
  structurePreference: z.enum(['achievement', 'responsibility', 'hybrid']),
  summaryTemplate: z.string(),
  mustInclude: z.array(z.string()),
  shouldInclude: z.array(z.string()),
  avoidTerms: z.array(z.string()),
  typicalTitles: z.array(z.string()),
  industryFocus: z.array(z.string()),
});

// =============================================================================
// HELPERS
// =============================================================================

export function generateDedupeKey(job: Partial<DiscoveredJob>): string {
  const normalized = `${job.company?.toLowerCase()}_${job.title?.toLowerCase()}_${job.location?.toLowerCase() || 'none'}`;
  return normalized.replace(/[^a-z0-9_]/g, '');
}

export function createEmptyScanHistory(): ScanHistory {
  return {
    scannedJobKeys: new Set(),
    lastUpdated: new Date(),
  };
}

export function createEmptyCreditBalance(tier: CreditTier = 'free'): CreditBalance {
  const allocation = TIER_LIMITS[tier].monthly;
  const now = new Date();
  const resetDate = new Date(now);
  resetDate.setMonth(resetDate.getMonth() + 1);
  resetDate.setDate(1);

  return {
    tier,
    monthlyAllocation: allocation,
    monthlyUsed: 0,
    monthlyResetDate: resetDate,
    bonusCredits: 0,
    usageHistory: [],
  };
}

export function calculateAvailableCredits(balance: CreditBalance): number {
  const monthlyRemaining = balance.monthlyAllocation - balance.monthlyUsed;
  return monthlyRemaining + balance.bonusCredits;
}

export function hasFeatureAccess(tier: CreditTier, feature: string): boolean {
  const tierFeatures = TIER_LIMITS[tier].features as readonly string[];
  return tierFeatures.includes('*') || tierFeatures.includes(feature);
}
