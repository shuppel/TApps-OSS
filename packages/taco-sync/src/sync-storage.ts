/**
 * Sync Storage — IDB, WASM initialization, checksum, encryption
 *
 * Document persistence, snapshot management, and WASM module loading.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { getWasmModule, WasmModule } from './wasm-shim';
import { logger } from './logger';
import { getMasterKey, isEncryptionConfigured, encrypt, decrypt, isEncryptedPayload } from './crypto-shim';
import type { EncryptedPayload } from './crypto-shim';

const log = logger.create('SyncStorage');

// =============================================================================
// DOCUMENT TYPES
// =============================================================================

/**
 * In-memory document cache.
 * The document is a nested object keyed by domain path.
 * Loaded from IDB on init, mutated in memory, persisted on write.
 */
export interface TacoDocument {
  header: {
    version: number;
    userId: string;
    deviceId: string;
    modifiedAt: number; // Unix millis
    schemaVersion: number;
    checksum: string;
  };
  domains: Record<string, unknown>;
}

export function emptyDocument(userId: string, deviceId: string): TacoDocument {
  return {
    header: {
      version: 0,
      userId,
      deviceId,
      modifiedAt: 0,
      schemaVersion: 1,
      checksum: '',
    },
    domains: {},
  };
}

/** Check if a value is an encrypted document envelope */
function isEncryptedDocumentEnvelope(value: unknown): value is EncryptedPayload {
  return isEncryptedPayload(value);
}

export function getPath(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    if (typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

export function setPath(obj: Record<string, unknown>, path: string, value: unknown): void {
  const parts = path.split('.');
  let current: Record<string, unknown> = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (!current[part] || typeof current[part] !== 'object') {
      current[part] = {};
    }
    current = current[part] as Record<string, unknown>;
  }
  current[parts[parts.length - 1]] = value;
}

// =============================================================================
// WASM INITIALIZATION
// =============================================================================

interface WasmSyncModule {
  SyncUtils: {
    calculateHash(data: string): string;
  };
  SyncEngine: {
    new (strategy: number): {
      merge_js(
        base: string,
        local: string,
        remote: string
      ): {
        status: string;
        data?: unknown;
        error?: string;
      };
    };
  };
  ResolutionStrategy: {
    LocalWins: number;
    RemoteWins: number;
    Merge: number;
    Manual: number;
    Timestamp: number;
  };
}

let _wasmModule: WasmSyncModule | null = null;
let _wasmLoading: Promise<WasmSyncModule> | null = null;

export async function getWasmSyncModule(): Promise<WasmSyncModule> {
  if (_wasmModule) return _wasmModule;
  if (_wasmLoading) return _wasmLoading;

  _wasmLoading = (async () => {
    const mod = (await getWasmModule<WasmSyncModule>(WasmModule.Sync, {
      fallback: true,
    })) as WasmSyncModule;
    _wasmModule = mod;
    return mod;
  })();

  return _wasmLoading;
}

// =============================================================================
// CHECKSUM
// =============================================================================

export async function computeChecksum(data: unknown): Promise<string> {
  try {
    const mod = await getWasmSyncModule();
    return mod.SyncUtils.calculateHash(JSON.stringify(data));
  } catch {
    // Fallback: simple hash
    const str = JSON.stringify(data);
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash |= 0;
    }
    return hash.toString(16);
  }
}

// =============================================================================
// IDB CONSTANTS
// =============================================================================

const IDB_NAME = 'taco_sync_v1';
const IDB_STORE = 'documents';
const IDB_SNAPSHOT_STORE = 'sync_snapshots';
const IDB_VERSION = 2;

// =============================================================================
// IDB HELPERS
// =============================================================================

export function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        // No keyPath — we pass the key explicitly in put()/get()
        db.createObjectStore(IDB_STORE);
      }
      if (!db.objectStoreNames.contains(IDB_SNAPSHOT_STORE)) {
        db.createObjectStore(IDB_SNAPSHOT_STORE);
      }
    };
  });
}

