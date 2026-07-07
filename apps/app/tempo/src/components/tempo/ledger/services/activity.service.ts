/**
 * Activity Service
 *
 * Manages project activity logging and retrieval for project dashboards.
 * Uses the unified sync engine via LedgerService - engine is guaranteed
 * via AuthProvider. Handles both explicit activity logs (task events) and
 * computed activities (comments, entry events) with smart merging and grouping.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { nanoid } from 'nanoid';
import {
  type AggregatedActivity,
  type LedgerStorage,
  LedgerStorageSchema,
} from '@shared/core';
import { LedgerService } from './ledger.service';
import { logger } from '@shared/auth';
import { getTacoSyncEngine } from '@shared/sync';

const log = logger.create('ActivityService');
const ENGINE_PATH = 'tempo.ledger';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Activity group for UI display - groups activities by time period
 */
export interface ActivityGroup {
  /** Period identifier: 'today', 'yesterday', 'this-week', 'last-week', 'older' */
  period: string;
  /** Human-readable label: "Today", "Yesterday", "This Week", etc. */
  label: string;
  /** Activities in this group, sorted by date descending */
  activities: AggregatedActivity[];
  /** Count of major activities (always visible) */
  majorCount: number;
  /** Count of minor activities (can be collapsed) */
  minorCount: number;
}

// =============================================================================
// STORAGE HELPERS
// =============================================================================

/**
 * Read storage from the unified sync engine.
 * Engine is guaranteed via AuthProvider.
 */
function getStorage(): LedgerStorage {
  const engine = getTacoSyncEngine();
  if (!engine) {
    throw new Error('Sync engine not available - ensure AuthProvider is mounted');
  }

  const stored = engine.read(ENGINE_PATH);
  if (!stored) {
    return createEmptyStorage();
  }

  const validated = LedgerStorageSchema.safeParse(stored);
  if (!validated.success) {
    log.error('Storage validation failed', validated.error);
    throw new Error('Storage corrupted - manual recovery needed');
  }

  return validated.data;
}

/**
 * Save storage to the unified sync engine.
 * Engine is guaranteed via AuthProvider.
 */
function saveStorage(storage: LedgerStorage): void {
  const engine = getTacoSyncEngine();
  if (!engine) {
    throw new Error('Sync engine not available - ensure AuthProvider is mounted');
  }

  storage.lastUpdated = new Date().toISOString();
  engine.write(ENGINE_PATH, storage);
}

function createEmptyStorage(): LedgerStorage {
  return {
    entries: [],
    relations: [],
    checkIns: [],
    events: [],
    comments: [],
    taskLinks: [],
    tagMetadata: [],
    entryCompositionPositions: [],
    compositionCollaborators: [],
    compositionComments: [],
    compositionActivities: [],
    linkLabels: [],
    lastUpdated: new Date().toISOString(),
    version: 8,
  };
}

// =============================================================================
// DATE HELPERS
// =============================================================================

/**
 * Get the period identifier for a given date
 */
function getDatePeriod(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  // Start of this week (Sunday)
  const thisWeekStart = new Date(today);
  thisWeekStart.setDate(thisWeekStart.getDate() - thisWeekStart.getDay());

  // Start of last week
  const lastWeekStart = new Date(thisWeekStart);
  lastWeekStart.setDate(lastWeekStart.getDate() - 7);

  const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  if (dateOnly >= today) {
    return 'today';
  } else if (dateOnly >= yesterday) {
    return 'yesterday';
  } else if (dateOnly >= thisWeekStart) {
    return 'this-week';
  } else if (dateOnly >= lastWeekStart) {
    return 'last-week';
  } else {
    return 'older';
  }
}

/**
 * Get human-readable label for a period
 */
function getPeriodLabel(period: string): string {
  switch (period) {
    case 'today':
      return 'Today';
    case 'yesterday':
      return 'Yesterday';
    case 'this-week':
      return 'This Week';
    case 'last-week':
      return 'Last Week';
    case 'older':
      return 'Older';
    default:
      return period;
  }
}

