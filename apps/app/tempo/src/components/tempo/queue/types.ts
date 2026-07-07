/**
 * Queue Types - The Queue (Todo) System
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type { TaskPriority, TaskSource, DifficultyLevel, TaskCategory } from '../lib/types';
import { parseLocalDate, startOfLocalDay } from '../lib/date-utils';

/**
 * Task suggestion strategy for session planning
 */
export type SuggestionStrategy = 'priority' | 'quick-wins' | 'due-date' | 'balanced';

/**
 * View mode for the queue
 */
export type QueueViewMode = 'list' | 'kanban';

/**
 * Queue task with enhanced properties for the todo system
 */
export interface QueueTask {
  id: string;
  title: string;
  description?: string;
  duration: number; // estimated minutes

  // Priority system
  priority: TaskPriority;
  isFrog: boolean;

  // Due date system (optional, affects effective priority)
  dueDate?: string | null; // ISO date string YYYY-MM-DD

  // Tracking
  createdAt: string;
  lastUpdated?: string;
  completedAt?: string;

  // Source tracking
  source: TaskSource;

  // Status
  status: 'backlog' | 'scheduled' | 'completed' | 'discarded';
  scheduledFor?: string; // date string YYYY-MM-DD
  scheduledSessionId?: string;

  // Metadata
  tags?: string[];
  difficulty?: DifficultyLevel;
  taskCategory?: TaskCategory;
  projectType?: string;

  // Linked entries via @ mentions
  mentions?: Array<{ entryId: string; entryName: string }>;

  // Stage/phase assignment for composition tasks
  stageId?: string;

  // Manual sort order within priority group (for drag-and-drop reordering)
  sortOrder?: number;

  // =============================================================================
  // TASK DECOMPOSITION
  // =============================================================================

  /**
   * If this is a subtask created from task decomposition, references the parent task ID.
   * Used to conceptually link related subtasks (though they're independent in the queue).
   * When a focus block is extracted back to queue, parentTaskId may be preserved for context
   * but the parent "container" task is not stored in the queue.
   */
  parentTaskId?: string;

  // Computed (not stored, calculated at runtime)
  effectivePriority?: number;
  ageInDays?: number;
}

/**
 * Grouped tasks for display
 */
export interface TaskGroup {
  key: string;
  label: string;
  tasks: QueueTask[];
  count: number;
  totalDuration: number;
}

/**
 * Priority configuration with colors and accessibility patterns
 */
export interface PriorityConfig {
  color: string;
  bg: string;
  label: string;
  weight: number; // base weight for effective priority calculation
  /** Accessibility: icon character for colorblind users */
  icon: string;
  /** Accessibility: pattern description for screen readers */
  pattern: string;
}

export const PRIORITY_CONFIG: Record<TaskPriority, PriorityConfig> = {
  urgent: {
    color: '#EF4444',
    bg: 'rgba(239, 68, 68, 0.15)',
    label: 'Urgent',
    weight: 100,
    icon: '!!!',
    pattern: 'triple-exclamation',
  },
  high: {
    color: '#F59E0B',
    bg: 'rgba(245, 158, 11, 0.15)',
    label: 'High',
    weight: 75,
    icon: '!!',
    pattern: 'double-exclamation',
  },
  medium: {
    color: '#3B82F6',
    bg: 'rgba(59, 130, 246, 0.15)',
    label: 'Medium',
    weight: 50,
    icon: '!',
    pattern: 'single-exclamation',
  },
  low: {
    color: '#6B7280',
    bg: 'rgba(107, 114, 128, 0.15)',
    label: 'Low',
    weight: 25,
    icon: '-',
    pattern: 'dash',
  },
};

export const PRIORITY_ORDER: TaskPriority[] = ['urgent', 'high', 'medium', 'low'];

// =============================================================================
// SMART QUEUE SYSTEM
// =============================================================================

/**
 * Stale threshold in days - tasks older than this get special treatment
 */
export const STALE_THRESHOLD_DAYS = 14;

