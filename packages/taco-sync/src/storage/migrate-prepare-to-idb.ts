/**
 * Migrate Prepare Data: localStorage → IndexedDB (v1.2.0)
 *
 * One-time forward migration that runs on first app boot after v1.2.0.
 * Moves the 5 Prepare keys from localStorage into the TenurePrepareData
 * IndexedDB store so the IDB-backed store and the async sync provider can
 * see the user's existing data.
 *
 * Design goals (see IDB_MIGRATION_PLAN_v1.2.0.md §WI-4.1):
 *  1. Non-destructive: never delete localStorage source data. Back it up
 *     under a timestamped key and leave the originals in place. v1.2.5 will
 *     clean up backups after a monitoring window.
 *  2. Idempotent: re-running is a no-op (safe for hot-reload in dev).
 *  3. Per-key `updatedAt` merge: if both localStorage and IDB have data,
 *     the newer one wins. IDB wins ties. Ensures no edits are lost even if
 *     a user updated IDB on this device before migration (possible because
 *     the broken half-state allowed IDB writes to accumulate silently).
 *  4. Fail-safe: on error, do NOT set the completion flag. Both sources
 *     stay untouched. Retry is automatic on the next app boot.
 *
 * @module lib/storage/migrate-prepare-to-idb
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '../logger';
import { prepareDataStore } from './idb';

const log = logger.create('PrepareIdbMigration');

// ============================================================================
// CONSTANTS
// ============================================================================

/**
 * Completion flag in localStorage. Once set, migration is skipped on all
 * subsequent boots. Cleared only if a user manually runs `resetAll()` on
 * the Prepare store (which also clears IDB) — that's the one case where
 * we want to re-run.
 */
export const MIGRATION_COMPLETED_KEY = 'tenure_v1_2_0_migration_completed';

/**
 * Suffix appended to localStorage keys when backing them up before the
 * migration writes. Example: `tenure_prepare_master_resume_pre_v1_2_0_backup`.
 *
 * Backups are NOT deleted during normal migration — they persist until
 * v1.2.5's cleanup release. Users concerned about local disk usage can
 * delete them manually; the data is already safe in IDB.
 */
export const BACKUP_SUFFIX = '_pre_v1_2_0_backup';

/**
 * The 5 Prepare keys to migrate. Maps legacy localStorage key name to the
 * IDB key inside the `TenurePrepareData` object store.
 *
 * These mappings MUST match:
 *  - `IDB_KEYS` in `src/components/tenure/prepare/store-idb.ts`
 *  - `IDB_PREPARE_KEYS` in `src/lib/sync/tenure-sync.ts`
 *  - `STORAGE_KEYS` in `src/lib/sync/tenure-sync.ts` (legacy localStorage keys)
 *
 * Drift between these three sources will cause silent data loss. A unit
 * test in Turn 5 asserts all three maps match.
 */
const KEY_MAP: ReadonlyArray<{ localStorageKey: string; idbKey: string }> = [
  { localStorageKey: 'tenure_prepare_master_resume', idbKey: 'masterResume' },
  { localStorageKey: 'tenure_prepare_variants', idbKey: 'variants' },
  { localStorageKey: 'tenure_prepare_wizard', idbKey: 'wizard' },
  { localStorageKey: 'tenure_prepare_current_variant', idbKey: 'currentVariant' },
  { localStorageKey: 'tenure_prepare_mutation_history', idbKey: 'mutationHistory' },
];

// ============================================================================
// PUBLIC API
// ============================================================================

export interface MigrationResult {
  /** Whether the migration ran (false = already completed previously) */
  ran: boolean;
  /** Number of keys moved from localStorage into IDB */
  migratedKeys: number;
  /** Number of keys where IDB already had newer data (kept IDB) */
  idbKeptNewer: number;
  /** Number of keys where localStorage was empty (nothing to do) */
  emptyLocalStorage: number;
  /** Any errors encountered (partial migration; caller decides whether to flag completion) */
  errors: Array<{ key: string; error: unknown }>;
  /** Duration in milliseconds */
  durationMs: number;
}

