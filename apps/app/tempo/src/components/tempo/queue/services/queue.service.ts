/**
 * Queue Service - Task persistence and business logic for The Queue
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { nanoid } from 'nanoid';
import { logger } from '@shared/auth';
import { notifyDataChanged } from '@shared/sync';

import { EngineStorageService } from '@shared/sync';
import {
  QueueTasksStorageSchema,
  QueueSettingsSchema,
  DEFAULT_QUEUE_SETTINGS,
  createEmptyQueueStorage,
  type QueueSettings,
  type QueueTasksStorage,
} from '../../../../schemas/queue.schema';
import type {
  TaskPriority,
  TaskSource,
  StoryBlock,
  Session,
  DifficultyLevel,
  TaskCategory,
} from '../../lib/types';
import { SessionStorageService } from '../../services/session-storage.service';
import { getLocalToday, getLocalTomorrow } from '../../lib/date-utils';
import { TempoOnboardingService } from '../../onboarding/tempo-onboarding.service';
import {
  type QueueTask,
  type SuggestionStrategy,
  type SessionSuggestion,
  calculateEffectivePriority,
  calculateAgeInDays,
  PRIORITY_ORDER,
} from '../types';

const log = logger.create('QueueService');

// v1.3.0: Migrated to unified sync engine. EngineStorageService reads from
// engine memory (instant) and writes to engine (IDB persist + background sync).
// Legacy localStorage data is auto-migrated on first engine access via
// engine-bridge.ts migrateSignalFromLocalStorage.
const tasksStorage = new EngineStorageService({
  enginePath: 'tempo.queue.tasks',
  schema: QueueTasksStorageSchema,
  defaultValue: createEmptyQueueStorage,
  onSave: () => notifyDataChanged('tempo.queue', true),
  versionField: null,
});

const settingsStorage = new EngineStorageService({
  enginePath: 'tempo.queue.settings',
  schema: QueueSettingsSchema,
  defaultValue: () => DEFAULT_QUEUE_SETTINGS,
  onSave: () => notifyDataChanged('tempo.queue', true),
  versionField: null,
});

/**
 * Queue Service - manages task persistence and operations
 */
export class QueueService {
  // =========================================================================
  // SETTINGS
  // =========================================================================

  static getSettings(): QueueSettings {
    try {
      const stored = settingsStorage.getOrNull();
      if (stored) {
        return { ...DEFAULT_QUEUE_SETTINGS, ...stored };
      }
    } catch (error) {
      log.error('Failed to load queue settings', error);
    }
    return DEFAULT_QUEUE_SETTINGS;
  }

  static saveSettings(settings: Partial<QueueSettings>): void {
    try {
      const current = this.getSettings();
      const updated = { ...current, ...settings };
      settingsStorage.save(updated);
      log.info('Queue settings saved');
    } catch (error) {
      log.error('Failed to save queue settings', error);
    }
  }

  /**
   * Subscribe to engine changes for tasks and settings.
   * Call from QueueView onMount. Returns unsubscribe function.
   */
  static subscribeToChanges(callbacks: {
    onTasksChange?: (tasks: QueueTask[]) => void;
    onSettingsChange?: (settings: QueueSettings) => void;
  }): () => void {
    const unsubscribers: (() => void)[] = [];

    if (callbacks.onTasksChange) {
      unsubscribers.push(
        tasksStorage.subscribe((tasks) => {
          callbacks.onTasksChange!(tasks);
        })
      );
    }

    if (callbacks.onSettingsChange) {
      unsubscribers.push(
        settingsStorage.subscribe((settings) => {
          callbacks.onSettingsChange!({ ...DEFAULT_QUEUE_SETTINGS, ...settings });
        })
      );
    }

    return () => unsubscribers.forEach((unsub) => unsub());
  }

  static hasSetStrategy(): boolean {
    try {
      const stored = settingsStorage.getOrNull();
      if (stored) {
        return stored.suggestionStrategy !== undefined;
      }
    } catch {
      // ignore
    }
    return false;
  }

  // =========================================================================
  // TASK CRUD
  // =========================================================================

  static async getAllTasks(): Promise<QueueTask[]> {
    try {
      // Cast to QueueTask[] since the schema matches our interface
      const tasks = tasksStorage.get() as unknown as QueueTask[];

      // Enrich with computed fields
      return tasks.map((task) => ({
        ...task,
        effectivePriority: calculateEffectivePriority(task),
        ageInDays: calculateAgeInDays(task.createdAt),
      }));
    } catch (error) {
      log.error('Failed to load tasks', error);
      // Don't silently return empty - let caller handle the error
      // But for backward compatibility during migration, return empty
      // TODO: Once all callers handle errors, throw here
      return [];
    }
  }