/**
 * Get period sort order (lower = more recent)
 */
function getPeriodOrder(period: string): number {
  switch (period) {
    case 'today':
      return 0;
    case 'yesterday':
      return 1;
    case 'this-week':
      return 2;
    case 'last-week':
      return 3;
    case 'older':
      return 4;
    default:
      return 5;
  }
}

// =============================================================================
// ACTIVITY SERVICE
// =============================================================================

export class ActivityService {
  /**
   * Log an activity to storage.
   * Use this for activities that can't be derived from other data (e.g., task events).
   */
  static logActivity(activity: Omit<AggregatedActivity, 'id' | 'createdAt'>): AggregatedActivity {
    const storage = getStorage();
    const now = new Date().toISOString();

    if (!storage.compositionActivities) {
      storage.compositionActivities = [];
    }

    const newActivity: AggregatedActivity = {
      ...activity,
      id: nanoid(),
      createdAt: now,
    };

    storage.compositionActivities.push(newActivity);
    saveStorage(storage);

    log.debug('Logged activity', {
      type: newActivity.type,
      compositionTag: newActivity.compositionTag,
    });
    return newActivity;
  }

  /**
   * Log a task-related activity
   */
  static logTaskActivity(
    compositionTag: string,
    type: 'task_added' | 'task_completed' | 'task_discarded',
    taskContent: string,
    metadata?: Record<string, unknown>
  ): AggregatedActivity {
    const isMajor = type === 'task_completed';
    return this.logActivity({
      type,
      compositionTag,
      content: taskContent,
      isMajor,
      metadata,
    });
  }

  /**
   * Log an entry-related activity (added/removed from project)
   */
  static logEntryActivity(
    compositionTag: string,
    type: 'entry_added' | 'entry_removed',
    entryId: string,
    entryName: string
  ): AggregatedActivity {
    const action = type === 'entry_added' ? 'added to' : 'removed from';
    return this.logActivity({
      type,
      compositionTag,
      entryId,
      entryName,
      content: `${entryName} ${action} project`,
      isMajor: type === 'entry_added',
    });
  }

  /**
   * Log a stage movement activity
   */
  static logStageMoved(
    compositionTag: string,
    entryId: string,
    entryName: string,
    fromStage: string,
    toStage: string
  ): AggregatedActivity {
    return this.logActivity({
      type: 'stage_moved',
      compositionTag,
      entryId,
      entryName,
      content: `${entryName} moved from ${fromStage} to ${toStage}`,
      isMajor: false,
      metadata: { fromStage, toStage },
    });
  }

  /**
   * Log a collaborator added activity
   */
  static logCollaboratorAdded(
    compositionTag: string,
    collaboratorEmail: string,
    collaboratorName?: string,
    inviterEmail?: string,
    inviterName?: string
  ): AggregatedActivity {
    const name = collaboratorName || collaboratorEmail;
    return this.logActivity({
      type: 'collaborator_added',
      compositionTag,
      content: `${name} joined the project`,
      isMajor: true,
      actorEmail: inviterEmail,
      actorName: inviterName,
      metadata: { collaboratorEmail, collaboratorName },
    });
  }

  /**
   * Log project lifecycle activities
   */
  static logProjectCreated(
    compositionTag: string,
    actorEmail?: string,
    actorName?: string
  ): AggregatedActivity {
    return this.logActivity({
      type: 'composition_created',
      compositionTag,
      content: `Project created`,
      isMajor: true,
      actorEmail,
      actorName,
    });
  }

  static logProjectUpdated(
    compositionTag: string,
    changes: string,
    actorEmail?: string,
    actorName?: string
  ): AggregatedActivity {
    return this.logActivity({
      type: 'composition_updated',
      compositionTag,
      content: changes,
      isMajor: false,
      actorEmail,
      actorName,
    });
  }

