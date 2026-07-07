/**
 * IndexedDB Core Layer - TACoSync Platform
 *
 * Low-level IndexedDB operations using idb-keyval.
 * Provides typed stores, migrations, and versioning.
 *
 * @module lib/storage/idb
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  get,
  set,
  del,
  keys,
  getMany,
  setMany,
  clear,
  createStore as createIdbStore,
} from 'idb-keyval';
import { logger } from '../logger';

// ============================================================================
// DATABASE CONFIGURATION
// ============================================================================

export const TACO_IDB_NAME = 'taco-db';
export const TACO_IDB_VERSION = 2;

/**
 * Store names for different data domains.
 *
 * CONTRACT: Adding a new IDB store requires THREE changes in the SAME PR:
 *   1. Add the enum value here.
 *   2. Add the enum value to `storesToCreate` in `initIdb()` below.
 *   3. If existing users need to receive the new store, bump `TACO_IDB_VERSION`
 *      so their `onupgradeneeded` fires and creates it. Otherwise the first
 *      operation on the new store will throw `NotFoundError`.
 *
 * Historical note: v1.2.0 removed 6 dead enum values (TenurePipelineData,
 * TenureProsperData, TenureAssessmentData, TempoSessionData, TempoQueueData,
 * TempoLedgerData) that had been declared but never registered in
 * `storesToCreate`. Any first-use would have thrown. Re-add them only when
 * implementing the corresponding store, following the three-step contract.
 * See: docs/core/IDB_MIGRATION_PLAN_v1.2.0.md §WI-2.3
 */
export enum IdbStoreName {
  // Tenure stores
  TenureResumeVersions = 'tenure:resume:versions',
  TenureMutationLog = 'tenure:mutation:log',
  TenurePrepareData = 'tenure:prepare:data',
  // File blob storage for stored file variants (PDF/DOCX/MD)
  TenureFileBlobs = 'tenure:file:blobs',
  // Sync metadata
  SyncMeta = 'sync:meta',
  // Repository metadata
  RepositoryMeta = 'repository:meta',
}

// ============================================================================
// TYPED STORE FACTORY
// ============================================================================

