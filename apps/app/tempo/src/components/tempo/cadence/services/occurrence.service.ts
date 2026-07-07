/**
 * Occurrence Service
 *
 * Manages occurrence tracking for cadences (recurring events).
 * Queries Ledger for events with recurrence, calculates next occurrences,
 * and provides CRUD for occurrence logs.
 */

import { nanoid } from 'nanoid';
import { logger } from '@shared/auth';
import { LedgerService } from '../../ledger/services/ledger.service';
import { parseLocalDateTime, parseTimeString, startOfLocalDay } from '../../lib/date-utils';
import type {
  LedgerEntry,
  Recurrence,
  EventOccurrence,
  EventMeta,
} from '@shared/core';

const log = logger.create('OccurrenceService');

export interface CadenceWithOccurrences extends LedgerEntry {
  type: 'event';
  recurrence: Recurrence;
  eventMeta: NonNullable<EventMeta>;
  nextOccurrence: Date;
  lastOccurrence?: EventOccurrence;
}

class OccurrenceService {
  /**
   * Get all cadences (events with recurrence set)
   */
  async getAllCadences(): Promise<LedgerEntry[]> {
    const entries = await LedgerService.getAllEntries();
    return entries.filter((entry) => entry.type === 'event' && entry.recurrence);
  }

  /**
   * Get cadences for a specific date
   */
  async getCadencesForDate(date: Date): Promise<LedgerEntry[]> {
    const cadences = await this.getAllCadences();
    const targetDate = this.normalizeDate(date);

    return cadences.filter((cadence) => {
      if (!cadence.recurrence) return false;
      return this.occursOnDate(cadence.recurrence, cadence.eventMeta, targetDate);
    });
  }

  /**
   * Get cadences linked to a specific entry (person, org, thing)
   */
  async getCadencesForEntry(entryId: string): Promise<LedgerEntry[]> {
    const cadences = await this.getAllCadences();
    const relations = await LedgerService.getRelationsForEntry(entryId);

    // Find all event IDs this entry is related to
    const relatedEventIds = new Set<string>();
    for (const rel of relations) {
      const otherId = rel.sourceId === entryId ? rel.targetId : rel.sourceId;
      const otherEntry = await LedgerService.getEntryById(otherId);
      if (otherEntry?.type === 'event' && otherEntry.recurrence) {
        relatedEventIds.add(otherId);
      }
    }

    return cadences.filter((c) => relatedEventIds.has(c.id));
  }

  /**
   * Get today's cadences with their next occurrence time
   */
  async getTodaysCadences(): Promise<CadenceWithOccurrences[]> {
    const today = new Date();
    const cadences = await this.getCadencesForDate(today);

    return cadences
      .map((cadence) => ({
        ...cadence,
        type: 'event' as const,
        recurrence: cadence.recurrence!,
        eventMeta: this.ensureEventMeta(cadence.eventMeta),
        nextOccurrence: this.getOccurrenceTimeForDate(cadence, today),
        lastOccurrence: this.getLastOccurrence(cadence),
      }))
      .sort((a, b) => a.nextOccurrence.getTime() - b.nextOccurrence.getTime());
  }

