/**
 * Engine-Backed SolidJS Storage Utilities
 *
 * Provides the same API as solidjs-storage.ts but backed by the unified
 * TacoSyncEngine instead of localStorage. Used during the v1.3.0 migration
 * to transition stores from localStorage to the engine.
 *
 * CRITICAL: This module does NOT fall back to localStorage.
 * The engine (IndexedDB) is the sole source of truth.
 * Reading before the engine is ready returns the default value.
 * Writing before the engine is ready silently drops the write.
 * Stores must wait for `onEngineReady()` before loading data.
 *
 * @module lib/storage/engine-solidjs-storage
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '../logger';
import { getTacoSyncEngine } from '../wasm-sync';

const log = logger.create('EngineSolidJSStorage');

// ============================================================================
// LEGACY KEY MAPPINGS (kept for backup/restore utilities only)
// ============================================================================

/**
 * Maps engine paths to their legacy localStorage keys.
 * Used only by backup/restore utilities, not by read/write paths.
 */
const LEGACY_KEY_MAP: Record<string, string> = {
  // Pipeline
  'tenure.pipeline.applications': 'tenure_prospect_applications',
  'tenure.pipeline.profile': 'tenure_prospect_profile',
  'tenure.pipeline.settings': 'tenure_prospect_settings',
  // Prosper
  'tenure.prosper.salaryHistory': 'tenure_prosper_salary_history',
  'tenure.prosper.checkIns': 'tenure_prosper_check_ins',
  'tenure.prosper.accomplishments': 'tenure_prosper_accomplishments',
  'tenure.prosper.employmentState': 'tenure_prosper_employment_state',
  'tenure.prosper.reviewCycles': 'tenure_prosper_review_cycles',
  'tenure.prosper.selfReviews': 'tenure_prosper_self_reviews',
  'tenure.prosper.externalFeedback': 'tenure_prosper_external_feedback',
  'tenure.prosper.accolades': 'tenure_prosper_accolades',
  'tenure.prosper.userId': 'tenure_prosper_user_id',
  // Discover
  'tenure.discover.riasecAnswers': 'tenure_discover_answers',
  'tenure.discover.assessments': 'tenure_assessments',
  // Apply
  'tenure.apply.searchHistory': 'tenure_apply_search_history',
  'tenure.apply.favoriteSearches': 'tenure_apply_favorite_searches',
  'tenure.apply.appliedJobs': 'tenure_apply_applied_jobs',
  'tenure.apply.credits': 'tenure_apply_credits',
  // Common
  'tenure.featureFlags': 'tenure_feature_flags',
};

function getLegacyKey(enginePath: string): string {
  return LEGACY_KEY_MAP[enginePath] || enginePath.replace(/\./g, '_');
}

// =============================================================================
// TYPES
// =============================================================================

interface BackupInfo {
  key: string;
  date: string;
  size: number;
}

// =============================================================================
// CORE FUNCTIONS
// =============================================================================

/**
 * Save to the unified engine.
 * If the engine is not initialized, the write is silently dropped.
 * Stores should wait for `onEngineReady()` before starting persistence effects.
 *
 * @param enginePath - Dot-separated engine path, e.g. "tenure.pipeline.applications"
 * @param data - Data to store
 */
export function saveWithBackupEngine(enginePath: string, data: unknown): void {
  const engine = getTacoSyncEngine();
  if (!engine) {
    // Engine not ready — write dropped. Store persistence effects should
    // not be running until engine is ready (see onEngineReady).
    log.debug(`Engine not ready, write dropped for ${enginePath}`);
    return;
  }

  try {
    engine.write(enginePath, data);
  } catch (error) {
    log.error(`Failed to save ${enginePath} to engine`, error);
  }
}

/**
 * Load from the unified engine.
 * If the engine is not ready, returns the default value.
 * Stores must call this inside `onEngineReady()` to get real data.
 *
 * @param enginePath - Dot-separated engine path
 * @param defaultValue - Fallback if engine has no data or is not ready
 * @param reviveDates - Whether to revive ISO date strings to Date objects
 */
export function loadFromEngine<T>(
  enginePath: string,
  defaultValue: T,
  reviveDates: boolean = true
): T {
  const engine = getTacoSyncEngine();
  if (!engine) {
    log.debug(`Engine not ready, returning default for ${enginePath}`);
    return defaultValue;
  }

  try {
    const raw = engine.read(enginePath);
    if (raw === undefined || raw === null) {
      return defaultValue;
    }
    return (reviveDates ? reviveDatesInObject(raw) : raw) as T;
  } catch (error) {
    log.error(`Failed to load ${enginePath} from engine`, error);
    return defaultValue;
  }
}

/**
 * Clear engine path with backup to localStorage.
 * The backup is written to localStorage for disaster recovery only;
 * it is never read back by this module.
 */
