/**
 * Ledger Service
 *
 * Engine-backed storage operations for The Ledger feature.
 * Manages entries, relationships, check-ins, timeline events, comments, and task links.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { nanoid } from 'nanoid';
import { logger } from '@shared/auth';
import { notifyDataChanged, getTacoSyncEngine } from '@shared/sync';
import {
  loadFromEngine,
  saveWithBackupEngine,
} from '@shared/sync';
import { TempoOnboardingService } from '../../onboarding/tempo-onboarding.service';
import {
  type LedgerEntry,
  type LedgerRelation,
  type CheckInLog,
  type TimelineEvent,
  type LedgerComment,
  type LedgerTaskLink,
  type LedgerStorage,
  type CreateLedgerEntryInput,
  type UpdateLedgerEntryInput,
  type CreateLedgerRelationInput,
  type CreateCheckInLogInput,
  type CreateLedgerCommentInput,
  type LedgerEntryType,
  type TimelineEventType,
  type Mention,
  type TagMention,
  type TagMetadata,
  type CreateTagMetadataInput,
  type UpdateTagMetadataInput,
  type TagType,
  type CompositionStage,
  type CreateCompositionStageInput,
  type EntryCompositionPosition,
  type UpdateEntryPositionInput,
  type CompositionCollaborator,
  type AddCollaboratorInput,
  type CollaboratorRole,
  type CompositionComment,
  type CreateCompositionCommentInput,
  type AggregatedActivity,
  type TagCommentReference,
  type StageType,
  DEFAULT_CHECKIN_TEMPLATES,
  DEFAULT_COMPOSITION_STAGES,
  LedgerStorageSchema,
  parseTagMentions,
} from '@shared/core';

const log = logger.create('LedgerService');
const ENGINE_PATH = 'tempo.ledger';
const LS_KEY = 'tempo_ledger'; // deprecated fallback localStorage key
const BACKUP_KEY = 'tempo_ledger_backup';
// =============================================================================
// STORAGE HELPERS
// =============================================================================

function getStorage(): LedgerStorage {
  try {
    const parsed = loadFromEngine<LedgerStorage>(ENGINE_PATH, createEmptyStorage(), false);

    // Create backup before migration if data needs migration
    const currentVersion = parsed.version || 1;
    if (currentVersion < 8) {
      const backupKey = `${BACKUP_KEY}_v${currentVersion}_${Date.now()}`;
      localStorage.setItem(backupKey, JSON.stringify(parsed));
      log.info(`Created backup before migration: ${backupKey}`);
    }

    // Migrate old data if needed
    const migrated = migrateStorage(parsed);

    const validated = LedgerStorageSchema.safeParse(migrated);
    if (!validated.success) {
      // Log detailed error information for debugging
      log.error('Storage validation failed after migration', {
        errors: validated.error.errors,
        firstError: validated.error.errors[0],
      });

      // Log specific field paths and types for first few errors
      validated.error.errors.slice(0, 5).forEach((err, idx) => {
        log.error(`Validation error ${idx + 1}:`, {
          path: err.path.join('.'),
          message: err.message,
          code: err.code,
          received: 'received' in err ? err.received : undefined,
          expected: 'expected' in err ? err.expected : undefined,
        });
      });

      log.warn('Attempting to preserve existing data...');

      // Try to preserve existing data by filling in missing fields
      const preserved = {
        ...migrated,
        tagMetadata: migrated.tagMetadata || [],
        entryCompositionPositions: migrated.entryCompositionPositions || [],
        compositionCollaborators: migrated.compositionCollaborators || [],
        compositionComments: migrated.compositionComments || [],
        compositionActivities: migrated.compositionActivities || [],
        tagCommentReferences: migrated.tagCommentReferences || [],
        linkLabels: migrated.linkLabels || [],
        version: 8,
      };

      const revalidated = LedgerStorageSchema.safeParse(preserved);
      if (revalidated.success) {
        log.info('Data preserved successfully after adding missing fields');
        return revalidated.data;
      }

      // Log revalidation errors as well
      log.error('Cannot preserve data, structural issues detected', {
        errors: revalidated.error.errors.slice(0, 5),
      });
      revalidated.error.errors.slice(0, 5).forEach((err, idx) => {
        log.error(`Revalidation error ${idx + 1}:`, {
          path: err.path.join('.'),
          message: err.message,
        });
      });

      throw new Error('Storage corrupted - manual recovery needed');
    }
    return validated.data;
  } catch (error) {
    log.error('Failed to load ledger storage', error);
    throw error; // Don't silently reset - let the error bubble up
  }
}

/**
 * Migrate storage from older versions to current schema
 */
function migrateStorage(data: Record<string, unknown>): Record<string, unknown> {
  const currentVersion = (data.version as number | undefined) || 1;
  const CURRENT_VERSION = 8;

  // No migration needed if already at current version
  if (currentVersion >= CURRENT_VERSION) {
    // Even for current version, migrate dayOfWeek -> daysOfWeek if needed
    return migrateDayOfWeekToArray(data);
  }

  log.info(`Migrating ledger storage from version ${currentVersion} to ${CURRENT_VERSION}`);

  // Add new optional fields if missing (v4)
  // Note: Use new field names, migration will handle renaming old fields
  const migrated: Record<string, unknown> = {
    ...data,
    tagMetadata: (data.tagMetadata as Record<string, unknown>[] | undefined) || [],
    // Support both old and new field names during migration
    entryCompositionPositions:
      (data.entryCompositionPositions as Record<string, unknown>[] | undefined) ||
      (data.entryCompositionPositions as Record<string, unknown>[] | undefined) ||
      [],
    compositionCollaborators:
      (data.compositionCollaborators as Record<string, unknown>[] | undefined) ||
      (data.compositionCollaborators as Record<string, unknown>[] | undefined) ||
      [],
    compositionComments:
      (data.compositionComments as Record<string, unknown>[] | undefined) ||
      (data.compositionComments as Record<string, unknown>[] | undefined) ||
      [],
    compositionActivities:
      (data.compositionActivities as Record<string, unknown>[] | undefined) ||
      (data.compositionActivities as Record<string, unknown>[] | undefined) ||
      [],
    linkLabels: (data.linkLabels as string[] | undefined) || [],
  };
  // Remove old field names if they exist
  delete migrated.entryCompositionPositions;
  delete migrated.compositionCollaborators;
  delete migrated.compositionComments;
  delete migrated.compositionActivities;

  // v5 migration: Add tagCommentReferences and update TagMetadata with new fields
  if (currentVersion < 5) {
    migrated.tagCommentReferences = migrated.tagCommentReferences || [];

    // Update existing tagMetadata with new fields
    if (migrated.tagMetadata && Array.isArray(migrated.tagMetadata)) {
      migrated.tagMetadata = (migrated.tagMetadata as Record<string, unknown>[]).map((tag) => ({
        ...tag,
        isPinned: (tag.isPinned as boolean | undefined) ?? false,
        usageCount: (tag.usageCount as number | undefined) ?? 0,
        lastUsedAt: (tag.lastUsedAt as string | undefined) ?? undefined,
      }));
    }

    // Add tagMentions field to existing comments if missing
    if (migrated.comments && Array.isArray(migrated.comments)) {
      migrated.comments = (migrated.comments as Record<string, unknown>[]).map((comment) => ({
        ...comment,
        tagMentions: (comment.tagMentions as unknown | undefined) ?? undefined,
      }));
    }

    // Add tagMentions field to existing project comments if missing
    if (migrated.compositionComments && Array.isArray(migrated.compositionComments)) {
      migrated.compositionComments = (
        migrated.compositionComments as Record<string, unknown>[]
      ).map((comment) => ({
        ...comment,
        tagMentions: (comment.tagMentions as unknown | undefined) ?? undefined,
      }));
    }
  }

  // v6 migration: Add stageType to project stages
  if (currentVersion < 6) {
    migrated.tagCommentReferences = migrated.tagCommentReferences || [];

    // Update existing tagMetadata stages with stageType
    if (migrated.tagMetadata && Array.isArray(migrated.tagMetadata)) {
      migrated.tagMetadata = (migrated.tagMetadata as Record<string, unknown>[]).map((tag) => {
        if (tag.stages && Array.isArray(tag.stages)) {
          const migratedStages = (tag.stages as Record<string, unknown>[]).map((stage) => {
            // If stageType already exists, keep it
            if (stage.stageType) return stage;

            // Infer stageType from name
            const stageType = inferStageType(stage.name as string);
            return {
              ...stage,
              stageType,
              defaultCollapsed: stageType === 'offramp' ? true : false,
            };
          });
          return { ...tag, stages: migratedStages };
        }
        return tag;
      });
    }
  }

  // v7 migration: Add favorites and usage tracking fields to entries
  if (currentVersion < 7) {
    if (migrated.entries && Array.isArray(migrated.entries)) {
      migrated.entries = (migrated.entries as Record<string, unknown>[]).map((entry) => ({
        ...entry,
        isFavorite: (entry.isFavorite as boolean | undefined) ?? false,
        accessCount: (entry.accessCount as number | undefined) ?? 0,
        lastAccessedAt: (entry.lastAccessedAt as string | undefined) ?? undefined,
      }));
    }
  }

  // v8 migration: Rename 'project' -> 'composition' throughout
  if (currentVersion < 8) {
    // Migrate tagMetadata.type from 'project' to 'composition'
    if (migrated.tagMetadata && Array.isArray(migrated.tagMetadata)) {
      migrated.tagMetadata = (migrated.tagMetadata as Record<string, unknown>[]).map((tag) => ({
        ...tag,
        type: (tag.type as string) === 'project' ? 'composition' : (tag.type as string),
      }));
    }

    // Migrate entryCompositionPositions field name (compositionTag was compositionTag)
    if (migrated.entryCompositionPositions && Array.isArray(migrated.entryCompositionPositions)) {
      migrated.entryCompositionPositions = (
        migrated.entryCompositionPositions as Record<string, unknown>[]
      ).map((pos) => ({
        ...pos,
        compositionTag: (pos.compositionTag as string) || (pos.compositionTag as string),
      }));
    }

    // Migrate compositionCollaborators field (compositionTag was compositionTag)
    if (migrated.compositionCollaborators && Array.isArray(migrated.compositionCollaborators)) {
      migrated.compositionCollaborators = (
        migrated.compositionCollaborators as Record<string, unknown>[]
      ).map((collab) => ({
        ...collab,
        compositionTag: (collab.compositionTag as string) || (collab.compositionTag as string),
      }));
    }

    // Migrate compositionComments field (compositionTag was compositionTag)
    if (migrated.compositionComments && Array.isArray(migrated.compositionComments)) {
      migrated.compositionComments = (
        migrated.compositionComments as Record<string, unknown>[]
      ).map((comment) => ({
        ...comment,
        compositionTag: (comment.compositionTag as string) || (comment.compositionTag as string),
      }));
    }

    // Migrate compositionActivities field (compositionTag was compositionTag, activity types renamed)
    if (migrated.compositionActivities && Array.isArray(migrated.compositionActivities)) {
      migrated.compositionActivities = (
        migrated.compositionActivities as Record<string, unknown>[]
      ).map((activity) => ({
        ...activity,
        compositionTag: (activity.compositionTag as string) || (activity.compositionTag as string),
        type:
          (activity.type as string)?.replace('project_', 'composition_') ||
          (activity.type as string),
      }));
    }

    // Migrate tagCommentReferences (commentType 'project' -> 'composition', sourceCompositionTag was sourceProjectTag)
    if (migrated.tagCommentReferences && Array.isArray(migrated.tagCommentReferences)) {
      migrated.tagCommentReferences = (
        migrated.tagCommentReferences as Record<string, unknown>[]
      ).map((ref) => ({
        ...ref,
        commentType:
          (ref.commentType as string) === 'project' ? 'composition' : (ref.commentType as string),
        sourceCompositionTag:
          (ref.sourceCompositionTag as string) || (ref.sourceProjectTag as string),
      }));
    }
  }

  migrated.version = CURRENT_VERSION;

  // Sanitize entries to fix common corruption patterns
  if (migrated.entries && Array.isArray(migrated.entries)) {
    migrated.entries = (migrated.entries as Record<string, unknown>[])
      .map((entry) => {
        // Ensure tags is an array of strings (not objects)
        if (entry.tags) {
          if (Array.isArray(entry.tags)) {
            entry.tags = (entry.tags as unknown[])
              .filter((tag): tag is string => typeof tag === 'string')
              .map((tag) => tag.trim())
              .filter((tag) => tag.length > 0 && tag.length <= 50);
            // If all tags were filtered out, remove the field entirely
            if ((entry.tags as string[]).length === 0) {
              delete entry.tags;
            }
          } else {
            // If tags is not an array, remove it entirely
            delete entry.tags;
          }
        }

        // Ensure all required string fields are actually strings
        const criticalFields = ['id', 'createdAt', 'updatedAt'];
        const nonCriticalStringFields = ['name', 'status'];

        // Critical fields: fail hard if corrupted
        for (const field of criticalFields) {
          if (!entry[field] || typeof entry[field] !== 'string') {
            log.error(`Entry has critically corrupted ${field} (expected string):`, {
              entryId: entry.id,
              field,
              value: entry[field],
              type: typeof entry[field],
            });
            // Skip this entry entirely - it's too corrupted to salvage
            return null;
          }
        }

        // Non-critical fields: coerce to string if needed
        for (const field of nonCriticalStringFields) {
          if (entry[field] && typeof entry[field] !== 'string') {
            log.warn(`Entry ${entry.id} has non-string ${field}, coercing:`, entry[field]);
            entry[field] = String(entry[field]);
          }
        }

        return entry;
      })
      .filter((entry): entry is Record<string, unknown> => entry !== null); // Remove critically corrupted entries
  }

  // Migrate dayOfWeek -> daysOfWeek for all entries with recurrence
  const finalMigrated = migrateDayOfWeekToArray(migrated);

  log.info('Migration complete');
  return finalMigrated;
}

