/**
 * Threat Aggregation Service
 *
 * Aggregates threats from multiple sources for the Notification Center.
 * Threats are items requiring user attention: upcoming meetings, overdue tasks, etc.
 */

import { logger } from '@shared/auth';
import { occurrenceService } from '../../cadence/services/occurrence.service';
import { LedgerService } from '../../ledger/services/ledger.service';
import { QueueService } from '../../queue/services/queue.service';
import { getLocalToday } from '../../lib/date-utils';
import { SessionStorageService } from '../../services/session-storage.service';
import { getTacoSyncEngine } from '@shared/sync';

const log = logger.create('ThreatAggregation');

export type ThreatLevel = 'critical' | 'warning' | 'info';
export type ThreatType =
  | 'cadence-upcoming'
  | 'cadence-unlogged'
  | 'task-overdue'
  | 'task-due-today'
  | 'checkin-due'
  | 'session-incomplete';

export interface ThreatAction {
  label: string;
  action: 'open' | 'complete' | 'snooze' | 'dismiss' | 'join' | 'add-notes' | 'reschedule';
  payload?: Record<string, unknown>;
}

export interface Threat {
  id: string;
  type: ThreatType;
  level: ThreatLevel;
  title: string;
  description: string;
  sourceId: string;
  sourceType: 'event' | 'task' | 'entry';
  timestamp: Date;
  actions: ThreatAction[];
  dismissible: boolean;
  snoozeable: boolean;
}

export interface AccountabilityMetrics {
  period: 'day' | 'week' | 'month';
  total: number;
  attended: number;
  attendanceRate: number;
  onTimeRate: number;
  notesRate: number;
  streak: number;
}

const DISMISSED_ENGINE_PATH = 'tempo.notifications.dismissedThreats';
const SNOOZED_ENGINE_PATH = 'tempo.notifications.snoozedThreats';
const DISMISS_TTL_MS = 24 * 60 * 60 * 1000;

class ThreatAggregationService {
  private dismissedThreats = new Map<string, number>();
  private snoozedThreats = new Map<string, number>(); // threatId -> snooze until timestamp

  constructor() {
    this.loadDismissedFromStorage();
    this.loadSnoozedFromStorage();
    this.cleanupStorage();
  }