export function clearWithBackupEngine(enginePath: string, emptyValue: unknown): void {
  const engine = getTacoSyncEngine();
  if (!engine) {
    log.debug(`Engine not ready, clear skipped for ${enginePath}`);
    return;
  }

  try {
    // Backup to localStorage before clearing (disaster recovery)
    const existing = engine.read(enginePath);
    if (existing !== undefined && existing !== null) {
      const timestamp = Date.now();
      try {
        localStorage.setItem(
          `${enginePath.replace(/\./g, '_')}_cleared_${timestamp}`,
          JSON.stringify(existing)
        );
      } catch {
        /* ignore backup write failure */
      }
    }

    engine.write(enginePath, emptyValue);
  } catch (error) {
    log.error(`Failed to clear ${enginePath} from engine`, error);
  }
}

/**
 * Get available backups for an engine path.
 * Checks localStorage backup keys.
 */
export function getAvailableBackupsEngine(enginePath: string): BackupInfo[] {
  const key = getLegacyKey(enginePath);
  return getAvailableBackups(key);
}

/**
 * Restore from a specific backup key.
 * Returns true if successful.
 */
export function restoreFromBackupEngine(enginePath: string, backupKey?: string): boolean {
  const key = getLegacyKey(enginePath);
  return restoreFromBackup(key, backupKey);
}

/**
 * Check if a backup exists for an engine path.
 */
export function hasBackupEngine(enginePath: string): boolean {
  const key = enginePath.replace(/\./g, '_');
  return hasBackup(key);
}

/**
 * Create a storage helper for a SolidJS store backed by the engine.
 * Provides type-safe load/save with automatic backup.
 */
export function createEngineStoreStorage<T>(enginePath: string) {
  return {
    enginePath,

    load(defaultValue: T, reviveDates: boolean = true): T {
      return loadFromEngine<T>(enginePath, defaultValue, reviveDates);
    },

    save(data: T): void {
      saveWithBackupEngine(enginePath, data);
    },

    clear(emptyValue: T): void {
      clearWithBackupEngine(enginePath, emptyValue);
    },

    hasBackup(): boolean {
      return hasBackupEngine(enginePath);
    },

    getBackups(): BackupInfo[] {
      return getAvailableBackupsEngine(enginePath);
    },

    restore(backupKey?: string): boolean {
      return restoreFromBackupEngine(enginePath, backupKey);
    },
  };
}

// =============================================================================
// DATE REVIVAL (same as solidjs-storage.ts)
// =============================================================================

/**
 * Revive Date objects from ISO strings in parsed JSON.
 */
function reviveDatesInObject(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;

  if (typeof obj === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(obj)) {
      const d = new Date(obj);
      if (!Number.isNaN(d.getTime())) {
        return d;
      }
    }
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(reviveDatesInObject);
  }

  if (typeof obj === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      result[key] = reviveDatesInObject(value);
    }
    return result;
  }

  return obj;
}

// =============================================================================
// BACKUP UTILITIES (localStorage — read only by restore/inspect)
// =============================================================================

/**
 * Get available backups for a legacy storage key.
 * Searches localStorage for backup keys matching the given prefix.
 */
function getAvailableBackups(key: string): BackupInfo[] {
  const backups: BackupInfo[] = [];
  const prefixes = [`${key}_backup`, `${key}_cleared_`, `${key}_pre_restore_`];

  for (let i = 0; i < localStorage.length; i++) {
    const storageKey = localStorage.key(i);
    if (!storageKey) continue;

    const isBackup = prefixes.some(
      (prefix) => storageKey === prefix || storageKey.startsWith(prefix)
    );
    if (isBackup) {
      const data = localStorage.getItem(storageKey);
      if (data) {
        let date = 'Unknown';
        const timestampMatch = storageKey.match(/_(\d{13})$/);
        if (timestampMatch) {
          date = new Date(parseInt(timestampMatch[1], 10)).toISOString();
        } else if (storageKey === `${key}_backup`) {
          date = 'Recent';
        }

        backups.push({
          key: storageKey,
          date,
          size: data.length,
        });
      }
    }
  }

  return backups.sort((a, b) => {
    if (a.date === 'Unknown' || a.date === 'Recent') return 1;
    if (b.date === 'Unknown' || b.date === 'Recent') return -1;
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });
}

/**
 * Restore from a specific backup key in localStorage.
 * Returns true if successful.
 */
function restoreFromBackup(key: string, backupKey?: string): boolean {
  const targetBackup = backupKey || `${key}_backup`;
  const backup = localStorage.getItem(targetBackup);

  if (!backup) {
    log.warn(`No backup found: ${targetBackup}`);
    return false;
  }

  try {
    // Validate it's parseable
    JSON.parse(backup);

    // Save current (potentially corrupted) data
    const current = localStorage.getItem(key);
    if (current) {
      localStorage.setItem(`${key}_pre_restore_${Date.now()}`, current);
    }

    // Restore
    localStorage.setItem(key, backup);
    log.info(`Restored ${key} from ${targetBackup}`);
    return true;
  } catch (error) {
    log.error(`Failed to restore from ${targetBackup}`, error);
    return false;
  }
}

/**
 * Check if a backup exists for a key in localStorage.
 */
function hasBackup(key: string): boolean {
  return localStorage.getItem(`${key}_backup`) !== null;
}
