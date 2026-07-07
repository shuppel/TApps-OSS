/**
 * Your Tempo - Zod Validation Schemas
 *
 * Validation schemas for all Your Tempo data structures.
 * Used for storage validation and API input validation.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';

// ============================================================================
// CORE SCHEMAS
// ============================================================================

/** Rating scale validation (1-10) */
export const RatingScaleSchema = z.number().int().min(1).max(10);

/** Sentiment level enum */
export const SentimentLevelSchema = z.enum([
  'very_negative',
  'negative',
  'neutral',
  'positive',
  'very_positive',
]);

/** Journal section type enum */
export const JournalSectionTypeSchema = z.enum([
  'learnings',
  'painPoints',
  'wins',
  'blockers',
  'gratitude',
  'nextSteps',
  'freeform',
]);

/** Ledger object type enum */
export const LedgerObjectTypeSchema = z.enum(['person', 'organization', 'thing', 'event', 'place']);

/** Tag type enum - uses ledger.schema.ts as the source of truth */
import { TagTypeSchema } from './ledger.schema';
export { TagTypeSchema };

/** Report type enum */
export const ReportTypeSchema = z.enum(['weekly', 'monthly', 'quarterly', 'custom']);

/** Report status enum */
export const ReportStatusSchema = z.enum(['pending', 'generating', 'completed', 'failed']);

/** Date string validation (YYYY-MM-DD format) */
export const DateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, {
  message: 'Date must be in YYYY-MM-DD format',
});

/** ISO timestamp validation */
export const ISOTimestampSchema = z.string().refine(
  (val) => {
    const date = new Date(val);
    return !isNaN(date.getTime());
  },
  { message: 'Invalid ISO timestamp' }
);

// ============================================================================
// JOURNAL SECTION SCHEMAS
// ============================================================================

/** Journal section schema */
export const JournalSectionSchema = z.object({
  type: JournalSectionTypeSchema,
  content: z.string(),
  voiceTranscribed: z.boolean().optional(),
  lastUpdated: ISOTimestampSchema,
});

// ============================================================================
// EXTRACTED DATA SCHEMAS
// ============================================================================

/** Extracted mention schema */
export const ExtractedMentionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: LedgerObjectTypeSchema,
});

/** Extracted tag schema */
export const ExtractedTagSchema = z.object({
  name: z.string().min(1),
  type: TagTypeSchema,
  count: z.number().int().min(1),
});

/** Sentiment analysis schema */
export const SentimentAnalysisSchema = z.object({
  overall: SentimentLevelSchema,
  score: z.number().min(-1).max(1),
  keywords: z.array(z.string()),
  analyzedAt: ISOTimestampSchema,
  method: z.enum(['keyword', 'ai']),
});

/** Extracted data container schema */
export const ExtractedDataSchema = z.object({
  tags: z.array(ExtractedTagSchema),
  mentions: z.array(ExtractedMentionSchema),
  sentiment: SentimentAnalysisSchema.optional(),
});

// ============================================================================
// SESSION METRICS SCHEMA
// ============================================================================

/** Session metrics snapshot schema */
export const SessionMetricsSnapshotSchema = z.object({
  totalFocusTime: z.number().min(0),
  totalBreakTime: z.number().min(0),
  completedTasks: z.number().int().min(0),
  totalTasks: z.number().int().min(0),
  completedStoryBlocks: z.number().int().min(0),
  totalStoryBlocks: z.number().int().min(0),
});

// ============================================================================
// VOICE USAGE SCHEMA
// ============================================================================

/** Voice usage metadata schema */
export const VoiceUsageSchema = z.object({
  usedVoice: z.boolean(),
  totalDuration: z.number().min(0),
  sectionsTranscribed: z.array(JournalSectionTypeSchema),
});

// ============================================================================
// SESSION DEBRIEF SCHEMAS
// ============================================================================

/** Session ratings schema */
export const SessionRatingsSchema = z.object({
  productivity: RatingScaleSchema,
  focus: RatingScaleSchema,
  energy: RatingScaleSchema,
  stress: RatingScaleSchema,
  satisfaction: RatingScaleSchema,
});

/** Complete session debrief schema */
export const SessionDebriefSchema = z.object({
  id: z.string().uuid(),
  sessionDate: DateStringSchema,
  ratings: SessionRatingsSchema,
  sessionMetrics: SessionMetricsSnapshotSchema.optional(),
  journal: z.array(JournalSectionSchema),
  enabledSections: z.array(JournalSectionTypeSchema),
  extracted: ExtractedDataSchema,
  voiceUsage: VoiceUsageSchema.optional(),
  createdAt: ISOTimestampSchema,
  lastUpdated: ISOTimestampSchema,
  schemaVersion: z.number().int().min(1),
});

/** Input schema for creating/updating a debrief (less strict) */
export const SessionDebriefInputSchema = z.object({
  sessionDate: DateStringSchema,
  ratings: SessionRatingsSchema,
  sessionMetrics: SessionMetricsSnapshotSchema.optional(),
  journal: z.array(
    z.object({
      type: JournalSectionTypeSchema,
      content: z.string(),
      voiceTranscribed: z.boolean().optional(),
    })
  ),
  enabledSections: z.array(JournalSectionTypeSchema).optional(),
});

// ============================================================================
// ACCOMPLISHMENT SCHEMAS
// ============================================================================