  /**
   * Get all current threats, sorted by severity and time
   */
  async getThreats(): Promise<Threat[]> {
    const now = Date.now();
    const threats: Threat[] = [];

    // Clear expired snoozes
    for (const [id, until] of this.snoozedThreats) {
      if (until <= now) {
        this.snoozedThreats.delete(id);
      }
    }
    this.cleanupStorage();

    // 1. Upcoming cadences (within 15 minutes)
    try {
      const upcomingCadences = await occurrenceService.getUpcomingCadences(0.25); // 15 minutes
      for (const cadence of upcomingCadences) {
        const minutesUntil = Math.floor((cadence.nextOccurrence.getTime() - now) / 60000);
        const threatId = `cadence-upcoming-${cadence.id}-${cadence.nextOccurrence.toISOString().split('T')[0]}`;

        if (this.isActive(threatId)) {
          threats.push({
            id: threatId,
            type: 'cadence-upcoming',
            level: minutesUntil <= 5 ? 'critical' : 'warning',
            title:
              minutesUntil <= 0
                ? `Starting now: ${cadence.name}`
                : `${cadence.name} in ${minutesUntil}m`,
            description: cadence.eventMeta?.isVirtual
              ? 'Virtual meeting'
              : cadence.eventMeta?.location || 'Meeting',
            sourceId: cadence.id,
            sourceType: 'event',
            timestamp: cadence.nextOccurrence,
            actions: [
              ...(cadence.eventMeta?.virtualLink
                ? [
                    {
                      label: 'Join',
                      action: 'join' as const,
                      payload: { url: cadence.eventMeta.virtualLink },
                    },
                  ]
                : []),
              { label: 'Snooze 5m', action: 'snooze' as const, payload: { minutes: 5 } },
              { label: 'Skip', action: 'dismiss' as const },
            ],
            dismissible: true,
            snoozeable: true,
          });
        }
      }
    } catch (error) {
      log.error('Failed to get upcoming cadences', error);
    }

    // 2. Unlogged occurrences (attended but no notes, > 2 days ago)
    try {
      const allCadences = await occurrenceService.getAllCadences();
      const twoDaysAgo = new Date(now - 2 * 24 * 60 * 60 * 1000);

      for (const cadence of allCadences) {
        const occurrences = cadence.eventMeta?.occurrences || [];
        for (const occ of occurrences) {
          if (occ.status === 'attended' && !occ.notes && new Date(occ.date) <= twoDaysAgo) {
            const threatId = `cadence-unlogged-${cadence.id}-${occ.date}`;
            if (this.isActive(threatId)) {
              threats.push({
                id: threatId,
                type: 'cadence-unlogged',
                level: 'warning',
                title: `Missing notes: ${cadence.name}`,
                description: `Attended on ${new Date(occ.date).toLocaleDateString()} but no notes logged`,
                sourceId: cadence.id,
                sourceType: 'event',
                timestamp: new Date(occ.date),
                actions: [
                  {
                    label: 'Add Notes',
                    action: 'add-notes' as const,
                    payload: { occurrenceId: occ.id },
                  },
                  { label: 'Dismiss', action: 'dismiss' as const },
                ],
                dismissible: true,
                snoozeable: false,
              });
            }
          }
        }
      }
    } catch (error) {
      log.error('Failed to check unlogged occurrences', error);
    }

    // 3. Overdue tasks from Queue
    try {
      const queueTasks = await QueueService.getAllTasks();
      const today = getLocalToday();

      for (const task of queueTasks) {
        if (task.status === 'backlog' && task.dueDate && task.dueDate < today) {
          const threatId = `task-overdue-${task.id}`;
          if (this.isActive(threatId)) {
            const daysOverdue = Math.floor(
              (new Date(today).getTime() - new Date(task.dueDate).getTime()) / (24 * 60 * 60 * 1000)
            );

            threats.push({
              id: threatId,
              type: 'task-overdue',
              level: daysOverdue > 3 ? 'critical' : 'warning',
              title: `Overdue: ${task.title}`,
              description: `Due ${daysOverdue} day${daysOverdue !== 1 ? 's' : ''} ago`,
              sourceId: task.id,
              sourceType: 'task',
              timestamp: new Date(task.dueDate),
              actions: [
                { label: 'Complete', action: 'complete' as const },
                { label: 'Reschedule', action: 'reschedule' as const },
                { label: 'Dismiss', action: 'dismiss' as const },
              ],
              dismissible: true,
              snoozeable: true,
            });
          }
        }
      }
    } catch (error) {
      log.error('Failed to check overdue tasks', error);
    }

    // 4. Ledger entries due for check-in
    try {
      const entries = await LedgerService.getAllEntries();
      const today = getLocalToday();

      for (const entry of entries) {
        if (
          entry.recurrence &&
          entry.nextCheckIn &&
          entry.nextCheckIn <= today &&
          entry.type !== 'event' // Events are handled as cadences
        ) {
          const threatId = `checkin-due-${entry.id}`;
          if (this.isActive(threatId)) {
            threats.push({
              id: threatId,
              type: 'checkin-due',
              level: 'info',
              title: `Check-in due: ${entry.name}`,
              description: `${entry.type} needs follow-up`,
              sourceId: entry.id,
              sourceType: 'entry',
              timestamp: new Date(entry.nextCheckIn),
              actions: [
                { label: 'Check In', action: 'open' as const },
                { label: 'Snooze 1d', action: 'snooze' as const, payload: { minutes: 24 * 60 } },
              ],
              dismissible: true,
              snoozeable: true,
            });
          }
        }
      }
    } catch (error) {
      log.error('Failed to check due check-ins', error);
    }

    // Sort by level (critical first) then by timestamp

    // 5. Incomplete sessions from previous days
    try {
      const sessionService = new SessionStorageService();
      const allSessions = await sessionService.getAllSessions();
      const today = getLocalToday();

      for (const session of allSessions) {
        // Check if session is from a previous day and not completed
        if (session.date < today && session.status !== 'completed') {
          const threatId = `session-incomplete-${session.date}`;
          if (this.isActive(threatId)) {
            const daysAgo = Math.floor(
              (new Date(today).getTime() - new Date(session.date).getTime()) / (24 * 60 * 60 * 1000)
            );

            threats.push({
              id: threatId,
              type: 'session-incomplete',
              level: daysAgo > 1 ? 'critical' : 'warning',
              title: `Incomplete session: ${new Date(session.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}`,
              description: `Session from ${daysAgo} day${daysAgo !== 1 ? 's' : ''} ago was not completed`,
              sourceId: session.date,
              sourceType: 'task',
              timestamp: new Date(session.date),
              actions: [
                { label: 'Review', action: 'open' as const, payload: { date: session.date } },
                { label: 'Dismiss', action: 'dismiss' as const },
              ],
              dismissible: true,
              snoozeable: false,
            });
          }
        }
      }
    } catch (error) {
      log.error('Failed to check incomplete sessions', error);
    }

    const levelOrder: Record<ThreatLevel, number> = { critical: 0, warning: 1, info: 2 };
    threats.sort((a, b) => {
      const levelDiff = levelOrder[a.level] - levelOrder[b.level];
      if (levelDiff !== 0) return levelDiff;
      return a.timestamp.getTime() - b.timestamp.getTime();
    });

    return threats;
  }

