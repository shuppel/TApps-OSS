/**
 * Encrypted IndexedDB Store Wrapper
 *
 * Wraps any `IdbStore<T>` with transparent field-level encryption using the
 * same crypto primitives as the localStorage encryption path. Callers see a
 * normal `IdbStore<T>` — encryption/decryption happens inside the wrapper.
 *
 * The encryption follows the same "locked fallback" semantics as
 * `encrypted-storage.service.ts`:
 *
 *   - If encryption is not configured   → write plaintext, read plaintext
 *   - If encryption is configured but locked → write plaintext (data the user
 *       just edited cannot be encrypted without the master key), but DO leave
 *       any existing ciphertext fields untouched on read
 *   - If encryption is configured and unlocked → write ciphertext, decrypt on read
 *
 * This matches the behavior of `encrypted-storage.service.ts` exactly, so
 * v1.2.0 is not a regression for users who haven't set up encryption yet.
 *
 * See: docs/core/IDB_MIGRATION_PLAN_v1.2.0.md §4.7 (IDB Encryption)
 *
 * @module lib/storage/encrypted-idb
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '../logger';
import {
  encryptFields,
  decryptFields,
  containsEncryptedPayloads,
} from '../crypto-shim';
import { getMasterKey, isUnlocked, isEncryptionConfigured } from '../crypto-shim';
import type { IdbStore } from './idb';

const log = logger.create('EncryptedIdbStore');

// =============================================================================
// TYPES
// =============================================================================

/**
 * Configuration for an encrypted IDB store wrapper.
 *
 * `fieldPathsByKey` maps each IDB key (e.g., "masterResume") to the list of
 * sensitive field paths within the value stored at that key (e.g.,
 * ["parsedSections.contact.email", "rawText"]).
 *
 * This is keyed per-IDB-key because different records in the same store may
 * have completely different shapes. For Tenure Prepare, for example,
 * "masterResume" has PII fields but "variants" does not (variants are just
 * references by ID).
 */
export interface EncryptedIdbStoreConfig {
  /** Map from IDB key name -> dot-notation field paths to encrypt */
  fieldPathsByKey: Record<string, string[]>;
}

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Wrap an `IdbStore<T>` with transparent field-level encryption.
 *
 * @param store  - The underlying (unencrypted) IDB store.
 * @param config - Field paths to encrypt per IDB key.
 * @returns An IdbStore<T> with the same interface. Get/set methods
 *          encrypt/decrypt sensitive fields transparently.
 *
 * @example
 * const encrypted = createEncryptedIdbStore(prepareDataStore, {
 *   fieldPathsByKey: {
 *     masterResume: [
 *       'parsedSections.contact.email',
 *       'parsedSections.contact.phone',
 *       'parsedSections.summary',
 *       'rawText',
 *     ],
 *     // "variants", "wizard", "currentVariant", "mutationHistory" have no
 *     // sensitive fields — they're omitted and values pass through verbatim.
 *   },
 * });
 *
 * await encrypted.set('masterResume', myResume);
 * //    ^ contact.email, contact.phone, summary, rawText are encrypted on disk
 *
 * const resume = await encrypted.get('masterResume');
 * //    ^ fields are decrypted transparently; `resume` has plaintext
 */
export function createEncryptedIdbStore<T>(
  store: IdbStore<T>,
  config: EncryptedIdbStoreConfig
): IdbStore<T> {
  return {
    // -------------------------------------------------------------------------
    // CORE
    // -------------------------------------------------------------------------

    async get(key: string): Promise<T | undefined> {
      const raw = await store.get(key);
      if (raw === undefined) return undefined;
      return (await maybeDecryptValue(key, raw, config)) as T;
    },

    async set(key: string, value: T): Promise<void> {
      const encrypted = await maybeEncryptValue(key, value, config);
      await store.set(key, encrypted as T);
    },

    async delete(key: string): Promise<void> {
      await store.delete(key);
    },

    async has(key: string): Promise<boolean> {
      return store.has(key);
    },

    // -------------------------------------------------------------------------
    // BULK
    // -------------------------------------------------------------------------

    async getMany(keys: string[]): Promise<(T | undefined)[]> {
      const raws = await store.getMany(keys);
      return Promise.all(
        raws.map(async (raw, i) => {
          if (raw === undefined) return undefined;
          return (await maybeDecryptValue(keys[i], raw, config)) as T;
        })
      );
    },

    async setMany(entries: [string, T][]): Promise<void> {
      const encryptedEntries = await Promise.all(
        entries.map(async ([key, value]) => {
          const encrypted = await maybeEncryptValue(key, value, config);
          return [key, encrypted as T] as [string, T];
        })
      );
      await store.setMany(encryptedEntries);
    },

    async deleteMany(keys: string[]): Promise<void> {
      await store.deleteMany(keys);
    },

    // -------------------------------------------------------------------------
    // SCANNING
    // -------------------------------------------------------------------------

    async keys(): Promise<string[]> {
      return store.keys();
    },

    async values(): Promise<T[]> {
      // Need to walk entries to know the key for each value (required to
      // look up field paths). Cannot decrypt without the key context.
      const entries = await this.entries();
      return entries.map(([, v]) => v);
    },

    async entries(): Promise<[string, T][]> {
      const raws = await store.entries();
      return Promise.all(
        raws.map(async ([key, value]) => {
          const decrypted = (await maybeDecryptValue(key, value, config)) as T;
          return [key, decrypted] as [string, T];
        })
      );
    },

    // -------------------------------------------------------------------------
    // ADMIN
    // -------------------------------------------------------------------------

    async clear(): Promise<void> {
      await store.clear();
    },

    async size(): Promise<number> {
      return store.size();
    },
  };
}

