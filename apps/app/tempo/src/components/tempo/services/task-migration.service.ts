/**
 * Task Migration Service
 *
 * Migrates legacy tasks from tempo_tasks (TaskPersistenceService)
 * to tempo_queue_tasks (QueueService) format.
 *
 * This migration runs once on app startup if legacy data exists.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '@shared/auth';
import type { QueueTask } from '../queue/types';
import type { TaskSource, DifficultyLevel, TaskCategory, TaskPriority } from '../lib/types';

const log = logger.create('TaskMigration');

const LEGACY_STORAGE_KEY = 'tempo_tasks';
const QUEUE_STORAGE_KEY = 'tempo_queue_tasks';
const MIGRATION_FLAG_KEY = 'tempo_tasks_migrated';

interface LegacyTask {
  id: string;
  title: string;
  description?: string;
  duration: number;
  difficulty?: DifficultyLevel;
  taskCategory?: TaskCategory;
  projectType?: string;
  isFrog?: boolean;
  status?: string;
  source?: TaskSource;
  scheduledFor?: string;
  scheduledFocusBlockId?: string;
  priority?: TaskPriority;
  tags?: string[];
  createdAt?: string;
  lastUpdated?: string;
  completedAt?: string;
}

/**
 * Convert a legacy Task to QueueTask format
 */
function convertLegacyTask(legacyTask: LegacyTask): QueueTask {
  const now = new Date().toISOString();

  // Map legacy status to queue status
  let status: QueueTask['status'] = 'backlog';
  if (legacyTask.status === 'completed') {
    status = 'completed';
  } else if (legacyTask.status === 'scheduled') {
    status = 'scheduled';
  } else if (legacyTask.status === 'discarded') {
    status = 'discarded';
  }

  return {
    id: legacyTask.id,
    title: legacyTask.title,
    description: legacyTask.description || '',
    duration: legacyTask.duration,
    priority: legacyTask.priority || (legacyTask.isFrog ? 'high' : 'medium'),
    isFrog: legacyTask.isFrog || false,
    status,
    source: legacyTask.source || {
      type: 'import',
      extractedAt: now,
    },
    scheduledFor: legacyTask.scheduledFor,
    tags: legacyTask.tags,
    difficulty: legacyTask.difficulty,
    taskCategory: legacyTask.taskCategory,
    projectType: legacyTask.projectType,
    createdAt: legacyTask.createdAt || now,
    lastUpdated: legacyTask.lastUpdated || now,
    completedAt: legacyTask.completedAt,
  };
}

/**
 * Check if migration is needed
 */
export function isMigrationNeeded(): boolean {
  // Check if already migrated
  const migrated = localStorage.getItem(MIGRATION_FLAG_KEY);
  if (migrated === 'true') {
    return false;
  }

  // Check if there's legacy data
  const legacyData = localStorage.getItem(LEGACY_STORAGE_KEY);
  if (!legacyData) {
    // No legacy data, mark as migrated and return
    localStorage.setItem(MIGRATION_FLAG_KEY, 'true');
    return false;
  }

  try {
    const legacyTasks = JSON.parse(legacyData);
    return Array.isArray(legacyTasks) && legacyTasks.length > 0;
  } catch {
    return false;
  }
}

/**
 * Run the migration
 * @returns Object with migration results
 */
export async function migrateTasksToQueue(): Promise<{
  success: boolean;
  migratedCount: number;
  skippedCount: number;
  error?: string;
}> {
  log.info('Starting task migration from tempo_tasks to tempo_queue_tasks');

  try {
    // Check if already migrated
    if (localStorage.getItem(MIGRATION_FLAG_KEY) === 'true') {
      log.debug('Migration already completed, skipping');
      return { success: true, migratedCount: 0, skippedCount: 0 };
    }

    // Load legacy tasks
    const legacyData = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!legacyData) {
      log.debug('No legacy tasks found');
      localStorage.setItem(MIGRATION_FLAG_KEY, 'true');
      return { success: true, migratedCount: 0, skippedCount: 0 };
    }

    const legacyTasks: LegacyTask[] = JSON.parse(legacyData);
    if (!Array.isArray(legacyTasks) || legacyTasks.length === 0) {
      log.debug('Legacy tasks array is empty');
      localStorage.setItem(MIGRATION_FLAG_KEY, 'true');
      return { success: true, migratedCount: 0, skippedCount: 0 };
    }

    log.info(`Found ${legacyTasks.length} legacy tasks to migrate`);

    // Load existing queue tasks
    const existingData = localStorage.getItem(QUEUE_STORAGE_KEY);
    const existingTasks: QueueTask[] = existingData ? JSON.parse(existingData) : [];
    const existingIds = new Set(existingTasks.map((t) => t.id));

    // Convert and merge, skipping duplicates
    let migratedCount = 0;
    let skippedCount = 0;

    for (const legacyTask of legacyTasks) {
      if (existingIds.has(legacyTask.id)) {
        log.debug(`Skipping duplicate task: ${legacyTask.id}`);
        skippedCount++;
        continue;
      }

      const queueTask = convertLegacyTask(legacyTask);
      existingTasks.push(queueTask);
      existingIds.add(queueTask.id);
      migratedCount++;
    }

    // Save merged tasks
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(existingTasks));

    // Mark migration as complete
    localStorage.setItem(MIGRATION_FLAG_KEY, 'true');

    // Optionally backup and clear legacy data (keep backup for safety)
    localStorage.setItem(`${LEGACY_STORAGE_KEY}_backup`, legacyData);

    log.info(`Migration complete: ${migratedCount} migrated, ${skippedCount} skipped (duplicates)`);

    return { success: true, migratedCount, skippedCount };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    log.error('Migration failed:', error);
    return { success: false, migratedCount: 0, skippedCount: 0, error: errorMessage };
  }
}

/**
 * Reset migration flag (for testing/debugging)
 */
export function resetMigrationFlag(): void {
  localStorage.removeItem(MIGRATION_FLAG_KEY);
  log.info('Migration flag reset');
}