  /**
   * Get upcoming cadences for the next N hours
   *
   * Properly handles date boundaries by:
   * 1. Collecting all unique calendar days within the time window
   * 2. Using normalized dates for day-of-week/month checks
   * 3. Deduplicating results by cadence ID
   * 4. Using timestamp comparison instead of getDate() for date boundaries
   */
  async getUpcomingCadences(hours: number = 24): Promise<CadenceWithOccurrences[]> {
    const now = new Date();
    const endTime = new Date(now.getTime() + hours * 60 * 60 * 1000);
    const resultsMap = new Map<string, CadenceWithOccurrences>();

    // Collect all calendar days that fall within the time window
    // This properly handles month boundaries and any number of hours
    const dates: Date[] = [];
    const currentDate = this.normalizeDate(now);
    const endDate = this.normalizeDate(endTime);

    // Add each day from now until endTime (inclusive)
    const checkDate = new Date(currentDate);
    while (checkDate <= endDate) {
      dates.push(new Date(checkDate));
      checkDate.setDate(checkDate.getDate() + 1);
    }

    log.debug('Checking dates for upcoming cadences', {
      hours,
      now: now.toISOString(),
      endTime: endTime.toISOString(),
      datesCount: dates.length,
    });

    for (const date of dates) {
      const cadences = await this.getCadencesForDate(date);

      for (const cadence of cadences) {
        // Skip if we've already added this cadence (deduplication)
        if (resultsMap.has(cadence.id)) {
          continue;
        }

        const occurrenceTime = this.getOccurrenceTimeForDate(cadence, date);

        // Check if occurrence falls within our time window
        if (occurrenceTime >= now && occurrenceTime <= endTime) {
          log.debug('Found upcoming cadence', {
            name: cadence.name,
            occurrenceTime: occurrenceTime.toISOString(),
          });

          resultsMap.set(cadence.id, {
            ...cadence,
            type: 'event' as const,
            recurrence: cadence.recurrence!,
            eventMeta: this.ensureEventMeta(cadence.eventMeta),
            nextOccurrence: occurrenceTime,
            lastOccurrence: this.getLastOccurrence(cadence),
          });
        }
      }
    }

    const results = Array.from(resultsMap.values());
    log.debug('Upcoming cadences result', { count: results.length });

    return results.sort((a, b) => a.nextOccurrence.getTime() - b.nextOccurrence.getTime());
  }

  /**
   * Calculate next occurrence date for a cadence
   */
  getNextOccurrence(cadence: LedgerEntry): Date | null {
    if (!cadence.recurrence) return null;

    const now = new Date();
    const today = this.normalizeDate(now);

    // Check today first
    if (this.occursOnDate(cadence.recurrence, cadence.eventMeta, today)) {
      const todayTime = this.getOccurrenceTimeForDate(cadence, today);
      if (todayTime > now) {
        return todayTime;
      }
    }

    // Find next occurrence date
    const maxDaysToCheck = 365;
    for (let i = 1; i <= maxDaysToCheck; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(checkDate.getDate() + i);

      if (this.occursOnDate(cadence.recurrence, cadence.eventMeta, checkDate)) {
        return this.getOccurrenceTimeForDate(cadence, checkDate);
      }
    }

    return null;
  }

  /**
   * Log an occurrence (after meeting ends)
   */
  async logOccurrence(
    cadenceId: string,
    occurrence: Omit<EventOccurrence, 'id' | 'loggedAt'>
  ): Promise<EventOccurrence | null> {
    const cadence = await LedgerService.getEntryById(cadenceId);
    if (!cadence || cadence.type !== 'event') {
      log.error('Cadence not found', { cadenceId });
      return null;
    }

    const newOccurrence: EventOccurrence = {
      ...occurrence,
      id: nanoid(),
      loggedAt: new Date().toISOString(),
    };

    // Update the event's occurrences array
    const currentOccurrences = cadence.eventMeta?.occurrences || [];
    const updatedEventMeta: NonNullable<EventMeta> = {
      ...this.ensureEventMeta(cadence.eventMeta),
      occurrences: [...currentOccurrences, newOccurrence],
    };

    await LedgerService.updateEntry(cadenceId, { eventMeta: updatedEventMeta });
    log.info('Occurrence logged', { cadenceId, occurrenceId: newOccurrence.id });

    return newOccurrence;
  }

  /**
   * Get occurrence history for a cadence
   */
  async getOccurrenceHistory(cadenceId: string): Promise<EventOccurrence[]> {
    const cadence = await LedgerService.getEntryById(cadenceId);
    if (!cadence?.eventMeta?.occurrences) return [];

    return [...cadence.eventMeta.occurrences].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }

  /**
   * Get the most recent occurrence
   */
  getLastOccurrence(cadence: LedgerEntry): EventOccurrence | undefined {
    const occurrences = cadence.eventMeta?.occurrences || [];
    if (occurrences.length === 0) return undefined;

    return occurrences.reduce((latest, current) => {
      return new Date(current.date) > new Date(latest.date) ? current : latest;
    });
  }