/**
 * Infer stage type from stage name.
 * Used during migration to categorize existing stages.
 */
function inferStageType(stageName: string): StageType {
  const lowerName = stageName.toLowerCase().trim();

  // Terminal stages (successful completion)
  const terminalPatterns = [
    'done',
    'complete',
    'completed',
    'finished',
    'won',
    'closed',
    'shipped',
  ];
  if (terminalPatterns.some((pattern) => lowerName === pattern || lowerName.includes(pattern))) {
    return 'terminal';
  }

  // Offramp stages (exclusion/rejection)
  const offrampPatterns = [
    'rejected',
    'canceled',
    'cancelled',
    'declined',
    'lost',
    'dropped',
    'not applicable',
    'n/a',
    'archived',
    'removed',
    'disqualified',
  ];
  if (offrampPatterns.some((pattern) => lowerName === pattern || lowerName.includes(pattern))) {
    return 'offramp';
  }

  // Default to active
  return 'active';
}

/**
 * Migrate recurrence.dayOfWeek (single number) to recurrence.daysOfWeek (array)
 * This handles the change from single-day to multi-day recurring events
 */
function migrateDayOfWeekToArray(data: Record<string, unknown>): Record<string, unknown> {
  const entries = data.entries;
  if (!entries || !Array.isArray(entries)) {
    return data;
  }

  let migratedCount = 0;

  const migratedEntries = (entries as Record<string, unknown>[]).map((entry) => {
    const recurrence = entry.recurrence as Record<string, unknown> | undefined;
    if (recurrence && recurrence.dayOfWeek !== undefined) {
      migratedCount++;
      const dayOfWeek = recurrence.dayOfWeek;
      const { dayOfWeek: _dayOfWeek, ...restOfRecurrence } = recurrence;
      return {
        ...entry,
        recurrence: {
          ...restOfRecurrence,
          daysOfWeek: [dayOfWeek], // Convert single number to array
        },
      };
    }
    return entry;
  });

  if (migratedCount > 0) {
    log.info(`Migrated ${migratedCount} entries from dayOfWeek to daysOfWeek`);
  }

  return {
    ...data,
    entries: migratedEntries,
  };
}

function saveStorage(storage: LedgerStorage): void {
  try {
    // Create backup of existing data before overwriting
    // Try engine first, then deprecated localStorage fallback
    let existing: LedgerStorage | null = null;

    const engine = getTacoSyncEngine();
    if (engine) {
      const engineData = engine.read(ENGINE_PATH);
      if (engineData !== undefined && engineData !== null) {
        existing = engineData as LedgerStorage;
      }
    }

    // Fallback to deprecated localStorage if engine unavailable or empty
    if (!existing) {
      const lsData = localStorage.getItem(LS_KEY);
      if (lsData) {
        try {
          existing = JSON.parse(lsData) as LedgerStorage;
        } catch {
          // ignore parse error
        }
      }
    }

    if (existing) {
      try {
        // Only backup if there's actual data (not empty)
        if (existing.entries && existing.entries.length > 0) {
          localStorage.setItem(BACKUP_KEY, JSON.stringify(existing));
          log.debug('Created backup before save', { entriesCount: existing.entries.length });
        }
      } catch {
        // If we can't stringify, still try to backup
        localStorage.setItem(BACKUP_KEY, JSON.stringify(existing));
      }
    }

    storage.lastUpdated = new Date().toISOString();
    saveWithBackupEngine(ENGINE_PATH, storage);
    notifyDataChanged('tempo.ledger', true);
  } catch (error) {
    log.error('Failed to save ledger storage', error);
    throw new Error('Failed to save ledger data');
  }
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
    tagCommentReferences: [],
    linkLabels: [],
    lastUpdated: new Date().toISOString(),
    version: 8,
  };
}

/**
 * Get the backup data if available
 */