  static async getBacklogTasks(): Promise<QueueTask[]> {
    const tasks = await this.getAllTasks();
    const backlog = tasks.filter((t) => t.status === 'backlog');

    // Group by priority
    const grouped: Record<TaskPriority, QueueTask[]> = {
      urgent: [],
      high: [],
      medium: [],
      low: [],
    };

    for (const task of backlog) {
      grouped[task.priority].push(task);
    }

    // Sort each group: by sortOrder if set, then by effectivePriority
    for (const priority of PRIORITY_ORDER) {
      grouped[priority].sort((a, b) => {
        // Tasks with sortOrder come first, sorted by sortOrder
        if (a.sortOrder !== undefined && b.sortOrder !== undefined) {
          return a.sortOrder - b.sortOrder;
        }
        if (a.sortOrder !== undefined) return -1;
        if (b.sortOrder !== undefined) return 1;
        // Fall back to effectivePriority
        return (b.effectivePriority || 0) - (a.effectivePriority || 0);
      });
    }

    // Flatten in priority order
    return [...grouped.urgent, ...grouped.high, ...grouped.medium, ...grouped.low];
  }

  static async getTaskById(id: string): Promise<QueueTask | null> {
    const tasks = await this.getAllTasks();
    return tasks.find((t) => t.id === id) || null;
  }

  static async createTask(data: {
    title: string;
    description?: string;
    duration: number;
    priority?: TaskPriority;
    isFrog?: boolean;
    dueDate?: string | null;
    tags?: string[];
    source?: TaskSource;
    stageId?: string;
    mentions?: Array<{ entryId: string; entryName: string }>;
    // Additional fields from brain dump AI extraction
    difficulty?: DifficultyLevel;
    taskCategory?: TaskCategory;
    projectType?: string;
  }): Promise<QueueTask> {
    const now = new Date().toISOString();
    const task: QueueTask = {
      id: nanoid(),
      title: data.title,
      description: data.description,
      duration: data.duration || this.getSettings().defaultDuration,
      priority: data.priority || 'medium',
      isFrog: data.isFrog || false,
      dueDate: data.dueDate,
      tags: data.tags,
      source: data.source || { type: 'manual', extractedAt: now },
      status: 'backlog',
      createdAt: now,
      lastUpdated: now,
      stageId: data.stageId,
      mentions: data.mentions,
      // Include AI-extracted metadata
      difficulty: data.difficulty,
      taskCategory: data.taskCategory,
      projectType: data.projectType,
    };

    const tasks = await this.getAllTasks();
    tasks.push(task);
    await this.saveTasks(tasks);

    log.info(`Created task: ${task.title}`);

    // Track milestone for onboarding
    TempoOnboardingService.trackTaskCreated();

    return {
      ...task,
      effectivePriority: calculateEffectivePriority(task),
      ageInDays: 0,
    };
  }

  static async createBulkTasks(
    lines: string[],
    defaultPriority: TaskPriority = 'medium'
  ): Promise<QueueTask[]> {
    const now = new Date().toISOString();
    const created: QueueTask[] = [];

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      // Parse hashtags from line (e.g., "#project-name" or "#urgent")
      const hashtagRegex = /#([a-z0-9][a-z0-9-]*[a-z0-9]|[a-z0-9])/gi;
      const hashtagMatches = trimmed.match(hashtagRegex);
      const tags: string[] = hashtagMatches
        ? hashtagMatches.map((tag) => tag.slice(1).toLowerCase())
        : [];

      // Remove hashtags from title
      const workingLine = trimmed.replace(hashtagRegex, '').trim();

      // Parse duration from line (e.g., "task name - 30m" or "task name (1h)")
      const durationMatch =
        workingLine.match(/[-–]\s*(\d+)\s*m(?:in)?s?$/i) ||
        workingLine.match(/\((\d+)\s*m(?:in)?s?\)$/i) ||
        workingLine.match(/[-–]\s*(\d+(?:\.\d+)?)\s*h(?:ours?)?$/i) ||
        workingLine.match(/\((\d+(?:\.\d+)?)\s*h(?:ours?)?\)$/i);

      let duration = this.getSettings().defaultDuration;
      let title = workingLine;

      if (durationMatch) {
        const value = parseFloat(durationMatch[1]);
        // Check if it's hours
        if (workingLine.toLowerCase().includes('h')) {
          duration = Math.round(value * 60);
        } else {
          duration = Math.round(value);
        }
        // Remove duration from title
        title = workingLine.replace(durationMatch[0], '').trim();
      }

      // Check for FROG marker
      const isFrog = /\bfrog\b/i.test(title);
      if (isFrog) {
        title = title.replace(/\bfrog\b/i, '').trim();
      }

      // Clean up trailing dashes or parentheses
      title = title
        .replace(/[-–]\s*$/, '')
        .replace(/\(\s*\)$/, '')
        .trim();

      if (!title) continue;

      const task: QueueTask = {
        id: nanoid(),
        title,
        duration,
        priority: isFrog ? 'high' : defaultPriority,
        isFrog,
        tags: tags.length > 0 ? tags : undefined,
        source: { type: 'import', extractedAt: now },
        status: 'backlog',
        createdAt: now,
        lastUpdated: now,
      };

      created.push(task);
    }

