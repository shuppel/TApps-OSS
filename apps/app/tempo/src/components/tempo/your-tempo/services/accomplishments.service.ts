/**
 * Accomplishments Service
 *
 * Aggregates completed tasks from sessions and debriefs into accomplishment records.
 * Provides period-based summaries (weekly, monthly, quarterly) with export functionality.
 *
 * Data Sources:
 * - Session storage: Completed tasks within timeboxes
 * - Your Tempo storage: Debrief snapshots with ratings and excerpts
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '@shared/auth';
import { sessionStorage, type StoredSession } from '../../lib/sessionStorage';
import { YourTempoStorageService } from './your-tempo-storage.service';
import type {
  Accomplishment,
  TaskSnapshot,
  DebriefSnapshot,
  SessionRatings,
  ReportType,
  LedgerObjectType,
} from '../types';
import { formatLocalDate, parseLocalDate } from '../../lib/date-utils';

const log = logger.create('AccomplishmentsService');

// ============================================================================
// TYPES
// ============================================================================

export interface AccomplishmentPeriod {
  type: ReportType;
  start: string;
  end: string;
  label: string;
}

export interface AccomplishmentSummary {
  period: AccomplishmentPeriod;
  taskCount: number;
  focusMinutes: number;
  sessionCount: number;
  debriefCount: number;
  averageProductivity: number | null;
  topTags: Array<{ tag: string; count: number }>;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Generate a UUID
 */
function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Get the start of a week (Monday) for a given date
 */
function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Get the start of a month for a given date
 */
function getMonthStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/**
 * Get the start of a quarter for a given date
 */
function getQuarterStart(date: Date): Date {
  const quarterMonth = Math.floor(date.getMonth() / 3) * 3;
  return new Date(date.getFullYear(), quarterMonth, 1);
}

/**
 * Get the end of a week (Sunday) for a given date
 */
function getWeekEnd(date: Date): Date {
  const start = getWeekStart(date);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return end;
}

/**
 * Get the end of a month for a given date
 */