function getBackup(): LedgerStorage | null {
  try {
    const backup = localStorage.getItem(BACKUP_KEY);
    if (!backup) return null;

    const parsed = JSON.parse(backup) as Record<string, unknown>;
    const validated = LedgerStorageSchema.safeParse(migrateStorage(parsed));
    if (validated.success) {
      return validated.data;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Restore from backup - USE WITH CAUTION
 * Returns true if restore was successful
 */
export function restoreFromBackup(): boolean {
  const backup = getBackup();
  if (!backup) {
    log.warn('No backup available to restore');
    return false;
  }

  // Save current (potentially corrupted) data as a secondary backup
  let current: string | null = null;

  const engine = getTacoSyncEngine();
  if (engine) {
    const engineData = engine.read(ENGINE_PATH);
    if (engineData !== undefined && engineData !== null) {
      current = JSON.stringify(engineData);
    }
  }
  if (!current) {
    current = localStorage.getItem(LS_KEY);
  }
  if (current) {
    localStorage.setItem(`${LS_KEY}_pre_restore_${Date.now()}`, current);
  }

  saveWithBackupEngine(ENGINE_PATH, backup);
  log.info('Restored from backup', { entriesCount: backup.entries.length });
  return true;
}

/**
 * Check if backup is available and has data
 */
export function hasBackup(): { available: boolean; entriesCount: number; backupDate?: string } {
  const backup = getBackup();
  if (!backup) {
    return { available: false, entriesCount: 0 };
  }
  return {
    available: true,
    entriesCount: backup.entries.length,
    backupDate: backup.lastUpdated,
  };
}

// =============================================================================
// LEDGER SERVICE
// =============================================================================

export class LedgerService {
  // ===========================================================================
  // ENTRIES
  // ===========================================================================

  static async getAllEntries(): Promise<LedgerEntry[]> {
    const storage = getStorage();
    return storage.entries.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }

  static async getEntriesByType(type: LedgerEntryType): Promise<LedgerEntry[]> {
    const storage = getStorage();
    return storage.entries
      .filter((e) => e.type === type)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  static async getEntryById(id: string): Promise<LedgerEntry | null> {
    const storage = getStorage();
    return storage.entries.find((e) => e.id === id) || null;
  }

  static async createEntry(input: CreateLedgerEntryInput): Promise<LedgerEntry> {
    const storage = getStorage();
    const now = new Date().toISOString();

    const entry: LedgerEntry = {
      ...input,
      id: nanoid(),
      checkInTemplate: input.checkInTemplate || DEFAULT_CHECKIN_TEMPLATES[input.type],
      nextCheckIn: input.recurrence ? this.calculateNextCheckIn(input.recurrence) : undefined,
      createdAt: now,
      updatedAt: now,
      // Smart sort defaults
      isFavorite: false,
      accessCount: 0,
      lastAccessedAt: undefined,
    };

    storage.entries.push(entry);

    // Add timeline event
    this.addTimelineEventInternal(storage, {
      entryId: entry.id,
      type: 'created',
      data: { summary: `Created ${entry.type}: ${entry.name}` },
    });

    saveStorage(storage);

    // After creating entry, save any new link labels for autocomplete
    if (input.links && input.links.length > 0) {
      for (const link of input.links) {
        await this.addLinkLabel(link.label);
      }
    }

    log.info(`Created ledger entry: ${entry.name}`);

    // Track milestone for onboarding
    TempoOnboardingService.trackEntryCreated();

    return entry;
  }

  static async updateEntry(
    id: string,
    updates: UpdateLedgerEntryInput
  ): Promise<LedgerEntry | null> {
    const storage = getStorage();
    const index = storage.entries.findIndex((e) => e.id === id);

    if (index === -1) {
      log.warn(`Entry not found: ${id}`);
      return null;
    }

    const oldEntry = storage.entries[index];
    const updatedEntry: LedgerEntry = {
      ...oldEntry,
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    // Recalculate next check-in if recurrence changed
    if (updates.recurrence !== undefined) {
      updatedEntry.nextCheckIn = updates.recurrence
        ? this.calculateNextCheckIn(updates.recurrence)
        : undefined;
    }

    storage.entries[index] = updatedEntry;

    // Add timeline event for status change
    if (updates.status && updates.status !== oldEntry.status) {
      this.addTimelineEventInternal(storage, {
        entryId: id,
        type: 'status_change',
        data: {
          previousStatus: oldEntry.status,
          newStatus: updates.status,
          summary: `Status changed from ${oldEntry.status} to ${updates.status}`,
        },
      });
    } else {
      this.addTimelineEventInternal(storage, {
        entryId: id,
        type: 'updated',
        data: { summary: 'Entry updated' },
      });
    }

    saveStorage(storage);

    // Save any new link labels
    if (updates.links) {
      for (const link of updates.links) {
        await this.addLinkLabel(link.label);
      }
    }

    log.info(`Updated ledger entry: ${updatedEntry.name}`);
    return updatedEntry;
  }

  static async deleteEntry(id: string): Promise<boolean> {
    const storage = getStorage();

    const entryIndex = storage.entries.findIndex((e) => e.id === id);
    if (entryIndex === -1) return false;

    // Remove the entry
    storage.entries.splice(entryIndex, 1);

    // Remove related data
    storage.relations = storage.relations.filter((r) => r.sourceId !== id && r.targetId !== id);
    storage.checkIns = storage.checkIns.filter((c) => c.entryId !== id);
    storage.events = storage.events.filter((e) => e.entryId !== id);
    storage.comments = storage.comments.filter((c) => c.entryId !== id);
    storage.taskLinks = storage.taskLinks.filter((t) => t.entryId !== id);

    storage.lastUpdated = new Date().toISOString();
    saveStorage(storage);

    log.info(`Deleted entry and related data: ${id}`);
    return true;
  }

  static async getEntriesDueForCheckIn(): Promise<LedgerEntry[]> {
    const storage = getStorage();
    const today = new Date().toISOString().split('T')[0];

    return storage.entries.filter(
      (e) => e.status === 'active' && e.nextCheckIn && e.nextCheckIn <= today
    );
  }

  // ===========================================================================
  // AUTO-ARCHIVE FOR ONE-TIME EVENTS
  // ===========================================================================

  /**
   * Check if a one-time event has passed its end-of-day deadline and should be archived.
   * Events are archived at 11:59 PM (23:59) local time on their event date.
   *
   * @param entry - The ledger entry to check
   * @returns true if the entry is a one-time event that has passed its archive time
   */
  static isOneTimeEventComplete(entry: LedgerEntry): boolean {
    // Must be an event
    if (entry.type !== 'event') return false;

    // Must NOT be recurring (no recurrence config)
    if (entry.recurrence) return false;

    // Must be active (not already archived)
    if (entry.status === 'archived') return false;

    // Must have a start date in eventMeta
    const startDate = entry.eventMeta?.startDate;
    const endDate = entry.eventMeta?.endDate;

    if (!startDate && !endDate) return false;

    // Use endDate if available, otherwise startDate
    // Extract just the date part (YYYY-MM-DD) from the datetime string
    const eventDateStr = endDate || startDate;
    const eventDate = eventDateStr!.split('T')[0];

    // Get current date in local timezone
    const now = new Date();
    const todayStr = now.toLocaleDateString('en-CA'); // YYYY-MM-DD format

    // Event date has passed if today is after the event date
    // Archive at end of the event day (so event date < today means it's past 11:59 PM)
    return eventDate < todayStr;
  }

  /**
   * Archive all one-time events that have passed their end-of-day deadline.
   * Called on app initialization and periodically to clean up past events.
   *
   * @returns Number of events archived
   */
  static async archiveCompletedOneTimeEvents(): Promise<number> {
    const storage = getStorage();
    let archivedCount = 0;

    for (const entry of storage.entries) {
      if (this.isOneTimeEventComplete(entry)) {
        // Archive the entry
        entry.status = 'archived';
        entry.updatedAt = new Date().toISOString();

        // Add timeline event
        this.addTimelineEventInternal(storage, {
          entryId: entry.id,
          type: 'status_change',
          data: {
            previousStatus: 'active',
            newStatus: 'archived',
            summary: 'Auto-archived after event date passed',
          },
        });

        archivedCount++;
        log.info(`Auto-archived one-time event: ${entry.name} (${entry.id})`);
      }
    }

    if (archivedCount > 0) {
      storage.lastUpdated = new Date().toISOString();
      saveStorage(storage);
      log.info(`Auto-archived ${archivedCount} completed one-time events`);
    }

    return archivedCount;
  }

  /**
   * Manually archive an entry.
   *
   * @param id - The entry ID to archive
   * @returns The updated entry, or null if not found
   */
  static async archiveEntry(id: string): Promise<LedgerEntry | null> {
    const storage = getStorage();
    const entry = storage.entries.find((e) => e.id === id);

    if (!entry) {
      log.warn(`Cannot archive entry: not found (${id})`);
      return null;
    }

    if (entry.status === 'archived') {
      log.debug(`Entry already archived: ${entry.name}`);
      return entry;
    }

    const previousStatus = entry.status;
    entry.status = 'archived';
    entry.updatedAt = new Date().toISOString();

    // Add timeline event
    this.addTimelineEventInternal(storage, {
      entryId: id,
      type: 'status_change',
      data: {
        previousStatus,
        newStatus: 'archived',
        summary: 'Entry archived',
      },
    });

    storage.lastUpdated = new Date().toISOString();
    saveStorage(storage);

    log.info(`Archived entry: ${entry.name}`);
    return entry;
  }

  /**
   * Restore an archived entry to active status.
   *
   * @param id - The entry ID to restore
   * @returns The updated entry, or null if not found
   */
  static async restoreEntry(id: string): Promise<LedgerEntry | null> {
    const storage = getStorage();
    const entry = storage.entries.find((e) => e.id === id);

    if (!entry) {
      log.warn(`Cannot restore entry: not found (${id})`);
      return null;
    }

    if (entry.status !== 'archived') {
      log.debug(`Entry is not archived: ${entry.name}`);
      return entry;
    }

    entry.status = 'active';
    entry.updatedAt = new Date().toISOString();

    // Add timeline event
    this.addTimelineEventInternal(storage, {
      entryId: id,
      type: 'status_change',
      data: {
        previousStatus: 'archived',
        newStatus: 'active',
        summary: 'Entry restored from archive',
      },
    });

    storage.lastUpdated = new Date().toISOString();
    saveStorage(storage);

    log.info(`Restored entry from archive: ${entry.name}`);
    return entry;
  }

  /**
   * Get all archived entries.
   *
   * @returns Array of archived entries
   */
  static async getArchivedEntries(): Promise<LedgerEntry[]> {
    const storage = getStorage();
    return storage.entries.filter((e) => e.status === 'archived');
  }

  // ===========================================================================
  // RELATIONS
  // ===========================================================================

  static async getRelationsForEntry(entryId: string): Promise<LedgerRelation[]> {
    const storage = getStorage();
    return storage.relations.filter((r) => r.sourceId === entryId || r.targetId === entryId);
  }

  /**
   * Get all relations where both source and target are in the provided entry IDs.
   * Useful for graph views to show only relations within a collection.
   */
  static async getRelationsForEntries(entryIds: string[]): Promise<LedgerRelation[]> {
    const storage = getStorage();
    const idSet = new Set(entryIds);
    return storage.relations.filter((r) => idSet.has(r.sourceId) && idSet.has(r.targetId));
  }

  static async createRelation(input: CreateLedgerRelationInput): Promise<LedgerRelation> {
    const storage = getStorage();

    // Check if relation already exists
    const exists = storage.relations.some(
      (r) =>
        (r.sourceId === input.sourceId && r.targetId === input.targetId) ||
        (r.sourceId === input.targetId && r.targetId === input.sourceId)
    );

    if (exists) {
      throw new Error('Relation already exists between these entries');
    }

    const relation: LedgerRelation = {
      ...input,
      id: nanoid(),
      createdAt: new Date().toISOString(),
    };

    storage.relations.push(relation);

    // Add timeline events for both entries
    const targetEntry = storage.entries.find((e) => e.id === input.targetId);
    const sourceEntry = storage.entries.find((e) => e.id === input.sourceId);

    this.addTimelineEventInternal(storage, {
      entryId: input.sourceId,
      type: 'link_added',
      data: {
        relationId: relation.id,
        linkedEntryId: input.targetId,
        linkedEntryName: targetEntry?.name,
        summary: `Linked to ${targetEntry?.name || 'entry'}`,
      },
    });

    if (input.bidirectional) {
      this.addTimelineEventInternal(storage, {
        entryId: input.targetId,
        type: 'link_added',
        data: {
          relationId: relation.id,
          linkedEntryId: input.sourceId,
          linkedEntryName: sourceEntry?.name,
          summary: `Linked to ${sourceEntry?.name || 'entry'}`,
        },
      });
    }

    saveStorage(storage);
    log.info(`Created relation: ${input.sourceId} -> ${input.targetId}`);
    return relation;
  }

  static async deleteRelation(id: string): Promise<boolean> {
    const storage = getStorage();
    const index = storage.relations.findIndex((r) => r.id === id);

    if (index === -1) {
      return false;
    }

    const relation = storage.relations[index];
    storage.relations.splice(index, 1);

    // Add timeline events
    this.addTimelineEventInternal(storage, {
      entryId: relation.sourceId,
      type: 'link_removed',
      data: { relationId: id, summary: 'Link removed' },
    });

    if (relation.bidirectional) {
      this.addTimelineEventInternal(storage, {
        entryId: relation.targetId,
        type: 'link_removed',
        data: { relationId: id, summary: 'Link removed' },
      });
    }

    saveStorage(storage);
    log.info(`Deleted relation: ${id}`);
    return true;
  }

  // ===========================================================================
  // CHECK-INS
  // ===========================================================================

  static async getCheckInsForEntry(entryId: string): Promise<CheckInLog[]> {
    const storage = getStorage();
    return storage.checkIns
      .filter((c) => c.entryId === entryId)
      .sort((a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime());
  }

  static async getCheckInById(checkInId: string): Promise<CheckInLog | null> {
    const storage = getStorage();
    return storage.checkIns.find((c) => c.id === checkInId) || null;
  }

  static async logCheckIn(input: CreateCheckInLogInput): Promise<CheckInLog> {
    const storage = getStorage();
    const now = new Date().toISOString();

    const checkIn: CheckInLog = {
      ...input,
      id: nanoid(),
      loggedAt: now,
    };

    storage.checkIns.push(checkIn);

    // Update entry's lastCheckIn and nextCheckIn
    const entryIndex = storage.entries.findIndex((e) => e.id === input.entryId);
    if (entryIndex !== -1) {
      const entry = storage.entries[entryIndex];
      entry.lastCheckIn = now.split('T')[0];
      entry.updatedAt = now;

      if (entry.recurrence && input.occurred !== 'moved') {
        entry.nextCheckIn = this.calculateNextCheckIn(entry.recurrence, now);
      } else if (input.movedTo) {
        entry.nextCheckIn = input.movedTo;
      }

      storage.entries[entryIndex] = entry;
    }

    // Add timeline event
    this.addTimelineEventInternal(storage, {
      entryId: input.entryId,
      type: 'check_in',
      data: {
        checkInId: checkIn.id,
        summary: input.notes || `Check-in logged: ${input.occurred}`,
      },
    });

    saveStorage(storage);
    log.info(`Logged check-in for entry: ${input.entryId}`);
    return checkIn;
  }

  // ===========================================================================
  // TIMELINE
  // ===========================================================================

  static async getTimelineForEntry(entryId: string, limit = 50): Promise<TimelineEvent[]> {
    const storage = getStorage();
    return storage.events
      .filter((e) => e.entryId === entryId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  private static addTimelineEventInternal(
    storage: LedgerStorage,
    input: { entryId: string; type: TimelineEventType; data: TimelineEvent['data'] }
  ): TimelineEvent {
    const event: TimelineEvent = {
      id: nanoid(),
      entryId: input.entryId,
      type: input.type,
      data: input.data,
      createdAt: new Date().toISOString(),
    };

    storage.events.push(event);
    return event;
  }

  // ===========================================================================
  // COMMENTS
  // ===========================================================================

  static async getCommentsForEntry(entryId: string): Promise<LedgerComment[]> {
    const storage = getStorage();
    return storage.comments
      .filter((c) => c.entryId === entryId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  static async addComment(
    input: CreateLedgerCommentInput & { mentions?: Mention[]; tagMentions?: TagMention[] }
  ): Promise<LedgerComment> {
    const storage = getStorage();
    const now = new Date().toISOString();

    // Parse tag mentions from content if not provided
    const tagMentions = input.tagMentions ?? parseTagMentions(input.content);

    const comment: LedgerComment = {
      ...input,
      id: nanoid(),
      mentions: input.mentions,
      tagMentions: tagMentions.length > 0 ? tagMentions : undefined,
      createdAt: now,
    };

    storage.comments.push(comment);

    // Add timeline event
    this.addTimelineEventInternal(storage, {
      entryId: input.entryId,
      type: input.parentId ? 'comment_reply' : 'comment_added',
      data: {
        commentId: comment.id,
        summary: input.content.slice(0, 100) + (input.content.length > 100 ? '...' : ''),
      },
    });

    // Create tag comment references for reverse lookup
    if (tagMentions.length > 0) {
      const entry = storage.entries.find((e) => e.id === input.entryId);
      this.createTagCommentReferences(
        storage,
        comment.id,
        'entry',
        tagMentions,
        input.content,
        input.entryId,
        entry?.name
      );

      // Update lastUsedAt for mentioned tags
      this.updateTagLastUsed(
        storage,
        tagMentions.map((m) => m.tagName)
      );
    }

    saveStorage(storage);
    log.info(`Added comment to entry: ${input.entryId}`);
    return comment;
  }

  static async updateComment(
    id: string,
    content: string,
    mentions?: Mention[],
    tagMentions?: TagMention[]
  ): Promise<LedgerComment | null> {
    const storage = getStorage();
    const index = storage.comments.findIndex((c) => c.id === id);

    if (index === -1) {
      return null;
    }

    // Parse tag mentions from content if not provided
    const parsedTagMentions = tagMentions ?? parseTagMentions(content);

    // Remove old tag comment references
    this.removeTagCommentReferences(storage, id);

    storage.comments[index] = {
      ...storage.comments[index],
      content,
      mentions,
      tagMentions: parsedTagMentions.length > 0 ? parsedTagMentions : undefined,
      updatedAt: new Date().toISOString(),
    };

    // Create new tag comment references
    if (parsedTagMentions.length > 0) {
      const comment = storage.comments[index];
      const entry = storage.entries.find((e) => e.id === comment.entryId);
      this.createTagCommentReferences(
        storage,
        id,
        'entry',
        parsedTagMentions,
        content,
        comment.entryId,
        entry?.name
      );

      // Update lastUsedAt for mentioned tags
      this.updateTagLastUsed(
        storage,
        parsedTagMentions.map((m) => m.tagName)
      );
    }

    saveStorage(storage);
    return storage.comments[index];
  }

  static async deleteComment(id: string): Promise<boolean> {
    const storage = getStorage();
    const comment = storage.comments.find((c) => c.id === id);

    if (!comment) {
      return false;
    }

    // Get IDs of comment and its replies for tag reference cleanup
    const idsToRemove = [id, ...storage.comments.filter((c) => c.parentId === id).map((c) => c.id)];

    // Remove tag comment references for all deleted comments
    for (const commentId of idsToRemove) {
      this.removeTagCommentReferences(storage, commentId);
    }

    // Delete comment and its replies
    storage.comments = storage.comments.filter((c) => c.id !== id && c.parentId !== id);

    saveStorage(storage);
    log.info(`Deleted comment: ${id}`);
    return true;
  }

  /**
   * Create timeline events on entries that were @-mentioned in a comment.
   * Called after a comment with mentions is saved.
   *
   * @param sourceEntryId - The entry where the comment was added
   * @param commentId - The comment ID containing the mentions
   * @param mentions - Array of mentions to create events for
   */
  static async createMentionTimelineEvents(
    sourceEntryId: string,
    commentId: string,
    mentions: Mention[]
  ): Promise<void> {
    const storage = getStorage();
    const sourceEntry = storage.entries.find((e) => e.id === sourceEntryId);
    const now = new Date().toISOString();

    for (const mention of mentions) {
      // Create a "mentioned" timeline event on the referenced entry
      const event: TimelineEvent = {
        id: globalThis.crypto.randomUUID(),
        entryId: mention.entryId, // The entry being mentioned
        type: 'mentioned',
        data: {
          commentId,
          linkedEntryId: sourceEntryId,
          linkedEntryName: sourceEntry?.name || 'Unknown entry',
          summary: `Mentioned in a comment on "${sourceEntry?.name}"`,
        },
        createdAt: now,
      };

      storage.events.push(event);
    }

    storage.lastUpdated = now;
    saveStorage(storage);
  }

  // ===========================================================================
  // TASK LINKS
  // ===========================================================================

  static async getTaskLinksForEntry(entryId: string): Promise<LedgerTaskLink[]> {
    const storage = getStorage();
    return storage.taskLinks.filter((t) => t.entryId === entryId);
  }

  static async linkTask(
    taskId: string,
    entryId: string,
    checkInId?: string
  ): Promise<LedgerTaskLink> {
    const storage = getStorage();

    // Check if already linked
    const exists = storage.taskLinks.some((t) => t.taskId === taskId && t.entryId === entryId);

    if (exists) {
      throw new Error('Task already linked to this entry');
    }

    const link: LedgerTaskLink = {
      id: nanoid(),
      taskId,
      entryId,
      createdAt: new Date().toISOString(),
      createdFromCheckIn: checkInId,
    };

    storage.taskLinks.push(link);

    // Add timeline event
    this.addTimelineEventInternal(storage, {
      entryId,
      type: 'task_linked',
      data: { taskId, summary: 'Task linked' },
    });

    saveStorage(storage);
    log.info(`Linked task ${taskId} to entry ${entryId}`);
    return link;
  }

  static async unlinkTask(taskId: string, entryId: string): Promise<boolean> {
    const storage = getStorage();
    const index = storage.taskLinks.findIndex((t) => t.taskId === taskId && t.entryId === entryId);

    if (index === -1) {
      return false;
    }

    storage.taskLinks.splice(index, 1);
    saveStorage(storage);
    log.info(`Unlinked task ${taskId} from entry ${entryId}`);
    return true;
  }

  static async markTaskCompleted(taskId: string): Promise<void> {
    const storage = getStorage();
    const links = storage.taskLinks.filter((t) => t.taskId === taskId);

    for (const link of links) {
      this.addTimelineEventInternal(storage, {
        entryId: link.entryId,
        type: 'task_completed',
        data: { taskId, summary: 'Task completed' },
      });
    }

    if (links.length > 0) {
      saveStorage(storage);
    }
  }

  // ===========================================================================
  // LINK LABELS
  // ===========================================================================

  /**
   * Get previously used link labels for autocomplete
   */
  static async getLinkLabels(): Promise<string[]> {
    const storage = getStorage();
    return storage.linkLabels || [];
  }

  /**
   * Add a link label to the history (for autocomplete)
   */
  static async addLinkLabel(label: string): Promise<void> {
    const storage = getStorage();
    const labels = storage.linkLabels || [];

    // Only add if not already present (case-insensitive)
    const normalizedLabel = label.trim();
    if (!labels.some((l) => l.toLowerCase() === normalizedLabel.toLowerCase())) {
      storage.linkLabels = [...labels, normalizedLabel].slice(-100); // Keep last 100
      saveStorage(storage);
    }
  }

  // ===========================================================================
  // TAG METADATA (Enriched Tags)
  // ===========================================================================

  /**
   * Get all tag metadata (enriched tags)
   */
  static async getAllTagMetadata(): Promise<TagMetadata[]> {
    const storage = getStorage();
    return storage.tagMetadata || [];
  }

  /**
   * Get metadata for a specific tag by name
   */
  static async getTagMetadata(tagName: string): Promise<TagMetadata | null> {
    const storage = getStorage();
    return storage.tagMetadata?.find((t) => t.name === tagName) || null;
  }

  /**
   * Get all tags of a specific type (project, collection)
   */
  static async getTagsByType(type: TagType): Promise<TagMetadata[]> {
    const storage = getStorage();
    return (storage.tagMetadata || []).filter((t) => t.type === type && !t.isArchived);
  }

  /**
   * Get all compositions (tags with type 'composition')
   */
  static async getCompositions(): Promise<TagMetadata[]> {
    return this.getTagsByType('composition');
  }

  /**
   * Get all collections (tags with type 'collection')
   */
  static async getCollections(): Promise<TagMetadata[]> {
    return this.getTagsByType('collection');
  }

  /**
   * Create or update tag metadata (upsert by name)
   * If tag metadata already exists, updates it. Otherwise creates new.
   */
  static async upsertTagMetadata(input: CreateTagMetadataInput): Promise<TagMetadata> {
    const storage = getStorage();
    const now = new Date().toISOString();

    if (!storage.tagMetadata) {
      storage.tagMetadata = [];
    }

    const existingIndex = storage.tagMetadata.findIndex((t) => t.name === input.name);

    if (existingIndex >= 0) {
      // Update existing
      const existing = storage.tagMetadata[existingIndex];
      const updated: TagMetadata = {
        ...existing,
        ...input,
        updatedAt: now,
      };
      storage.tagMetadata[existingIndex] = updated;
      storage.lastUpdated = now;
      saveStorage(storage);
      return updated;
    } else {
      // Create new
      const metadata: TagMetadata = {
        ...input,
        createdAt: now,
        updatedAt: now,
      };
      storage.tagMetadata.push(metadata);
      storage.lastUpdated = now;
      saveStorage(storage);
      return metadata;
    }
  }

  /**
   * Update existing tag metadata
   */
  static async updateTagMetadata(
    tagName: string,
    updates: UpdateTagMetadataInput
  ): Promise<TagMetadata | null> {
    const storage = getStorage();
    const now = new Date().toISOString();

    if (!storage.tagMetadata) return null;

    const index = storage.tagMetadata.findIndex((t) => t.name === tagName);
    if (index === -1) return null;

    const updated: TagMetadata = {
      ...storage.tagMetadata[index],
      ...updates,
      updatedAt: now,
    };

    storage.tagMetadata[index] = updated;
    storage.lastUpdated = now;
    saveStorage(storage);

    return updated;
  }

  /**
   * Delete tag metadata (does NOT remove the tag from entries)
   */
  static async deleteTagMetadata(tagName: string): Promise<boolean> {
    const storage = getStorage();

    if (!storage.tagMetadata) return false;

    const index = storage.tagMetadata.findIndex((t) => t.name === tagName);
    if (index === -1) return false;

    storage.tagMetadata.splice(index, 1);
    storage.lastUpdated = new Date().toISOString();
    saveStorage(storage);

    return true;
  }

  /**
   * Get all entries that have a specific tag
   */
  static async getEntriesByTag(tagName: string): Promise<LedgerEntry[]> {
    const storage = getStorage();
    return storage.entries.filter((e) => e.tags?.includes(tagName));
  }

  /**
   * Get aggregated timeline events for all entries with a tag
   * Useful for project view to show all activity across tagged entries
   */
  static async getTimelineForTag(tagName: string): Promise<TimelineEvent[]> {
    const storage = getStorage();
    const taggedEntryIds = new Set(
      storage.entries.filter((e) => e.tags?.includes(tagName)).map((e) => e.id)
    );

    return storage.events
      .filter((event) => taggedEntryIds.has(event.entryId))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  /**
   * Get all unique tags used across all entries
   */
  static async getAllUsedTags(): Promise<string[]> {
    const storage = getStorage();
    const tags = new Set<string>();

    for (const entry of storage.entries) {
      if (entry.tags) {
        for (const tag of entry.tags) {
          tags.add(tag);
        }
      }
    }

    return Array.from(tags).sort();
  }

  // ===========================================================================
  // PROJECT STAGES
  // ===========================================================================

  /**
   * Add a stage to a project tag.
   * If no stages exist, initializes with the new stage.
   */
  static async addCompositionStage(
    compositionTag: string,
    stage: CreateCompositionStageInput
  ): Promise<CompositionStage> {
    const storage = getStorage();
    const now = new Date().toISOString();

    if (!storage.tagMetadata) {
      storage.tagMetadata = [];
    }

    let compositionIndex = storage.tagMetadata.findIndex((t) => t.name === compositionTag);

    // Create composition metadata if it doesn't exist
    if (compositionIndex === -1) {
      const newComposition: TagMetadata = {
        name: compositionTag,
        type: 'composition',
        stages: [],
        isArchived: false,
        isPinned: false,
        usageCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      storage.tagMetadata.push(newComposition);
      compositionIndex = storage.tagMetadata.length - 1;
    }

    const composition = storage.tagMetadata[compositionIndex];
    if (!composition.stages) {
      composition.stages = [];
    }

    const newStage: CompositionStage = {
      ...stage,
      id: globalThis.crypto.randomUUID(),
    };

    composition.stages.push(newStage);
    composition.updatedAt = now;
    storage.lastUpdated = now;

    saveStorage(storage);
    return newStage;
  }

  /**
   * Update a stage in a project
   */
  static async updateCompositionStage(
    compositionTag: string,
    stageId: string,
    updates: Partial<Omit<CompositionStage, 'id'>>
  ): Promise<CompositionStage | null> {
    const storage = getStorage();
    const now = new Date().toISOString();

    const project = storage.tagMetadata?.find((t) => t.name === compositionTag);
    if (!project?.stages) return null;

    const stageIndex = project.stages.findIndex((s) => s.id === stageId);
    if (stageIndex === -1) return null;

    const updated: CompositionStage = {
      ...project.stages[stageIndex],
      ...updates,
    };

    project.stages[stageIndex] = updated;
    project.updatedAt = now;
    storage.lastUpdated = now;

    saveStorage(storage);
    return updated;
  }

  /**
   * Delete a stage from a project.
   * Entries in this stage will be moved to the first stage or removed from positions.
   */
  static async deleteCompositionStage(compositionTag: string, stageId: string): Promise<boolean> {
    const storage = getStorage();
    const now = new Date().toISOString();

    const project = storage.tagMetadata?.find((t) => t.name === compositionTag);
    if (!project?.stages) return false;

    const stageIndex = project.stages.findIndex((s) => s.id === stageId);
    if (stageIndex === -1) return false;

    // Remove the stage
    project.stages.splice(stageIndex, 1);

    // Reorder remaining stages
    project.stages.forEach((s, i) => {
      s.order = i;
    });

    // Move entries from deleted stage to first stage, or remove positions if no stages left
    if (storage.entryCompositionPositions) {
      const firstStageId = project.stages[0]?.id;
      storage.entryCompositionPositions = storage.entryCompositionPositions.filter((pos) => {
        if (pos.compositionTag === compositionTag && pos.stageId === stageId) {
          if (firstStageId) {
            // Move to first stage
            pos.stageId = firstStageId;
            pos.updatedAt = now;
            return true;
          }
          // No stages left, remove position
          return false;
        }
        return true;
      });
    }

    project.updatedAt = now;
    storage.lastUpdated = now;

    saveStorage(storage);
    return true;
  }

  /**
   * Reorder stages in a project
   */
  static async reorderCompositionStages(
    compositionTag: string,
    stageIds: string[]
  ): Promise<boolean> {
    const storage = getStorage();
    const now = new Date().toISOString();

    const project = storage.tagMetadata?.find((t) => t.name === compositionTag);
    if (!project?.stages) return false;

    // Reorder based on provided order
    const reordered: CompositionStage[] = [];
    for (let i = 0; i < stageIds.length; i++) {
      const stage = project.stages.find((s) => s.id === stageIds[i]);
      if (stage) {
        stage.order = i;
        reordered.push(stage);
      }
    }

    project.stages = reordered;
    project.updatedAt = now;
    storage.lastUpdated = now;

    saveStorage(storage);
    return true;
  }

  /**
   * Initialize a project with default stages
   */
  static async initializeCompositionStages(compositionTag: string): Promise<CompositionStage[]> {
    const storage = getStorage();
    const now = new Date().toISOString();

    if (!storage.tagMetadata) {
      storage.tagMetadata = [];
    }

    let composition = storage.tagMetadata.find((t) => t.name === compositionTag);

    if (!composition) {
      composition = {
        name: compositionTag,
        type: 'composition',
        stages: [],
        isArchived: false,
        isPinned: false,
        usageCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      storage.tagMetadata.push(composition);
    }

    // Create default stages with IDs
    const stages = DEFAULT_COMPOSITION_STAGES.map((s: Omit<CompositionStage, 'id'>) => ({
      ...s,
      id: globalThis.crypto.randomUUID(),
    }));
    composition.stages = stages;

    composition.type = 'composition';
    composition.updatedAt = now;
    storage.lastUpdated = now;

    saveStorage(storage);
    return stages;
  }

  // ===========================================================================
  // ENTRY COMPOSITION POSITIONS
  // ===========================================================================

  /**
   * Get the position of an entry within a project
   */
  static async getEntryPosition(
    entryId: string,
    compositionTag: string
  ): Promise<EntryCompositionPosition | null> {
    const storage = getStorage();
    return (
      storage.entryCompositionPositions?.find(
        (p) => p.entryId === entryId && p.compositionTag === compositionTag
      ) || null
    );
  }

  /**
   * Get all entry positions for a project, grouped by stage
   */
  static async getProjectPositions(
    compositionTag: string
  ): Promise<Map<string, EntryCompositionPosition[]>> {
    const storage = getStorage();
    const positions =
      storage.entryCompositionPositions?.filter((p) => p.compositionTag === compositionTag) || [];

    const byStage = new Map<string, EntryCompositionPosition[]>();
    for (const pos of positions) {
      if (!byStage.has(pos.stageId)) {
        byStage.set(pos.stageId, []);
      }
      byStage.get(pos.stageId)!.push(pos);
    }

    // Sort each stage by order
    for (const [, stagePositions] of byStage) {
      stagePositions.sort((a, b) => a.order - b.order);
    }

    return byStage;
  }

  /**
   * Set an entry's position in a project (upsert)
   */
  static async setEntryPosition(
    input: UpdateEntryPositionInput
  ): Promise<EntryCompositionPosition> {
    const storage = getStorage();
    const now = new Date().toISOString();

    if (!storage.entryCompositionPositions) {
      storage.entryCompositionPositions = [];
    }

    const existingIndex = storage.entryCompositionPositions.findIndex(
      (p) => p.entryId === input.entryId && p.compositionTag === input.compositionTag
    );

    const position: EntryCompositionPosition = {
      ...input,
      updatedAt: now,
    };

    if (existingIndex >= 0) {
      storage.entryCompositionPositions[existingIndex] = position;
    } else {
      storage.entryCompositionPositions.push(position);
    }

    storage.lastUpdated = now;
    saveStorage(storage);

    return position;
  }

  /**
   * Move an entry to a different stage or reorder within stage
   */
  static async moveEntryInProject(
    entryId: string,
    compositionTag: string,
    newStageId: string,
    newOrder: number
  ): Promise<EntryCompositionPosition> {
    const storage = getStorage();
    const now = new Date().toISOString();

    if (!storage.entryCompositionPositions) {
      storage.entryCompositionPositions = [];
    }

    // Get current position
    const currentIndex = storage.entryCompositionPositions.findIndex(
      (p) => p.entryId === entryId && p.compositionTag === compositionTag
    );

    // If moving within same stage, reorder others
    const sameStagePositions = storage.entryCompositionPositions.filter(
      (p) =>
        p.compositionTag === compositionTag && p.stageId === newStageId && p.entryId !== entryId
    );

    // Shift orders for entries after the new position
    for (const pos of sameStagePositions) {
      if (pos.order >= newOrder) {
        pos.order++;
        pos.updatedAt = now;
      }
    }

    // Update or create the position
    const newPosition: EntryCompositionPosition = {
      entryId,
      compositionTag,
      stageId: newStageId,
      order: newOrder,
      updatedAt: now,
    };

    if (currentIndex >= 0) {
      storage.entryCompositionPositions[currentIndex] = newPosition;
    } else {
      storage.entryCompositionPositions.push(newPosition);
    }

    storage.lastUpdated = now;
    saveStorage(storage);

    return newPosition;
  }

  /**
   * Remove an entry's position from a project (entry stays tagged, just no board position)
   */
  static async removeEntryPosition(entryId: string, compositionTag: string): Promise<boolean> {
    const storage = getStorage();

    if (!storage.entryCompositionPositions) return false;

    const index = storage.entryCompositionPositions.findIndex(
      (p) => p.entryId === entryId && p.compositionTag === compositionTag
    );

    if (index === -1) return false;

    storage.entryCompositionPositions.splice(index, 1);
    storage.lastUpdated = new Date().toISOString();

    saveStorage(storage);
    return true;
  }

  /**
   * Get entries in a project that don't have a position yet (inbox/unassigned)
   */
  static async getUnpositionedProjectEntries(compositionTag: string): Promise<LedgerEntry[]> {
    const storage = getStorage();
    const taggedEntries = storage.entries.filter((e) => e.tags?.includes(compositionTag));
    const positionedIds = new Set(
      (storage.entryCompositionPositions || [])
        .filter((p) => p.compositionTag === compositionTag)
        .map((p) => p.entryId)
    );

    return taggedEntries.filter((e) => !positionedIds.has(e.id));
  }

  // ===========================================================================
  // UTILITIES
  // ===========================================================================

  static calculateNextCheckIn(
    recurrence: NonNullable<LedgerEntry['recurrence']>,
    fromDate?: string
  ): string {
    const base = fromDate ? new Date(fromDate) : new Date();
    const interval = recurrence.interval || 1;

    switch (recurrence.frequency) {
      case 'daily':
        base.setDate(base.getDate() + interval);
        break;
      case 'weekly':
        base.setDate(base.getDate() + 7 * interval);
        if (recurrence.daysOfWeek && recurrence.daysOfWeek.length > 0) {
          const currentDay = base.getDay();
          // Find the next occurrence day from the list
          const sortedDays = [...recurrence.daysOfWeek].sort((a, b) => a - b);
          let nextDay = sortedDays.find((day) => day > currentDay);
          if (!nextDay) {
            // Wrap to next week
            nextDay = sortedDays[0];
          }
          const daysUntilTarget = (nextDay - currentDay + 7) % 7;
          base.setDate(base.getDate() + (daysUntilTarget || 7));
        }
        break;
      case 'biweekly':
        base.setDate(base.getDate() + 14 * interval);
        break;
      case 'monthly':
        base.setMonth(base.getMonth() + interval);
        if (recurrence.dayOfMonth) {
          base.setDate(Math.min(recurrence.dayOfMonth, this.getDaysInMonth(base)));
        }
        break;
      case 'quarterly':
        base.setMonth(base.getMonth() + 3 * interval);
        break;
      case 'custom':
        base.setDate(base.getDate() + interval);
        break;
    }

    return base.toISOString().split('T')[0];
  }

  private static getDaysInMonth(date: Date): number {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  }

  static async exportToJSON(): Promise<string> {
    const storage = getStorage();
    return JSON.stringify(storage, null, 2);
  }

  static async importFromJSON(json: string): Promise<boolean> {
    try {
      const parsed = JSON.parse(json);
      const validated = LedgerStorageSchema.safeParse(parsed);

      if (!validated.success) {
        log.error('Invalid import data', validated.error);
        return false;
      }

      saveStorage(validated.data);
      log.info('Imported ledger data successfully');
      return true;
    } catch (error) {
      log.error('Failed to import ledger data', error);
      return false;
    }
  }

  /**
   * Clear all ledger data - REQUIRES explicit user confirmation in UI
   * Creates a timestamped backup before clearing
   */
  static async clearAllData(): Promise<void> {
    // Always create a timestamped backup before clearing
    let existing: string | null = null;

    const engine = getTacoSyncEngine();
    if (engine) {
      const engineData = engine.read(ENGINE_PATH);
      if (engineData !== undefined && engineData !== null) {
        existing = JSON.stringify(engineData);
      }
    }
    if (!existing) {
      existing = localStorage.getItem(LS_KEY);
    }
    if (existing) {
      const timestamp = Date.now();
      localStorage.setItem(`${LS_KEY}_cleared_${timestamp}`, existing);
      log.warn('Created backup before clear', { backupKey: `${LS_KEY}_cleared_${timestamp}` });
    }

    saveStorage(createEmptyStorage());
    log.warn('User cleared all ledger data - backup available');
  }

  /**
   * Check if backup is available
   */
  static hasBackup(): { available: boolean; entriesCount: number; backupDate?: string } {
    return hasBackup();
  }

  /**
   * Restore from most recent backup
   */
  static restoreFromBackup(): boolean {
    return restoreFromBackup();
  }

  /**
   * Get list of all available backups (for recovery UI)
   */
  static getAvailableBackups(): Array<{ key: string; date: string; entriesCount: number }> {
    const backups: Array<{ key: string; date: string; entriesCount: number }> = [];

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        (key === BACKUP_KEY ||
          key.startsWith(`${LS_KEY}_cleared_`) ||
          key.startsWith(`${LS_KEY}_pre_restore_`))
      ) {
        try {
          const data = localStorage.getItem(key);
          if (data) {
            const parsed = JSON.parse(data);
            backups.push({
              key,
              date: parsed.lastUpdated || 'Unknown',
              entriesCount: parsed.entries?.length || 0,
            });
          }
        } catch {
          // Skip invalid backups
        }
      }
    }

    return backups.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  /**
   * Restore from a specific backup key
   */
  static restoreFromSpecificBackup(backupKey: string): boolean {
    try {
      const backup = localStorage.getItem(backupKey);
      if (!backup) {
        log.warn('Backup not found', { backupKey });
        return false;
      }

      const parsed = JSON.parse(backup);
      const migrated = migrateStorage(parsed as Record<string, unknown>);
      const validated = LedgerStorageSchema.safeParse(migrated);

      if (!validated.success) {
        log.error('Backup validation failed', validated.error);
        return false;
      }

      // Save current state as pre-restore backup
      let current: string | null = null;

      const engine = getTacoSyncEngine();
      if (engine) {
        const engineData = engine.read(ENGINE_PATH);
        if (engineData !== undefined && engineData !== null) {
          current = JSON.stringify(engineData);
        }
      }
      if (!current) {
        current = localStorage.getItem(LS_KEY);
      }
      if (current) {
        localStorage.setItem(`${LS_KEY}_pre_restore_${Date.now()}`, current);
      }

      saveWithBackupEngine(ENGINE_PATH, validated.data);
      log.info('Restored from backup', { backupKey, entriesCount: validated.data.entries.length });
      return true;
    } catch (error) {
      log.error('Failed to restore from backup', error);
      return false;
    }
  }

  // ===========================================================================
  // PROJECT COLLABORATORS
  // ===========================================================================

  /**
   * Get all collaborators for a project
   */
  static async getCompositionCollaborators(
    compositionTag: string
  ): Promise<CompositionCollaborator[]> {
    const storage = getStorage();
    return (storage.compositionCollaborators || []).filter(
      (c) => c.compositionTag === compositionTag
    );
  }

  /**
   * Add a collaborator to a project
   */
  static async addCollaborator(input: AddCollaboratorInput): Promise<CompositionCollaborator> {
    const storage = getStorage();
    const now = new Date().toISOString();

    if (!storage.compositionCollaborators) {
      storage.compositionCollaborators = [];
    }

    // Check if already a collaborator
    const existing = storage.compositionCollaborators.find(
      (c) =>
        c.compositionTag === input.compositionTag &&
        c.email.toLowerCase() === input.email.toLowerCase()
    );
    if (existing) {
      throw new Error('This person is already a collaborator on this project');
    }

    const collaborator: CompositionCollaborator = {
      ...input,
      id: globalThis.crypto.randomUUID(),
      email: input.email.toLowerCase(),
      status: 'pending',
      invitedAt: now,
    };

    storage.compositionCollaborators.push(collaborator);
    storage.lastUpdated = now;
    saveStorage(storage);

    return collaborator;
  }

  /**
   * Update a collaborator's role
   */
  static async updateCollaboratorRole(
    compositionTag: string,
    email: string,
    role: CollaboratorRole
  ): Promise<CompositionCollaborator | null> {
    const storage = getStorage();
    const now = new Date().toISOString();

    if (!storage.compositionCollaborators) return null;

    const index = storage.compositionCollaborators.findIndex(
      (c) => c.compositionTag === compositionTag && c.email.toLowerCase() === email.toLowerCase()
    );
    if (index === -1) return null;

    storage.compositionCollaborators[index].role = role;
    storage.lastUpdated = now;
    saveStorage(storage);

    return storage.compositionCollaborators[index];
  }

  /**
   * Remove a collaborator from a project
   */
  static async removeCollaborator(compositionTag: string, email: string): Promise<boolean> {
    const storage = getStorage();

    if (!storage.compositionCollaborators) return false;

    const index = storage.compositionCollaborators.findIndex(
      (c) => c.compositionTag === compositionTag && c.email.toLowerCase() === email.toLowerCase()
    );
    if (index === -1) return false;

    storage.compositionCollaborators.splice(index, 1);
    storage.lastUpdated = new Date().toISOString();
    saveStorage(storage);

    return true;
  }

  /**
   * Get all projects a user has access to (by email)
   */
  static async getProjectsForCollaborator(email: string): Promise<string[]> {
    const storage = getStorage();
    return (storage.compositionCollaborators || [])
      .filter((c) => c.email.toLowerCase() === email.toLowerCase() && c.status === 'accepted')
      .map((c) => c.compositionTag);
  }

  // ===========================================================================
  // PROJECT COMMENTS
  // ===========================================================================

  /**
   * Get all comments for a project (project-level, not entry comments)
   */
  static async getCompositionComments(compositionTag: string): Promise<CompositionComment[]> {
    const storage = getStorage();
    return (storage.compositionComments || [])
      .filter((c) => c.compositionTag === compositionTag)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  /**
   * Add a comment to a project.
   * Also creates "project_update" timeline events on all tagged entries.
   */
  static async addCompositionComment(
    input: CreateCompositionCommentInput
  ): Promise<CompositionComment> {
    const storage = getStorage();
    const now = new Date().toISOString();

    if (!storage.compositionComments) {
      storage.compositionComments = [];
    }

    // Parse tag mentions from content if not provided
    const tagMentions = input.tagMentions ?? parseTagMentions(input.content);

    const comment: CompositionComment = {
      ...input,
      id: globalThis.crypto.randomUUID(),
      tagMentions: tagMentions.length > 0 ? tagMentions : undefined,
      createdAt: now,
    };

    storage.compositionComments.push(comment);

    // Create timeline events on all tagged entries
    const taggedEntries = storage.entries.filter((e) => e.tags?.includes(input.compositionTag));
    for (const entry of taggedEntries) {
      const event: TimelineEvent = {
        id: globalThis.crypto.randomUUID(),
        entryId: entry.id,
        type: 'mentioned', // Reuse mentioned type for project updates
        data: {
          commentId: comment.id,
          summary: `Project update on #${input.compositionTag}: "${input.content.slice(0, 100)}${input.content.length > 100 ? '...' : ''}"`,
        },
        createdAt: now,
      };
      storage.events.push(event);
    }

    // Create tag comment references for reverse lookup
    if (tagMentions.length > 0) {
      this.createTagCommentReferences(
        storage,
        comment.id,
        'composition',
        tagMentions,
        input.content,
        undefined,
        undefined,
        input.compositionTag
      );

      // Update lastUsedAt for mentioned tags
      this.updateTagLastUsed(
        storage,
        tagMentions.map((m) => m.tagName)
      );
    }

    storage.lastUpdated = now;
    saveStorage(storage);

    return comment;
  }

  /**
   * Update a project comment
   */
  static async updateCompositionComment(
    commentId: string,
    content: string,
    tagMentions?: TagMention[]
  ): Promise<CompositionComment | null> {
    const storage = getStorage();
    const now = new Date().toISOString();

    if (!storage.compositionComments) return null;

    const index = storage.compositionComments.findIndex((c) => c.id === commentId);
    if (index === -1) return null;

    // Parse tag mentions from content if not provided
    const parsedTagMentions = tagMentions ?? parseTagMentions(content);

    // Remove old tag comment references
    this.removeTagCommentReferences(storage, commentId);

    storage.compositionComments[index].content = content;
    storage.compositionComments[index].tagMentions =
      parsedTagMentions.length > 0 ? parsedTagMentions : undefined;
    storage.compositionComments[index].updatedAt = now;

    // Create new tag comment references
    if (parsedTagMentions.length > 0) {
      const comment = storage.compositionComments[index];
      this.createTagCommentReferences(
        storage,
        commentId,
        'composition',
        parsedTagMentions,
        content,
        undefined,
        undefined,
        comment.compositionTag
      );

      // Update lastUsedAt for mentioned tags
      this.updateTagLastUsed(
        storage,
        parsedTagMentions.map((m) => m.tagName)
      );
    }

    storage.lastUpdated = now;
    saveStorage(storage);

    return storage.compositionComments[index];
  }

  /**
   * Delete a project comment
   */
  static async deleteCompositionComment(commentId: string): Promise<boolean> {
    const storage = getStorage();

    if (!storage.compositionComments) return false;

    const index = storage.compositionComments.findIndex((c) => c.id === commentId);
    if (index === -1) return false;

    // Remove tag comment references
    this.removeTagCommentReferences(storage, commentId);

    storage.compositionComments.splice(index, 1);
    storage.lastUpdated = new Date().toISOString();
    saveStorage(storage);

    return true;
  }

  // ===========================================================================
  // AGGREGATED ACTIVITY
  // ===========================================================================

  /**
   * Get aggregated activity for a project dashboard.
   * Combines: project comments, entry comments, and entry timeline events.
   */
  static async getAggregatedActivity(
    compositionTag: string,
    limit = 50
  ): Promise<AggregatedActivity[]> {
    const storage = getStorage();
    const activities: AggregatedActivity[] = [];

    // Get all tagged entries
    const taggedEntryIds = new Set(
      storage.entries.filter((e) => e.tags?.includes(compositionTag)).map((e) => e.id)
    );
    const entryMap = new Map(storage.entries.map((e) => [e.id, e]));

    // 1. Add project comments
    const compositionComments = (storage.compositionComments || []).filter(
      (c) => c.compositionTag === compositionTag
    );
    for (const comment of compositionComments) {
      activities.push({
        id: `pc-${comment.id}`,
        type: 'composition_comment',
        compositionTag,
        content: comment.content,
        actorEmail: comment.authorEmail,
        actorName: comment.authorName,
        isMajor: true, // Composition comments are always major
        createdAt: comment.createdAt,
      });
    }

    // 2. Add entry comments
    const entryComments = storage.comments.filter((c) => taggedEntryIds.has(c.entryId));
    for (const comment of entryComments) {
      const entry = entryMap.get(comment.entryId);
      activities.push({
        id: `ec-${comment.id}`,
        type: 'entry_comment',
        compositionTag,
        entryId: comment.entryId,
        entryName: entry?.name,
        content: comment.content,
        isMajor: false, // Entry comments are minor activities
        createdAt: comment.createdAt,
      });
    }

    // 3. Add significant entry events (check-ins, status changes)
    const entryEvents = storage.events.filter(
      (e) =>
        taggedEntryIds.has(e.entryId) && ['check_in', 'status_change', 'created'].includes(e.type)
    );
    for (const event of entryEvents) {
      const entry = entryMap.get(event.entryId);
      // Status changes and created events are major; check-ins are minor
      const isMajor = event.type === 'status_change' || event.type === 'created';
      activities.push({
        id: `ev-${event.id}`,
        type: 'entry_event',
        compositionTag,
        entryId: event.entryId,
        entryName: entry?.name,
        content: event.data.summary || `${event.type.replace('_', ' ')} on ${entry?.name}`,
        metadata: { eventType: event.type, ...event.data },
        isMajor,
        createdAt: event.createdAt,
      });
    }

    // 4. Add stage movements from positions (if we track history - for now skip)

    // Sort by date descending and limit
    activities.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return activities.slice(0, limit);
  }

  /**
   * Get entry-specific activity within a project context
   */
  static async getEntryActivityInProject(
    entryId: string,
    compositionTag: string
  ): Promise<AggregatedActivity[]> {
    const storage = getStorage();
    const activities: AggregatedActivity[] = [];
    const entry = storage.entries.find((e) => e.id === entryId);

    // Entry comments
    const entryComments = storage.comments.filter((c) => c.entryId === entryId);
    for (const comment of entryComments) {
      activities.push({
        id: `ec-${comment.id}`,
        type: 'entry_comment',
        compositionTag,
        entryId,
        entryName: entry?.name,
        content: comment.content,
        isMajor: false,
        createdAt: comment.createdAt,
      });
    }

    // Entry events
    const entryEvents = storage.events.filter((e) => e.entryId === entryId);
    for (const event of entryEvents) {
      // Status changes and created events are major; others are minor
      const isMajor = event.type === 'status_change' || event.type === 'created';
      activities.push({
        id: `ev-${event.id}`,
        type: 'entry_event',
        compositionTag,
        entryId,
        entryName: entry?.name,
        content: event.data.summary || `${event.type.replace('_', ' ')}`,
        metadata: { eventType: event.type, ...event.data },
        isMajor,
        createdAt: event.createdAt,
      });
    }

    activities.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return activities;
  }

  // ===========================================================================
  // TAG MENTION REFERENCES
  // ===========================================================================

  /**
   * Get all comments that mention a specific tag
   */
  static async getTagMentions(tagName: string): Promise<TagCommentReference[]> {
    const storage = getStorage();
    return (storage.tagCommentReferences || [])
      .filter((ref) => ref.tagName.toLowerCase() === tagName.toLowerCase())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  /**
   * Create tag comment references for tag mentions in a comment.
   * Called internally when adding/updating comments.
   */
  private static createTagCommentReferences(
    storage: LedgerStorage,
    commentId: string,
    commentType: 'entry' | 'composition',
    tagMentions: TagMention[],
    contentSnippet: string,
    sourceEntryId?: string,
    sourceEntryName?: string,
    sourceCompositionTag?: string
  ): void {
    if (!storage.tagCommentReferences) {
      storage.tagCommentReferences = [];
    }

    const now = new Date().toISOString();
    for (const mention of tagMentions) {
      storage.tagCommentReferences.push({
        id: globalThis.crypto.randomUUID(),
        tagName: mention.tagName,
        commentId,
        commentType,
        sourceEntryId,
        sourceEntryName,
        sourceCompositionTag,
        contentSnippet: contentSnippet.slice(0, 200),
        createdAt: now,
      });
    }
  }

  /**
   * Remove all tag comment references for a specific comment
   */
  private static removeTagCommentReferences(storage: LedgerStorage, commentId: string): void {
    if (!storage.tagCommentReferences) return;
    storage.tagCommentReferences = storage.tagCommentReferences.filter(
      (ref) => ref.commentId !== commentId
    );
  }

  /**
   * Update tag lastUsedAt when mentioned in a comment
   */
  private static updateTagLastUsed(storage: LedgerStorage, tagNames: string[]): void {
    if (!storage.tagMetadata || tagNames.length === 0) return;

    const now = new Date().toISOString();
    for (const tagName of tagNames) {
      const tag = storage.tagMetadata.find((t) => t.name.toLowerCase() === tagName.toLowerCase());
      if (tag) {
        tag.lastUsedAt = now;
      }
    }
  }

  // ===========================================================================
  // TAG MANAGEMENT (Pin/Unpin, Stats)
  // ===========================================================================

  /**
   * Pin a tag for quick access on the Ledger page
   */
  static async pinTag(tagName: string): Promise<TagMetadata | null> {
    const storage = getStorage();
    const now = new Date().toISOString();

    if (!storage.tagMetadata) {
      storage.tagMetadata = [];
    }

    let tag = storage.tagMetadata.find((t) => t.name === tagName);

    // If tag metadata doesn't exist, create it
    if (!tag) {
      tag = {
        name: tagName,
        type: 'tag',
        isArchived: false,
        isPinned: true,
        usageCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      storage.tagMetadata.push(tag);
    } else {
      tag.isPinned = true;
      tag.updatedAt = now;
    }

    storage.lastUpdated = now;
    saveStorage(storage);
    return tag;
  }

  /**
   * Unpin a tag
   */
  static async unpinTag(tagName: string): Promise<TagMetadata | null> {
    const storage = getStorage();
    const now = new Date().toISOString();

    if (!storage.tagMetadata) return null;

    const tag = storage.tagMetadata.find((t) => t.name === tagName);
    if (!tag) return null;

    tag.isPinned = false;
    tag.updatedAt = now;
    storage.lastUpdated = now;
    saveStorage(storage);
    return tag;
  }

  /**
   * Get all pinned tags
   */
  static async getPinnedTags(): Promise<TagMetadata[]> {
    const storage = getStorage();
    return (storage.tagMetadata || []).filter((t) => t.isPinned && !t.isArchived);
  }

  /**
   * Get all unique tags with usage stats for the tag browser.
   * Returns both tags with metadata and tags only used on entries (no metadata).
   * Sorted by: pinned first, then recently used, then by entry count.
   */
  static async getAllTagsWithStats(): Promise<
    Array<{
      tagName: string;
      metadata: TagMetadata | null;
      entryCount: number;
      lastUsedAt: string | null;
      isPinned: boolean;
    }>
  > {
    const storage = getStorage();

    // Collect all unique tag names from entries
    const tagEntryCount = new Map<string, number>();
    for (const entry of storage.entries) {
      if (entry.tags) {
        for (const tag of entry.tags) {
          tagEntryCount.set(tag, (tagEntryCount.get(tag) || 0) + 1);
        }
      }
    }

    // Build result array
    const result: Array<{
      tagName: string;
      metadata: TagMetadata | null;
      entryCount: number;
      lastUsedAt: string | null;
      isPinned: boolean;
    }> = [];

    // Add all tags from tagMetadata
    const processedTags = new Set<string>();
    for (const meta of storage.tagMetadata || []) {
      if (meta.isArchived) continue;
      processedTags.add(meta.name);
      result.push({
        tagName: meta.name,
        metadata: meta,
        entryCount: tagEntryCount.get(meta.name) || 0,
        lastUsedAt: meta.lastUsedAt || null,
        isPinned: meta.isPinned,
      });
    }

    // Add tags that only exist on entries (no metadata)
    for (const [tagName, count] of tagEntryCount) {
      if (!processedTags.has(tagName)) {
        result.push({
          tagName,
          metadata: null,
          entryCount: count,
          lastUsedAt: null,
          isPinned: false,
        });
      }
    }

    // Sort: pinned first, then by lastUsedAt (recent first), then by entryCount (high first), then alphabetical
    result.sort((a, b) => {
      // Pinned first
      if (a.isPinned !== b.isPinned) {
        return a.isPinned ? -1 : 1;
      }
      // Then by lastUsedAt (most recent first, nulls last)
      if (a.lastUsedAt !== b.lastUsedAt) {
        if (!a.lastUsedAt) return 1;
        if (!b.lastUsedAt) return -1;
        return new Date(b.lastUsedAt).getTime() - new Date(a.lastUsedAt).getTime();
      }
      // Then by entry count (most first)
      if (a.entryCount !== b.entryCount) {
        return b.entryCount - a.entryCount;
      }
      // Finally alphabetical
      return a.tagName.localeCompare(b.tagName);
    });

    return result;
  }

  /**
   * Update usage count for a tag (called when entries are tagged/untagged)
   */
  static async updateTagUsageCount(tagName: string): Promise<void> {
    const storage = getStorage();
    const now = new Date().toISOString();

    // Count entries with this tag
    const count = storage.entries.filter((e) => e.tags?.includes(tagName)).length;

    if (!storage.tagMetadata) {
      storage.tagMetadata = [];
    }

    const tag = storage.tagMetadata.find((t) => t.name === tagName);
    if (tag) {
      tag.usageCount = count;
      tag.lastUsedAt = now;
      tag.updatedAt = now;
    }

    storage.lastUpdated = now;
    saveStorage(storage);
  }

  // ===========================================================================
  // FAVORITES & USAGE TRACKING
  // ===========================================================================

  /**
   * Toggle the favorite status of an entry.
   * @returns The updated entry, or null if not found.
   */
  static async toggleFavorite(entryId: string): Promise<LedgerEntry | null> {
    const storage = getStorage();
    const now = new Date().toISOString();

    const entryIndex = storage.entries.findIndex((e) => e.id === entryId);
    if (entryIndex === -1) {
      log.warn(`Entry not found for toggleFavorite: ${entryId}`);
      return null;
    }

    const entry = storage.entries[entryIndex];
    entry.isFavorite = !entry.isFavorite;
    entry.updatedAt = now;

    storage.entries[entryIndex] = entry;
    storage.lastUpdated = now;
    saveStorage(storage);

    log.info(`Toggled favorite for entry: ${entry.name} -> ${entry.isFavorite}`);
    return entry;
  }

  /**
   * Set the favorite status of an entry explicitly.
   * @returns The updated entry, or null if not found.
   */
  static async setFavorite(entryId: string, isFavorite: boolean): Promise<LedgerEntry | null> {
    const storage = getStorage();
    const now = new Date().toISOString();

    const entryIndex = storage.entries.findIndex((e) => e.id === entryId);
    if (entryIndex === -1) {
      return null;
    }

    const entry = storage.entries[entryIndex];
    if (entry.isFavorite === isFavorite) {
      return entry; // No change needed
    }

    entry.isFavorite = isFavorite;
    entry.updatedAt = now;

    storage.entries[entryIndex] = entry;
    storage.lastUpdated = now;
    saveStorage(storage);

    return entry;
  }

  /**
   * Record that the user accessed/viewed an entry.
   * Increments accessCount and updates lastAccessedAt.
   * Call this when navigating to an entry's detail view.
   */
  static async recordAccess(entryId: string): Promise<void> {
    const storage = getStorage();
    const now = new Date().toISOString();

    const entryIndex = storage.entries.findIndex((e) => e.id === entryId);
    if (entryIndex === -1) {
      log.warn(`Entry not found for recordAccess: ${entryId}`);
      return;
    }

    const entry = storage.entries[entryIndex];
    entry.accessCount = (entry.accessCount || 0) + 1;
    entry.lastAccessedAt = now;
    // Note: We intentionally don't update updatedAt here to avoid
    // affecting "recently modified" sorts. Access tracking is passive.

    storage.entries[entryIndex] = entry;
    storage.lastUpdated = now;
    saveStorage(storage);
  }

  /**
   * Get all favorite entries, sorted by heat (accessCount desc, then lastAccessedAt desc).
   */
  static async getFavoriteEntries(): Promise<LedgerEntry[]> {
    const storage = getStorage();
    return storage.entries
      .filter((e) => e.isFavorite)
      .sort((a, b) => {
        // Sort by accessCount desc
        const accessDiff = (b.accessCount || 0) - (a.accessCount || 0);
        if (accessDiff !== 0) return accessDiff;

        // Then by lastAccessedAt desc (nulls last)
        if (a.lastAccessedAt && b.lastAccessedAt) {
          return new Date(b.lastAccessedAt).getTime() - new Date(a.lastAccessedAt).getTime();
        }
        if (a.lastAccessedAt) return -1;
        if (b.lastAccessedAt) return 1;

        // Finally by updatedAt desc
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }

  /**
   * Get entries sorted by "smart" order:
   * 1. Favorites first (sorted by heat within favorites)
   * 2. Non-favorites (sorted by heat)
   * Heat = accessCount, with lastAccessedAt and updatedAt as tiebreakers
   */
  static async getEntriesSortedBySmartOrder(): Promise<LedgerEntry[]> {
    const storage = getStorage();

    // Heat sort function - higher heat comes first
    const byHeat = (a: LedgerEntry, b: LedgerEntry): number => {
      // Primary: accessCount desc
      const accessDiff = (b.accessCount || 0) - (a.accessCount || 0);
      if (accessDiff !== 0) return accessDiff;

      // Secondary: lastAccessedAt desc (nulls last)
      if (a.lastAccessedAt && b.lastAccessedAt) {
        const timeDiff =
          new Date(b.lastAccessedAt).getTime() - new Date(a.lastAccessedAt).getTime();
        if (timeDiff !== 0) return timeDiff;
      } else if (a.lastAccessedAt) {
        return -1; // a has access, b doesn't -> a first
      } else if (b.lastAccessedAt) {
        return 1; // b has access, a doesn't -> b first
      }

      // Tertiary fallback (for zero-heat entries): updatedAt desc
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    };

    // Separate favorites and non-favorites
    const favorites = storage.entries.filter((e) => e.isFavorite).sort(byHeat);
    const nonFavorites = storage.entries.filter((e) => !e.isFavorite).sort(byHeat);

    // Favorites first, then non-favorites
    return [...favorites, ...nonFavorites];
  }

  // ===========================================================================
  // BULK OPERATIONS
  // ===========================================================================

  /**
   * Add a tag to multiple entries (idempotent - only adds if not present)
   * @returns Number of entries actually modified
   */
  static async bulkAddTag(entryIds: string[], tagName: string): Promise<number> {
    if (entryIds.length === 0 || !tagName.trim()) {
      return 0;
    }

    const storage = getStorage();
    const now = new Date().toISOString();
    const normalizedTag = tagName.trim();
    let modifiedCount = 0;

    const idSet = new Set(entryIds);

    for (const entry of storage.entries) {
      if (idSet.has(entry.id)) {
        const currentTags = entry.tags || [];
        // Only add if not already present (idempotent)
        if (!currentTags.includes(normalizedTag)) {
          entry.tags = [...currentTags, normalizedTag];
          entry.updatedAt = now;
          modifiedCount++;
        }
      }
    }

    if (modifiedCount > 0) {
      storage.lastUpdated = now;
      saveStorage(storage);
      log.info(`Bulk added tag "${normalizedTag}" to ${modifiedCount} entries`);
    }

    return modifiedCount;
  }

  /**
   * Remove a tag from multiple entries (idempotent - only removes if present)
   * @returns Number of entries actually modified
   */
  static async bulkRemoveTag(entryIds: string[], tagName: string): Promise<number> {
    if (entryIds.length === 0 || !tagName.trim()) {
      return 0;
    }

    const storage = getStorage();
    const now = new Date().toISOString();
    const normalizedTag = tagName.trim();
    let modifiedCount = 0;

    const idSet = new Set(entryIds);

    for (const entry of storage.entries) {
      if (idSet.has(entry.id)) {
        const currentTags = entry.tags || [];
        const tagIndex = currentTags.indexOf(normalizedTag);
        // Only remove if present (idempotent)
        if (tagIndex !== -1) {
          entry.tags = currentTags.filter((t) => t !== normalizedTag);
          entry.updatedAt = now;
          modifiedCount++;
        }
      }
    }

    if (modifiedCount > 0) {
      storage.lastUpdated = now;
      saveStorage(storage);
      log.info(`Bulk removed tag "${normalizedTag}" from ${modifiedCount} entries`);
    }

    return modifiedCount;
  }

  /**
   * Update status for multiple entries
   * @returns Number of entries actually modified
   */
  static async bulkUpdateStatus(
    entryIds: string[],
    status: LedgerEntry['status']
  ): Promise<number> {
    if (entryIds.length === 0) {
      return 0;
    }

    const storage = getStorage();
    const now = new Date().toISOString();
    let modifiedCount = 0;

    const idSet = new Set(entryIds);

    for (const entry of storage.entries) {
      if (idSet.has(entry.id) && entry.status !== status) {
        const previousStatus = entry.status;
        entry.status = status;
        entry.updatedAt = now;
        modifiedCount++;

        // Add timeline event for status change
        this.addTimelineEventInternal(storage, {
          entryId: entry.id,
          type: 'status_change',
          data: {
            previousStatus,
            newStatus: status,
            summary: `Status changed from ${previousStatus} to ${status} (bulk operation)`,
          },
        });
      }
    }

    if (modifiedCount > 0) {
      storage.lastUpdated = now;
      saveStorage(storage);
      log.info(`Bulk updated status to "${status}" for ${modifiedCount} entries`);
    }

    return modifiedCount;
  }

  /**
   * Create relations from multiple source entries to a single target entry
   * All relations use the same relationship type
   * Skips entries that already have a relation to the target (idempotent)
   * @returns Number of relations actually created
   */
  static async bulkCreateRelations(
    sourceEntryIds: string[],
    targetId: string,
    sourceToTargetLabel: string,
    targetToSourceLabel?: string,
    bidirectional = true
  ): Promise<number> {
    if (sourceEntryIds.length === 0 || !targetId || !sourceToTargetLabel.trim()) {
      return 0;
    }

    const storage = getStorage();
    const now = new Date().toISOString();
    let createdCount = 0;

    const targetEntry = storage.entries.find((e) => e.id === targetId);
    if (!targetEntry) {
      log.warn(`Bulk link target entry not found: ${targetId}`);
      return 0;
    }

    for (const sourceId of sourceEntryIds) {
      // Skip self-linking
      if (sourceId === targetId) {
        continue;
      }

      const sourceEntry = storage.entries.find((e) => e.id === sourceId);
      if (!sourceEntry) {
        continue;
      }

      // Check if relation already exists (idempotent)
      const exists = storage.relations.some(
        (r) =>
          (r.sourceId === sourceId && r.targetId === targetId) ||
          (r.sourceId === targetId && r.targetId === sourceId)
      );

      if (exists) {
        continue;
      }

      const relation: LedgerRelation = {
        id: nanoid(),
        sourceId,
        targetId,
        sourceToTargetLabel: sourceToTargetLabel.trim(),
        targetToSourceLabel: bidirectional
          ? targetToSourceLabel?.trim() || sourceToTargetLabel.trim()
          : undefined,
        bidirectional,
        createdAt: now,
      };

      storage.relations.push(relation);
      createdCount++;

      // Add timeline events
      this.addTimelineEventInternal(storage, {
        entryId: sourceId,
        type: 'link_added',
        data: {
          relationId: relation.id,
          linkedEntryId: targetId,
          linkedEntryName: targetEntry.name,
          summary: `Linked to ${targetEntry.name} (bulk operation)`,
        },
      });

      if (bidirectional) {
        this.addTimelineEventInternal(storage, {
          entryId: targetId,
          type: 'link_added',
          data: {
            relationId: relation.id,
            linkedEntryId: sourceId,
            linkedEntryName: sourceEntry.name,
            summary: `Linked to ${sourceEntry.name} (bulk operation)`,
          },
        });
      }
    }

    if (createdCount > 0) {
      storage.lastUpdated = now;
      saveStorage(storage);
      log.info(`Bulk created ${createdCount} relations to "${targetEntry.name}"`);
    }

    return createdCount;
  }

  /**
   * Get multiple entries by their IDs
   * Useful for bulk operation previews
   */
  static async getEntriesByIds(entryIds: string[]): Promise<LedgerEntry[]> {
    const storage = getStorage();
    const idSet = new Set(entryIds);
    return storage.entries.filter((e) => idSet.has(e.id));
  }
}
