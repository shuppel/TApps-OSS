/**
 * Your Tempo - Type Definitions
 *
 * Comprehensive data models for the "Your Tempo" productivity insights hub.
 * Includes debriefs, accomplishments, learnings, sentiments, and reports.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// ============================================================================
// CORE TYPES
// ============================================================================

/**
 * Rating scale used across all sentiment metrics (1-10)
 * Note: Using number instead of literal union for Zod compatibility.
 * Validation is handled by RatingScaleSchema (z.number().int().min(1).max(10))
 */
export type RatingScale = number;

/** Sentiment classification for mood analysis */
export type SentimentLevel =
  | 'very_negative'
  | 'negative'
  | 'neutral'
  | 'positive'
  | 'very_positive';

/** Journal section types - customizable per user */
export type JournalSectionType =
  | 'learnings' // What did you learn?
  | 'painPoints' // What was difficult?
  | 'wins' // What went well?
  | 'blockers' // What blocked you?
  | 'gratitude' // What are you grateful for?
  | 'nextSteps' // What's next?
  | 'freeform'; // General thoughts

/** Object types from Ledger (for aggregation) */
export type LedgerObjectType = 'person' | 'organization' | 'thing' | 'event' | 'place';

/** Tag types for categorization - uses ledger.schema.ts as the source of truth */
import type { TagType } from '@shared/core';
export type { TagType };

/** Report types for periodic summaries */
export type ReportType = 'weekly' | 'monthly' | 'quarterly' | 'custom';

/** Report generation status */
export type ReportStatus = 'pending' | 'generating' | 'completed' | 'failed';

// ============================================================================
// JOURNAL SECTION
// ============================================================================

/**
 * Individual journal section within a debrief
 */
export interface JournalSection {
  /** Type of journal section */
  type: JournalSectionType;
  /** Raw text content with @[Name](id) and #tag syntax */
  content: string;
  /** Was this section dictated via voice? */
  voiceTranscribed?: boolean;
  /** ISO timestamp of last update */
  lastUpdated: string;
}

/**
 * Default journal section configuration
 */
export const DEFAULT_JOURNAL_SECTIONS: JournalSectionType[] = [
  'learnings',
  'painPoints',
  'wins',
  'freeform',
];

/**
 * Journal section metadata for UI rendering
 */
export const JOURNAL_SECTION_CONFIG: Record<
  JournalSectionType,
  {
    label: string;
    placeholder: string;
    icon: string;
    description: string;
  }
> = {
  learnings: {
    label: 'What did you learn?',
    placeholder: 'I learned that #productivity improves when...',
    icon: 'Lightbulb',
    description: 'Insights, new knowledge, or skills acquired',
  },
  painPoints: {
    label: 'What was difficult?',
    placeholder: 'The hardest part was dealing with @[Project X](123)...',
    icon: 'Warning',
    description: 'Challenges, frustrations, or blockers encountered',
  },
  wins: {
    label: 'What went well?',
    placeholder: 'I successfully completed #feature-launch...',
    icon: 'Trophy',
    description: 'Accomplishments, successes, and positive outcomes',
  },
  blockers: {
    label: 'What blocked you?',
    placeholder: 'I was blocked by waiting for @[John](456)...',
    icon: 'Prohibit',
    description: 'External blockers or dependencies',
  },
  gratitude: {
    label: 'What are you grateful for?',
    placeholder: 'I appreciate the help from @[Team](789)...',
    icon: 'Heart',
    description: 'Things you are thankful for today',
  },
  nextSteps: {
    label: "What's next?",
    placeholder: 'Tomorrow I need to focus on #sprint-planning...',
    icon: 'ArrowRight',
    description: 'Follow-up actions or priorities for next session',
  },
  freeform: {
    label: 'General thoughts',
    placeholder: 'Any other reflections on today...',
    icon: 'NotePencil',
    description: 'Open-ended reflection space',
  },
};

// ============================================================================
// EXTRACTED DATA
// ============================================================================

/**
 * Mention extracted from journal text (@[Name](id) syntax)
 */
export interface ExtractedMention {
  /** Ledger entry ID */
  id: string;
  /** Display name */
  name: string;
  /** Type of ledger object */
  type: LedgerObjectType;
}

/**
 * Tag extracted from journal text (#tagname syntax)
 */
export interface ExtractedTag {
  /** Tag name (without #) */
  name: string;
  /** Type of tag */
  type: TagType;
  /** Number of times this tag appears */
  count: number;
}

/**
 * Sentiment analysis result
 */
export interface SentimentAnalysis {
  /** Overall sentiment classification */
  overall: SentimentLevel;
  /** Sentiment score from -1 (very negative) to 1 (very positive) */
  score: number;
  /** Keywords that influenced the sentiment score */
  keywords: string[];
  /** ISO timestamp when analysis was performed */
  analyzedAt: string;
  /** Method used for analysis */
  method: 'keyword' | 'ai';
}

