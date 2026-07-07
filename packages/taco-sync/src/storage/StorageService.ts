/**
 * StorageService - Unified localStorage management with data protection
 *
 * Provides consistent patterns for all localStorage operations:
 * - Backup before every write
 * - Zod schema validation
 * - Migration support
 * - Proper error handling (never silent reset)
 *
 * Usage:
 *   const storage = new StorageService({
 *     key: 'my_storage_key',
 *     schema: MyDataSchema,
 *     defaultValue: () => ({ items: [] }),
 *     onSave: () => notifyDataChanged(),
 *   });
 *
 *   const data = storage.get();
 *   storage.save(newData);
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { logger } from '../logger';

const log = logger.create('StorageService');

// =============================================================================
// TYPES
// =============================================================================

export interface StorageServiceOptions<T> {
  /** localStorage key */
  key: string;

  /** Zod schema for validation */
  schema: z.ZodType<T>;

  /** Factory function returning default value when storage is empty */
  defaultValue: () => T;

  /**
   * Optional migration functions to upgrade data from older versions.
   * Migrations are applied in order before validation.
   * Each migration receives the raw parsed data and returns the migrated version.
   */
  migrations?: Array<(data: unknown, version?: number) => unknown>;

  /**
   * Optional callback after successful save.
   * Typically used to notify sync manager: () => notifyDataChanged()
   */
  onSave?: () => void;

  /**
   * Optional version field name in the stored data.
   * Defaults to 'version'. Set to null to disable version tracking.
   */
  versionField?: string | null;

  /**
   * Current schema version. Used with migrations.
   */
  currentVersion?: number;
}

export interface BackupInfo {
  key: string;
  date: string;
  size: number;
}

// =============================================================================
// STORAGE SERVICE
// =============================================================================

export class StorageService<T> {
  private key: string;
  private backupKey: string;
  private schema: z.ZodType<T>;
  private defaultValue: () => T;
  private migrations: Array<(data: unknown, version?: number) => unknown>;
  private onSave?: () => void;
  private versionField: string | null;
  private currentVersion: number;

  constructor(options: StorageServiceOptions<T>) {
    this.key = options.key;
    this.backupKey = `${options.key}_backup`;
    this.schema = options.schema;
    this.defaultValue = options.defaultValue;
    this.migrations = options.migrations || [];
    this.onSave = options.onSave;
    this.versionField = options.versionField === null ? null : options.versionField || 'version';
    this.currentVersion = options.currentVersion || 1;
  }

  // ===========================================================================
  // CORE OPERATIONS
  // ===========================================================================