// =============================================================================
// INTERNAL: per-value encrypt/decrypt
// =============================================================================

/**
 * Encrypt a value's sensitive fields if encryption is active.
 *
 * Fallback behavior (matches `encrypted-storage.service.ts`):
 *   - If no sensitive fields configured for this key: pass through verbatim.
 *   - If encryption is not configured OR locked: pass through verbatim.
 *     Rationale: a user without encryption configured expects plaintext; a
 *     locked session cannot encrypt new data without the master key.
 *   - Otherwise: encrypt the configured field paths.
 *
 * Values that are not plain objects (primitives, arrays, null) are passed
 * through unchanged. Encryption only operates on object-shaped records.
 */
async function maybeEncryptValue<V>(
  key: string,
  value: V,
  config: EncryptedIdbStoreConfig
): Promise<V> {
  const fieldPaths = config.fieldPathsByKey[key];
  if (!fieldPaths || fieldPaths.length === 0) {
    return value;
  }

  // Only object-shaped values can have encrypted fields.
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return value;
  }

  if (!isEncryptionConfigured() || !isUnlocked()) {
    // No active encryption — write plaintext. This matches the behavior of
    // `writeEncrypted` in encrypted-storage.service.ts.
    return value;
  }

  try {
    const masterKey = getMasterKey();
    if (!masterKey) {
      log.warn(`Master key unexpectedly null for IDB key ${key}; storing plaintext`);
      return value;
    }

    const encrypted = await encryptFields(
      value as unknown as Record<string, unknown>,
      fieldPaths,
      masterKey
    );
    return encrypted as unknown as V;
  } catch (error) {
    log.error(`Failed to encrypt IDB value for key ${key}`, error);
    // Fail-safe: store plaintext rather than losing data. A subsequent read
    // will surface the failure via decrypt attempts, and the caller can
    // re-encrypt later. The alternative — refusing to write — is worse
    // because it silently drops the user's edit.
    return value;
  }
}

/**
 * Decrypt a value's sensitive fields if they're encrypted.
 *
 * Fallback behavior:
 *   - If no sensitive fields configured: pass through verbatim.
 *   - If encryption is not configured: pass through (data is plaintext).
 *   - If encryption is locked AND value contains ciphertext: return the
 *     value as-is with ciphertext still in it. The UI layer should detect
 *     this and prompt for unlock. Matches `readDecrypted` semantics.
 *   - If unlocked: decrypt.
 *
 * Values that are not plain objects pass through unchanged.
 */
async function maybeDecryptValue<V>(
  key: string,
  value: V,
  config: EncryptedIdbStoreConfig
): Promise<V> {
  const fieldPaths = config.fieldPathsByKey[key];
  if (!fieldPaths || fieldPaths.length === 0) {
    return value;
  }

  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return value;
  }

  if (!isEncryptionConfigured()) {
    // No encryption configured — data is plaintext.
    return value;
  }

  if (!isUnlocked()) {
    // Locked — return with ciphertext intact. UI must handle this.
    // Log only if there's actually ciphertext present, to reduce noise.
    if (containsEncryptedPayloads(value, fieldPaths)) {
      log.debug(`Encryption locked; returning ciphertext for IDB key ${key}`);
    }
    return value;
  }

  try {
    const masterKey = getMasterKey();
    if (!masterKey) {
      log.warn(`Master key unexpectedly null for IDB key ${key}; returning ciphertext`);
      return value;
    }

    const failedFields: string[] = [];
    const decrypted = await decryptFields(
      value as unknown as Record<string, unknown>,
      fieldPaths,
      masterKey,
      failedFields
    );

    if (failedFields.length > 0) {
      log.warn(`Failed to decrypt ${failedFields.length} field(s) for IDB key ${key}`, {
        failedFields,
      });
    }

    return decrypted as unknown as V;
  } catch (error) {
    log.error(`Failed to decrypt IDB value for key ${key}`, error);
    // Return ciphertext rather than throwing — upstream will handle UX.
    return value;
  }
}
