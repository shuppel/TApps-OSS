/**
 * Break Adherence Analytics
 *
 * Tracks break completion, skips, and overtime for session analytics.
 * Data is stored in the unified sync engine under tempo.analytics.breaks.
 *
 * Metrics tracked:
 * - Break started / completed / skipped
 * - Planned vs actual break duration
 * - Overtime detection (did they stay on break too long?)
 * - Category of suggestions shown (for future personalization)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '@shared/auth';
import { getTacoSyncEngine } from '@shared/sync';

const log = logger.create('BreakAnalytics');

/** Outcome of a single break period */
export type BreakOutcome = 'completed' | 'skipped' | 'overtime';

/** Record of a single break within a session */
export interface BreakRecord {
  /** ISO timestamp when break started */
  startedAt: string;
  /** ISO timestamp when break ended (null if still in progress) */
  endedAt: string | null;
  /** Break type from timebox */
  breakType: 'short-break' | 'long-break';
  /** Planned duration in seconds */
  plannedDurationSec: number;
  /** Actual duration in seconds (null if still in progress) */
  actualDurationSec: number | null;
  /** How the break ended */
  outcome: BreakOutcome | null;
  /** Overtime amount in seconds (0 if completed on time or early) */
  overtimeSec: number;
  /** Story block context */
  storyId: string;
  /** Timebox index within the story */
  timeBoxIndex: number;
}

/** Aggregate break analytics for a session */
export interface SessionBreakAnalytics {
  /** Session date (YYYY-MM-DD) */
  sessionDate: string;
  /** All break records */
  breaks: BreakRecord[];
  /** Summary stats */
  summary: {
    totalBreaks: number;
    completedBreaks: number;
    skippedBreaks: number;
    overtimeBreaks: number;
    totalPlannedBreakSec: number;
    totalActualBreakSec: number;
    /** Adherence percentage: completed on time / total */
    adherenceRate: number;
  };
}

/**
 * Load break analytics for a session from the sync engine.
 * The engine is guaranteed via AuthProvider.
 */
function loadAnalytics(sessionDate: string): SessionBreakAnalytics {
  try {
    const engine = getTacoSyncEngine();
    if (!engine) {
      log.warn('Engine not initialized, cannot load break analytics');
      return {
        sessionDate,
        breaks: [],
        summary: {
          totalBreaks: 0,
          completedBreaks: 0,
          skippedBreaks: 0,
          overtimeBreaks: 0,
          totalPlannedBreakSec: 0,
          totalActualBreakSec: 0,
          adherenceRate: 0,
        },
      };
    }
    const allAnalytics = (engine.read('tempo.analytics.breaks') ?? {}) as Record<
      string,
      SessionBreakAnalytics
    >;
    if (allAnalytics[sessionDate]) {
      return allAnalytics[sessionDate];
    }
  } catch (error) {
    log.error('Failed to load break analytics from engine', error);
  }

  return {
    sessionDate,
    breaks: [],
    summary: {
      totalBreaks: 0,
      completedBreaks: 0,
      skippedBreaks: 0,
      overtimeBreaks: 0,
      totalPlannedBreakSec: 0,
      totalActualBreakSec: 0,
      adherenceRate: 0,
    },
  };
}

/**
 * Save break analytics for a session to the sync engine.
 * The engine is guaranteed via AuthProvider.
 */
function saveAnalytics(analytics: SessionBreakAnalytics): void {
  try {
    // Recalculate summary
    const breaks = analytics.breaks;
    const completedBreaks = breaks.filter((b) => b.outcome === 'completed');
    const skippedBreaks = breaks.filter((b) => b.outcome === 'skipped');
    const overtimeBreaks = breaks.filter((b) => b.outcome === 'overtime');

    analytics.summary = {
      totalBreaks: breaks.length,
      completedBreaks: completedBreaks.length,
      skippedBreaks: skippedBreaks.length,
      overtimeBreaks: overtimeBreaks.length,
      totalPlannedBreakSec: breaks.reduce((sum, b) => sum + b.plannedDurationSec, 0),
      totalActualBreakSec: breaks.reduce((sum, b) => sum + (b.actualDurationSec ?? 0), 0),
      adherenceRate:
        breaks.length > 0 ? Math.round((completedBreaks.length / breaks.length) * 100) : 0,
    };

    const engine = getTacoSyncEngine();
    if (!engine) {
      log.warn('Engine not initialized, cannot save break analytics');
      return;
    }
    const allAnalytics = (engine.read('tempo.analytics.breaks') ?? {}) as Record<
      string,
      SessionBreakAnalytics
    >;
    allAnalytics[analytics.sessionDate] = analytics;
    engine.write('tempo.analytics.breaks', allAnalytics);
    log.debug('Break analytics saved to engine', { sessionDate: analytics.sessionDate });
  } catch (error) {
    log.error('Failed to save break analytics', error);
  }
}

