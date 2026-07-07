/**
 * Tempo Core Types
 *
 * Base types for sessions, timeboxes, and task processing.
 *
 * NOTE: For the canonical persistent task type, use `QueueTask` from `queue/types.ts`.
 * The types in this file are for session scheduling and brain dump processing.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

export interface SplitInfo {
  isParent: boolean;
  partNumber?: number;
  totalParts?: number;
  originalDuration?: number;
  parentTaskId?: string;
  originalTitle?: string;
  storyId?: string;
}

// =============================================================================
// BASE TYPE ALIASES
// =============================================================================

export type TaskType = 'focus' | 'learning' | 'review' | 'break' | 'research' | 'social';
export type TaskCategory = TaskType;

// Status types
export type BaseStatus = 'todo' | 'completed' | 'in-progress';
export type ExtendedTaskStatus = BaseStatus | 'backlog' | 'scheduled' | 'discarded' | 'pending';
export type TaskStatus = BaseStatus | 'pending';
export type TimeBoxStatus = BaseStatus | 'cancelled' | 'deferred';
export type SessionStatus = 'planned' | 'in-progress' | 'completed' | 'incomplete' | 'archived';

export type StoryType = 'timeboxed' | 'flexible' | 'milestone';
export type TimeBoxType =
  | 'work'
  | 'short-break'
  | 'long-break'
  | 'debrief'
  | 'transition'
  | 'meeting';

// Difficulty and priority
export type DifficultyLevel = 'low' | 'medium' | 'high';
export type TaskComplexity = DifficultyLevel;
export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';

// =============================================================================
// SOURCE TRACKING
// =============================================================================

/** Tracks where a task originated from */
export interface TaskSource {
  type: 'brain-dump' | 'session-closeout' | 'manual' | 'import' | 'cadence-followup';
  sessionDate?: string;
  focusBlockId?: string;
  focusBlockTitle?: string;
  extractedAt?: string;
  // Cadence follow-up specific fields
  cadenceId?: string;
  cadenceName?: string;
  occurrenceDate?: string;
}

// =============================================================================
// BADGE CONFIGURATION
// =============================================================================

export interface BadgeConfig {
  color: string;
  label: string;
  icon?: string;
}

export const DIFFICULTY_BADGES: Record<DifficultyLevel, BadgeConfig> = {
  low: { color: 'bg-green-100 text-green-800', label: 'Easy' },
  medium: { color: 'bg-yellow-100 text-yellow-800', label: 'Medium' },
  high: { color: 'bg-red-100 text-red-800', label: 'Hard' },
} as const;

// =============================================================================
// BRAIN DUMP PROCESSING TYPES
// =============================================================================

export interface TaskBreak {
  after: number;
  duration: number;
  reason: string;
}

/** Task representation during brain dump processing (before becoming QueueTask) */
export interface ProcessedTask {
  id?: string;
  title: string;
  duration: number;
  isFrog: boolean;
  taskCategory: Exclude<TaskCategory, 'break'>;
  projectType?: string;
  isFlexible: boolean;
  needsSplitting?: boolean;
  splitInfo?: SplitInfo;
  suggestedBreaks: TaskBreak[];
  originalTitle?: string;
  // Enhanced fields extracted by AI
  priority?: TaskPriority;
  difficulty?: DifficultyLevel;
  tags?: string[];
  dueDate?: string | null; // ISO date string YYYY-MM-DD

  // =============================================================================
  // MENTIONS (references to Ledger entries)
  // =============================================================================

  /** @mentions extracted from task text - names of people/orgs mentioned with @name */
  mentions?: Array<{ entryId: string; entryName: string }>;

  // =============================================================================
  // TASK DECOMPOSITION FIELDS
  // =============================================================================

  /**
   * If this task was decomposed into subtasks, this is true.
   * Parent tasks with isDecomposed=true have duration=0 and serve as containers.
   */
  isDecomposed?: boolean;

  /**
   * If this is a subtask, references the parent task ID.
   * Used to group subtasks into the same focus block during session creation.
   */
  parentTaskId?: string;

  /**
   * If this is a parent task that was decomposed, contains the subtask IDs.
   * Used for reference during processing; subtasks are created as separate tasks.
   */
  subtaskIds?: string[];
}

/** Story grouping during brain dump processing */
export interface ProcessedStory {
  title: string;
  summary: string;
  icon: string;
  estimatedDuration: number;
  type: StoryType;
  projectType: string;
  category: string;
  tasks: ProcessedTask[];
  needsBreaks?: boolean;
  originalTitle?: string;
}

// =============================================================================
// SESSION & TIMEBOX TYPES
// =============================================================================