export interface IdbStore<T> {
  // Core operations
  get(key: string): Promise<T | undefined>;
  set(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
  has(key: string): Promise<boolean>;

  // Bulk operations
  getMany(keys: string[]): Promise<(T | undefined)[]>;
  setMany(entries: [string, T][]): Promise<void>;
  deleteMany(keys: string[]): Promise<void>;

  // Scanning
  keys(): Promise<string[]>;
  values(): Promise<T[]>;
  entries(): Promise<[string, T][]>;

  // Admin
  clear(): Promise<void>;
  size(): Promise<number>;
}

/**
 * Create a typed IndexedDB store for a specific data type.
 * Each store is isolated by name and uses idb-keyval for operations.
 *
 * All operations auto-await `initIdb()` before touching the database.
 * This closes the race where a caller forgets to initialize first and
 * idb-keyval opens a storeless database (which cannot be fixed without
 * a version bump). Callers may still call `initIdb()` explicitly if they
 * want to front-load the cost, but it is not required.
 *
 * See: docs/core/IDB_MIGRATION_PLAN_v1.2.0.md §WI-2.4
 */
export function createStore<T>(storeName: IdbStoreName): IdbStore<T> {
  // Create an idb-keyval store instance
  const store = createIdbStore(TACO_IDB_NAME, storeName);

  return {
    // Core operations
    async get(key: string): Promise<T | undefined> {
      try {
        await initIdb();
        const value = await get<T>(key, store);
        return value ?? undefined;
      } catch (error) {
        logger.storage.error(`IDB get failed: ${storeName}/${key}`, error);
        throw new IdbError(`Failed to get ${key} from ${storeName}`, error);
      }
    },

    async set(key: string, value: T): Promise<void> {
      try {
        await initIdb();
        await set(key, value, store);
      } catch (error) {
        logger.storage.error(`IDB set failed: ${storeName}/${key}`, error);
        throw new IdbError(`Failed to set ${key} in ${storeName}`, error);
      }
    },

    async delete(key: string): Promise<void> {
      try {
        await initIdb();
        await del(key, store);
      } catch (error) {
        logger.storage.error(`IDB delete failed: ${storeName}/${key}`, error);
        throw new IdbError(`Failed to delete ${key} from ${storeName}`, error);
      }
    },

    async has(key: string): Promise<boolean> {
      try {
        await initIdb();
        const value = await get<T>(key, store);
        return value !== undefined;
      } catch (error) {
        logger.storage.error(`IDB has check failed: ${storeName}/${key}`, error);
        return false;
      }
    },

    // Bulk operations
    async getMany(keys: string[]): Promise<(T | undefined)[]> {
      try {
        await initIdb();
        const values = await getMany<T>(keys, store);
        return values.map((v) => v ?? undefined);
      } catch (error) {
        logger.storage.error(`IDB getMany failed: ${storeName}`, error);
        throw new IdbError(`Failed to get multiple keys from ${storeName}`, error);
      }
    },

    async setMany(entries: [string, T][]): Promise<void> {
      try {
        await initIdb();
        await setMany(entries, store);
      } catch (error) {
        logger.storage.error(`IDB setMany failed: ${storeName}`, error);
        throw new IdbError(`Failed to set multiple entries in ${storeName}`, error);
      }
    },

    async deleteMany(keys: string[]): Promise<void> {
      try {
        await initIdb();
        // idb-keyval doesn't have a native deleteMany, so we parallelize
        await Promise.all(keys.map((key) => del(key, store)));
      } catch (error) {
        logger.storage.error(`IDB deleteMany failed: ${storeName}`, error);
        throw new IdbError(`Failed to delete multiple keys from ${storeName}`, error);
      }
    },

    // Scanning
    async keys(): Promise<string[]> {
      try {
        await initIdb();
        const allKeys = await keys(store);
        return allKeys.map((k) => String(k));
      } catch (error) {
        logger.storage.error(`IDB keys failed: ${storeName}`, error);
        throw new IdbError(`Failed to get keys from ${storeName}`, error);
      }
    },

    async values(): Promise<T[]> {
      try {
        await initIdb();
        const allKeys = await keys(store);
        const values = await getMany<T>(allKeys, store);
        return values.filter((v): v is T => v !== undefined);
      } catch (error) {
        logger.storage.error(`IDB values failed: ${storeName}`, error);
        throw new IdbError(`Failed to get values from ${storeName}`, error);
      }
    },

    async entries(): Promise<[string, T][]> {
      try {
        await initIdb();
        const allKeys = await keys(store);
        const values = await getMany<T>(allKeys, store);
        return allKeys
          .map((k, i) => [String(k), values[i]] as [string, T | undefined])
          .filter(([, v]) => v !== undefined) as [string, T][];
      } catch (error) {
        logger.storage.error(`IDB entries failed: ${storeName}`, error);
        throw new IdbError(`Failed to get entries from ${storeName}`, error);
      }
    },

    // Admin
    async clear(): Promise<void> {
      try {
        await initIdb();
        await clear(store);
      } catch (error) {
        logger.storage.error(`IDB clear failed: ${storeName}`, error);
        throw new IdbError(`Failed to clear ${storeName}`, error);
      }
    },

    async size(): Promise<number> {
      try {
        await initIdb();
        const allKeys = await keys(store);
        return allKeys.length;
      } catch (error) {
        logger.storage.error(`IDB size failed: ${storeName}`, error);
        return 0;
      }
    },
  };
}

// ============================================================================
// ERROR HANDLING
// ============================================================================

export class IdbError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = 'IdbError';
  }
}

// ============================================================================
// DATABASE INITIALIZATION
// ============================================================================

let dbInitPromise: Promise<void> | null = null;

/**
 * Initialize the IndexedDB database.
 * Must be called before using any stores.
 * Safe to call multiple times - returns cached promise.
 */