/**
 * Break Analytics Service
 *
 * Provides methods to record break events and query adherence data.
 */
export const BreakAnalyticsService = {
  /**
   * Record the start of a break.
   */
  recordBreakStart(
    sessionDate: string,
    storyId: string,
    timeBoxIndex: number,
    breakType: 'short-break' | 'long-break',
    plannedDurationSec: number
  ): void {
    const analytics = loadAnalytics(sessionDate);

    const record: BreakRecord = {
      startedAt: new Date().toISOString(),
      endedAt: null,
      breakType,
      plannedDurationSec,
      actualDurationSec: null,
      outcome: null,
      overtimeSec: 0,
      storyId,
      timeBoxIndex,
    };

    analytics.breaks.push(record);
    saveAnalytics(analytics);
    log.info('Break started', { breakType, plannedDurationSec });
  },

  /**
   * Record the completion of a break (timer reached 0, normal completion).
   */
  recordBreakComplete(sessionDate: string, storyId: string, timeBoxIndex: number): void {
    const analytics = loadAnalytics(sessionDate);
    const record = findActiveBreak(analytics, storyId, timeBoxIndex);

    if (!record) {
      log.warn('No active break found to complete', { storyId, timeBoxIndex });
      return;
    }

    record.endedAt = new Date().toISOString();
    record.actualDurationSec = Math.round(
      (new Date(record.endedAt).getTime() - new Date(record.startedAt).getTime()) / 1000
    );
    record.outcome = 'completed';
    record.overtimeSec = 0;

    saveAnalytics(analytics);
    log.info('Break completed', {
      breakType: record.breakType,
      planned: record.plannedDurationSec,
      actual: record.actualDurationSec,
    });
  },

  /**
   * Record a break being skipped (user ended early).
   */
  recordBreakSkipped(sessionDate: string, storyId: string, timeBoxIndex: number): void {
    const analytics = loadAnalytics(sessionDate);
    const record = findActiveBreak(analytics, storyId, timeBoxIndex);

    if (!record) {
      log.warn('No active break found to skip', { storyId, timeBoxIndex });
      return;
    }

    record.endedAt = new Date().toISOString();
    record.actualDurationSec = Math.round(
      (new Date(record.endedAt).getTime() - new Date(record.startedAt).getTime()) / 1000
    );
    record.outcome = 'skipped';
    record.overtimeSec = 0;

    saveAnalytics(analytics);
    log.info('Break skipped', {
      breakType: record.breakType,
      planned: record.plannedDurationSec,
      actual: record.actualDurationSec,
    });
  },

  /**
   * Record a break going overtime (user stayed on break past the timer).
   * Called when user finally ends an overdue break.
   */
  recordBreakOvertime(sessionDate: string, storyId: string, timeBoxIndex: number): void {
    const analytics = loadAnalytics(sessionDate);
    const record = findActiveBreak(analytics, storyId, timeBoxIndex);

    if (!record) {
      log.warn('No active break found for overtime', { storyId, timeBoxIndex });
      return;
    }

    record.endedAt = new Date().toISOString();
    record.actualDurationSec = Math.round(
      (new Date(record.endedAt).getTime() - new Date(record.startedAt).getTime()) / 1000
    );
    record.outcome = 'overtime';
    record.overtimeSec = Math.max(0, record.actualDurationSec - record.plannedDurationSec);

    saveAnalytics(analytics);
    log.info('Break overtime', {
      breakType: record.breakType,
      planned: record.plannedDurationSec,
      actual: record.actualDurationSec,
      overtime: record.overtimeSec,
    });
  },

  /**
   * Get analytics for a session.
   */
  getAnalytics(sessionDate: string): SessionBreakAnalytics {
    return loadAnalytics(sessionDate);
  },

  /**
   * Check if there's a currently active (in-progress) break.
   */
  hasActiveBreak(sessionDate: string): boolean {
    const analytics = loadAnalytics(sessionDate);
    return analytics.breaks.some((b) => b.endedAt === null);
  },
} as const;

/**
 * Find the active break record for a specific story/timebox.
 */
function findActiveBreak(
  analytics: SessionBreakAnalytics,
  storyId: string,
  timeBoxIndex: number
): BreakRecord | undefined {
  // Find the most recent break for this timebox that hasn't ended
  for (let i = analytics.breaks.length - 1; i >= 0; i--) {
    const b = analytics.breaks[i];
    if (b.storyId === storyId && b.timeBoxIndex === timeBoxIndex && b.endedAt === null) {
      return b;
    }
  }
  return undefined;
}