  /**
   * Get threat count for badge display
   */
  async getThreatCount(): Promise<number> {
    const threats = await this.getThreats();
    return threats.filter((t) => t.level === 'critical' || t.level === 'warning').length;
  }

  /**
   * Dismiss a threat (temporarily hidden)
   */
  dismissThreat(threatId: string): void {
    this.dismissedThreats.set(threatId, Date.now());
    this.persistDismissed();
    this.cleanupStorage();
    this.notifyChange();
    log.debug('Threat dismissed', { threatId });
  }

  /**
   * Snooze a threat for N minutes
   */
  snoozeThreat(threatId: string, minutes: number): void {
    const until = Date.now() + minutes * 60 * 1000;
    this.snoozedThreats.set(threatId, until);
    this.persistSnoozed();
    this.notifyChange();
    log.debug('Threat snoozed', { threatId, minutes, until: new Date(until) });
  }

  /**
   * Clear all dismissed/snoozed threats (for testing/reset).
   * Removes data from the sync engine storage.
   */
  clearDismissals(): void {
    this.dismissedThreats.clear();
    this.snoozedThreats.clear();
    try {
      const engine = getTacoSyncEngine();
      if (engine) {
        engine.delete(DISMISSED_ENGINE_PATH);
        engine.delete(SNOOZED_ENGINE_PATH);
      }
    } catch (e) {
      log.warn('Failed to clear threat storage', e);
    }
    this.notifyChange();
  }

  /**
   * Get accountability metrics for a time period
   */
  async getAccountabilityMetrics(period: 'day' | 'week' | 'month'): Promise<AccountabilityMetrics> {
    const now = new Date();
    let startDate: Date;

    switch (period) {
      case 'day':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case 'week':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
        break;
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
        break;
    }

    const allCadences = await occurrenceService.getAllCadences();
    let total = 0;
    let attended = 0;
    let onTime = 0;
    let withNotes = 0;

    for (const cadence of allCadences) {
      const occurrences = cadence.eventMeta?.occurrences || [];
      for (const occ of occurrences) {
        const occDate = new Date(occ.date);
        if (occDate >= startDate && occDate <= now && occ.status !== 'upcoming') {
          total++;
          if (occ.status === 'attended') {
            attended++;
            if (occ.notes) withNotes++;
            // Check punctuality
            const allOnTime = occ.attendeeStatus?.every((a) => a.punctuality === 'on-time') ?? true;
            if (allOnTime) onTime++;
          }
        }
      }
    }

    // Calculate streak (consecutive days with 100% attendance)
    let streak = 0;
    const checkDate = new Date(now);
    checkDate.setHours(0, 0, 0, 0);

    // Track days checked to prevent infinite loop when no cadences exist
    let daysChecked = 0;
    const maxDaysToCheck = 365;

    while (streak < 365 && daysChecked < maxDaysToCheck) {
      daysChecked++;
      const dayStart = new Date(checkDate);
      const dayEnd = new Date(checkDate);
      dayEnd.setDate(dayEnd.getDate() + 1);

      let dayHadCadences = false;
      let dayAllAttended = true;

      for (const cadence of allCadences) {
        const occurrences = cadence.eventMeta?.occurrences || [];
        for (const occ of occurrences) {
          const occDate = new Date(occ.date);
          if (occDate >= dayStart && occDate < dayEnd && occ.status !== 'upcoming') {
            dayHadCadences = true;
            if (occ.status !== 'attended') {
              dayAllAttended = false;
            }
          }
        }
      }

      if (dayHadCadences && dayAllAttended) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else if (dayHadCadences && !dayAllAttended) {
        break;
      } else {
        // No cadences this day, continue checking
        checkDate.setDate(checkDate.getDate() - 1);
      }
    }

    return {
      period,
      total,
      attended,
      attendanceRate: total > 0 ? Math.round((attended / total) * 100) : 100,
      onTimeRate: attended > 0 ? Math.round((onTime / attended) * 100) : 100,
      notesRate: attended > 0 ? Math.round((withNotes / attended) * 100) : 0,
      streak,
    };
  }