/** Lightweight task for session timebox slots (not the same as QueueTask) */
export interface TimeBoxTask {
  title: string;
  duration: number;
  isFrog?: boolean;
  taskCategory?: Exclude<TaskCategory, 'break'>;
  projectType?: string;
  isFlexible?: boolean;
  splitInfo?: SplitInfo;
  suggestedBreaks?: TaskBreak[];
  status?: TimeBoxStatus;
  tags?: string[];
}

export interface TimeBox {
  type: TimeBoxType;
  duration: number;
  tasks?: TimeBoxTask[];
  estimatedStartTime?: string;
  estimatedEndTime?: string;
  icon?: string;
  status?: TimeBoxStatus;
  actualDuration?: number;
  startTime?: string;
}

export interface StoryBlock {
  id: string;
  title: string;
  timeBoxes: TimeBox[];
  totalDuration: number;
  progress: number;
  icon?: string;
  type?: StoryType;
  originalTitle?: string;
  parentStoryId?: string;
  taskIds: string[];
}

export interface FrogMetrics {
  total: number;
  scheduled: number;
  scheduledWithinTarget: number;
}

export interface SessionPlan {
  storyBlocks: StoryBlock[];
  totalDuration: number;
  startTime?: string;
  endTime?: string;
  frogMetrics: FrogMetrics;
}

export type SessionState = 'planned' | 'in-progress' | 'completed';

export interface SessionSummary {
  totalSessions: number;
  startTime: string;
  endTime: string;
  totalDuration: number;
}

export interface Session {
  date: string;
  storyBlocks: StoryBlock[];
  status: SessionStatus;
  totalDuration: number;
  lastUpdated?: string;
}

// =============================================================================
// API TYPES (for backend communication)
// =============================================================================

/** API task format with legacy field name support */
export interface APIProcessedTask {
  id?: string;
  title: string;
  duration: number;
  isFrog: boolean;
  taskCategory?: Exclude<TaskCategory, 'break'>;
  type?: string;
  projectType?: string;
  project?: string;
  isFlexible: boolean;
  needsSplitting?: boolean;
  splitInfo?: SplitInfo;
  suggestedBreaks: TaskBreak[];
  originalTitle?: string;
  // Enhanced fields extracted by AI
  priority?: TaskPriority;
  difficulty?: DifficultyLevel;
  tags?: string[];
  dueDate?: string | null; // ISO date string YYYY-MM-DD

  // Task decomposition fields
  isDecomposed?: boolean;
  parentTaskId?: string;
  subtaskIds?: string[];
}

/** API story format with legacy field name support */
export interface APIProcessedStory {
  title: string;
  summary: string;
  icon: string;
  estimatedDuration: number;
  type?: StoryType;
  storyType?: StoryType;
  projectType?: string;
  project?: string;
  category: string;
  tasks: APIProcessedTask[];
  needsBreaks?: boolean;
  originalTitle?: string;
}

// =============================================================================
// EVENT EXTRACTION TYPES (from brain dump)
// =============================================================================

/** Recurrence frequency hint for events */
export type RecurrenceHint = 'daily' | 'weekly' | 'biweekly' | 'monthly';

/**
 * Event extracted from brain dump text.
 * These become LedgerEntry objects with type='event' when the session is created.
 */
export interface ProcessedEvent {
  id: string;
  /** Event title (e.g., "Meeting with John", "Team standup") */
  title: string;
  /** ISO date string YYYY-MM-DD */
  date: string;
  /** Time in HH:mm format (24-hour), optional */
  time?: string;
  /** Duration in minutes, defaults to 30 */
  durationMinutes: number;
  /** Location or virtual link mentioned */
  location?: string;
  /** Whether this appears to be a virtual meeting */
  isVirtual: boolean;
  /** Names of attendees mentioned (will be matched to Ledger entries) */
  attendees: string[];
  /** Description/context from the original text */
  description?: string;
  /** Whether this seems to be a recurring event (e.g., "weekly standup") */
  isRecurring: boolean;
  /** If recurring, suggested frequency */
  recurrenceHint?: RecurrenceHint;
  /** Original text that was parsed */
  originalText: string;
  /** Indices of related stories in the same response (for linking tasks/focus blocks to this event) */
  relatedStoryIndices?: number[];
}

export interface APIProcessResponse {
  stories: APIProcessedStory[];
  /** Events extracted from brain dump (meetings, calls, appointments) */
  events?: ProcessedEvent[];
}

export interface APISessionResponse extends SessionPlan {
  storyMapping?: Array<{
    possibleTitle: string;
    originalTitle: string;
  }>;
}
