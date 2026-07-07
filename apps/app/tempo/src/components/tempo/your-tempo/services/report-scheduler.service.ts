/**
 * Report Scheduler Service
 *
 * Client-side service for scheduling recurring weekly reports.
 * Uses the sync engine (guaranteed via AuthProvider) to persist
 * schedule preferences and checks on app load whether a report
 * should be sent.
 *
 * Features:
 * - Enable/disable weekly report scheduling
 * - Configure delivery day (Monday-Sunday)
 * - Track last sent date to avoid duplicates
 * - Check on app load if report is due
 *
 * Part of tempo_extras premium subscription.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '@shared/auth';
import { formatLocalDate, parseLocalDate } from '../../lib/date-utils';
import { canUseTempoAI } from '@shared/auth';
import { getTacoSyncEngine } from '@shared/sync';

const log = logger.create('ReportScheduler');

// ============================================================================
// TYPES
// ============================================================================

export interface ReportScheduleConfig {
  /** Whether scheduling is enabled */
  enabled: boolean;
  /** Day of week to send (0 = Sunday, 1 = Monday, ..., 6 = Saturday) */
  dayOfWeek: number;
  /** ISO date string of last sent report */
  lastSentDate: string | null;
  /** ISO date string of last week's report that was sent */
  lastReportPeriodEnd: string | null;
  /** User's email at time of scheduling (for validation) */
  scheduledEmail: string | null;
}

export interface ScheduleCheckResult {
  shouldSend: boolean;
  reason: string;
  weeksAgo?: number;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const ENGINE_PATH = 'tempo.settings.reportSchedule';

const DEFAULT_CONFIG: ReportScheduleConfig = {
  enabled: false,
  dayOfWeek: 1, // Monday
  lastSentDate: null,
  lastReportPeriodEnd: null,
  scheduledEmail: null,
};

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get the date of the last occurrence of a specific day of week
 */
function getLastOccurrenceOfDay(dayOfWeek: number): Date {
  const today = new Date();
  const currentDay = today.getDay();
  let daysBack = currentDay - dayOfWeek;

  if (daysBack <= 0) {
    // If the day hasn't occurred yet this week or is today, go back to last week
    daysBack += 7;
  }

  const result = new Date(today);
  result.setDate(today.getDate() - daysBack);
  result.setHours(0, 0, 0, 0);
  return result;
}

/**
 * Get the Monday-Sunday date range for a week ending on a specific date
 */
function getWeekRangeEndingOn(endDate: Date): { start: string; end: string } {
  const sunday = new Date(endDate);
  // Find the previous Sunday (end of the reporting week)
  while (sunday.getDay() !== 0) {
    sunday.setDate(sunday.getDate() - 1);
  }

  const monday = new Date(sunday);
  monday.setDate(sunday.getDate() - 6);

  return {
    start: formatLocalDate(monday),
    end: formatLocalDate(sunday),
  };
}

// ============================================================================
// MAIN SERVICE
// ============================================================================

export class ReportSchedulerService {
  /**
   * Get current schedule configuration from the sync engine
   */
  static getConfig(): ReportScheduleConfig {
    const engine = getTacoSyncEngine();
    if (engine) {
      const stored = engine.read(ENGINE_PATH);
      if (stored) {
        return { ...DEFAULT_CONFIG, ...stored };
      }
    }
    return DEFAULT_CONFIG;
  }

  /**
   * Save schedule configuration to the sync engine
   */
  static saveConfig(config: Partial<ReportScheduleConfig>): ReportScheduleConfig {
    const current = this.getConfig();
    const updated: ReportScheduleConfig = {
      ...current,
      ...config,
    };

    const engine = getTacoSyncEngine();
    if (engine) {
      engine.write(ENGINE_PATH, updated);
    }

    log.info('Schedule config saved', {
      enabled: updated.enabled,
      dayOfWeek: DAY_NAMES[updated.dayOfWeek],
    });

    return updated;
  }

  /**
   * Enable weekly report scheduling
   */
  static enableSchedule(dayOfWeek: number, email: string): ReportScheduleConfig {
    return this.saveConfig({
      enabled: true,
      dayOfWeek,
      scheduledEmail: email,
    });
  }

  /**
   * Disable weekly report scheduling
   */
  static disableSchedule(): ReportScheduleConfig {
    return this.saveConfig({
      enabled: false,
    });
  }

  /**
   * Mark a report as sent
   */
  static markReportSent(periodEnd: string): void {
    this.saveConfig({
      lastSentDate: new Date().toISOString(),
      lastReportPeriodEnd: periodEnd,
    });
    log.info('Report marked as sent', { periodEnd });
  }