  /**
   * Get attendance stats for a cadence
   */
  async getAttendanceStats(cadenceId: string): Promise<{
    total: number;
    attended: number;
    missed: number;
    rate: number;
  }> {
    const history = await this.getOccurrenceHistory(cadenceId);
    const completed = history.filter((o) => o.status !== 'upcoming');

    const attended = completed.filter((o) => o.status === 'attended').length;
    const missed = completed.filter((o) => o.status === 'missed').length;

    return {
      total: completed.length,
      attended,
      missed,
      rate: completed.length > 0 ? attended / completed.length : 0,
    };
  }

  /**
   * Get linked attendees for a cadence (people connected via relations)
   */
  async getAttendees(cadenceId: string): Promise<LedgerEntry[]> {
    const relations = await LedgerService.getRelationsForEntry(cadenceId);
    const attendeeIds: string[] = [];

    for (const rel of relations) {
      const isAttendeeRelation =
        rel.sourceToTargetLabel === 'attends' ||
        rel.sourceToTargetLabel === 'attended-by' ||
        rel.targetToSourceLabel === 'attends' ||
        rel.targetToSourceLabel === 'attended-by';

      if (isAttendeeRelation) {
        const personId = rel.sourceId === cadenceId ? rel.targetId : rel.sourceId;
        attendeeIds.push(personId);
      }
    }

    const attendees: LedgerEntry[] = [];
    for (const id of attendeeIds) {
      const entry = await LedgerService.getEntryById(id);
      if (entry && entry.type === 'person') {
        attendees.push(entry);
      }
    }

    return attendees;
  }

  // =========================================================================
  // PRIVATE HELPERS
  // =========================================================================

  /**
   * Ensure eventMeta has all required fields with defaults
   */
  private ensureEventMeta(eventMeta: EventMeta | undefined): NonNullable<EventMeta> {
    return {
      isVirtual: false,
      ...eventMeta,
    };
  }

  private normalizeDate(date: Date): Date {
    return startOfLocalDay(date);
  }

  private occursOnDate(
    recurrence: Recurrence,
    eventMeta: EventMeta | undefined,
    date: Date
  ): boolean {
    const dayOfWeek = date.getDay();
    const dayOfMonth = date.getDate();

    switch (recurrence.frequency) {
      case 'daily':
        return true;

      case 'weekly':
        return recurrence.daysOfWeek?.includes(dayOfWeek) ?? false;

      case 'biweekly': {
        // Need a reference point to calculate bi-weekly
        // Use startDate from eventMeta if available
        if (!recurrence.daysOfWeek?.includes(dayOfWeek)) return false;
        const startDate = eventMeta?.startDate ? new Date(eventMeta.startDate) : new Date();
        const weeksDiff = Math.floor(
          (date.getTime() - startDate.getTime()) / (7 * 24 * 60 * 60 * 1000)
        );
        return weeksDiff % 2 === 0;
      }

      case 'monthly':
        return recurrence.dayOfMonth === dayOfMonth;

      case 'quarterly': {
        // Every 3 months on the same day
        if (recurrence.dayOfMonth !== dayOfMonth) return false;
        const month = date.getMonth();
        return month % 3 === 0; // Jan, Apr, Jul, Oct
      }

      case 'custom':
        // For custom, check daysOfWeek if set
        if (recurrence.daysOfWeek !== undefined) {
          return recurrence.daysOfWeek.includes(dayOfWeek);
        }
        return false;

      default:
        return false;
    }
  }

  private getOccurrenceTimeForDate(cadence: LedgerEntry, date: Date): Date {
    // Start with the beginning of the specified day in LOCAL timezone
    const result = startOfLocalDay(date);

    // For events, prefer eventMeta.startDate as the canonical time source
    // This is because the datetime-local input sets the actual event time
    if (cadence.eventMeta?.startDate) {
      const startDate = parseLocalDateTime(cadence.eventMeta.startDate);
      result.setHours(startDate.getHours(), startDate.getMinutes(), 0, 0);
    }
    // Fall back to recurrence time if set (stored as "HH:mm" string)
    else if (cadence.recurrence?.time) {
      const { hours, minutes } = parseTimeString(cadence.recurrence.time);
      result.setHours(hours, minutes, 0, 0);
    }
    // Default to 9:00 AM
    else {
      result.setHours(9, 0, 0, 0);
    }

    return result;
  }
}

export const occurrenceService = new OccurrenceService();
