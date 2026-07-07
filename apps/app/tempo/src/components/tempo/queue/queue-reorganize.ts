/**
 * Queue Reorganization Utility
 *
 * This module provides utilities for bulk reorganizing the Tempo queue
 * based on project names. Useful for reprioritizing work across projects.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { QueueService } from './services/queue.service';
import type { TaskPriority } from '../lib/types';
import { logger } from '@shared/auth';

const log = logger.create('QueueReorganize');

/**
 * Project priority configuration
 * Maps project names to their desired priority level
 */
export interface ProjectPriorityConfig {
  /** Project name to match (case-insensitive, partial matching supported) */
  name: string;
  /** Target priority level */
  priority: TaskPriority;
}

/**
 * Reorganize queue based on project configuration
 *
 * @param config - Array of project priority configurations
 * @returns Summary of changes made
 *
 * @example
 * ```typescript
 * await reorganizeQueue([
 *   { name: 'Echoprax', priority: 'low' },
 *   { name: 'JustInCase', priority: 'low' },
 *   { name: 'Celander', priority: 'high' },
 *   { name: 'Nurture', priority: 'high' },
 * ]);
 * ```
 */
export async function reorganizeQueue(config: ProjectPriorityConfig[]): Promise<{
  success: boolean;
  updatedByProject: Record<string, number>;
  totalUpdated: number;
  errors: string[];
}> {
  const result = {
    success: true,
    updatedByProject: {} as Record<string, number>,
    totalUpdated: 0,
    errors: [] as string[],
  };

  try {
    // Group configs by priority for efficient bulk updates
    const priorityGroups: Record<TaskPriority, string[]> = {
      urgent: [],
      high: [],
      medium: [],
      low: [],
    };

    for (const item of config) {
      priorityGroups[item.priority].push(item.name);
    }

    // Process each priority group
    for (const [priority, projects] of Object.entries(priorityGroups)) {
      if (projects.length === 0) continue;

      const count = await QueueService.bulkUpdatePriorityByProject(
        projects,
        priority as TaskPriority
      );

      for (const project of projects) {
        result.updatedByProject[project] = count;
      }
      result.totalUpdated += count;
    }

    log.info('Queue reorganization complete', {
      totalUpdated: result.totalUpdated,
      byProject: result.updatedByProject,
    });
  } catch (error) {
    result.success = false;
    const errorMessage = error instanceof Error ? error.message : String(error);
    result.errors.push(errorMessage);
    log.error('Queue reorganization failed', error);
  }

  return result;
}

/**
 * Predefined project priority configurations
 * Use these as templates for common reorganizations
 */
export const PROJECT_CONFIGS = {
  /**
   * Move Echoprax and JustInCase to Later, Celander and Nurture to top
   * This is the current product prioritization
   */
  productPrioritization: (): ProjectPriorityConfig[] => [
    { name: 'Echoprax', priority: 'low' },
    { name: 'JustInCase', priority: 'low' },
    { name: 'Celander', priority: 'high' },
    { name: 'Nurture', priority: 'high' },
  ],

  /**
   * Prioritize core apps (Tenure, Tempo) over secondary apps
   */
  coreFirst: (): ProjectPriorityConfig[] => [
    { name: 'Tenure', priority: 'urgent' },
    { name: 'Tempo', priority: 'urgent' },
    { name: 'BrainGate', priority: 'high' },
    { name: 'Echoprax', priority: 'low' },
    { name: 'JustInCase', priority: 'low' },
    { name: 'Celander', priority: 'low' },
    { name: 'Nurture', priority: 'low' },
  ],

  /**
   * Prioritize new apps (Celander, Nurture) over existing apps
   */
  newAppsFirst: (): ProjectPriorityConfig[] => [
    { name: 'Celander', priority: 'urgent' },
    { name: 'Nurture', priority: 'urgent' },
    { name: 'Tenure', priority: 'low' },
    { name: 'Tempo', priority: 'low' },
    { name: 'Echoprax', priority: 'low' },
    { name: 'JustInCase', priority: 'low' },
  ],

  /**
   * All apps to low priority (backburner everything)
   */
  everythingLater: (): ProjectPriorityConfig[] => [
    { name: 'Tenure', priority: 'low' },
    { name: 'Tempo', priority: 'low' },
    { name: 'BrainGate', priority: 'low' },
    { name: 'Echoprax', priority: 'low' },
    { name: 'JustInCase', priority: 'low' },
    { name: 'Celander', priority: 'low' },
    { name: 'Nurture', priority: 'low' },
  ],
};

/**
 * Execute the current product prioritization
 * Move Echoprax and JustInCase to Later, Celander and Nurture to top
 *
 * @returns Summary of changes made
 */
export async function applyProductPrioritization(): Promise<ReturnType<typeof reorganizeQueue>> {
  return reorganizeQueue(PROJECT_CONFIGS.productPrioritization());
}

/**
 * Console-friendly version for manual execution
 * Can be run in browser console as:
 * ```
 * await QueueReorganize.runProductPrioritization()
 * ```
 */
export async function runProductPrioritization(): Promise<void> {
  log.info('Reorganizing queue...');
  const result = await applyProductPrioritization();

  if (result.success) {
    log.info(`Updated ${result.totalUpdated} tasks`, result.updatedByProject);
  } else {
    log.error('Failed to reorganize queue:', result.errors.join(', '));
  }
}