/**
 * Run the v1.2.0 Prepare migration if it hasn't run before.
 *
 * Call this from `TenureApp`'s `onMount` BEFORE the sync manager initializes.
 * The async sync provider (`tenure-sync.ts`) reads IDB; if migration hasn't
 * run first, a fresh device with existing localStorage data would push empty
 * IDB state to the server and risk overwriting server data. The
 * `_isInitialSync` + `isLocalDataEmpty()` guards in `SyncManager` catch this,
 * but running migration first avoids exercising those guards unnecessarily.
 *
 * Idempotent: if the completion flag is set, returns early with `ran: false`.
 *
 * @returns Summary of what happened. Caller may log this for telemetry.
 */
export async function runPrepareIdbMigrationIfNeeded(): Promise<MigrationResult> {
  const start = Date.now();
  const result: MigrationResult = {
    ran: false,
    migratedKeys: 0,
    idbKeptNewer: 0,
    emptyLocalStorage: 0,
    errors: [],
    durationMs: 0,
  };

  // Completion flag gate — single source of "have we run this?"
  try {
    if (localStorage.getItem(MIGRATION_COMPLETED_KEY) === 'true') {
      result.durationMs = Date.now() - start;
      return result;
    }
  } catch (error) {
    // localStorage access itself failing is unusual but possible (private
    // browsing, quota). If we can't read the flag, we can't safely write
    // either — skip migration entirely.
    log.warn('Unable to read migration completion flag; skipping', error);
    result.durationMs = Date.now() - start;
    return result;
  }

  log.info('Starting Prepare localStorage → IndexedDB migration');
  result.ran = true;

  for (const { localStorageKey, idbKey } of KEY_MAP) {
    try {
      await migrateOneKey(localStorageKey, idbKey, result);
    } catch (error) {
      log.error(`Migration failed for key ${localStorageKey}`, error);
      result.errors.push({ key: localStorageKey, error });
    }
  }

  // Only flag completion if every key migrated without error. A partial
  // migration leaves the flag unset so the next boot retries the failed
  // keys — safer than shipping a half-migrated state that we never revisit.
  if (result.errors.length === 0) {
    try {
      localStorage.setItem(MIGRATION_COMPLETED_KEY, 'true');
      log.info('Prepare migration completed successfully', {
        migratedKeys: result.migratedKeys,
        idbKeptNewer: result.idbKeptNewer,
        emptyLocalStorage: result.emptyLocalStorage,
      });
    } catch (error) {
      // Very unlikely — we already wrote backup keys, so localStorage is writable.
      log.error('Migration succeeded but failed to set completion flag', error);
      result.errors.push({ key: MIGRATION_COMPLETED_KEY, error });
    }
  } else {
    log.warn('Prepare migration completed with errors; completion flag not set', {
      errors: result.errors.length,
      migratedKeys: result.migratedKeys,
    });
  }

  result.durationMs = Date.now() - start;
  return result;
}

// ============================================================================
// INTERNAL: per-key migration
// ============================================================================

/**
 * Migrate a single key from localStorage to IDB.
 *
 * Decision tree:
 *   1. localStorage has no value → increment `emptyLocalStorage` counter; done.
 *   2. localStorage has value, IDB is empty → back up localStorage, write to IDB.
 *   3. Both have values → compare `updatedAt`:
 *      - IDB newer or equal → keep IDB (back up localStorage but don't overwrite).
 *      - localStorage newer → back up, overwrite IDB.
 *
 * Values without a parseable `updatedAt` (primitives, scalars) are treated
 * as "no timestamp available" — in this case, IDB wins if it exists. This
 * is safe because the only scalar key in the map (`currentVariant` is a
 * string ID) represents the user's most recent selection, and the IDB
 * version reflects the current app state.
 */