export async function loadDocumentFromIdb(userId: string): Promise<TacoDocument | null> {
  try {
    const db = await openIdb();
    const tx = db.transaction(IDB_STORE, 'readonly');
    const store = tx.objectStore(IDB_STORE);
    const req = store.get(userId);
    return new Promise((resolve, reject) => {
      req.onsuccess = () => {
        const result = req.result;
        if (!result) {
          resolve(null);
          return;
        }

        // Handle encrypted envelope
        const handleResult = async () => {
          let doc: unknown = result;
          if (isEncryptedDocumentEnvelope(result)) {
            const key = getMasterKey();
            if (!key) {
              log.error(
                'Document is encrypted but encryption is locked. Cannot load until unlocked.'
              );
              resolve(null);
              return;
            }
            try {
              const decrypted = await decrypt(result, key);
              doc = JSON.parse(decrypted);
            } catch (e) {
              log.error('Failed to decrypt document:', e);
              resolve(null);
              return;
            }
          }

          // Validate shape
          if (
            doc &&
            typeof doc === 'object' &&
            (doc as TacoDocument).header &&
            typeof (doc as TacoDocument).domains === 'object'
          ) {
            resolve(doc as TacoDocument);
          } else {
            resolve(null);
          }
        };

        handleResult().catch((e) => reject(e));
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch (e) {
    log.error('Failed to load document from IDB:', e);
    return null;
  }
}

export async function saveDocumentToIdb(doc: TacoDocument): Promise<void> {
  try {
    let payload: TacoDocument | EncryptedPayload = doc;

    if (isEncryptionConfigured()) {
      const key = getMasterKey();
      if (key) {
        try {
          payload = await encrypt(JSON.stringify(doc), key);
        } catch (e) {
          log.error('Document encryption failed, saving plaintext:', e);
          // Fallback to plaintext to prevent data loss
        }
      } else {
        log.warn(
          'Encryption configured but locked — saving plaintext. Data will be re-encrypted on next write while unlocked.'
        );
      }
    }

    const db = await openIdb();
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    store.put(payload, doc.header.userId);
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    log.error('Failed to save document to IDB:', e);
    throw e;
  }
}

/**
 * Save a snapshot of the document domains for three-way merge base.
 * Called after a successful sync so the next conflict has a common ancestor.
 */
export async function saveSyncSnapshot(
  userId: string,
  domains: Record<string, unknown>
): Promise<void> {
  try {
    let payload: Record<string, unknown> | EncryptedPayload = domains;

    if (isEncryptionConfigured()) {
      const key = getMasterKey();
      if (key) {
        try {
          payload = await encrypt(JSON.stringify(domains), key);
        } catch (e) {
          log.error('Snapshot encryption failed, saving plaintext:', e);
        }
      }
    }

    const db = await openIdb();
    const tx = db.transaction(IDB_SNAPSHOT_STORE, 'readwrite');
    const store = tx.objectStore(IDB_SNAPSHOT_STORE);
    store.put(payload, userId);
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    log.error('Failed to save sync snapshot:', e);
    // Non-critical: merge will fall back to local-wins if no snapshot
  }
}

/**
 * Load the last-sync snapshot (base for three-way merge).
 */
export async function loadSyncSnapshot(userId: string): Promise<Record<string, unknown> | null> {
  try {
    const db = await openIdb();
    const tx = db.transaction(IDB_SNAPSHOT_STORE, 'readonly');
    const store = tx.objectStore(IDB_SNAPSHOT_STORE);
    const req = store.get(userId);
    return new Promise((resolve, reject) => {
      req.onsuccess = () => {
        const result = req.result;
        tx.oncomplete = () => db.close();

        if (!result) {
          resolve(null);
          return;
        }

        const handleResult = async () => {
          if (isEncryptedDocumentEnvelope(result)) {
            const key = getMasterKey();
            if (!key) {
              log.error('Snapshot is encrypted but locked. Cannot load.');
              resolve(null);
              return;
            }
            try {
              const decrypted = await decrypt(result, key);
              resolve(JSON.parse(decrypted) as Record<string, unknown>);
            } catch (e) {
              log.error('Failed to decrypt snapshot:', e);
              resolve(null);
            }
          } else {
            resolve(result as Record<string, unknown>);
          }
        };

        handleResult().catch((e) => reject(e));
      };
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    log.error('Failed to load sync snapshot:', e);
    return null;
  }
}