export async function initIdb(): Promise<void> {
  if (dbInitPromise) {
    return dbInitPromise;
  }

  dbInitPromise = doInit();
  return dbInitPromise;
}

async function doInit(): Promise<void> {
  try {
    // Use native IndexedDB API to create object stores
    const storesToCreate = [
      IdbStoreName.TenurePrepareData,
      IdbStoreName.TenureResumeVersions,
      IdbStoreName.TenureMutationLog,
      IdbStoreName.TenureFileBlobs,
      IdbStoreName.RepositoryMeta,
      IdbStoreName.SyncMeta,
    ];

    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(TACO_IDB_NAME, TACO_IDB_VERSION);

      request.onerror = () => reject(new IdbError('Failed to open IndexedDB'));
      request.onsuccess = () => {
        request.result.close();
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create all required object stores
        for (const storeName of storesToCreate) {
          if (!db.objectStoreNames.contains(storeName)) {
            db.createObjectStore(storeName);
            logger.storage.debug('Created IDB store', { storeName });
          }
        }
      };
    });

    // Now test that idb-keyval can access the stores
    for (const storeName of storesToCreate) {
      try {
        const store = createIdbStore(TACO_IDB_NAME, storeName);
        await set('__init__', { ts: Date.now() }, store);
        await del('__init__', store);
      } catch (storeError) {
        logger.storage.warn(`Store test failed: ${storeName}`, storeError);
      }
    }

    logger.storage.info('IndexedDB initialized successfully', {
      dbName: TACO_IDB_NAME,
      stores: storesToCreate.length,
    });
  } catch (error) {
    logger.storage.error('IndexedDB initialization failed', error);
    throw new IdbError('Failed to initialize IndexedDB', error);
  }
}

/**
 * Reserved probe key used by availability and private-browsing checks.
 *
 * The probe intentionally uses the `RepositoryMeta` store because it is
 * ALWAYS registered in `initIdb()`'s `storesToCreate`. Previous
 * implementations used a `__test__` store that was never registered,
 * causing the checks to silently return wrong results in every
 * environment. See: docs/core/IDB_MIGRATION_PLAN_v1.2.0.md §WI-2.2
 */
const IDB_PROBE_KEY = '__availability_probe__';

/**
 * Check if IndexedDB is available and working.
 * Returns false in private browsing mode or when storage is restricted.
 *
 * Probes against `RepositoryMeta` (always registered). Awaits `initIdb()`
 * so the probe runs against a fully-upgraded database. Returns `true`
 * (treated as private-browsing) if any step fails.
 */
export async function isIdbAvailable(): Promise<boolean> {
  try {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return false;
    }

    await initIdb();

    // Test actual functionality against a store we know exists.
    const probeStore = createIdbStore(TACO_IDB_NAME, IdbStoreName.RepositoryMeta);
    await set(IDB_PROBE_KEY, { t: Date.now() }, probeStore);
    await del(IDB_PROBE_KEY, probeStore);
    return true;
  } catch {
    return false;
  }
}

/**
 * Delete the entire IndexedDB database.
 * USE WITH CAUTION - This destroys all local data.
 */
export async function deleteIdb(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(TACO_IDB_NAME);

    request.onsuccess = () => {
      logger.storage.warn('IndexedDB database deleted', { dbName: TACO_IDB_NAME });
      dbInitPromise = null;
      resolve();
    };

    request.onerror = () => {
      logger.storage.error('Failed to delete IndexedDB', { dbName: TACO_IDB_NAME });
      reject(new IdbError(`Failed to delete database ${TACO_IDB_NAME}`));
    };

    request.onblocked = () => {
      logger.storage.warn('IndexedDB delete blocked - close other tabs', { dbName: TACO_IDB_NAME });
    };
  });
}

// ============================================================================
// PREFABRICATED STORES
// ============================================================================

// Resume versioning store
export const resumeVersionStore = createStore<ResumeVersionRecord>(
  IdbStoreName.TenureResumeVersions
);