  // =========================================================================
  // PRIVATE HELPERS
  // =========================================================================

  /**
   * Load dismissed threats from sync engine storage.
   * Expired dismissals (older than DISMISS_TTL_MS) are filtered out.
   */
  private loadDismissedFromStorage(): void {
    try {
      const engine = getTacoSyncEngine();
      if (engine) {
        const data = engine.read(DISMISSED_ENGINE_PATH) as Record<string, number> | undefined;
        if (data) {
          const now = Date.now();
          for (const [id, dismissedAt] of Object.entries(data)) {
            if (now - dismissedAt < DISMISS_TTL_MS) {
              this.dismissedThreats.set(id, dismissedAt);
            }
          }
        }
      }
    } catch (e) {
      log.warn('Failed to load dismissed threats from engine', e);
    }
  }

  /**
   * Load snoozed threats from sync engine storage.
   * Expired snoozes are filtered out.
   */
  private loadSnoozedFromStorage(): void {
    try {
      const engine = getTacoSyncEngine();
      if (engine) {
        const data = engine.read(SNOOZED_ENGINE_PATH) as Record<string, number> | undefined;
        if (data) {
          const now = Date.now();
          for (const [id, until] of Object.entries(data)) {
            if (until > now) {
              this.snoozedThreats.set(id, until);
            }
          }
        }
      }
    } catch (e) {
      log.warn('Failed to load snoozed threats from engine', e);
    }
  }

  /**
   * Persist dismissed threats to sync engine storage.
   */
  private persistDismissed(): void {
    try {
      const data: Record<string, number> = {};
      for (const [id, dismissedAt] of this.dismissedThreats) {
        data[id] = dismissedAt;
      }
      const engine = getTacoSyncEngine();
      if (engine) {
        engine.write(DISMISSED_ENGINE_PATH, data);
      }
    } catch (e) {
      log.warn('Failed to persist dismissed threats', e);
    }
  }

  /**
   * Persist snoozed threats to sync engine storage.
   */
  private persistSnoozed(): void {
    try {
      const data: Record<string, number> = {};
      for (const [id, until] of this.snoozedThreats) {
        data[id] = until;
      }
      const engine = getTacoSyncEngine();
      if (engine) {
        engine.write(SNOOZED_ENGINE_PATH, data);
      }
    } catch (e) {
      log.warn('Failed to persist snoozed threats', e);
    }
  }

  /**
   * Cleanup expired dismissed and snoozed threats from sync engine storage.
   */
  private cleanupStorage(): void {
    try {
      const now = Date.now();
      const engine = getTacoSyncEngine();
      if (engine) {
        // Cleanup expired dismissals
        const dismissed = engine.read(DISMISSED_ENGINE_PATH) as Record<string, number> | undefined;
        if (dismissed) {
          const cleaned: Record<string, number> = {};
          for (const [id, ts] of Object.entries(dismissed)) {
            if (now - ts < DISMISS_TTL_MS) cleaned[id] = ts;
          }
          engine.write(DISMISSED_ENGINE_PATH, cleaned);
        }
        // Cleanup expired snoozes
        const snoozed = engine.read(SNOOZED_ENGINE_PATH) as Record<string, number> | undefined;
        if (snoozed) {
          const cleaned: Record<string, number> = {};
          for (const [id, until] of Object.entries(snoozed)) {
            if (until > now) cleaned[id] = until;
          }
          engine.write(SNOOZED_ENGINE_PATH, cleaned);
        }
      }
    } catch {
      // ignore cleanup errors
    }
  }

  private notifyChange(): void {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('taco-threats-changed'));
    }
  }

  private isActive(threatId: string): boolean {
    if (this.dismissedThreats.has(threatId)) return false;
    const snoozedUntil = this.snoozedThreats.get(threatId);
    if (snoozedUntil && snoozedUntil > Date.now()) return false;
    return true;
  }
}

export const threatAggregationService = new ThreatAggregationService();