  /**
   * Get data from storage with validation and migration.
   * Returns default value if storage is empty.
   * Throws on validation failure after migration attempts.
   */
  get(): T {
    try {
      const stored = localStorage.getItem(this.key);
      if (!stored) {
        return this.defaultValue();
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(stored);
      } catch (parseError) {
        log.error(`JSON parse failed for ${this.key}`, parseError);
        throw new Error(`Storage corrupted for ${this.key} - invalid JSON`);
      }

      // Get stored version if tracking versions
      const storedVersion =
        this.versionField && typeof parsed === 'object' && parsed !== null
          ? ((parsed as Record<string, unknown>)[this.versionField] as number | undefined)
          : undefined;

      // Run migrations if needed
      let migrated = parsed;
      if (this.migrations.length > 0) {
        for (const migrate of this.migrations) {
          try {
            migrated = migrate(migrated, storedVersion);
          } catch (migrationError) {
            log.error(`Migration failed for ${this.key}`, migrationError);
            // Continue with current data, validation will catch issues
          }
        }
      }

      // Validate with Zod schema
      const validated = this.schema.safeParse(migrated);
      if (!validated.success) {
        log.error(`Validation failed for ${this.key}`, validated.error);

        // Try to auto-repair by merging with defaults
        const repaired = this.attemptRepair(migrated);
        if (repaired !== null) {
          log.info(`Auto-repaired data for ${this.key}`);
          // Save repaired data
          this.saveInternal(repaired, false);
          return repaired;
        }

        throw new Error(
          `Storage corrupted for ${this.key} - validation failed. ` +
            `Use storage.restoreFromBackup() or storage.getAvailableBackups() for recovery.`
        );
      }

      return validated.data;
    } catch (error) {
      // Re-throw storage errors, don't silently return defaults
      if (error instanceof Error && error.message.includes('Storage corrupted')) {
        throw error;
      }
      log.error(`Unexpected error loading ${this.key}`, error);
      throw new Error(
        `Failed to load ${this.key}: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Get data or return null on error (for non-critical reads).
   * Use this only when you can gracefully handle missing/corrupt data.
   */
  getOrNull(): T | null {
    try {
      return this.get();
    } catch {
      return null;
    }
  }

  /**
   * Save data with automatic backup and validation.
   * Creates a backup of existing data before overwriting.
   */
  save(data: T): void {
    this.saveInternal(data, true);
  }

  private saveInternal(data: T, createBackup: boolean): void {
    // Validate before save
    const validated = this.schema.safeParse(data);
    if (!validated.success) {
      log.error(`Invalid data for ${this.key}`, validated.error);
      throw new Error(`Cannot save invalid data to ${this.key}`);
    }

    // Create backup of existing data
    if (createBackup) {
      const existing = localStorage.getItem(this.key);
      if (existing) {
        try {
          // Verify existing data is not empty/trivial before backing up
          const parsed = JSON.parse(existing);
          if (this.hasSubstantialData(parsed)) {
            localStorage.setItem(this.backupKey, existing);
            log.debug(`Created backup for ${this.key}`);
          }
        } catch {
          // If we can't parse existing, still back it up
          localStorage.setItem(this.backupKey, existing);
        }
      }
    }

    // Add version if tracking
    let toStore = validated.data as Record<string, unknown>;
    if (this.versionField && typeof toStore === 'object' && toStore !== null) {
      toStore = { ...toStore, [this.versionField]: this.currentVersion };
    }

    try {
      localStorage.setItem(this.key, JSON.stringify(toStore));
      this.onSave?.();
    } catch (error) {
      log.error(`Failed to save ${this.key}`, error);
      throw new Error(
        `Failed to save ${this.key}: ${error instanceof Error ? error.message : 'Storage full?'}`
      );
    }
  }

  /**
   * Clear all data (with backup).
   * Creates a timestamped backup before clearing.
   */
  clear(): void {
    const existing = localStorage.getItem(this.key);
    if (existing) {
      const timestamp = Date.now();
      localStorage.setItem(`${this.key}_cleared_${timestamp}`, existing);
      log.warn(`Created backup before clear: ${this.key}_cleared_${timestamp}`);
    }

    localStorage.setItem(this.key, JSON.stringify(this.defaultValue()));
    this.onSave?.();
    log.warn(`Cleared storage for ${this.key}`);
  }

  // ===========================================================================
  // BACKUP & RECOVERY
  // ===========================================================================

  /**
   * Check if a backup exists
   */
  hasBackup(): boolean {
    return localStorage.getItem(this.backupKey) !== null;
  }

  /**
   * Restore from the most recent automatic backup.
   * Returns true if restore was successful.
   */
  restoreFromBackup(): boolean {
    const backup = localStorage.getItem(this.backupKey);
    if (!backup) {
      log.warn(`No backup available for ${this.key}`);
      return false;
    }

    try {
      const parsed = JSON.parse(backup);

      // Run migrations on backup data
      let migrated = parsed;
      for (const migrate of this.migrations) {
        migrated = migrate(migrated);
      }

      const validated = this.schema.safeParse(migrated);
      if (!validated.success) {
        log.error(`Backup validation failed for ${this.key}`, validated.error);
        return false;
      }

      // Save current (corrupted) data as pre-restore backup
      const current = localStorage.getItem(this.key);
      if (current) {
        localStorage.setItem(`${this.key}_pre_restore_${Date.now()}`, current);
      }

      localStorage.setItem(this.key, JSON.stringify(validated.data));
      this.onSave?.();

      log.info(`Restored ${this.key} from backup`);
      return true;
    } catch (error) {
      log.error(`Failed to restore ${this.key} from backup`, error);
      return false;
    }
  }

  /**
   * Restore from a specific backup key.
   */
  restoreFromSpecificBackup(backupKey: string): boolean {
    const backup = localStorage.getItem(backupKey);
    if (!backup) {
      log.warn(`Backup not found: ${backupKey}`);
      return false;
    }

    try {
      const parsed = JSON.parse(backup);

      // Run migrations
      let migrated = parsed;
      for (const migrate of this.migrations) {
        migrated = migrate(migrated);
      }

      const validated = this.schema.safeParse(migrated);
      if (!validated.success) {
        log.error(`Backup validation failed for ${backupKey}`, validated.error);
        return false;
      }

      // Save current data as pre-restore backup
      const current = localStorage.getItem(this.key);
      if (current) {
        localStorage.setItem(`${this.key}_pre_restore_${Date.now()}`, current);
      }

      localStorage.setItem(this.key, JSON.stringify(validated.data));
      this.onSave?.();

      log.info(`Restored ${this.key} from ${backupKey}`);
      return true;
    } catch (error) {
      log.error(`Failed to restore from ${backupKey}`, error);
      return false;
    }
  }

  /**
   * Get list of all available backups for this storage key.
   */
  getAvailableBackups(): BackupInfo[] {
    const backups: BackupInfo[] = [];
    const prefixes = [this.backupKey, `${this.key}_cleared_`, `${this.key}_pre_restore_`];

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;

      const isBackup = prefixes.some((prefix) => key === prefix || key.startsWith(prefix));
      if (isBackup) {
        const data = localStorage.getItem(key);
        if (data) {
          let date = 'Unknown';

          // Extract timestamp from key if present
          const timestampMatch = key.match(/_(\d{13})$/);
          if (timestampMatch) {
            date = new Date(parseInt(timestampMatch[1], 10)).toISOString();
          } else if (key === this.backupKey) {
            // For rolling backup, try to get date from data
            try {
              const parsed = JSON.parse(data);
              date = parsed.lastUpdated || parsed.updatedAt || 'Recent';
            } catch {
              date = 'Recent';
            }
          }

          backups.push({
            key,
            date,
            size: data.length,
          });
        }
      }
    }

    // Sort by date descending
    return backups.sort((a, b) => {
      if (a.date === 'Unknown' || a.date === 'Recent') return 1;
      if (b.date === 'Unknown' || b.date === 'Recent') return -1;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
  }

  // ===========================================================================
  // UTILITIES
  // ===========================================================================

  /**
   * Export data as JSON string for manual backup/transfer.
   */
  exportJSON(): string {
    return JSON.stringify(this.get(), null, 2);
  }

  /**
   * Import data from JSON string.
   * Validates before importing.
   */
  importJSON(json: string): boolean {
    try {
      const parsed = JSON.parse(json);

      // Run migrations
      let migrated = parsed;
      for (const migrate of this.migrations) {
        migrated = migrate(migrated);
      }

      const validated = this.schema.safeParse(migrated);
      if (!validated.success) {
        log.error(`Import validation failed for ${this.key}`, validated.error);
        return false;
      }

      this.save(validated.data);
      log.info(`Imported data to ${this.key}`);
      return true;
    } catch (error) {
      log.error(`Import failed for ${this.key}`, error);
      return false;
    }
  }

  /**
   * Get the raw localStorage key (for debugging/advanced use).
   */
  getKey(): string {
    return this.key;
  }

  // ===========================================================================
  // PRIVATE HELPERS
  // ===========================================================================

  /**
   * Check if data has substantial content worth backing up.
   */
  private hasSubstantialData(data: unknown): boolean {
    if (!data || typeof data !== 'object') return false;

    // Check for arrays with items
    if (Array.isArray(data)) return data.length > 0;

    // Check for objects with array properties that have items
    const obj = data as Record<string, unknown>;
    for (const value of Object.values(obj)) {
      if (Array.isArray(value) && value.length > 0) return true;
      if (value && typeof value === 'object' && Object.keys(value).length > 0) return true;
    }

    return Object.keys(obj).length > 0;
  }

  /**
   * Attempt to repair data by merging with defaults.
   * Returns repaired data if successful, null if repair failed.
   */
  private attemptRepair(data: unknown): T | null {
    if (!data || typeof data !== 'object') return null;

    try {
      const defaults = this.defaultValue();
      const merged = { ...defaults, ...data } as T;

      const validated = this.schema.safeParse(merged);
      if (validated.success) {
        return validated.data;
      }
    } catch {
      // Repair failed
    }

    return null;
  }
}

// =============================================================================
// CONVENIENCE FACTORY
// =============================================================================

/**
 * Create a StorageService with common defaults.
 */
export function createStorage<T>(options: StorageServiceOptions<T>): StorageService<T> {
  return new StorageService(options);
}