/**
 * Container for all extracted structured data from a debrief
 */
export interface ExtractedData {
  /** Tags extracted from all journal sections */
  tags: ExtractedTag[];
  /** Ledger mentions extracted from all journal sections */
  mentions: ExtractedMention[];
  /** Sentiment analysis (computed on save or by background job) */
  sentiment?: SentimentAnalysis;
}

// ============================================================================
// SESSION METRICS
// ============================================================================

/**
 * Session metrics snapshot captured at time of debrief
 */
export interface SessionMetricsSnapshot {
  /** Total focus/work time in seconds */
  totalFocusTime: number;
  /** Total break time in seconds */
  totalBreakTime: number;
  /** Number of tasks marked completed */
  completedTasks: number;
  /** Total number of tasks in session */
  totalTasks: number;
  /** Number of story blocks fully completed */
  completedStoryBlocks: number;
  /** Total number of story blocks */
  totalStoryBlocks: number;
}

// ============================================================================
// VOICE TRANSCRIPTION
// ============================================================================

/**
 * Voice transcription metadata for a debrief
 */
export interface VoiceUsage {
  /** Whether voice was used for any section */
  usedVoice: boolean;
  /** Total seconds of audio transcribed */
  totalDuration: number;
  /** Which sections were voice-transcribed */
  sectionsTranscribed: JournalSectionType[];
}

// ============================================================================
// SESSION DEBRIEF
// ============================================================================

/**
 * User ratings for a session (1-10 scale)
 */
export interface SessionRatings {
  /** How productive did you feel? */
  productivity: RatingScale;
  /** How focused were you? */
  focus: RatingScale;
  /** What was your energy level? */
  energy: RatingScale;
  /** How stressed did you feel? (inverted: 10 = very stressed) */
  stress: RatingScale;
  /** How satisfied are you with the session? */
  satisfaction: RatingScale;
}

/**
 * Complete session debrief record
 */
export interface SessionDebrief {
  /** Unique identifier (UUID) */
  id: string;
  /** Session date in YYYY-MM-DD format */
  sessionDate: string;

  /** User ratings (1-10 scale) */
  ratings: SessionRatings;

  /** Session metrics snapshot from the session at time of debrief */
  sessionMetrics?: SessionMetricsSnapshot;

  /** Journal content organized by section */
  journal: JournalSection[];

  /** User's preferred journal sections */
  enabledSections: JournalSectionType[];

  /** Extracted structured data for aggregation */
  extracted: ExtractedData;

  /** Voice transcription metadata */
  voiceUsage?: VoiceUsage;

  /** ISO timestamp when debrief was created */
  createdAt: string;

  /** ISO timestamp of last update */
  lastUpdated: string;

  /** Schema version for migrations */
  schemaVersion: number;
}

/** Current schema version for SessionDebrief */
export const DEBRIEF_SCHEMA_VERSION = 2;

// ============================================================================
// ACCOMPLISHMENTS
// ============================================================================

/**
 * Snapshot of a completed task for accomplishment tracking
 */
export interface TaskSnapshot {
  /** Original task ID */
  id: string;
  /** Task title */
  title: string;
  /** Duration in minutes */
  duration: number;
  /** ISO timestamp when completed */
  completedAt: string;
  /** Session date (YYYY-MM-DD) */
  sessionDate: string;
  /** Title of the story block containing this task */
  storyBlockTitle: string;
  /** Tags associated with the task */
  tags?: string[];
  /** Whether this was marked as a "frog" (important task) */
  isFrog: boolean;
}

/**
 * Snapshot of a debrief for accomplishment context
 */
export interface DebriefSnapshot {
  /** Session date (YYYY-MM-DD) */
  sessionDate: string;
  /** User ratings at time of debrief */
  ratings: SessionRatings;
  /** First 200 characters of wins section */
  winsExcerpt?: string;
  /** First 200 characters of learnings section */
  learningsExcerpt?: string;
  /** Top 3 tags from this debrief */
  topTags: string[];
}

/**
 * Aggregated accomplishments for a time period
 */
export interface Accomplishment {
  /** Unique identifier (UUID) */
  id: string;
  /** Start of period (YYYY-MM-DD) */
  periodStart: string;
  /** End of period (YYYY-MM-DD) */
  periodEnd: string;
  /** Type of time period */
  periodType: ReportType;

  /** All completed tasks in this period */
  completedTasks: TaskSnapshot[];
  /** Total count of completed tasks */
  totalTaskCount: number;
  /** Total minutes of focus time */
  totalFocusMinutes: number;