/**
 * Nag threshold in days - low/medium priority tasks start getting "nag" boost after this
 */
export const NAG_THRESHOLD_DAYS = 7;

/**
 * Smart bucket types for queue organization
 */
export type SmartBucket = 'do-now' | 'do-soon' | 'backburner' | 'stale';

/**
 * Smart bucket order for display
 */
export const SMART_BUCKET_ORDER: SmartBucket[] = ['do-now', 'do-soon', 'backburner', 'stale'];

/**
 * Smart bucket configuration with colors and thresholds
 */
export interface SmartBucketConfig {
  label: string;
  color: string;
  bg: string;
  borderColor: string;
  description: string;
  /** Minimum effective priority score to be in this bucket (except stale which uses age) */
  minScore: number;
}

export const SMART_BUCKET_CONFIG: Record<SmartBucket, SmartBucketConfig> = {
  'do-now': {
    label: 'Do Now',
    color: '#10B981', // Emerald green
    bg: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(16, 185, 129, 0.4)',
    description: 'Urgent, overdue, or due today',
    minScore: 100,
  },
  'do-soon': {
    label: 'Do Soon',
    color: '#3B82F6', // Blue
    bg: 'rgba(59, 130, 246, 0.12)',
    borderColor: 'rgba(59, 130, 246, 0.4)',
    description: 'High priority or due this week',
    minScore: 60,
  },
  backburner: {
    label: 'Backburner',
    color: '#6B7280', // Gray
    bg: 'rgba(107, 114, 128, 0.12)',
    borderColor: 'rgba(107, 114, 128, 0.4)',
    description: 'Lower priority, can wait',
    minScore: 0, // Catches everything else
  },
  stale: {
    label: 'Stale',
    color: '#92400E', // Amber/sepia brown
    bg: 'rgba(146, 64, 14, 0.12)',
    borderColor: 'rgba(146, 64, 14, 0.4)',
    description: 'Avoided for too long',
    minScore: 0, // Special case: determined by age, not score
  },
};

/**
 * Stale task visual styling constants
 * Uses dotted border + fade, preserves priority color
 */
export const STALE_STYLES = {
  /** Reduced opacity for faded look */
  opacity: 0.7,
  /** Border style - dotted for aged effect */
  borderStyle: 'dotted',
  /** Border color for stale frog cards */
  borderColor: '#D97706',
  /** Background tint for stale cards */
  tint: 'rgba(217, 119, 6, 0.1)',
  /** Accent color for stale state indicators */
  accentColor: '#D97706',
};

/**
 * Session planning request
 */
export interface PlanSessionRequest {
  availableMinutes: number;
  targetDate: string;
  strategy: SuggestionStrategy;
  selectedTaskIds?: string[]; // override auto-suggestion with specific tasks
}

/**
 * Session planning suggestion
 */
export interface SessionSuggestion {
  tasks: QueueTask[];
  totalDuration: number;
  utilizationPercent: number; // how much of available time is used
  frogsIncluded: number;
}

/**
 * Calculate effective priority for a task
 * Higher number = higher priority
 *
 * Formula components:
 * - Base: priority weight (urgent=100, high=75, medium=50, low=25)
 * - Frog boost: +15
 * - Due date urgency: +60 overdue, +50 today, +30 tomorrow, +20 this week
 * - Age boost: +5/day, caps at +25
 * - Quick wins boost: +10 for <15min, +5 for <30min
 * - Lingering nag: +3/day after 7 days for low/medium priority, caps at +20
 */