// Mutation log store (append-only)
export const mutationLogStore = createStore<MutationLogEntry>(IdbStoreName.TenureMutationLog);

// Prepare data store (migration target from localStorage)
export const prepareDataStore = createStore<unknown>(IdbStoreName.TenurePrepareData);

// Repository metadata store
export const repositoryMetaStore = createStore<RepositoryMetadata>(IdbStoreName.RepositoryMeta);

// Sync metadata store
export const syncMetaStore = createStore<SyncMetadata>(IdbStoreName.SyncMeta);

// File blob store for stored file variants (PDF/DOCX/MD)
export const fileBlobStore = createStore<ArrayBuffer>(IdbStoreName.TenureFileBlobs);

// ============================================================================
// TYPE DEFINITIONS (will be expanded in sync-engines.ts)
// ============================================================================

export interface ResumeVersionRecord {
  id: string; // version ID (ULID)
  masterResumeId: string;
  snapshot: unknown; // MasterResume + variants at point in time
  metadata: VersionMetadata;
  createdAt: number; // Unix timestamp
  checksum: string; // SHA-256 of snapshot
}

export interface VersionMetadata {
  name?: string; // User-provided name
  description?: string; // Auto-generated or user description
  changeType: 'manual' | 'mutation' | 'import' | 'restore';
  parentVersionId?: string; // For tracking version lineage
  tags?: string[]; // User tags
}

export interface MutationLogEntry {
  id: string; // ULID
  timestamp: number;
  type: 'create' | 'update' | 'delete' | 'mutate';
  entityType: string;
  entityId: string;
  changes: Record<string, { old: unknown; new: unknown }>;
  userId?: string;
}

export interface RepositoryMetadata {
  engineId: string;
  masterResumeId?: string;
  currentVersionId?: string;
  versionCount: number;
  maxVersions: number;
  autoPruneEnabled: boolean;
  lastPrunedAt?: number;
}

export interface SyncMetadata {
  app: string;
  lastSyncedAt?: number;
  lastVersion?: number;
  deviceId: string;
  pendingChanges: boolean;
}

// ============================================================================
// MIGRATION HELPERS
// ============================================================================

/**
 * Migrate data from localStorage to IndexedDB.
 * Preserves localStorage as backup until migration is verified.
 */
export async function migrateFromLocalStorage<T>(
  localStorageKey: string,
  idbStore: IdbStore<T>,
  idbKey: string
): Promise<{ success: boolean; migrated: boolean }> {
  try {
    // Check if already migrated
    const existing = await idbStore.get(idbKey);
    if (existing !== undefined) {
      return { success: true, migrated: false };
    }

    // Get from localStorage
    const lsData = localStorage.getItem(localStorageKey);
    if (!lsData) {
      return { success: true, migrated: false };
    }

    // Parse and migrate
    const parsed = JSON.parse(lsData) as T;
    await idbStore.set(idbKey, parsed);

    logger.storage.info('Migrated data from localStorage to IndexedDB', {
      from: localStorageKey,
      to: `${idbStore.constructor.name}/${idbKey}`,
    });

    return { success: true, migrated: true };
  } catch (error) {
    logger.storage.error('Migration from localStorage failed', {
      localStorageKey,
      idbKey,
      error,
    });
    return { success: false, migrated: false };
  }
}

/**
 * Check if running in private browsing mode.
 * IndexedDB may have restricted quota or not work at all.
 *
 * Probes against `RepositoryMeta` (always registered). Awaits `initIdb()`
 * so the probe runs against a fully-upgraded database. Returns `true`
 * (treated as private-browsing) if any step fails.
 */
export async function isPrivateBrowsing(): Promise<boolean> {
  try {
    await initIdb();
    const probeStore = createIdbStore(TACO_IDB_NAME, IdbStoreName.RepositoryMeta);
    await set(IDB_PROBE_KEY, 'test', probeStore);
    await del(IDB_PROBE_KEY, probeStore);
    return false;
  } catch {
    return true;
  }
}