function getMonthEnd(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

/**
 * Get the end of a quarter for a given date
 */
function getQuarterEnd(date: Date): Date {
  const quarterMonth = Math.floor(date.getMonth() / 3) * 3 + 2;
  return new Date(date.getFullYear(), quarterMonth + 1, 0);
}

/**
 * Format a period label
 */
function formatPeriodLabel(type: ReportType, start: Date, end: Date): string {
  const startStr = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const endStr = end.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  switch (type) {
    case 'weekly':
      return `Week of ${startStr}`;
    case 'monthly':
      return start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    case 'quarterly': {
      const quarter = Math.floor(start.getMonth() / 3) + 1;
      return `Q${quarter} ${start.getFullYear()}`;
    }
    case 'custom':
      return `${startStr} - ${endStr}`;
  }
}

/**
 * Extract completed tasks from a session
 */
function extractCompletedTasksFromSession(
  session: StoredSession,
  sessionDate: string
): TaskSnapshot[] {
  const tasks: TaskSnapshot[] = [];

  for (const storyBlock of session.storyBlocks) {
    for (const timeBox of storyBlock.timeBoxes) {
      if (timeBox.type !== 'work' || !timeBox.tasks) continue;

      for (const task of timeBox.tasks) {
        if (task.status === 'completed') {
          tasks.push({
            id: `${sessionDate}-${storyBlock.id}-${task.title}`.replace(/\s+/g, '-'),
            title: task.title,
            duration: task.duration || 0,
            completedAt: session.lastUpdated || new Date().toISOString(),
            sessionDate,
            storyBlockTitle: storyBlock.title,
            tags: task.tags,
            isFrog: task.isFrog || false,
          });
        }
      }
    }
  }

  return tasks;
}

/**
 * Create a debrief snapshot from a session debrief
 */
function createDebriefSnapshot(debrief: {
  sessionDate: string;
  ratings: SessionRatings;
  journal: Array<{ type: string; content: string }>;
  extracted: { tags: Array<{ name: string }> };
}): DebriefSnapshot {
  const winsSection = debrief.journal.find((j) => j.type === 'wins');
  const learningsSection = debrief.journal.find((j) => j.type === 'learnings');

  return {
    sessionDate: debrief.sessionDate,
    ratings: debrief.ratings,
    winsExcerpt: winsSection?.content.substring(0, 200),
    learningsExcerpt: learningsSection?.content.substring(0, 200),
    topTags: debrief.extracted.tags.slice(0, 3).map((t) => t.name),
  };
}

// ============================================================================
// MAIN SERVICE
// ============================================================================

export class AccomplishmentsService {
  /**
   * Get predefined periods for accomplishment generation
   */
  static getAvailablePeriods(): AccomplishmentPeriod[] {
    const today = new Date();
    const periods: AccomplishmentPeriod[] = [];

    // Current week
    const thisWeekStart = getWeekStart(today);
    const thisWeekEnd = getWeekEnd(today);
    periods.push({
      type: 'weekly',
      start: formatLocalDate(thisWeekStart),
      end: formatLocalDate(thisWeekEnd),
      label: formatPeriodLabel('weekly', thisWeekStart, thisWeekEnd),
    });

    // Last week
    const lastWeekStart = new Date(thisWeekStart);
    lastWeekStart.setDate(lastWeekStart.getDate() - 7);
    const lastWeekEnd = new Date(lastWeekStart);
    lastWeekEnd.setDate(lastWeekEnd.getDate() + 6);
    periods.push({
      type: 'weekly',
      start: formatLocalDate(lastWeekStart),
      end: formatLocalDate(lastWeekEnd),
      label: formatPeriodLabel('weekly', lastWeekStart, lastWeekEnd),
    });

    // Current month
    const thisMonthStart = getMonthStart(today);
    const thisMonthEnd = getMonthEnd(today);
    periods.push({
      type: 'monthly',
      start: formatLocalDate(thisMonthStart),
      end: formatLocalDate(thisMonthEnd),
      label: formatPeriodLabel('monthly', thisMonthStart, thisMonthEnd),
    });

    // Last month
    const lastMonthEnd = new Date(thisMonthStart);
    lastMonthEnd.setDate(lastMonthEnd.getDate() - 1);
    const lastMonthStart = getMonthStart(lastMonthEnd);
    periods.push({
      type: 'monthly',
      start: formatLocalDate(lastMonthStart),
      end: formatLocalDate(lastMonthEnd),
      label: formatPeriodLabel('monthly', lastMonthStart, lastMonthEnd),
    });

    // Current quarter
    const thisQuarterStart = getQuarterStart(today);
    const thisQuarterEnd = getQuarterEnd(today);
    periods.push({
      type: 'quarterly',
      start: formatLocalDate(thisQuarterStart),
      end: formatLocalDate(thisQuarterEnd),
      label: formatPeriodLabel('quarterly', thisQuarterStart, thisQuarterEnd),
    });

    return periods;
  }

  /**
   * Generate accomplishment data for a specific period
   */
  static async generateAccomplishment(
    periodStart: string,
    periodEnd: string,
    periodType: ReportType = 'custom'
  ): Promise<Accomplishment> {
    log.info('Generating accomplishment', { periodStart, periodEnd, periodType });

    // Get all sessions in the period
    const allSessions = await sessionStorage.getAllSessions();
    const sessionsInPeriod = Object.entries(allSessions).filter(
      ([date]) => date >= periodStart && date <= periodEnd
    );

    // Extract completed tasks from sessions
    const completedTasks: TaskSnapshot[] = [];
    for (const [date, session] of sessionsInPeriod) {
      const tasks = extractCompletedTasksFromSession(session, date);
      completedTasks.push(...tasks);
    }

    // Get debriefs in the period
    const allDebriefs = YourTempoStorageService.getDebriefsByDateRange(periodStart, periodEnd);
    const debriefSnapshots = allDebriefs.map(createDebriefSnapshot);

    // Calculate total focus minutes
    const totalFocusMinutes = completedTasks.reduce((sum, task) => sum + task.duration, 0);

    // Aggregate tags from tasks and debriefs
    const tagCounts = new Map<string, number>();

    // Tags from tasks
    for (const task of completedTasks) {
      if (task.tags) {
        for (const tag of task.tags) {
          tagCounts.set(tag.toLowerCase(), (tagCounts.get(tag.toLowerCase()) || 0) + 1);
        }
      }
    }

    // Tags from debriefs
    for (const debrief of debriefSnapshots) {
      for (const tag of debrief.topTags) {
        tagCounts.set(tag.toLowerCase(), (tagCounts.get(tag.toLowerCase()) || 0) + 1);
      }
    }

    const topTags = Array.from(tagCounts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Aggregate mentions from debriefs (would need full debrief data for this)
    const mentionCounts = new Map<
      string,
      { name: string; type: LedgerObjectType; count: number }
    >();

    for (const debrief of allDebriefs) {
      for (const mention of debrief.extracted.mentions) {
        const existing = mentionCounts.get(mention.id);
        if (existing) {
          existing.count += 1;
        } else {
          mentionCounts.set(mention.id, {
            name: mention.name,
            type: mention.type,
            count: 1,
          });
        }
      }
    }

    const topMentions = Array.from(mentionCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Calculate average ratings
    let averageRatings: SessionRatings = {
      productivity: 5,
      focus: 5,
      energy: 5,
      stress: 5,
      satisfaction: 5,
    };

    if (debriefSnapshots.length > 0) {
      const sums = debriefSnapshots.reduce(
        (acc, d) => ({
          productivity: acc.productivity + d.ratings.productivity,
          focus: acc.focus + d.ratings.focus,
          energy: acc.energy + d.ratings.energy,
          stress: acc.stress + d.ratings.stress,
          satisfaction: acc.satisfaction + d.ratings.satisfaction,
        }),
        { productivity: 0, focus: 0, energy: 0, stress: 0, satisfaction: 0 }
      );

      const count = debriefSnapshots.length;
      averageRatings = {
        productivity: Math.round((sums.productivity / count) * 10) / 10,
        focus: Math.round((sums.focus / count) * 10) / 10,
        energy: Math.round((sums.energy / count) * 10) / 10,
        stress: Math.round((sums.stress / count) * 10) / 10,
        satisfaction: Math.round((sums.satisfaction / count) * 10) / 10,
      };
    }

    const now = new Date().toISOString();
    const accomplishment: Accomplishment = {
      id: generateUUID(),
      periodStart,
      periodEnd,
      periodType,
      completedTasks,
      totalTaskCount: completedTasks.length,
      totalFocusMinutes,
      debriefSnapshots,
      topTags,
      topMentions,
      averageRatings,
      createdAt: now,
      lastUpdated: now,
    };

    // Save the accomplishment
    YourTempoStorageService.saveAccomplishment(accomplishment);

    log.info('Generated accomplishment', {
      id: accomplishment.id,
      taskCount: completedTasks.length,
      focusMinutes: totalFocusMinutes,
      debriefCount: debriefSnapshots.length,
    });

    return accomplishment;
  }

  /**
   * Get a quick summary of accomplishments for a period without persisting
   */
  static async getAccomplishmentSummary(
    periodStart: string,
    periodEnd: string,
    periodType: ReportType = 'custom'
  ): Promise<AccomplishmentSummary> {
    // Get all sessions in the period
    const allSessions = await sessionStorage.getAllSessions();
    const sessionsInPeriod = Object.entries(allSessions).filter(
      ([date]) => date >= periodStart && date <= periodEnd
    );

    // Count completed tasks and focus time
    let taskCount = 0;
    let focusMinutes = 0;
    const tagCounts = new Map<string, number>();

    for (const [date, session] of sessionsInPeriod) {
      const tasks = extractCompletedTasksFromSession(session, date);
      taskCount += tasks.length;
      focusMinutes += tasks.reduce((sum, t) => sum + t.duration, 0);

      for (const task of tasks) {
        if (task.tags) {
          for (const tag of task.tags) {
            tagCounts.set(tag.toLowerCase(), (tagCounts.get(tag.toLowerCase()) || 0) + 1);
          }
        }
      }
    }

    // Get debriefs
    const debriefs = YourTempoStorageService.getDebriefsByDateRange(periodStart, periodEnd);

    // Calculate average productivity
    let averageProductivity: number | null = null;
    if (debriefs.length > 0) {
      const sum = debriefs.reduce((acc, d) => acc + d.ratings.productivity, 0);
      averageProductivity = Math.round((sum / debriefs.length) * 10) / 10;
    }

    const topTags = Array.from(tagCounts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const startDate = parseLocalDate(periodStart);
    const endDate = parseLocalDate(periodEnd);

    return {
      period: {
        type: periodType,
        start: periodStart,
        end: periodEnd,
        label: formatPeriodLabel(periodType, startDate, endDate),
      },
      taskCount,
      focusMinutes,
      sessionCount: sessionsInPeriod.length,
      debriefCount: debriefs.length,
      averageProductivity,
      topTags,
    };
  }

  /**
   * Get all saved accomplishments
   */
  static getAllAccomplishments(): Accomplishment[] {
    return YourTempoStorageService.getAllAccomplishments();
  }

  /**
   * Get an accomplishment by ID
   */
  static getAccomplishmentById(id: string): Accomplishment | null {
    const all = this.getAllAccomplishments();
    return all.find((a) => a.id === id) || null;
  }

  /**
   * Export accomplishment as plain text
   */
  static exportAsText(accomplishment: Accomplishment): string {
    const lines: string[] = [];

    // Header
    lines.push(`ACCOMPLISHMENTS: ${accomplishment.periodStart} to ${accomplishment.periodEnd}`);
    lines.push('='.repeat(60));
    lines.push('');

    // Summary stats
    lines.push(`Total Tasks Completed: ${accomplishment.totalTaskCount}`);
    lines.push(
      `Total Focus Time: ${Math.floor(accomplishment.totalFocusMinutes / 60)}h ${accomplishment.totalFocusMinutes % 60}m`
    );
    lines.push(`Sessions: ${accomplishment.debriefSnapshots.length}`);
    lines.push('');

    // Average ratings
    lines.push('AVERAGE RATINGS');
    lines.push('-'.repeat(20));
    lines.push(`Productivity: ${accomplishment.averageRatings.productivity}/10`);
    lines.push(`Focus: ${accomplishment.averageRatings.focus}/10`);
    lines.push(`Satisfaction: ${accomplishment.averageRatings.satisfaction}/10`);
    lines.push('');

    // Top tags
    if (accomplishment.topTags.length > 0) {
      lines.push('TOP TAGS');
      lines.push('-'.repeat(20));
      for (const tag of accomplishment.topTags.slice(0, 5)) {
        lines.push(`#${tag.tag} (${tag.count})`);
      }
      lines.push('');
    }

    // Completed tasks grouped by story block
    lines.push('COMPLETED TASKS');
    lines.push('-'.repeat(20));

    const tasksByStory = new Map<string, TaskSnapshot[]>();
    for (const task of accomplishment.completedTasks) {
      const existing = tasksByStory.get(task.storyBlockTitle) || [];
      existing.push(task);
      tasksByStory.set(task.storyBlockTitle, existing);
    }

    for (const [storyTitle, tasks] of tasksByStory) {
      lines.push(`\n${storyTitle}:`);
      for (const task of tasks) {
        const frogMarker = task.isFrog ? ' [FROG]' : '';
        lines.push(`  - ${task.title} (${task.duration}m)${frogMarker}`);
      }
    }

    // Wins excerpts from debriefs
    const winsExcerpts = accomplishment.debriefSnapshots
      .filter((d) => d.winsExcerpt)
      .map((d) => ({ date: d.sessionDate, excerpt: d.winsExcerpt! }));

    if (winsExcerpts.length > 0) {
      lines.push('');
      lines.push('WINS & HIGHLIGHTS');
      lines.push('-'.repeat(20));
      for (const win of winsExcerpts) {
        lines.push(`[${win.date}] ${win.excerpt}`);
      }
    }

    // Learnings excerpts
    const learningsExcerpts = accomplishment.debriefSnapshots
      .filter((d) => d.learningsExcerpt)
      .map((d) => ({ date: d.sessionDate, excerpt: d.learningsExcerpt! }));

    if (learningsExcerpts.length > 0) {
      lines.push('');
      lines.push('KEY LEARNINGS');
      lines.push('-'.repeat(20));
      for (const learning of learningsExcerpts) {
        lines.push(`[${learning.date}] ${learning.excerpt}`);
      }
    }

    return lines.join('\n');
  }

  /**
   * Export accomplishment as Markdown
   */
  static exportAsMarkdown(accomplishment: Accomplishment): string {
    const lines: string[] = [];

    // Header
    lines.push(`# Accomplishments: ${accomplishment.periodStart} to ${accomplishment.periodEnd}`);
    lines.push('');

    // Summary stats
    lines.push('## Summary');
    lines.push('');
    lines.push(`| Metric | Value |`);
    lines.push(`|--------|-------|`);
    lines.push(`| Tasks Completed | ${accomplishment.totalTaskCount} |`);
    lines.push(
      `| Focus Time | ${Math.floor(accomplishment.totalFocusMinutes / 60)}h ${accomplishment.totalFocusMinutes % 60}m |`
    );
    lines.push(`| Sessions | ${accomplishment.debriefSnapshots.length} |`);
    lines.push(`| Avg Productivity | ${accomplishment.averageRatings.productivity}/10 |`);
    lines.push(`| Avg Focus | ${accomplishment.averageRatings.focus}/10 |`);
    lines.push(`| Avg Satisfaction | ${accomplishment.averageRatings.satisfaction}/10 |`);
    lines.push('');

    // Top tags
    if (accomplishment.topTags.length > 0) {
      lines.push('## Top Tags');
      lines.push('');
      for (const tag of accomplishment.topTags.slice(0, 5)) {
        lines.push(`- **#${tag.tag}** (${tag.count} occurrences)`);
      }
      lines.push('');
    }

    // Completed tasks grouped by story block
    lines.push('## Completed Tasks');
    lines.push('');

    const tasksByStory = new Map<string, TaskSnapshot[]>();
    for (const task of accomplishment.completedTasks) {
      const existing = tasksByStory.get(task.storyBlockTitle) || [];
      existing.push(task);
      tasksByStory.set(task.storyBlockTitle, existing);
    }

    for (const [storyTitle, tasks] of tasksByStory) {
      lines.push(`### ${storyTitle}`);
      lines.push('');
      for (const task of tasks) {
        const frogMarker = task.isFrog ? ' **[FROG]**' : '';
        lines.push(`- ${task.title} _(${task.duration}m)_${frogMarker}`);
      }
      lines.push('');
    }

    // Wins excerpts
    const winsExcerpts = accomplishment.debriefSnapshots
      .filter((d) => d.winsExcerpt)
      .map((d) => ({ date: d.sessionDate, excerpt: d.winsExcerpt! }));

    if (winsExcerpts.length > 0) {
      lines.push('## Wins & Highlights');
      lines.push('');
      for (const win of winsExcerpts) {
        lines.push(`> **${win.date}**: ${win.excerpt}`);
        lines.push('');
      }
    }

    // Learnings excerpts
    const learningsExcerpts = accomplishment.debriefSnapshots
      .filter((d) => d.learningsExcerpt)
      .map((d) => ({ date: d.sessionDate, excerpt: d.learningsExcerpt! }));

    if (learningsExcerpts.length > 0) {
      lines.push('## Key Learnings');
      lines.push('');
      for (const learning of learningsExcerpts) {
        lines.push(`> **${learning.date}**: ${learning.excerpt}`);
        lines.push('');
      }
    }

    return lines.join('\n');
  }

  /**
   * Export accomplishment as JSON
   */
  static exportAsJSON(accomplishment: Accomplishment): string {
    return JSON.stringify(accomplishment, null, 2);
  }

  /**
   * Mark an accomplishment as exported
   */
  static markAsExported(id: string, format: 'text' | 'markdown' | 'json'): Accomplishment | null {
    const accomplishment = this.getAccomplishmentById(id);
    if (!accomplishment) return null;

    const updated: Accomplishment = {
      ...accomplishment,
      exportedAt: new Date().toISOString(),
      exportFormat: format,
      lastUpdated: new Date().toISOString(),
    };

    YourTempoStorageService.saveAccomplishment(updated);
    return updated;
  }
}

export default AccomplishmentsService;