/** Task snapshot schema */
export const TaskSnapshotSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  duration: z.number().min(0),
  completedAt: ISOTimestampSchema,
  sessionDate: DateStringSchema,
  storyBlockTitle: z.string(),
  tags: z.array(z.string()).optional(),
  isFrog: z.boolean(),
});

/** Debrief snapshot schema */
export const DebriefSnapshotSchema = z.object({
  sessionDate: DateStringSchema,
  ratings: SessionRatingsSchema,
  winsExcerpt: z.string().optional(),
  learningsExcerpt: z.string().optional(),
  topTags: z.array(z.string()),
});

/** Accomplishment schema */
export const AccomplishmentSchema = z.object({
  id: z.string().uuid(),
  periodStart: DateStringSchema,
  periodEnd: DateStringSchema,
  periodType: ReportTypeSchema,
  completedTasks: z.array(TaskSnapshotSchema),
  totalTaskCount: z.number().int().min(0),
  totalFocusMinutes: z.number().min(0),
  debriefSnapshots: z.array(DebriefSnapshotSchema),
  topTags: z.array(
    z.object({
      tag: z.string(),
      count: z.number().int().min(1),
    })
  ),
  topMentions: z.array(
    z.object({
      name: z.string(),
      type: LedgerObjectTypeSchema,
      count: z.number().int().min(1),
    })
  ),
  averageRatings: SessionRatingsSchema,
  exportedAt: ISOTimestampSchema.optional(),
  exportFormat: z.enum(['text', 'markdown', 'json']).optional(),
  createdAt: ISOTimestampSchema,
  lastUpdated: ISOTimestampSchema,
});

// ============================================================================
// REPORT SCHEMAS
// ============================================================================

/** Report section type enum */
export const ReportSectionTypeSchema = z.enum([
  'summary',
  'accomplishments',
  'learnings',
  'mood',
  'productivity',
  'recommendations',
]);

/** Report section schema */
export const ReportSectionSchema = z.object({
  title: z.string().min(1),
  content: z.string(),
  type: ReportSectionTypeSchema,
});

/** Generated report schema */
export const GeneratedReportSchema = z.object({
  id: z.string().uuid(),
  type: ReportTypeSchema,
  periodStart: DateStringSchema,
  periodEnd: DateStringSchema,
  status: ReportStatusSchema,
  generatedAt: ISOTimestampSchema.optional(),
  title: z.string().min(1),
  summary: z.string(),
  sections: z.array(ReportSectionSchema),
  sessionCount: z.number().int().min(0),
  debriefCount: z.number().int().min(0),
  taskCount: z.number().int().min(0),
  aiEnhanced: z.boolean(),
  aiModel: z.string().optional(),
  notificationSent: z.boolean().optional(),
  emailSent: z.boolean().optional(),
  createdAt: ISOTimestampSchema,
});

// ============================================================================
// PREFERENCES SCHEMA
// ============================================================================

/** User preferences schema */
export const YourTempoPreferencesSchema = z.object({
  enabledJournalSections: z.array(JournalSectionTypeSchema),
  defaultReportType: ReportTypeSchema,
  notificationsEnabled: z.boolean(),
  emailReportsEnabled: z.boolean(),
});

// ============================================================================
// ROOT STORAGE SCHEMA
// ============================================================================

/** Complete Your Tempo storage schema */
export const YourTempoStorageSchema = z.object({
  debriefs: z.array(SessionDebriefSchema),
  accomplishments: z.array(AccomplishmentSchema),
  reports: z.array(GeneratedReportSchema),
  preferences: YourTempoPreferencesSchema,
  schemaVersion: z.number().int().min(1),
  lastMigrated: ISOTimestampSchema.optional(),
});

// ============================================================================
// TYPE EXPORTS
// ============================================================================

export type SessionDebriefInput = z.infer<typeof SessionDebriefInputSchema>;
export type SessionDebriefValidated = z.infer<typeof SessionDebriefSchema>;
export type YourTempoStorageValidated = z.infer<typeof YourTempoStorageSchema>;
export type SessionRatingsInput = z.infer<typeof SessionRatingsSchema>;
export type JournalSectionInput = z.infer<typeof JournalSectionSchema>;

// ============================================================================
// LEGACY MIGRATION SCHEMA
// ============================================================================

/** Legacy debrief format schema (for migration) */
export const LegacySessionDebriefSchema = z.object({
  sessionDate: z.string(),
  productivity: z.number().optional(),
  stress: z.number().optional(),
  satisfaction: z.number().optional(),
  energy: z.number().optional(),
  focus: z.number().optional(),
  metrics: z
    .object({
      totalFocusTime: z.number().optional(),
      totalBreakTime: z.number().optional(),
      totalSessionTime: z.number().optional(),
      averageBreakDuration: z.number().optional(),
      breakCount: z.number().optional(),
      completedTasks: z.number().optional(),
      totalTasks: z.number().optional(),
      averageTaskCompletionTime: z.number().optional(),
      focusConsistency: z.number().optional(),
      taskCompletionRate: z.number().optional(),
      totalActualTime: z.number().optional(),
      totalEstimatedTime: z.number().optional(),
    })
    .optional(),
  lastUpdated: z.string().optional(),
});

export type LegacySessionDebriefValidated = z.infer<typeof LegacySessionDebriefSchema>;