  /**
   * Check if a scheduled report should be sent
   */
  static checkShouldSendReport(userEmail: string | null): ScheduleCheckResult {
    const config = this.getConfig();

    // Check if scheduling is enabled
    if (!config.enabled) {
      return { shouldSend: false, reason: 'Scheduling is disabled' };
    }

    // Check premium access
    const access = canUseTempoAI();
    if (!access.allowed) {
      return { shouldSend: false, reason: 'Premium subscription required' };
    }

    // Check if email matches
    if (!userEmail) {
      return { shouldSend: false, reason: 'User not logged in' };
    }

    if (config.scheduledEmail && config.scheduledEmail !== userEmail) {
      log.warn('Email mismatch, disabling schedule', {
        scheduled: config.scheduledEmail,
        current: userEmail,
      });
      this.disableSchedule();
      return { shouldSend: false, reason: 'Email changed since scheduling' };
    }

    // Check if today is the scheduled day
    const today = new Date();
    if (today.getDay() !== config.dayOfWeek) {
      return {
        shouldSend: false,
        reason: `Today is not ${DAY_NAMES[config.dayOfWeek]}`,
      };
    }

    // Get the week we should report on (last complete week)
    const lastScheduledDay = getLastOccurrenceOfDay(config.dayOfWeek);
    const reportWeek = getWeekRangeEndingOn(lastScheduledDay);

    // Check if we already sent a report for this period
    if (config.lastReportPeriodEnd === reportWeek.end) {
      return {
        shouldSend: false,
        reason: `Report already sent for week ending ${reportWeek.end}`,
      };
    }

    // Check if last sent was today (avoid multiple sends)
    if (config.lastSentDate) {
      const lastSent = new Date(config.lastSentDate);
      const todayStart = new Date(today);
      todayStart.setHours(0, 0, 0, 0);

      if (lastSent >= todayStart) {
        return { shouldSend: false, reason: 'Report already sent today' };
      }
    }

    // Calculate weeks ago for the report
    const reportEndDate = parseLocalDate(reportWeek.end);
    const daysDiff = Math.floor(
      (today.getTime() - reportEndDate.getTime()) / (1000 * 60 * 60 * 24)
    );
    const weeksAgo = Math.floor(daysDiff / 7);

    return {
      shouldSend: true,
      reason: `Report due for week ${reportWeek.start} to ${reportWeek.end}`,
      weeksAgo: Math.max(1, weeksAgo), // At least 1 (last week)
    };
  }

  /**
   * Get human-readable schedule status
   */
  static getScheduleStatus(): string {
    const config = this.getConfig();

    if (!config.enabled) {
      return 'Scheduling disabled';
    }

    const dayName = DAY_NAMES[config.dayOfWeek];
    let status = `Scheduled for ${dayName}s`;

    if (config.lastSentDate) {
      const lastSent = new Date(config.lastSentDate);
      const daysAgo = Math.floor((Date.now() - lastSent.getTime()) / (1000 * 60 * 60 * 24));

      if (daysAgo === 0) {
        status += ' (sent today)';
      } else if (daysAgo === 1) {
        status += ' (sent yesterday)';
      } else {
        status += ` (last sent ${daysAgo} days ago)`;
      }
    }

    return status;
  }

  /**
   * Send a scheduled report via the API
   */
  static async sendScheduledReport(
    weeksAgo: number,
    onSuccess?: () => void,
    onError?: (error: Error) => void
  ): Promise<boolean> {
    try {
      // Import dynamically to avoid circular dependencies
      const { WeeklyAnalyticsService, getWeekDateRange } =
        await import('./weekly-analytics.service');
      const { AccomplishmentsService } = await import('./accomplishments.service');

      log.info('Generating scheduled report', { weeksAgo });

      // Generate analytics
      const analytics = await WeeklyAnalyticsService.generateWeeklyAnalytics(weeksAgo);

      // Get tasks for the period
      const { start, end } = getWeekDateRange(weeksAgo);
      const accomplishment = await AccomplishmentsService.generateAccomplishment(
        start,
        end,
        'weekly'
      );

      // Send via API
      const response = await fetch('/api/tempo/send-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analytics,
          tasks: accomplishment.completedTasks,
          scheduled: true,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      // Mark as sent
      this.markReportSent(analytics.periodEnd);

      log.info('Scheduled report sent successfully', { period: analytics.periodLabel });
      onSuccess?.();
      return true;
    } catch (error) {
      log.error('Failed to send scheduled report', error);
      onError?.(error instanceof Error ? error : new Error('Unknown error'));
      return false;
    }
  }

  /**
   * Initialize scheduler - call on app load
   * Returns true if a report was queued for sending
   */
  static async initializeScheduler(
    userEmail: string | null,
    onReportSending?: () => void,
    onReportSent?: () => void,
    onError?: (error: Error) => void
  ): Promise<boolean> {
    const check = this.checkShouldSendReport(userEmail);

    log.debug('Scheduler check', { ...check, userEmail: userEmail ? '[set]' : '[not set]' });

    if (!check.shouldSend || check.weeksAgo === undefined) {
      return false;
    }

    // Notify that we're sending
    onReportSending?.();

    // Send the report
    const success = await this.sendScheduledReport(check.weeksAgo, onReportSent, onError);

    return success;
  }

  /**
   * Clear all schedule data (for debugging/reset)
   */
  static clearScheduleData(): void {
    const engine = getTacoSyncEngine();
    if (engine) {
      engine.delete(ENGINE_PATH);
    }
    log.info('Schedule data cleared');
  }
}

export default ReportSchedulerService;
