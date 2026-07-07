/**
 * Sync Types - Type definitions for the sync system
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

export type SyncApp = 'tenure' | 'tempo';

export type SyncStatus = 'idle' | 'syncing' | 'error' | 'offline' | 'conflict';

/**
 * Sync metadata from server
 */
export interface SyncMeta {
  version: number;
  lastModified: string;
  deviceId: string;
  checksum: string;
  size: number;
}

/**
 * Conflict information when server has newer data
 */
export interface SyncConflict {
  localVersion: number;
  serverVersion: number;
  localModified: string;
  serverModified: string;
  serverDeviceId: string;
}

/**
 * Structured sync error with code, retryability, and context.
 * Replaces the plain string `lastError` for actionable UI handling.
 */
export interface SyncError {
  code: 'network' | 'auth' | 'conflict' | 'server' | 'storage' | 'quota';
  message: string;
  retryable: boolean;
  path?: string; // Which unit caused the error (if unit-level)
  requestId?: string; // For server-side log correlation
}

/**
 * Current sync state
 */
export interface SyncState {
  status: SyncStatus;
  lastError: SyncError | null;
  conflict: SyncConflict | null;
  pendingChanges: boolean;
  serverVersion: number | null;
  localVersion: number;
  lastSyncedAt: string | null;
}

/**
 * Sync manager options
 */
export interface SyncManagerOptions {
  /** Debounce delay for auto-push in ms (default: 30000) */
  debounceMs?: number;
  /** Auto-sync on init (default: true) */
  autoSync?: boolean;
  /** Push on window blur (default: true) */
  pushOnBlur?: boolean;
  /** Polling interval in ms for checking server changes (default: 60000, 0 to disable) */
  pollIntervalMs?: number;
  /** Pull data when tab gains focus (default: true) */
  pullOnFocus?: boolean;
}

/**
 * Either a plain value or a promise of one.
 * Used for sync callbacks so consumers can return sync (localStorage) or
 * async (IndexedDB) data without needing two signatures.
 */
export type MaybePromise<T> = T | Promise<T>;

/**
 * Callback for data retrieval.
 *
 * May return T synchronously (localStorage-backed providers) or a Promise<T>
 * (IndexedDB-backed providers). All internal SyncManager callsites await the
 * result, so both shapes work at runtime.
 *
 * See: docs/core/IDB_MIGRATION_PLAN_v1.2.0.md §4.1
 */
export type GetDataCallback<T = unknown> = () => MaybePromise<T>;

/**
 * Callback for data application.
 *
 * May return void synchronously (localStorage-backed providers) or a
 * Promise<void> (IndexedDB-backed providers). All internal SyncManager
 * callsites await the result, so both shapes work at runtime.
 *
 * See: docs/core/IDB_MIGRATION_PLAN_v1.2.0.md §4.1
 */
export type SetDataCallback<T = unknown> = (data: T) => MaybePromise<void>;

/**
 * Status change listener
 */
export type StatusChangeListener = (state: SyncState) => void;

/**
 * API response types
 */
export interface MetaResponse {
  success: boolean;
  exists: boolean;
  meta: SyncMeta | null;
  availableVersions: number[];
}

export interface PullResponse {
  success: boolean;
  data: unknown;
  meta: SyncMeta;
  availableVersions: number[];
}

export interface PushResponse {
  success: boolean;
  version: number;
  checksum: string;
  timestamp: string;
}

export interface ConflictResponse {
  error: string;
  code: 'CONFLICT';
  localVersion: number;
  serverVersion: number;
  serverModified: string;
  serverDeviceId: string;
}

/**
 * Backward-compatible accessor for error message.
 * Returns the message string from a SyncError, or the raw string for legacy consumers.
 */
export function getLastErrorMessage(state: SyncState): string | undefined {
  if (!state.lastError) return undefined;
  return state.lastError.message;
}