async function migrateOneKey(
  localStorageKey: string,
  idbKey: string,
  result: MigrationResult
): Promise<void> {
  const raw = safelyReadLocalStorage(localStorageKey);

  if (raw === null) {
    // No localStorage data for this key — nothing to migrate.
    result.emptyLocalStorage++;
    return;
  }

  const parsedLocal = safelyParseJson(raw);
  if (parsedLocal === undefined) {
    // Corrupt JSON. Back up the raw string for manual recovery, skip the write.
    log.warn(`Corrupt localStorage JSON for ${localStorageKey}; backing up but not migrating`);
    backupRawLocalStorage(localStorageKey, raw);
    result.errors.push({ key: localStorageKey, error: new Error('Invalid JSON in localStorage') });
    return;
  }

  // Read the existing IDB value, if any. An empty or decode failure means
  // IDB had nothing — we'll write the localStorage value.
  const existingIdb = await safelyReadIdb(idbKey);

  if (existingIdb === undefined) {
    // IDB is empty — localStorage wins by default.
    backupRawLocalStorage(localStorageKey, raw);
    await prepareDataStore.set(idbKey, parsedLocal);
    result.migratedKeys++;
    log.debug(`Migrated ${localStorageKey} → IDB.${idbKey}`);
    return;
  }

  // Both sources populated — compare timestamps to decide who wins.
  const localTs = extractUpdatedAt(parsedLocal);
  const idbTs = extractUpdatedAt(existingIdb);

  if (localTs !== null && idbTs !== null && localTs > idbTs) {
    // localStorage is strictly newer.
    backupRawLocalStorage(localStorageKey, raw);
    await prepareDataStore.set(idbKey, parsedLocal);
    result.migratedKeys++;
    log.debug(`localStorage newer for ${idbKey}; wrote to IDB`, {
      localTs: new Date(localTs).toISOString(),
      idbTs: new Date(idbTs).toISOString(),
    });
    return;
  }

  // IDB is newer, equal, or timestamps unavailable — keep IDB. Still back
  // up localStorage so a concerned user has the original bytes recoverable.
  backupRawLocalStorage(localStorageKey, raw);
  result.idbKeptNewer++;
  log.debug(`IDB kept for ${idbKey}`, {
    localTs: localTs ? new Date(localTs).toISOString() : 'none',
    idbTs: idbTs ? new Date(idbTs).toISOString() : 'none',
  });
}

// ============================================================================
// INTERNAL: I/O helpers
// ============================================================================

function safelyReadLocalStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    log.warn(`localStorage.getItem failed for ${key}`, error);
    return null;
  }
}

function safelyParseJson(raw: string): unknown | undefined {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

async function safelyReadIdb(key: string): Promise<unknown | undefined> {
  try {
    return await prepareDataStore.get(key);
  } catch (error) {
    log.warn(`prepareDataStore.get failed for ${key}`, error);
    return undefined;
  }
}

function backupRawLocalStorage(key: string, rawValue: string): void {
  const backupKey = `${key}${BACKUP_SUFFIX}`;
  try {
    // Only write the backup if it doesn't already exist — preserves the
    // ORIGINAL pre-v1.2.0 data across re-runs. If a user manually edited
    // localStorage after migration started (hot reload in dev), we do not
    // overwrite the backup with the edited value.
    if (localStorage.getItem(backupKey) === null) {
      localStorage.setItem(backupKey, rawValue);
    }
  } catch (error) {
    // Backup failure is non-fatal for the migration itself — the data is
    // also being written to IDB, so the user isn't losing anything.
    log.warn(`Failed to write backup for ${key}`, error);
  }
}

/**
 * Extract an `updatedAt` timestamp from a Prepare value for merge ordering.
 *
 * Checks (in order):
 *   1. Top-level `updatedAt` field (used by MasterResume, ResumeVariant, etc.)
 *   2. Max `updatedAt` across array elements (variants array)
 *   3. `null` if no timestamp can be found (primitive values, strings, etc.)
 *
 * Returns a Unix ms number or `null`. Strings are parsed via `Date.parse`,
 * numbers are returned verbatim, `Date` objects use `.getTime()`.
 */
function extractUpdatedAt(value: unknown): number | null {
  if (value === null || value === undefined) return null;

  if (typeof value === 'object') {
    // Object case: look for updatedAt directly
    const obj = value as Record<string, unknown>;
    const direct = normalizeTimestamp(obj['updatedAt']);
    if (direct !== null) return direct;

    // Array of objects: max updatedAt across children (variants list case)
    if (Array.isArray(value)) {
      let max: number | null = null;
      for (const item of value) {
        const childTs = extractUpdatedAt(item);
        if (childTs !== null && (max === null || childTs > max)) {
          max = childTs;
        }
      }
      return max;
    }
  }

  return null;
}

function normalizeTimestamp(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;

  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;

  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? null : parsed;
  }

  if (raw instanceof Date) {
    const t = raw.getTime();
    return Number.isNaN(t) ? null : t;
  }

  return null;
}

// ============================================================================
// DEBUGGING / INSPECTION
// ============================================================================