  /** Debrief summaries from this period */
  debriefSnapshots: DebriefSnapshot[];

  /** Most common tags in this period */
  topTags: Array<{ tag: string; count: number }>;
  /** Most mentioned ledger entries */
  topMentions: Array<{ name: string; type: LedgerObjectType; count: number }>;
  /** Average ratings across all debriefs */
  averageRatings: SessionRatings;

  /** ISO timestamp if/when exported */
  exportedAt?: string;
  /** Format used for export */
  exportFormat?: 'text' | 'markdown' | 'json';

  /** ISO timestamp when created */
  createdAt: string;
  /** ISO timestamp of last update */
  lastUpdated: string;
}

// ============================================================================
// REPORTS
// ============================================================================

/**
 * Section within a generated report
 */
export interface ReportSection {
  /** Section title */
  title: string;
  /** Markdown content */
  content: string;
  /** Type of section for styling */
  type: 'summary' | 'accomplishments' | 'learnings' | 'mood' | 'productivity' | 'recommendations';
}

/**
 * Generated report (premium feature)
 */
export interface GeneratedReport {
  /** Unique identifier (UUID) */
  id: string;
  /** Type of report */
  type: ReportType;
  /** Start of period (YYYY-MM-DD) */
  periodStart: string;
  /** End of period (YYYY-MM-DD) */
  periodEnd: string;

  /** Current generation status */
  status: ReportStatus;
  /** ISO timestamp when generation completed */
  generatedAt?: string;

  /** Report title */
  title: string;
  /** Executive summary */
  summary: string;
  /** Report sections */
  sections: ReportSection[];

  /** Number of sessions included */
  sessionCount: number;
  /** Number of debriefs included */
  debriefCount: number;
  /** Number of tasks included */
  taskCount: number;

  /** Whether AI was used to enhance the report */
  aiEnhanced: boolean;
  /** AI model used (if applicable) */
  aiModel?: string;

  /** Whether browser notification was sent */
  notificationSent?: boolean;
  /** Whether email was sent */
  emailSent?: boolean;

  /** ISO timestamp when created */
  createdAt: string;
}

// ============================================================================
// USER PREFERENCES
// ============================================================================

/**
 * User preferences for Your Tempo features
 */
export interface YourTempoPreferences {
  /** Which journal sections are enabled by default */
  enabledJournalSections: JournalSectionType[];
  /** Default report type when generating */
  defaultReportType: ReportType;
  /** Whether browser notifications are enabled */
  notificationsEnabled: boolean;
  /** Whether to send reports via email (premium) */
  emailReportsEnabled: boolean;
}

/**
 * Default preferences for new users
 */
export const DEFAULT_PREFERENCES: YourTempoPreferences = {
  enabledJournalSections: DEFAULT_JOURNAL_SECTIONS,
  defaultReportType: 'weekly',
  notificationsEnabled: true,
  emailReportsEnabled: false,
};

// ============================================================================
// STORAGE ROOT
// ============================================================================

/**
 * Root storage structure for Your Tempo data
 */
export interface YourTempoStorage {
  /** All session debriefs */
  debriefs: SessionDebrief[];
  /** Aggregated accomplishments by period */
  accomplishments: Accomplishment[];
  /** Generated reports */
  reports: GeneratedReport[];
  /** User preferences */
  preferences: YourTempoPreferences;
  /** Schema version for migrations */
  schemaVersion: number;
  /** ISO timestamp of last migration */
  lastMigrated?: string;
}

/** Current schema version for YourTempoStorage */
export const STORAGE_SCHEMA_VERSION = 1;

/**
 * Create empty storage with defaults
 */
export function createEmptyStorage(): YourTempoStorage {
  return {
    debriefs: [],
    accomplishments: [],
    reports: [],
    preferences: { ...DEFAULT_PREFERENCES },
    schemaVersion: STORAGE_SCHEMA_VERSION,
  };
}

// ============================================================================
// LEGACY MIGRATION TYPES
// ============================================================================

/**
 * Legacy debrief format from torodoro-session-debriefs
 * Used for migration purposes - all fields optional except sessionDate
 * to handle incomplete legacy data gracefully
 */
export interface LegacySessionDebriefData {
  sessionDate: string;
  productivity?: number;
  stress?: number;
  satisfaction?: number;
  energy?: number;
  focus?: number;
  metrics?: {
    totalFocusTime?: number;
    totalBreakTime?: number;
    totalSessionTime?: number;
    averageBreakDuration?: number;
    breakCount?: number;
    completedTasks?: number;
    totalTasks?: number;
    averageTaskCompletionTime?: number;
    focusConsistency?: number;
    taskCompletionRate?: number;
    totalActualTime?: number;
    totalEstimatedTime?: number;
  };
  lastUpdated?: string;
}
