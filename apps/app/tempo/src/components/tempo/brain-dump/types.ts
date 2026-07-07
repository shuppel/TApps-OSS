// /features/brain-dump/types.ts
// Re-export types from lib/types to avoid direct imports from components
import type {
  ProcessedStory as BaseProcessedStory,
  ProcessedTask as BaseProcessedTask,
  ProcessedEvent as BaseProcessedEvent,
  DifficultyLevel,
} from '../lib/types';

export interface ApiError {
  error: string;
  code?: string;
  details?: unknown;
}

export interface ErrorDetails {
  message: string;
  code?: string;
  stack?: string;
  details?: unknown;
  cause?: unknown;
  response?: Record<string, unknown>;
}

export function isApiError(error: unknown): error is ApiError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'error' in error &&
    typeof (error as ApiError).error === 'string'
  );
}

// Extend the ProcessedTask type to include difficulty
export interface ProcessedTask extends BaseProcessedTask {
  difficulty?: DifficultyLevel;
}

// Extend the ProcessedStory type to use our extended ProcessedTask
export interface ProcessedStory extends Omit<BaseProcessedStory, 'tasks'> {
  tasks: ProcessedTask[];
}

// Re-export ProcessedEvent for brain dump use
export type ProcessedEvent = BaseProcessedEvent;

/**
 * Extended ProcessedEvent with matched Ledger entry IDs for attendees.
 * Used after the user has confirmed attendee mappings.
 */
export interface ProcessedEventWithAttendees extends BaseProcessedEvent {
  /** Matched Ledger entry IDs for attendees (resolved from names) */
  matchedAttendeeIds?: string[];
  /** Whether user has confirmed attendee mapping */
  attendeesConfirmed?: boolean;
}

// =============================================================================
// MENTION RESOLUTION TYPES
// =============================================================================

/**
 * Represents an unmatched or ambiguous @mention that needs user resolution.
 */
export interface UnresolvedMention {
  /** The original mention name as typed by user */
  originalName: string;
  /** The task title where this mention appears */
  taskTitle: string;
  /** Ledger entries that closely match the mention (for disambiguation) */
  suggestions: Array<{
    id: string;
    name: string;
    type: 'person' | 'organization' | 'place' | 'thing' | 'event';
  }>;
  /** Whether this is an exact match (single suggestion) */
  hasExactMatch: boolean;
}

/**
 * Result of matching task mentions to Ledger entries.
 */
export interface MentionMatchResult {
  /** Tasks with successfully matched mentions */
  tasksWithMatches: ProcessedTask[];
  /** Mentions that need user resolution */
  unresolvedMentions: UnresolvedMention[];
}