    if (created.length > 0) {
      const tasks = await this.getAllTasks();
      tasks.push(...created);
      await this.saveTasks(tasks);
      log.info(`Bulk created ${created.length} tasks`);
    }

    return created.map((t) => ({
      ...t,
      effectivePriority: calculateEffectivePriority(t),
      ageInDays: 0,
    }));
  }

  static async updateTask(id: string, updates: Partial<QueueTask>): Promise<QueueTask | null> {
    const tasks = await this.getAllTasks();
    const index = tasks.findIndex((t) => t.id === id);

    if (index === -1) {
      log.warn(`Task not found: ${id}`);
      return null;
    }

    const updated: QueueTask = {
      ...tasks[index],
      ...updates,
      lastUpdated: new Date().toISOString(),
    };

    tasks[index] = updated;
    await this.saveTasks(tasks);

    log.info(`Updated task: ${updated.title}`);
    return {
      ...updated,
      effectivePriority: calculateEffectivePriority(updated),
      ageInDays: calculateAgeInDays(updated.createdAt),
    };
  }

  /**
   * Update mentions for a task by title and source.
   * Used after brain dump processing to match @mention names to Ledger entries.
   */
  static async updateTaskMentions(
    title: string,
    mentions: Array<{ entryId: string; entryName: string }>
  ): Promise<QueueTask | null> {
    const tasks = await this.getAllTasks();
    // Find the most recent task with matching title and brain-dump source
    const index = tasks.findIndex((t) => t.title === title && t.source?.type === 'brain-dump');

    if (index === -1) {
      log.warn(`Task not found for mention update: ${title}`);
      return null;
    }

    const updated: QueueTask = {
      ...tasks[index],
      mentions,
      lastUpdated: new Date().toISOString(),
    };

    tasks[index] = updated;
    await this.saveTasks(tasks);

    log.info(`Updated mentions for task: ${updated.title}`, { mentions });
    return {
      ...updated,
      effectivePriority: calculateEffectivePriority(updated),
      ageInDays: calculateAgeInDays(updated.createdAt),
    };
  }

  /**
   * Update a single mention in a task by matching the original name.
   * Used after user resolves an ambiguous or unmatched mention in the resolver modal.
   */
  static async updateTaskMentionsByOriginalName(
    originalName: string,
    entryId: string,
    entryName: string
  ): Promise<QueueTask | null> {
    const tasks = await this.getAllTasks();
    // Find any task that has a mention matching the original name (with empty or different entryId)
    const index = tasks.findIndex((t) =>
      t.mentions?.some((m) => m.entryName.toLowerCase() === originalName.toLowerCase())
    );

    if (index === -1) {
      log.warn(`Task not found for mention resolution: ${originalName}`);
      return null;
    }

    // Update the mention with the resolved entryId and entryName
    const updatedMentions =
      tasks[index].mentions?.map((m) =>
        m.entryName.toLowerCase() === originalName.toLowerCase() ? { entryId, entryName } : m
      ) || [];

    const updated: QueueTask = {
      ...tasks[index],
      mentions: updatedMentions,
      lastUpdated: new Date().toISOString(),
    };

    tasks[index] = updated;
    await this.saveTasks(tasks);

    log.info(`Resolved mention "${originalName}" to "${entryName}" (${entryId})`);
    return {
      ...updated,
      effectivePriority: calculateEffectivePriority(updated),
      ageInDays: calculateAgeInDays(updated.createdAt),
    };
  }

  static async deleteTask(id: string): Promise<boolean> {
    const tasks = await this.getAllTasks();
    const filtered = tasks.filter((t) => t.id !== id);

    if (filtered.length === tasks.length) {
      return false;
    }

    await this.saveTasks(filtered);
    log.info(`Deleted task: ${id}`);
    return true;
  }

  static async discardTask(id: string): Promise<QueueTask | null> {
    return this.updateTask(id, { status: 'discarded' });
  }

  /**
   * Undo a discarded task - restore it back to backlog
   * @param taskId - The ID of the task to restore
   * @returns The restored task or null if not found
   */
  static async undoDiscard(taskId: string): Promise<QueueTask | null> {
    const tasks = await this.getAllTasks();
    const task = tasks.find((t) => t.id === taskId);

    if (!task) {
      log.warn(`Cannot undo discard: task not found: ${taskId}`);
      return null;
    }

    if (task.status !== 'discarded') {
      log.warn(`Cannot undo discard: task is not discarded: ${taskId}`);
      return null;
    }

    task.status = 'backlog';
    task.lastUpdated = new Date().toISOString();

    await this.saveTasks(tasks);
    log.info(`Restored discarded task: ${task.title}`);

    return {
      ...task,
      effectivePriority: calculateEffectivePriority(task),
      ageInDays: calculateAgeInDays(task.createdAt),
    };
  }

  /**
   * Complete a task. Task MUST be linked to a session to be completed.
   *
   * @param id - Task ID
   * @param sessionId - Optional session ID. If not provided, uses task's scheduledSessionId.
   * @returns Updated task or null if task not found or not linked to session
   */
  static async completeTask(id: string, sessionId?: string): Promise<QueueTask | null> {
    const task = await this.getTaskById(id);
    if (!task) {
      log.warn(`completeTask: Task ${id} not found`);
      return null;
    }

    // Determine session to link to
    const targetSessionId = sessionId || task.scheduledSessionId;

    if (!targetSessionId) {
      log.warn(
        `completeTask: Task "${task.title}" has no session - must be added to a session first`
      );
      return null;
    }

    const result = await this.updateTask(id, {
      status: 'completed',
      completedAt: new Date().toISOString(),
      scheduledSessionId: targetSessionId,
    });

    // Track milestone for onboarding
    if (result) {
      TempoOnboardingService.trackTaskCompleted();
    }

    return result;
  }

  /**
   * Complete a backlog task by first scheduling it to today's session,
   * then marking it as completed. If today's session doesn't exist, creates it.
   * For already-scheduled tasks, completes them in their existing session.
   *
   * @param id - Task ID
   * @returns Updated task or null if task not found
   */
  static async completeTaskToToday(id: string): Promise<QueueTask | null> {
    const task = await this.getTaskById(id);
    if (!task) {
      log.warn(`completeTaskToToday: Task ${id} not found`);
      return null;
    }

    if (task.status === 'completed') {
      log.info(`completeTaskToToday: Task "${task.title}" already completed`);
      return task;
    }

    if (task.status === 'discarded') {
      log.warn(`completeTaskToToday: Cannot complete discarded task "${task.title}"`);
      return null;
    }

    // If the task already has a session, just complete it in that session
    if (task.scheduledSessionId) {
      return this.completeTask(id);
    }

    // For backlog tasks without a session: schedule to today's session first
    const scheduleResult = await this.addTaskToSession(id, getLocalToday());
    if (!scheduleResult.success) {
      log.error(
        `completeTaskToToday: Failed to schedule task "${task.title}" to today: ${scheduleResult.message}`
      );
      return null;
    }

    // Now complete the task (will use the newly set scheduledSessionId)
    return this.completeTask(id);
  }

  // =========================================================================
  // PRIORITY OPERATIONS
  // =========================================================================

  static async updatePriority(id: string, priority: TaskPriority): Promise<QueueTask | null> {
    return this.updateTask(id, { priority });
  }

  static async toggleFrog(id: string): Promise<QueueTask | null> {
    const task = await this.getTaskById(id);
    if (!task) return null;
    return this.updateTask(id, { isFrog: !task.isFrog });
  }

  static async setDueDate(id: string, dueDate: string | undefined): Promise<QueueTask | null> {
    return this.updateTask(id, { dueDate });
  }

  // =========================================================================
  // SCHEDULING
  // =========================================================================

  static async scheduleTask(id: string, targetDate: string): Promise<QueueTask | null> {
    return this.updateTask(id, {
      status: 'scheduled',
      scheduledFor: targetDate,
    });
  }

  /**
   * Add a task directly to a session for the given date.
   * If a session exists, adds the task as a new focus block.
   * If no session exists, creates a new session with the task.
   *
   * @param taskId - The task ID to add
   * @param targetDate - The date in YYYY-MM-DD format
   * @returns Object with success status and message for user feedback
   */
  static async addTaskToSession(
    taskId: string,
    targetDate: string
  ): Promise<{
    success: boolean;
    message: string;
    sessionCreated: boolean;
  }> {
    const task = await this.getTaskById(taskId);
    if (!task) {
      return { success: false, message: 'Task not found', sessionCreated: false };
    }

    const sessionService = new SessionStorageService();
    const existingSession = await sessionService.getSession(targetDate);

    // Create the focus block (StoryBlock) from the task
    const storyBlock: Omit<StoryBlock, 'id' | 'progress'> = {
      title: task.title,
      totalDuration: task.duration,
      taskIds: [task.id],
      timeBoxes: [
        {
          type: 'work' as const,
          duration: task.duration,
          status: 'todo' as const,
          tasks: task.description
            ? [
                {
                  title: task.description,
                  duration: 0,
                  status: 'todo' as const,
                },
              ]
            : undefined,
        },
      ],
    };

    try {
      if (existingSession) {
        // Add to existing session
        const updatedStoryBlocks = [
          ...existingSession.storyBlocks,
          {
            ...storyBlock,
            id: `story-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
            progress: 0,
          },
        ];

        await sessionService.updateSessionMetadata(targetDate, {
          storyBlocks: updatedStoryBlocks,
          totalDuration: existingSession.totalDuration + task.duration,
        });

        // Mark task as scheduled with session reference
        await this.updateTask(taskId, {
          status: 'scheduled',
          scheduledFor: targetDate,
          scheduledSessionId: targetDate,
        });

        log.info(`Added task "${task.title}" to existing session for ${targetDate}`);
        return {
          success: true,
          message: `Added to ${targetDate === getLocalToday() ? "today's" : "tomorrow's"} session`,
          sessionCreated: false,
        };
      } else {
        // Create new session with this task
        await sessionService.createSession({
          date: targetDate,
          storyBlocks: [storyBlock],
          totalDuration: task.duration,
          status: 'planned',
        });

        // Mark task as scheduled with session reference
        await this.updateTask(taskId, {
          status: 'scheduled',
          scheduledFor: targetDate,
          scheduledSessionId: targetDate,
        });

        log.info(`Created new session for ${targetDate} with task "${task.title}"`);
        return {
          success: true,
          message: `Created ${targetDate === getLocalToday() ? "today's" : "tomorrow's"} session with this task`,
          sessionCreated: true,
        };
      }
    } catch (error) {
      log.error(`Failed to add task to session for ${targetDate}:`, error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to add task to session',
        sessionCreated: false,
      };
    }
  }

  /**
   * Schedule task for today - adds directly to today's session
   */
  static async scheduleTaskForToday(taskId: string): Promise<{
    success: boolean;
    message: string;
    sessionCreated: boolean;
  }> {
    return this.addTaskToSession(taskId, getLocalToday());
  }

  /**
   * Schedule task for tomorrow - adds directly to tomorrow's session
   */
  static async scheduleTaskForTomorrow(taskId: string): Promise<{
    success: boolean;
    message: string;
    sessionCreated: boolean;
  }> {
    return this.addTaskToSession(taskId, getLocalTomorrow());
  }

  static async unscheduleTask(id: string): Promise<QueueTask | null> {
    return this.updateTask(id, {
      status: 'backlog',
      scheduledFor: undefined,
      scheduledSessionId: undefined,
    });
  }

  static async getScheduledTasksForDate(date: string): Promise<QueueTask[]> {
    const tasks = await this.getAllTasks();
    return tasks.filter((t) => t.status === 'scheduled' && t.scheduledFor === date);
  }

  // =========================================================================
  // REORDERING
  // =========================================================================

  /**
   * Reorder tasks within a priority group
   * @param taskIds - Array of task IDs in the desired order
   * @param priority - The priority group being reordered
   */
  static async reorderTasks(taskIds: string[], priority: TaskPriority): Promise<void> {
    const tasks = await this.getAllTasks();

    // Assign sortOrder based on position in array
    for (let i = 0; i < taskIds.length; i++) {
      const task = tasks.find((t) => t.id === taskIds[i]);
      if (task && task.priority === priority) {
        task.sortOrder = i;
        task.lastUpdated = new Date().toISOString();
      }
    }

    await this.saveTasks(tasks);
    log.info(`Reordered ${taskIds.length} tasks in ${priority} priority`);
  }

  /**
   * Move a task to a different priority and optionally set its position
   * @param taskId - The task to move
   * @param newPriority - The new priority level
   * @param position - Optional position in the new priority group (0 = top)
   */
  static async moveTaskToPriority(
    taskId: string,
    newPriority: TaskPriority,
    position?: number
  ): Promise<QueueTask | null> {
    const tasks = await this.getAllTasks();
    const task = tasks.find((t) => t.id === taskId);

    if (!task) {
      log.warn(`Task not found: ${taskId}`);
      return null;
    }

    const oldPriority = task.priority;
    task.priority = newPriority;
    task.lastUpdated = new Date().toISOString();

    // If position specified, set sortOrder
    if (position !== undefined) {
      // Get tasks in the new priority group and reorder
      const groupTasks = tasks
        .filter((t) => t.status === 'backlog' && t.priority === newPriority && t.id !== taskId)
        .sort((a, b) => (a.sortOrder ?? Infinity) - (b.sortOrder ?? Infinity));

      // Insert at position and reassign sortOrders
      groupTasks.splice(position, 0, task);
      for (let i = 0; i < groupTasks.length; i++) {
        const t = tasks.find((x) => x.id === groupTasks[i].id);
        if (t) t.sortOrder = i;
      }
    } else {
      // Clear sortOrder, let it sort by effectivePriority
      task.sortOrder = undefined;
    }

    await this.saveTasks(tasks);
    log.info(`Moved task "${task.title}" from ${oldPriority} to ${newPriority}`);

    return {
      ...task,
      effectivePriority: calculateEffectivePriority(task),
      ageInDays: calculateAgeInDays(task.createdAt),
    };
  }

  /**
   * Clear all sort orders for a priority group (reset to effectivePriority sorting)
   */
  static async clearSortOrder(priority: TaskPriority): Promise<void> {
    const tasks = await this.getAllTasks();

    for (const task of tasks) {
      if (task.priority === priority && task.sortOrder !== undefined) {
        task.sortOrder = undefined;
        task.lastUpdated = new Date().toISOString();
      }
    }

    await this.saveTasks(tasks);
    log.info(`Cleared sort order for ${priority} priority`);
  }

  // =========================================================================
  // SESSION PLANNING
  // =========================================================================

  static async suggestTasksForSession(
    availableMinutes: number,
    strategy?: SuggestionStrategy
  ): Promise<SessionSuggestion> {
    const effectiveStrategy = strategy || this.getSettings().suggestionStrategy;
    const backlogTasks = await this.getBacklogTasks();

    // Sort based on strategy
    const sorted = [...backlogTasks].sort((a, b) => {
      switch (effectiveStrategy) {
        case 'priority':
          // Already sorted by effective priority from getBacklogTasks
          return (b.effectivePriority || 0) - (a.effectivePriority || 0);

        case 'quick-wins':
          // Shorter tasks first
          return a.duration - b.duration;

        case 'due-date':
          // Tasks with due dates first, sorted by due date
          if (a.dueDate && !b.dueDate) return -1;
          if (!a.dueDate && b.dueDate) return 1;
          if (a.dueDate && b.dueDate) {
            return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
          }
          return (b.effectivePriority || 0) - (a.effectivePriority || 0);

        case 'balanced':
          // Mix: prioritize frogs, then alternate by duration
          if (a.isFrog && !b.isFrog) return -1;
          if (!a.isFrog && b.isFrog) return 1;
          // Then by effective priority
          return (b.effectivePriority || 0) - (a.effectivePriority || 0);

        default:
          return 0;
      }
    });

    // Fill the available time
    const selected: QueueTask[] = [];
    let totalDuration = 0;

    for (const task of sorted) {
      if (totalDuration + task.duration <= availableMinutes) {
        selected.push(task);
        totalDuration += task.duration;
      }
    }

    return {
      tasks: selected,
      totalDuration,
      utilizationPercent: Math.round((totalDuration / availableMinutes) * 100),
      frogsIncluded: selected.filter((t) => t.isFrog).length,
    };
  }

  // =========================================================================
  // STATISTICS
  // =========================================================================

  static async getStats(): Promise<{
    totalBacklog: number;
    totalDuration: number;
    frogCount: number;
    overdueCount: number;
    byPriority: Record<TaskPriority, number>;
  }> {
    const tasks = await this.getBacklogTasks();
    const today = getLocalToday();

    const byPriority: Record<TaskPriority, number> = {
      urgent: 0,
      high: 0,
      medium: 0,
      low: 0,
    };

    let totalDuration = 0;
    let frogCount = 0;
    let overdueCount = 0;

    for (const task of tasks) {
      byPriority[task.priority]++;
      totalDuration += task.duration;
      if (task.isFrog) frogCount++;
      if (task.dueDate && task.dueDate < today) overdueCount++;
    }

    return {
      totalBacklog: tasks.length,
      totalDuration,
      frogCount,
      overdueCount,
      byPriority,
    };
  }

  // =========================================================================
  // SESSION EXTRACTION
  // =========================================================================

  /**
   * Extract incomplete work from a session and create backlog tasks
   * Used during session closeout to preserve unfinished work
   *
   * @param session - The session to extract from
   * @param focusBlockIds - Optional IDs of specific focus blocks to extract (if empty, extracts all incomplete)
   * @returns Array of created backlog tasks
   */
  static async extractFromSession(
    session: Session,
    focusBlockIds?: string[]
  ): Promise<QueueTask[]> {
    const now = new Date().toISOString();
    const createdTasks: QueueTask[] = [];

    for (const block of session.storyBlocks) {
      // Skip if specific blocks requested and this isn't one of them
      if (focusBlockIds && focusBlockIds.length > 0 && !focusBlockIds.includes(block.id)) {
        continue;
      }

      // Check if block has incomplete work timeboxes
      const incompleteTimeboxes = block.timeBoxes.filter(
        (tb) => tb.status !== 'completed' && tb.type === 'work'
      );

      if (incompleteTimeboxes.length === 0) continue;

      // Calculate incomplete duration
      const incompleteDuration = incompleteTimeboxes.reduce((sum, tb) => sum + tb.duration, 0);

      // Check if any timebox had a frog task
      const hasFrog = incompleteTimeboxes.some((tb) => tb.tasks?.some((t) => t.isFrog));

      // Create a backlog task for this focus block
      const task: QueueTask = {
        id: `task-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        title: block.title || 'Untitled Focus Block',
        description: `Extracted from session on ${session.date}. ${incompleteTimeboxes.length} incomplete timebox(es).`,
        duration: incompleteDuration,
        priority: hasFrog ? 'high' : 'medium',
        isFrog: hasFrog,
        status: 'backlog',
        source: {
          type: 'session-closeout',
          sessionDate: session.date,
          focusBlockId: block.id,
          focusBlockTitle: block.title,
          extractedAt: now,
        },
        createdAt: now,
        lastUpdated: now,
      };

      createdTasks.push(task);
    }

    // Save all created tasks
    if (createdTasks.length > 0) {
      const existingTasks = await this.getAllTasks();
      await this.saveTasks([...existingTasks, ...createdTasks]);
      log.info(`Extracted ${createdTasks.length} tasks from session ${session.date}`);
    }

    return createdTasks;
  }

  /**
   * Create multiple tasks from brain dump processing
   * Converts ProcessedTask format to QueueTask and saves to storage
   *
   * @param tasks - Array of tasks to create with minimal required fields
   * @returns Array of created QueueTask objects
   */
  static async createTasksFromProcessing(
    tasks: Array<{
      id?: string;
      title: string;
      duration: number;
      description?: string;
      difficulty?: DifficultyLevel;
      taskCategory?: TaskCategory;
      projectType?: string;
      isFrog?: boolean;
      storyId?: string;
      priority?: TaskPriority;
      tags?: string[];
      dueDate?: string | null;
      // Task decomposition fields
      isDecomposed?: boolean;
      parentTaskId?: string;
      subtaskIds?: string[];
    }>
  ): Promise<QueueTask[]> {
    const now = new Date().toISOString();

    // Build a map from original task IDs to new QueueTask IDs
    // This is needed to properly link subtasks to their parents
    const idMap = new Map<string, string>();

    // First pass: generate IDs for all tasks
    tasks.forEach((task, index) => {
      const originalId = task.id || `temp-${index}`;
      const newId = `task-${Date.now()}-${index}-${Math.random().toString(36).substring(2, 9)}`;
      idMap.set(originalId, newId);
    });

    // Filter out decomposed parent tasks (isDecomposed=true with duration=0)
    // These are container tasks that exist only to group subtasks conceptually.
    // The actual work items are the subtasks themselves.
    const workTasks = tasks.filter((task) => {
      if (task.isDecomposed && task.duration === 0) {
        log.debug(`Skipping decomposed parent task (container): "${task.title}"`);
        return false;
      }
      return true;
    });

    const queueTasks: QueueTask[] = workTasks.map((task, index) => {
      const originalId = task.id || `temp-${index}`;
      const taskId =
        idMap.get(originalId) ||
        `task-${Date.now()}-${index}-${Math.random().toString(36).substring(2, 9)}`;

      // Resolve parentTaskId to the new ID if this is a subtask
      let resolvedParentId: string | undefined;
      if (task.parentTaskId) {
        resolvedParentId = idMap.get(task.parentTaskId);
        // Note: The parent itself is filtered out (it's a container),
        // but we keep the parentTaskId for conceptual linking
        if (!resolvedParentId) {
          // Parent was filtered out, use the original ID for reference
          resolvedParentId = task.parentTaskId;
        }
      }

      return {
        id: taskId,
        title: task.title,
        description: task.description || '',
        duration: task.duration,
        priority: task.priority || (task.isFrog ? 'high' : 'medium'),
        isFrog: task.isFrog || false,
        status: 'backlog' as const,
        source: {
          type: 'brain-dump' as const,
          extractedAt: now,
          focusBlockTitle: task.storyId,
        },
        difficulty: task.difficulty,
        taskCategory: task.taskCategory,
        projectType: task.projectType,
        tags: task.tags,
        dueDate: task.dueDate,
        createdAt: now,
        lastUpdated: now,
        // Preserve parent reference for subtasks (useful for session grouping)
        parentTaskId: resolvedParentId,
      };
    });

    const existingTasks = await this.getAllTasks();
    await this.saveTasks([...existingTasks, ...queueTasks]);

    const subtaskCount = queueTasks.filter((t) => t.parentTaskId).length;
    log.info(
      `Created ${queueTasks.length} tasks from brain dump processing (${subtaskCount} are subtasks)`
    );
    return queueTasks;
  }

  // =========================================================================
  // PRIVATE HELPERS
  // =========================================================================

  private static async saveTasks(tasks: QueueTask[]): Promise<void> {
    // Strip computed fields before saving
    const toStore = tasks.map(
      ({ effectivePriority: _effectivePriority, ageInDays: _ageInDays, ...rest }) => rest
    );
    // Cast is safe because we're stripping computed fields from valid QueueTask objects
    tasksStorage.save(toStore as unknown as QueueTasksStorage);
  }

  // =========================================================================
  // BULK OPERATIONS
  // =========================================================================

  /**
   * Bulk update priority for tasks matching project types
   * Used to reorganize queue by moving projects to different priority levels
   *
   * @param projectTypes - Array of project type names to match
   * @param newPriority - The new priority level to set
   * @param matchTags - Also match against tags (optional, defaults to true)
   * @returns Number of tasks updated
   */
  static async bulkUpdatePriorityByProject(
    projectTypes: string[],
    newPriority: TaskPriority,
    matchTags: boolean = true
  ): Promise<number> {
    const tasks = await this.getAllTasks();
    const normalizedProjects = projectTypes.map((p) => p.toLowerCase());
    let updatedCount = 0;

    for (const task of tasks) {
      let shouldUpdate = false;

      // Check projectType field
      if (task.projectType) {
        const normalizedProjectType = task.projectType.toLowerCase();
        if (normalizedProjects.some((p) => normalizedProjectType.includes(p))) {
          shouldUpdate = true;
        }
      }

      // Check tags if enabled
      if (matchTags && task.tags) {
        const normalizedTags = task.tags.map((t) => t.toLowerCase());
        if (normalizedProjects.some((p) => normalizedTags.includes(p))) {
          shouldUpdate = true;
        }
      }

      // Check title as fallback (for tasks that might have project name in title)
      if (!shouldUpdate) {
        const normalizedTitle = task.title.toLowerCase();
        if (normalizedProjects.some((p) => normalizedTitle.includes(p))) {
          shouldUpdate = true;
        }
      }

      if (shouldUpdate && task.priority !== newPriority) {
        task.priority = newPriority;
        task.lastUpdated = new Date().toISOString();
        updatedCount++;
      }
    }

    if (updatedCount > 0) {
      await this.saveTasks(tasks);
      log.info(`Bulk updated ${updatedCount} tasks to ${newPriority} priority`, { projectTypes });
    }

    return updatedCount;
  }

  /**
   * Reorganize queue by moving projects to Later (low priority)
   * and bringing other projects to the top (high/urgent priority)
   *
   * @param laterProjects - Projects to move to Later (low priority)
   * @param firstProjects - Projects to move to top of queue (high priority)
   * @returns Summary of changes made
   */
  static async reorganizeQueueByProject(
    laterProjects: string[],
    firstProjects: string[]
  ): Promise<{
    laterCount: number;
    firstCount: number;
    totalUpdated: number;
  }> {
    const laterCount = await this.bulkUpdatePriorityByProject(laterProjects, 'low');
    const firstCount = await this.bulkUpdatePriorityByProject(firstProjects, 'high');

    return {
      laterCount,
      firstCount,
      totalUpdated: laterCount + firstCount,
    };
  }

  // =========================================================================
  // MIGRATION FROM OLD TASK PERSISTENCE
  // =========================================================================

  static async migrateFromOldStorage(): Promise<number> {
    const OLD_STORAGE_KEY = 'tempo_tasks';
    try {
      const oldData = localStorage.getItem(OLD_STORAGE_KEY);
      if (!oldData) return 0;

      const oldTasks = JSON.parse(oldData);
      const backlogTasks = oldTasks.filter((t: { status: string }) => t.status === 'backlog');

      if (backlogTasks.length === 0) return 0;

      // Transform to new format
      const migrated: QueueTask[] = backlogTasks.map((t: Record<string, unknown>) => ({
        id: (t.id as string) || nanoid(),
        title: (t.title as string) || 'Untitled',
        description: t.description as string | undefined,
        duration: (t.duration as number) || 25,
        priority: (t.priority as TaskPriority) || 'medium',
        isFrog: (t.isFrog as boolean) || false,
        dueDate: undefined,
        source: (t.source as TaskSource) || {
          type: 'manual',
          extractedAt: new Date().toISOString(),
        },
        status: 'backlog' as const,
        createdAt: (t.createdAt as string) || new Date().toISOString(),
        lastUpdated: (t.lastUpdated as string) || new Date().toISOString(),
        tags: t.tags as string[] | undefined,
        difficulty: t.difficulty as QueueTask['difficulty'],
        taskCategory: t.taskCategory as QueueTask['taskCategory'],
      }));

      // Merge with any existing queue tasks
      const existing = await this.getAllTasks();
      const existingIds = new Set(existing.map((t) => t.id));
      const newTasks = migrated.filter((t) => !existingIds.has(t.id));

      if (newTasks.length > 0) {
        await this.saveTasks([...existing, ...newTasks]);
        log.info(`Migrated ${newTasks.length} tasks from old storage`);
      }

      return newTasks.length;
    } catch (error) {
      log.error('Failed to migrate from old storage', error);
      return 0;
    }
  }
}

// Re-export QueueSettings type for consumers
export type { QueueSettings };
