/**
 * Unified Tag Service
 *
 * Single source of truth for tag operations across Ledger and Queue.
 * Tag metadata is managed by Ledger; this service provides read-only access
 * to Queue and cross-system queries.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { LedgerService } from '../../ledger/services/ledger.service';
import { QueueService } from '../../queue/services/queue.service';
import type { TagType } from '@shared/core';
import type { QueueTask } from '../../queue/types';

/**
 * Maximum length for tag names before acronym generation is considered
 */
const TAG_ACRONYM_THRESHOLD = 12;

/**
 * Generate a unique acronym from a tag name.
 * For hyphenated/camelCase: "very-long-tag" -> "VLT"
 * For spaced words: "Very Long Tag Name" -> "VLTN"
 * For single long words: "development" -> "DEV"
 *
 * @param tagName - The tag name to generate acronym for
 * @param existingAcronyms - Set of existing acronyms to ensure uniqueness
 * @returns The generated acronym or null if not needed
 */
export function generateTagAcronym(
  tagName: string,
  existingAcronyms: Set<string> = new Set()
): string | null {
  // Don't generate acronym for short tags
  if (tagName.length <= TAG_ACRONYM_THRESHOLD) {
    return null;
  }

  let acronym: string;

  // Check for word boundaries (hyphens, underscores, spaces, camelCase)
  const hasSeparators = /[-_\s]/.test(tagName);
  const hasCamelCase = /[a-z][A-Z]/.test(tagName);

  if (hasSeparators) {
    // Split by separators and take first letter of each word
    const words = tagName.split(/[-_\s]+/).filter((w) => w.length > 0);
    acronym = words.map((w) => w[0].toUpperCase()).join('');
  } else if (hasCamelCase) {
    // Split camelCase: "myTagName" -> "my", "Tag", "Name"
    const words = tagName.split(/(?=[A-Z])/);
    acronym = words.map((w) => w[0].toUpperCase()).join('');
  } else {
    // Single long word: take first 3-4 characters uppercase
    const length = Math.min(4, Math.ceil(tagName.length / 3));
    acronym = tagName.slice(0, length).toUpperCase();
  }

  // Ensure minimum length
  if (acronym.length < 2) {
    acronym = tagName.slice(0, 3).toUpperCase();
  }

  // Ensure maximum length
  acronym = acronym.slice(0, 6);

  // Handle duplicates by appending a number
  let finalAcronym = acronym;
  let counter = 2;
  while (existingAcronyms.has(finalAcronym)) {
    finalAcronym = `${acronym.slice(0, 4)}${counter}`;
    counter++;
    if (counter > 99) {
      // Fallback: use hash-like suffix
      finalAcronym = `${acronym.slice(0, 3)}${tagName.length}`;
      break;
    }
  }

  return finalAcronym;
}

/**
 * Get the display name for a tag - uses acronym if tag is long and acronym exists
 *
 * @param tagName - The full tag name
 * @param acronym - Optional acronym for the tag
 * @param maxLength - Maximum length before considering acronym (default: 12)
 * @returns The display name to use
 */
export function getTagDisplayName(
  tagName: string,
  acronym?: string,
  maxLength: number = TAG_ACRONYM_THRESHOLD
): string {
  if (acronym && tagName.length > maxLength) {
    return acronym;
  }
  return tagName;
}

export interface TagUsageStats {
  tagName: string;
  entryCount: number;
  taskCount: number;
  completedTaskCount: number;
  pendingTaskCount: number;
  totalTaskMinutes: number;
  lastActivity: string | null;
}

export const TagService = {
  // =========================================================================
  // TAG METADATA (delegates to Ledger - single source of truth)
  // =========================================================================

  /** Get all tag metadata (from Ledger storage) */
  getAllTagMetadata: () => LedgerService.getAllTagMetadata(),

  /** Get metadata for a specific tag */
  getTagMetadata: (tagName: string) => LedgerService.getTagMetadata(tagName),

  /** Get all tags of a specific type (project, collection, tag) */
  getTagsByType: (type: TagType) => LedgerService.getTagsByType(type),

  /** Get all composition tags */
  getCompositions: () => LedgerService.getCompositions(),

  /** Get all collection tags */
  getCollections: () => LedgerService.getCollections(),

  // =========================================================================
  // CROSS-SYSTEM TAG QUERIES
  // =========================================================================

  /** Get all unique tags used across Ledger AND Queue */
  async getAllUsedTags(): Promise<string[]> {
    const [ledgerTags, queueTasks] = await Promise.all([
      LedgerService.getAllUsedTags(),
      QueueService.getAllTasks(),
    ]);

    const queueTags = new Set<string>();
    for (const task of queueTasks) {
      for (const tag of task.tags || []) {
        queueTags.add(tag);
      }
    }

    return Array.from(new Set([...ledgerTags, ...queueTags])).sort();
  },

  /** Get Queue tasks with a specific tag */
  async getTasksByTag(tagName: string): Promise<QueueTask[]> {
    const tasks = await QueueService.getAllTasks();
    return tasks.filter((t) => t.tags?.includes(tagName));
  },

  /** Get backlog tasks (not completed/discarded) with a specific tag */
  async getBacklogTasksByTag(tagName: string): Promise<QueueTask[]> {
    const tasks = await this.getTasksByTag(tagName);
    return tasks.filter((t) => t.status === 'backlog' || t.status === 'scheduled');
  },

  /** Get ALL tasks with a specific tag (including completed, for Composition views) */
  async getAllTasksByTag(tagName: string): Promise<QueueTask[]> {
    return this.getTasksByTag(tagName);
  },

  /** Get Ledger entries with a specific tag (delegate) */
  getEntriesByTag: (tagName: string) => LedgerService.getEntriesByTag(tagName),

  /** Get comprehensive tag usage statistics */
  async getTagStats(tagName: string): Promise<TagUsageStats> {
    const [entries, tasks] = await Promise.all([
      LedgerService.getEntriesByTag(tagName),
      this.getTasksByTag(tagName),
    ]);

    const completedTasks = tasks.filter((t) => t.status === 'completed');
    const pendingTasks = tasks.filter((t) => t.status === 'backlog' || t.status === 'scheduled');

    // Find last activity
    const taskDates = tasks.map((t) => t.lastUpdated || t.createdAt);
    const entryDates = entries.map((e) => e.updatedAt);
    const allDates = [...taskDates, ...entryDates].filter(Boolean).sort().reverse();

    return {
      tagName,
      entryCount: entries.length,
      taskCount: tasks.length,
      completedTaskCount: completedTasks.length,
      pendingTaskCount: pendingTasks.length,
      totalTaskMinutes: tasks.reduce((sum, t) => sum + t.duration, 0),
      lastActivity: allDates[0] || null,
    };
  },

  /** Get all tag stats for display in tag list */
  async getAllTagStats(): Promise<TagUsageStats[]> {
    const tags = await this.getAllUsedTags();
    return Promise.all(tags.map((tag) => this.getTagStats(tag)));
  },
};