/**
 * Snapshot of the current migration state for troubleshooting. Non-destructive.
 *
 * Surfaced on the `window.TACo.migration` namespace (wired in `TenureApp.tsx`)
 * so a user or developer can paste one command into DevTools and see exactly
 * what localStorage + IDB contain for each of the 5 Prepare keys, plus
 * whether the completion flag is set.
 *
 * Use cases:
 *   - "Is my resume actually in IDB?" → check `idbKeys.masterResume.hasValue`
 *   - "Did migration run?" → check `completionFlag`
 *   - "Do I have a backup?" → check `localStorageKeys.*.backup.hasValue`
 *   - "Why did migration pick IDB over localStorage?" → compare `updatedAt`
 */
export interface MigrationInspectionReport {
  completionFlag: boolean | 'unreadable';
  completionFlagKey: string;
  keys: Array<{
    idbKey: string;
    localStorageKey: string;
    localStorage: {
      hasValue: boolean;
      sizeBytes: number;
      updatedAt: string | null;
    };
    localStorageBackup: {
      hasValue: boolean;
      sizeBytes: number;
    };
    idb: {
      hasValue: boolean;
      updatedAt: string | null;
    };
  }>;
  timestamp: string;
}

/**
 * Produce a diagnostic snapshot of current migration state. Never mutates
 * anything. Safe to call anytime.
 */
export async function inspectPrepareMigration(): Promise<MigrationInspectionReport> {
  const report: MigrationInspectionReport = {
    completionFlag: false,
    completionFlagKey: MIGRATION_COMPLETED_KEY,
    keys: [],
    timestamp: new Date().toISOString(),
  };

  try {
    report.completionFlag = localStorage.getItem(MIGRATION_COMPLETED_KEY) === 'true';
  } catch {
    report.completionFlag = 'unreadable';
  }

  for (const { localStorageKey, idbKey } of KEY_MAP) {
    const lsRaw = safelyReadLocalStorage(localStorageKey);
    const lsParsed = lsRaw !== null ? safelyParseJson(lsRaw) : undefined;
    const lsUpdated = lsParsed !== undefined ? extractUpdatedAt(lsParsed) : null;

    const backupKey = `${localStorageKey}${BACKUP_SUFFIX}`;
    const backupRaw = safelyReadLocalStorage(backupKey);

    const idbValue = await safelyReadIdb(idbKey);
    const idbUpdated = idbValue !== undefined ? extractUpdatedAt(idbValue) : null;

    report.keys.push({
      idbKey,
      localStorageKey,
      localStorage: {
        hasValue: lsRaw !== null,
        sizeBytes: lsRaw?.length ?? 0,
        updatedAt: lsUpdated ? new Date(lsUpdated).toISOString() : null,
      },
      localStorageBackup: {
        hasValue: backupRaw !== null,
        sizeBytes: backupRaw?.length ?? 0,
      },
      idb: {
        hasValue: idbValue !== undefined,
        updatedAt: idbUpdated ? new Date(idbUpdated).toISOString() : null,
      },
    });
  }

  return report;
}

/**
 * Restore a Prepare key from its localStorage backup into IDB.
 *
 * DESTRUCTIVE: overwrites whatever IDB currently has for that key. Intended
 * for users who ran a destructive operation (e.g., cleared IDB) and need to
 * recover from the `_pre_v1_2_0_backup` localStorage key.
 *
 * Returns true on success, false if no backup exists.
 */
export async function restorePrepareKeyFromBackup(
  localStorageKey: string
): Promise<{ restored: boolean; reason?: string }> {
  const mapping = KEY_MAP.find((m) => m.localStorageKey === localStorageKey);
  if (!mapping) {
    return { restored: false, reason: `Unknown Prepare key: ${localStorageKey}` };
  }

  const backupKey = `${localStorageKey}${BACKUP_SUFFIX}`;
  const backupRaw = safelyReadLocalStorage(backupKey);
  if (backupRaw === null) {
    return { restored: false, reason: `No backup found at ${backupKey}` };
  }

  const parsed = safelyParseJson(backupRaw);
  if (parsed === undefined) {
    return { restored: false, reason: `Backup at ${backupKey} is not valid JSON` };
  }

  try {
    await prepareDataStore.set(mapping.idbKey, parsed);
    log.warn(`Restored ${mapping.idbKey} from backup ${backupKey}`);
    return { restored: true };
  } catch (error) {
    log.error(`Failed to restore ${mapping.idbKey} from backup`, error);
    return {
      restored: false,
      reason: error instanceof Error ? error.message : 'Unknown IDB error',
    };
  }
}