  /**
   * Get all activities for a project, merging stored and computed activities.
   * Stored activities: compositionActivities (task events, etc.)
   * Computed activities: from LedgerService.getAggregatedActivity() (comments, entry events)
   */
  static async getProjectActivities(
    compositionTag: string,
    limit = 100
  ): Promise<AggregatedActivity[]> {
    // Get stored activities
    const storage = getStorage();
    const storedActivities = (storage.compositionActivities || []).filter(
      (a) => a.compositionTag === compositionTag
    );

    // Get computed activities from LedgerService
    const computedActivities = await LedgerService.getAggregatedActivity(compositionTag, limit);

    // Merge and deduplicate
    const allActivities = [...storedActivities, ...computedActivities];

    // Deduplicate by ID (stored activities have priority)
    const seenIds = new Set<string>();
    const deduped = allActivities.filter((a) => {
      if (seenIds.has(a.id)) {
        return false;
      }
      seenIds.add(a.id);
      return true;
    });

    // Sort by date descending
    deduped.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    // Apply limit
    return deduped.slice(0, limit);
  }

  /**
   * Get activities grouped by time period for UI display.
   * Groups: Today, Yesterday, This Week, Last Week, Older
   */
  static async getGroupedActivities(compositionTag: string): Promise<ActivityGroup[]> {
    const activities = await this.getProjectActivities(compositionTag);

    // Group by period
    const groupMap = new Map<string, AggregatedActivity[]>();

    for (const activity of activities) {
      const period = getDatePeriod(activity.createdAt);
      if (!groupMap.has(period)) {
        groupMap.set(period, []);
      }
      groupMap.get(period)!.push(activity);
    }

    // Convert to ActivityGroup array
    const groups: ActivityGroup[] = [];

    for (const [period, periodActivities] of groupMap) {
      const majorCount = periodActivities.filter((a) => a.isMajor).length;
      const minorCount = periodActivities.length - majorCount;

      groups.push({
        period,
        label: getPeriodLabel(period),
        activities: periodActivities,
        majorCount,
        minorCount,
      });
    }

    // Sort groups by period (most recent first)
    groups.sort((a, b) => getPeriodOrder(a.period) - getPeriodOrder(b.period));

    return groups;
  }

  /**
   * Get recent major activities for a quick summary
   */
  static async getRecentMajorActivities(
    compositionTag: string,
    limit = 5
  ): Promise<AggregatedActivity[]> {
    const activities = await this.getProjectActivities(compositionTag);
    return activities.filter((a) => a.isMajor).slice(0, limit);
  }

  /**
   * Delete stored activities for a project (useful for cleanup)
   */
  static deleteProjectActivities(compositionTag: string): number {
    const storage = getStorage();
    if (!storage.compositionActivities) {
      return 0;
    }

    const before = storage.compositionActivities.length;
    storage.compositionActivities = storage.compositionActivities.filter(
      (a) => a.compositionTag !== compositionTag
    );
    const deleted = before - storage.compositionActivities.length;

    if (deleted > 0) {
      saveStorage(storage);
      log.info('Deleted project activities', { compositionTag, count: deleted });
    }

    return deleted;
  }

  /**
   * Get activity counts for a project (for dashboard stats)
   */
  static async getActivityStats(compositionTag: string): Promise<{
    total: number;
    today: number;
    thisWeek: number;
    byType: Record<string, number>;
  }> {
    const activities = await this.getProjectActivities(compositionTag);

    const byType: Record<string, number> = {};
    let today = 0;
    let thisWeek = 0;

    for (const activity of activities) {
      // Count by type
      byType[activity.type] = (byType[activity.type] || 0) + 1;

      // Count by period
      const period = getDatePeriod(activity.createdAt);
      if (period === 'today') {
        today++;
        thisWeek++;
      } else if (period === 'yesterday' || period === 'this-week') {
        thisWeek++;
      }
    }

    return {
      total: activities.length,
      today,
      thisWeek,
      byType,
    };
  }
}
