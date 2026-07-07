/**
 * Queue Schema - Zod validation for Tempo Queue tasks
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';

// =============================================================================
// BASE TYPES
// =============================================================================

export const TaskPrioritySchema = z.enum(['urgent', 'high', 'medium', 'low']);
export type TaskPriority = z.infer<typeof TaskPrioritySchema>;

export const TaskSourceTypeSchema = z.enum([
  'brain-dump',
  'session-closeout',
  'manual',
  'import',
  'cadence-followup',
]);
export type TaskSourceType = z.infer<typeof TaskSourceTypeSchema>;

export const TaskSourceSchema = z.object({
  type: TaskSourceTypeSchema,
  sessionDate: z.string().optional(),
  focusBlockId: z.string().optional(),
  focusBlockTitle: z.string().optional(),
  extractedAt: z.string().optional(),
  // Cadence follow-up specific fields
  cadenceId: z.string().optional(),
  cadenceName: z.string().optional(),
  occurrenceDate: z.string().optional(),
});
export type TaskSource = z.infer<typeof TaskSourceSchema>;

export const DifficultyLevelSchema = z.enum(['low', 'medium', 'high']);
export type DifficultyLevel = z.infer<typeof DifficultyLevelSchema>;

export const TaskCategorySchema = z.enum([
  'focus',
  'learning',
  'review',
  'break',
  'research',
  'social',
]);
export type TaskCategory = z.infer<typeof TaskCategorySchema>;

export const QueueTaskStatusSchema = z.enum(['backlog', 'scheduled', 'completed', 'discarded']);
export type QueueTaskStatus = z.infer<typeof QueueTaskStatusSchema>;

// =============================================================================
// QUEUE TASK SCHEMA
// =============================================================================

export const QueueTaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().optional(),
  duration: z.number().min(1),

  // Priority system
  priority: TaskPrioritySchema,
  isFrog: z.boolean(),

  // Due date (optional - can be null, undefined, or string)
  dueDate: z.string().nullish(),

  // Timestamps
  createdAt: z.string(),
  lastUpdated: z.string().optional(),
  completedAt: z.string().optional(),

  // Source tracking
  source: TaskSourceSchema,

  // Status
  status: QueueTaskStatusSchema,
  scheduledFor: z.string().optional(),
  scheduledSessionId: z.string().optional(),

  // Metadata
  tags: z.array(z.string()).optional(),
  difficulty: DifficultyLevelSchema.optional(),
  taskCategory: TaskCategorySchema.optional(),
  projectType: z.string().optional(),

  // Manual sort order
  sortOrder: z.number().optional(),

  // Stage/phase assignment for composition tasks
  stageId: z.string().optional(),

  // Linked entries via @ mentions
  mentions: z
    .array(
      z.object({
        entryId: z.string(),
        entryName: z.string(),
      })
    )
    .optional(),

  // =============================================================================
  // TASK DECOMPOSITION
  // =============================================================================

  /**
   * If this is a subtask created from task decomposition, references the parent task ID.
   * Used to conceptually link related subtasks (though they're independent in the queue).
   * When a focus block is extracted back to queue, parentTaskId may be preserved for context
   * but the parent "container" task is not stored in the queue.
   */
  parentTaskId: z.string().optional(),
});

export type QueueTask = z.infer<typeof QueueTaskSchema>;

// =============================================================================
// STORAGE SCHEMAS
// =============================================================================

/**
 * Schema for the array of tasks stored in localStorage
 */
export const QueueTasksStorageSchema = z.array(QueueTaskSchema);
export type QueueTasksStorage = z.infer<typeof QueueTasksStorageSchema>;

// =============================================================================
// SETTINGS SCHEMA
// =============================================================================

export const SuggestionStrategySchema = z.enum(['priority', 'quick-wins', 'due-date', 'balanced']);
export type SuggestionStrategy = z.infer<typeof SuggestionStrategySchema>;

export const QueueSettingsSchema = z.object({
  suggestionStrategy: SuggestionStrategySchema,
  defaultDuration: z.number().min(1).default(25),
  showCompletedTasks: z.boolean().default(false),
});

export type QueueSettings = z.infer<typeof QueueSettingsSchema>;

// =============================================================================
// DEFAULT VALUES
// =============================================================================

export const DEFAULT_QUEUE_SETTINGS: QueueSettings = {
  suggestionStrategy: 'priority',
  defaultDuration: 25,
  showCompletedTasks: false,
};

export function createEmptyQueueStorage(): QueueTasksStorage {
  return [];
}