export function calculateEffectivePriority(task: QueueTask): number {
  const config = PRIORITY_CONFIG[task.priority];
  let score = config.weight;

  // Frog boost: +15
  if (task.isFrog) {
    score += 15;
  }

  // Due date boost
  if (task.dueDate) {
    // Use parseLocalDate to avoid timezone bugs with YYYY-MM-DD strings
    const today = startOfLocalDay(new Date());
    const due = parseLocalDate(task.dueDate);
    const daysUntilDue = Math.floor((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (daysUntilDue < 0) {
      // Overdue: +60
      score += 60;
    } else if (daysUntilDue === 0) {
      // Due today: +50
      score += 50;
    } else if (daysUntilDue === 1) {
      // Due tomorrow: +30
      score += 30;
    } else if (daysUntilDue <= 7) {
      // Due this week: +20
      score += 20;
    }
  }

  // Age boost: +5 per day old, caps at +25
  const ageInDays = calculateAgeInDays(task.createdAt);
  score += Math.min(ageInDays * 5, 25);

  // Quick wins boost: favor shorter tasks
  if (task.duration < 15) {
    score += 10;
  } else if (task.duration < 30) {
    score += 5;
  }

  // Lingering "nag" factor: low/medium priority tasks that have been avoided
  // After NAG_THRESHOLD_DAYS, these tasks start accumulating extra points
  // This makes old, avoided tasks bubble up and compete for attention
  if (ageInDays > NAG_THRESHOLD_DAYS && (task.priority === 'low' || task.priority === 'medium')) {
    const daysOverThreshold = ageInDays - NAG_THRESHOLD_DAYS;
    const nagBoost = Math.min(daysOverThreshold * 3, 20); // +3/day, caps at +20
    score += nagBoost;
  }

  return score;
}

/**
 * Calculate age in days from creation date
 * Normalizes to start-of-day to avoid time-of-day sensitivity
 */
export function calculateAgeInDays(createdAt: string): number {
  const created = startOfLocalDay(new Date(createdAt));
  const now = startOfLocalDay(new Date());
  const diffMs = now.getTime() - created.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Format duration in human-readable format
 */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

/**
 * Format relative time (e.g., "3 days ago")
 */
export function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return `${Math.floor(diffDays / 30)} months ago`;
}

/**
 * Format due date relative to today
 */
export function formatDueDate(dueDate: string): {
  text: string;
  isOverdue: boolean;
  isDueSoon: boolean;
} {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);
  const diffDays = Math.floor((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return { text: `${Math.abs(diffDays)}d overdue`, isOverdue: true, isDueSoon: false };
  }
  if (diffDays === 0) {
    return { text: 'Due today', isOverdue: false, isDueSoon: true };
  }
  if (diffDays === 1) {
    return { text: 'Due tomorrow', isOverdue: false, isDueSoon: true };
  }
  if (diffDays <= 7) {
    return { text: `Due in ${diffDays}d`, isOverdue: false, isDueSoon: true };
  }
  return { text: `Due in ${diffDays}d`, isOverdue: false, isDueSoon: false };
}

// =============================================================================
// SMART QUEUE UTILITY FUNCTIONS
// =============================================================================

/**
 * Format age in compact format for card display
 * Returns: "0d", "3d", "1w", "2w", "1mo", "3mo+"
 */
export function formatAgeCompact(createdAt: string): string {
  const ageInDays = calculateAgeInDays(createdAt);

  if (ageInDays === 0) return '0d';
  if (ageInDays < 7) return `${ageInDays}d`;
  if (ageInDays < 14) return '1w';
  if (ageInDays < 21) return '2w';
  if (ageInDays < 28) return '3w';

  const months = Math.floor(ageInDays / 30);
  if (months === 0) return '4w';
  if (months === 1) return '1mo';
  if (months === 2) return '2mo';
  if (months < 12) return `${months}mo`;
  return '1y+';
}

/**
 * Check if a task is stale (older than STALE_THRESHOLD_DAYS)
 */
export function isStale(task: QueueTask): boolean {
  const ageInDays = calculateAgeInDays(task.createdAt);
  return ageInDays >= STALE_THRESHOLD_DAYS;
}

/**
 * Check if a task is stale based on age in days
 */
export function isStaleByAge(ageInDays: number): boolean {
  return ageInDays >= STALE_THRESHOLD_DAYS;
}

/**
 * Determine which smart bucket a task belongs to
 *
 * Logic:
 * 1. If task is stale (>14 days) AND has low effective priority (<60), it goes to "stale"
 * 2. Otherwise, bucket is determined by effective priority score:
 *    - score >= 100: "do-now"
 *    - score >= 60: "do-soon"
 *    - else: "backburner"
 *
 * Note: Stale high-priority tasks stay in do-now/do-soon because they're still urgent
 */
export function getSmartBucket(task: QueueTask): SmartBucket {
  const score = calculateEffectivePriority(task);
  const ageInDays = calculateAgeInDays(task.createdAt);
  const taskIsStale = ageInDays >= STALE_THRESHOLD_DAYS;

  // Stale bucket: old tasks with low scores that have been avoided
  // High-scoring stale tasks should still appear in do-now/do-soon
  if (taskIsStale && score < 60) {
    return 'stale';
  }

  // Score-based buckets
  if (score >= 100) {
    return 'do-now';
  }
  if (score >= 60) {
    return 'do-soon';
  }
  return 'backburner';
}

/**
 * Get task info including computed values
 * Useful for components that need multiple computed properties
 */
export function getTaskInfo(task: QueueTask): {
  ageInDays: number;
  ageCompact: string;
  isStale: boolean;
  effectivePriority: number;
  smartBucket: SmartBucket;
} {
  const ageInDays = calculateAgeInDays(task.createdAt);
  return {
    ageInDays,
    ageCompact: formatAgeCompact(task.createdAt),
    isStale: ageInDays >= STALE_THRESHOLD_DAYS,
    effectivePriority: calculateEffectivePriority(task),
    smartBucket: getSmartBucket(task),
  };
}

/**
 * Sort mode for queue display
 */
export type QueueSortMode = 'smart' | 'newest' | 'oldest' | 'quick-wins' | 'deep-work';

/**
 * Sort mode configuration
 */
export interface SortModeConfig {
  label: string;
  shortLabel: string;
  description: string;
}

export const SORT_MODE_CONFIG: Record<QueueSortMode, SortModeConfig> = {
  smart: {
    label: 'Smart',
    shortLabel: 'Smart',
    description: 'Balanced by priority, age, and urgency',
  },
  newest: {
    label: 'Newest First',
    shortLabel: 'Newest',
    description: 'Most recently created',
  },
  oldest: {
    label: 'Oldest First',
    shortLabel: 'Oldest',
    description: 'Oldest tasks first',
  },
  'quick-wins': {
    label: 'Quick Wins',
    shortLabel: 'Quick',
    description: 'Shortest duration first',
  },
  'deep-work': {
    label: 'Deep Work',
    shortLabel: 'Deep',
    description: 'Longest duration first',
  },
};

/**
 * Compare function for sorting tasks
 */
export function compareTasksBySort(a: QueueTask, b: QueueTask, mode: QueueSortMode): number {
  switch (mode) {
    case 'smart':
      // Higher effective priority first
      return calculateEffectivePriority(b) - calculateEffectivePriority(a);

    case 'newest':
      // Most recent createdAt first
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

    case 'oldest':
      // Oldest createdAt first
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();

    case 'quick-wins':
      // Shortest duration first
      return a.duration - b.duration;

    case 'deep-work':
      // Longest duration first
      return b.duration - a.duration;

    default:
      return 0;
  }
}

/**
 * Format a TaskSource object into a human-readable string
 */
export function formatTaskSource(source: TaskSource): string {
  const typeLabels: Record<TaskSource['type'], string> = {
    'brain-dump': 'Brain Dump',
    'session-closeout': 'Session Closeout',
    manual: 'Manual',
    import: 'Import',
    'cadence-followup': 'Cadence Follow-up',
  };

  let label = typeLabels[source.type] || source.type;

  if (source.type === 'session-closeout' && source.sessionDate) {
    label += ` (${source.sessionDate})`;
  }

  if (source.type === 'cadence-followup' && source.cadenceName) {
    label += ` (${source.cadenceName})`;
  }

  return label;
}
