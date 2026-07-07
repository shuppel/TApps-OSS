/**
 * TacoSyncEngine — Unified WASM-backed sync engine
 *
 * The engine operates on "units" — path-addressable slices of the document.
 * Paths are dot-separated, e.g., "tenure.prepare.master_resume", "tempo.queue.tasks".
 *
 * This class has been extracted from the monolithic wasm-sync.ts and now
 * delegates protocol operations to sync-protocol.ts functions.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, batch } from 'solid-js';
import { unwrap } from 'solid-js/store';
import { logger } from './logger';
import type { SyncState, SyncStatus, SyncError } from './types';
import { mapGenericError } from './sync-errors';
import {
  type TacoDocument,
  emptyDocument,
  getPath,
  setPath,
  computeChecksum,
  loadDocumentFromIdb,
  saveDocumentToIdb,
  saveSyncSnapshot,
  getWasmSyncModule,
} from './sync-storage';
import {
  callMeta,
  callPull,
  callPush,
  resolveConflict as resolveConflictProtocol,
} from './sync-protocol';

const log = logger.create('TacoSyncEngine');

// =============================================================================
// CONSTANTS
// =============================================================================

const DEFAULT_OPTIONS: Required<TacoSyncOptions> = {
  debounceMs: 30000,
  autoSync: true,
  pushOnBlur: true,
  pollIntervalMs: 5000,
  pullOnFocus: true,
  maxRetries: 3,
};

const ACTIVITY_EVENTS = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'] as const;
const ACTIVITY_THROTTLE_MS = 1000;
const VERSION_CACHE_TTL_MS = 10000;

const POLL_INTERVALS = {
  active: 5000,
  idle: 15000,
  veryIdle: 30000,
  hidden: 60000,
} as const;

const ACTIVITY_THRESHOLDS = {
  idle: 60 * 1000,
  veryIdle: 5 * 60 * 1000,
} as const;

// =============================================================================
// TYPES
// =============================================================================

export interface TacoSyncOptions {
  debounceMs?: number;
  autoSync?: boolean;
  pushOnBlur?: boolean;
  pollIntervalMs?: number;
  pullOnFocus?: boolean;
  maxRetries?: number;
}

export interface UnitMeta {
  path: string;
  version: number;
  checksum: string;
}

/** Internal conflict interface - differs from types.ts SyncConflict */
export interface SyncConflict {
  path: string;
  localVersion: number;
  serverVersion: number;
  recommendedStrategy: string;
  autoResolvable: boolean;
}

export type ChangeListener = (path: string, value: unknown, oldValue: unknown) => void;
export type StatusChangeListener = (state: SyncState) => void;

type ActivityState = 'active' | 'idle' | 'veryIdle' | 'hidden';

// =============================================================================
// ENGINE CLASS
// =============================================================================

export class TacoSyncEngine {
  private userId: string;
  private deviceId: string;
  private options: Required<TacoSyncOptions>;

  private document: TacoDocument;
  private initialized: boolean = false;

  /** Whether the engine has completed async initialization (IDB loaded). */
  get isInitialized(): boolean {
    return this.initialized;
  }
  private initPromise: Promise<void> | null = null;

  // Reactivity
  private _syncState = createSignal<SyncState>(this.makeState('idle'));
  private _changeListeners = new Set<ChangeListener>();
  private _statusListeners = new Set<StatusChangeListener>();

  // Polling / scheduling
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private coalesceTimer: ReturnType<typeof setTimeout> | null = null;
  private offlineQueue: Array<() => Promise<void>> = [];
  private isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  private lastActivityAt = Date.now();
  private activityState: ActivityState = 'active';
  private lastSyncCompletedAt = 0;
  private activityThrottleTimer: ReturnType<typeof setTimeout> | null = null;
  private _isPulling = false;
  private pendingPaths = new Set<string>();

  // Conflict tracking
  private conflicts = new Map<string, SyncConflict>();

  // Initial sync tracking (for overlay / data-loss guards)
  private _initialSyncComplete: boolean = false;
  private _isInitialSync: boolean = false;
  private _initialSyncListeners = new Set<(complete: boolean) => void>();

  // Event bindings
  private boundHandleOnline: () => void;
  private boundHandleOffline: () => void;
  private boundHandleBlur: () => void;
  private boundHandleVisibilityChange: () => void;
  private boundHandleActivity: () => void;
  private boundHandleFocus: () => void;

  constructor(userId: string, deviceId: string, options: TacoSyncOptions = {}) {
    this.userId = userId;
    this.deviceId = deviceId;
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.document = emptyDocument(userId, deviceId);

    // Bind handlers
    this.boundHandleOnline = () => this.handleOnline();
    this.boundHandleOffline = () => this.handleOffline();
    this.boundHandleBlur = () => this.handleBlur();
    this.boundHandleVisibilityChange = () => this.handleVisibilityChange();
    this.boundHandleActivity = () => this.handleActivity();
    this.boundHandleFocus = () => this.handleFocus();

    this.attachListeners();
  }

  // ---------------------------------------------------------------------------
  // Public accessors for sync-protocol.ts (internal use only)
  // ---------------------------------------------------------------------------

  getUserId(): string {
    return this.userId;
  }

  getDeviceId(): string {
    return this.deviceId;
  }

  getHeader(): { version: number } {
    return { version: this.document.header.version };
  }

  getDocumentDomains(): Record<string, unknown> {
    return this.document.domains;
  }

  getChangeListeners(): Set<ChangeListener> {
    return this._changeListeners;
  }

  getPendingPaths(): Set<string> {
    return this.pendingPaths;
  }

  getConflicts(): Map<string, SyncConflict> {
    return this.conflicts;
  }

  setPulling(value: boolean): void {
    this._isPulling = value;
  }

  updateDocumentVersion(version: number): void {
    this.document.header.version = version;
  }

  updateDocumentChecksum(checksum: string): void {
    this.document.header.checksum = checksum;
  }

  removePendingPath(path: string): void {
    this.pendingPaths.delete(path);
  }

  addConflict(conflict: SyncConflict): void {
    this.conflicts.set(conflict.path, conflict);
  }

  removeConflict(path: string): void {
    this.conflicts.delete(path);
  }

  setConflictState(): void {
    this.setState('conflict');
  }

  setIdleState(): void {
    this.setState('idle');
  }

  refreshPendingState(): void {
    const current = this._syncState[0]();
    if (current.pendingChanges !== this.pendingPaths.size > 0) {
      this._syncState[1]({
        ...current,
        pendingChanges: this.pendingPaths.size > 0,
      });
    }
  }

  computeChecksum(data: unknown): Promise<string> {
    return computeChecksum(data);
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  /**
   * Initialize the engine: load WASM, load document from IDB, start sync loop.
   */
  async init(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = this.doInit();
    return this.initPromise;
  }

  private async doInit(): Promise<void> {
    try {
      // Load WASM module (non-blocking for IDB)
      const wasmLoad = getWasmSyncModule().catch((e) => {
        log.warn('WASM sync module failed to load, using fallback:', e);
        return null;
      });

      // Load document from IDB
      const stored = await loadDocumentFromIdb(this.userId);
      if (stored) {
        this.document = stored;
        log.info('Loaded document from IDB', {
          version: stored.header.version,
          domains: Object.keys(stored.domains).length,
        });
        this._isInitialSync = false;
      } else {
        this.document = emptyDocument(this.userId, this.deviceId);
        log.info('No document in IDB, starting fresh');
        this._isInitialSync = true;
      }

      await wasmLoad;

      this.initialized = true;

      // Mark initial sync complete if we loaded existing local data.
      // Fresh devices stay false until first successful server pull.
      if (this.document.header.version > 0) {
        this._initialSyncComplete = true;
      }

      if (this.options.autoSync) {
        this.schedulePoll();
      }

      this.setState('idle');
    } catch (e) {
      log.error('Sync init failed:', e);
      const error = mapGenericError(e instanceof Error ? e.message : String(e));
      this.setState('error', error);
      throw e;
    }
  }

  isInitialSyncComplete(): boolean {
    return this._initialSyncComplete;
  }

  onInitialSyncComplete(listener: (complete: boolean) => void): () => void {
    this._initialSyncListeners.add(listener);
    if (this._initialSyncComplete) {
      queueMicrotask(() => listener(true));
    }
    return () => {
      this._initialSyncListeners.delete(listener);
    };
  }

  private completeInitialSync(): void {
    if (this._initialSyncComplete) return;
    this._initialSyncComplete = true;
    this._isInitialSync = false;
    for (const listener of this._initialSyncListeners) {
      try {
        listener(true);
      } catch (e) {
        log.warn('Initial-sync listener error:', e);
      }
    }
  }

  destroy(): void {
    this.detachListeners();
    this.clearTimers();
    this._changeListeners.clear();
    this._statusListeners.clear();
    this.initialized = false;
    this.initPromise = null;
  }

  /**
   * Update the user ID after authentication transition (anonymous → logged in).
   */
  async updateUserId(newUserId: string): Promise<void> {
    if (this.userId === newUserId) return;

    const oldUserId = this.userId;
    this.userId = newUserId;
    this.document.header.userId = newUserId;

    log.info('Engine userId updated', { oldUserId, newUserId });

    // Re-persist to IDB so the document is stored under the new user key
    await this.persist();
  }

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  getState(): SyncState {
    return this._syncState[0]();
  }

  private setState(status: SyncStatus, error: SyncError | null = null): void {
    const now = new Date().toISOString();
    const current = this._syncState[0]();
    const newState: SyncState = {
      ...current,
      status,
      lastError: error,
      lastSyncedAt: status === 'idle' && current.status === 'syncing' ? now : current.lastSyncedAt,
      pendingChanges: this.pendingPaths.size > 0,
      serverVersion: current.serverVersion,
      localVersion: this.document.header.version,
    };

    batch(() => {
      this._syncState[1](newState);
    });

    for (const listener of this._statusListeners) {
      try {
        listener(newState);
      } catch (e) {
        log.warn('Status listener error:', e);
      }
    }
  }

  onStatusChange(listener: StatusChangeListener): () => void {
    this._statusListeners.add(listener);
    // Emit current state immediately
    listener(this.getState());
    return () => {
      this._statusListeners.delete(listener);
    };
  }

  onChange(path: string, listener: ChangeListener): () => void {
    // Wrap listener to filter by path prefix
    const wrapped: ChangeListener = (changedPath, value, oldValue) => {
      if (changedPath === path || changedPath.startsWith(path + '.')) {
        listener(changedPath, value, oldValue);
      }
    };
    this._changeListeners.add(wrapped);
    return () => {
      this._changeListeners.delete(wrapped);
    };
  }

  // ---------------------------------------------------------------------------
  // Read / Write
  // ---------------------------------------------------------------------------

  read(path: string): unknown {
    if (!this.initialized) {
      log.warn('Reading before init:', path);
    }
    return getPath(this.document.domains, path);
  }

  write(path: string, value: unknown): void {
    const oldValue = getPath(this.document.domains, path);
    // Strip SolidJS store proxies before storing. IndexedDB's structuredClone
    // cannot serialize Proxy objects, which causes DataCloneError.
    const sanitized = unwrap(value);
    if (JSON.stringify(oldValue) === JSON.stringify(sanitized)) {
      return; // No change
    }

    setPath(this.document.domains, path, sanitized);
    this.pendingPaths.add(path);
    this.refreshPendingState();

    // Notify listeners
    for (const listener of this._changeListeners) {
      try {
        listener(path, sanitized, oldValue);
      } catch (e) {
        log.warn('Change listener error:', e);
      }
    }

    // Schedule sync
    if (this.options.autoSync) {
      this.schedulePush();
    }
  }

  /**
   * Delete a path from the document.
   */
  delete(path: string): void {
    const oldValue = getPath(this.document.domains, path);
    if (oldValue === undefined) return;

    const parts = path.split('.');
    let current: Record<string, unknown> = this.document.domains;
    for (let i = 0; i < parts.length - 1; i++) {
      current = current[parts[i]] as Record<string, unknown>;
      if (!current) return;
    }
    delete current[parts[parts.length - 1]];

    this.pendingPaths.add(path);
    this.refreshPendingState();

    for (const listener of this._changeListeners) {
      try {
        listener(path, undefined, oldValue);
      } catch (e) {
        log.warn('Change listener error:', e);
      }
    }

    if (this.options.autoSync) {
      this.schedulePush();
    }
  }

  // ---------------------------------------------------------------------------
  // Data Completeness Guard
  // ---------------------------------------------------------------------------

  /**
   * Determine whether the current document domains are "meaningfully empty".
   */
  isLocalDocumentEmpty(): boolean {
    return this.isValueEmpty(this.document.domains, 2);
  }

  private isValueEmpty(value: unknown, maxDepth: number): boolean {
    if (value === null || value === undefined) return true;
    if (typeof value === 'string') return value.length === 0;
    if (typeof value === 'number' || typeof value === 'boolean') return false;
    if (Array.isArray(value)) return value.length === 0;
    if (typeof value === 'object') {
      const keys = Object.keys(value as Record<string, unknown>);
      if (keys.length === 0) return true;
      if (maxDepth <= 0) return false;
      return keys.every((k) =>
        this.isValueEmpty((value as Record<string, unknown>)[k], maxDepth - 1)
      );
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // Persistence
  // ---------------------------------------------------------------------------

  /**
   * Persist the current document to IDB.
   */
  async persist(): Promise<void> {
    if (!this.initialized) return;

    // Update header
    this.document.header.modifiedAt = Date.now();
    this.document.header.deviceId = this.deviceId;
    this.document.header.checksum = await computeChecksum(this.document.domains);

    try {
      await saveDocumentToIdb(this.document);
    } catch (e) {
      log.error('Failed to persist document:', e);
    }
  }

  // ---------------------------------------------------------------------------
  // Sync Loop
  // ---------------------------------------------------------------------------

  /**
   * Force an immediate sync cycle: meta → pull → push.
   */
  async sync(): Promise<void> {
    if (!this.initialized) {
      await this.init();
    }

    if (this.getState().status === 'syncing') {
      log.debug('Sync already in progress, skipping');
      return;
    }

    this.setState('syncing');

    try {
      // Persist before sync
      await this.persist();

      // 1. Meta: check what changed
      const metaResult = await callMeta(this);
      if (!metaResult) {
        this.setState('idle');
        return;
      }

      // 2. Pull: download outdated/missing units
      if (metaResult.outdated.length > 0 || metaResult.missing.length > 0) {
        await callPull(
          this,
          [...metaResult.outdated, ...metaResult.missing].map((u) => ({
            path: u.path,
            version: u.version,
          }))
        );
      }

      // 3. Push: upload pending changes
      if (this._isInitialSync) {
        log.info('Initial sync window active — deferring push until first pull completes');
        this.completeInitialSync();
        this.setState('idle');
        return;
      }

      if (this.pendingPaths.size > 0) {
        if (this.isLocalDocumentEmpty()) {
          log.warn('Refusing to push empty document — clearing pending paths');
          this.pendingPaths.clear();
          this.refreshPendingState();
        } else {
          await callPush(this);
        }
      }

      // 4. Handle conflicts
      if (metaResult.conflicts.length > 0) {
        for (const conflict of metaResult.conflicts) {
          this.conflicts.set(conflict.path, conflict);
        }
        this.setState('conflict');
        return;
      }

      // 5. Save sync snapshot for three-way merge base on next conflict
      await saveSyncSnapshot(this.userId, structuredClone(this.document.domains));

      this.lastSyncCompletedAt = Date.now();
      this.completeInitialSync();
      this.setState('idle');
    } catch (e) {
      const error =
        e instanceof Error && 'code' in e && 'retryable' in e
          ? (e as unknown as SyncError)
          : mapGenericError(e instanceof Error ? e.message : String(e));
      log.error('Sync failed:', error.code, error.message);
      this.setState('error', error);
    }
  }

  /**
   * Schedule a debounced push.
   */
  schedulePush(): void {
    if (this._isInitialSync) {
      return;
    }

    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      if (!this._isPulling) {
        this.sync().catch((e) => log.error('Scheduled sync failed:', e));
      }
    }, this.options.debounceMs);
  }

  /**
   * Push immediately (no debounce).
   */
  async pushImmediately(): Promise<void> {
    if (this._isInitialSync) {
      return;
    }

    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    await this.sync();
  }

  /**
   * Call the v2/meta endpoint to check server state.
   * Wrapper around sync-protocol.ts callMeta for backward compatibility.
   */
  async callMeta(): Promise<{
    outdated: Array<{ path: string; version: number }>;
    missing: Array<{ path: string; version: number }>;
    conflicts: Array<SyncConflict>;
    serverVersion: number;
  } | null> {
    const { callMeta: callMetaFn } = await import('./sync-protocol');
    return callMetaFn(this);
  }

  /**
   * Call the v2/pull endpoint to download server data.
   * Wrapper around sync-protocol.ts callPull for backward compatibility.
   */
  async callPull(
    outdated: Array<{ path: string; version: number }>,
    missing?: Array<{ path: string; version: number }>
  ): Promise<void> {
    const { callPull: callPullFn } = await import('./sync-protocol');
    const paths = [...outdated, ...(missing ?? [])];
    return callPullFn(this, paths);
  }

  /**
   * Call the v2/push endpoint to upload local changes.
   * Wrapper around sync-protocol.ts callPush for backward compatibility.
   */
  async callPush(): Promise<void> {
    const { callPush: callPushFn } = await import('./sync-protocol');
    return callPushFn(this);
  }

  /**
   * Resolve a conflict using the specified strategy.
   * Delegates to sync-protocol.ts resolveConflict.
   */
  async resolveConflict(
    path: string,
    strategy: 'local' | 'remote' | 'merge',
    mergedData?: unknown
  ): Promise<void> {
    await resolveConflictProtocol(this, path, strategy, mergedData, {
      deviceId: this.deviceId,
      userId: this.userId,
      documentDomains: this.document.domains,
      changeListeners: this._changeListeners,
      conflicts: this.conflicts,
      setState: (status, error) => this.setState(status as SyncStatus, error),
    });
  }

  // ---------------------------------------------------------------------------
  // Export / Import
  // ---------------------------------------------------------------------------

  exportDocument(): string {
    return JSON.stringify(this.document, null, 2);
  }

  async importDocument(json: string): Promise<void> {
    const parsed = JSON.parse(json) as TacoDocument;
    if (!parsed.header || !parsed.domains) {
      throw new Error('Invalid document format');
    }
    this.document = parsed;
    this.document.header.deviceId = this.deviceId;
    this.document.header.modifiedAt = Date.now();
    await this.persist();

    // Notify all listeners
    for (const listener of this._changeListeners) {
      try {
        listener('*', this.document.domains, {});
      } catch (e) {
        log.warn('Change listener error during import:', e);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Helpers (used by sync-protocol.ts)
  // ---------------------------------------------------------------------------

  collectUnitMeta(): UnitMeta[] {
    const units: UnitMeta[] = [];

    // Collect all paths from the document domains
    const collectPaths = (obj: unknown, prefix: string) => {
      if (obj === null || obj === undefined) return;
      if (typeof obj !== 'object') return;

      if (Array.isArray(obj)) {
        // Array at this path is a unit
        units.push({
          path: prefix,
          version: this.document.header.version,
          checksum: '',
        });
        return;
      }

      const entries = Object.entries(obj as Record<string, unknown>);
      if (entries.length === 0) return;

      // If all values are primitives, this is a leaf unit
      const allPrimitives = entries.every(([, v]) => v === null || typeof v !== 'object');
      if (allPrimitives) {
        units.push({
          path: prefix,
          version: this.document.header.version,
          checksum: '',
        });
        return;
      }

      // Otherwise, recurse into children
      for (const [key, value] of entries) {
        const childPath = prefix ? `${prefix}.${key}` : key;
        collectPaths(value, childPath);
      }
    };

    for (const [domain, data] of Object.entries(this.document.domains)) {
      collectPaths(data, domain);
    }

    return units;
  }

  private makeState(status: SyncStatus): SyncState {
    return {
      status,
      lastSyncedAt: null,
      lastError: null,
      conflict: null,
      pendingChanges: false,
      serverVersion: null,
      localVersion: 0,
    };
  }

  // ---------------------------------------------------------------------------
  // Polling
  // ---------------------------------------------------------------------------

  private schedulePoll(): void {
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
    }

    const interval = POLL_INTERVALS[this.activityState];
    this.pollTimer = setTimeout(() => {
      this.pollTimer = null;
      this.poll().catch((e) => log.error('Poll failed:', e));
    }, interval);
  }

  private async poll(): Promise<void> {
    // Skip if recently synced
    if (Date.now() - this.lastSyncCompletedAt < VERSION_CACHE_TTL_MS) {
      this.schedulePoll();
      return;
    }

    // Skip if offline
    if (!this.isOnline) {
      this.schedulePoll();
      return;
    }

    // Skip if already syncing
    if (this.getState().status === 'syncing') {
      this.schedulePoll();
      return;
    }

    try {
      await this.sync();
    } catch {
      // Error already logged and state set
    } finally {
      this.schedulePoll();
    }
  }

  // ---------------------------------------------------------------------------
  // Event Handlers
  // ---------------------------------------------------------------------------

  private attachListeners(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('online', this.boundHandleOnline);
    window.addEventListener('offline', this.boundHandleOffline);
    window.addEventListener('blur', this.boundHandleBlur);
    document.addEventListener('visibilitychange', this.boundHandleVisibilityChange);
    window.addEventListener('focus', this.boundHandleFocus);

    for (const event of ACTIVITY_EVENTS) {
      window.addEventListener(event, this.boundHandleActivity, { passive: true });
    }
  }

  private detachListeners(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('online', this.boundHandleOnline);
    window.removeEventListener('offline', this.boundHandleOffline);
    window.removeEventListener('blur', this.boundHandleBlur);
    document.removeEventListener('visibilitychange', this.boundHandleVisibilityChange);
    window.removeEventListener('focus', this.boundHandleFocus);

    for (const event of ACTIVITY_EVENTS) {
      window.removeEventListener(event, this.boundHandleActivity);
    }
  }

  private clearTimers(): void {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    if (this.pollTimer) clearTimeout(this.pollTimer);
    if (this.coalesceTimer) clearTimeout(this.coalesceTimer);
    if (this.activityThrottleTimer) clearTimeout(this.activityThrottleTimer);
  }

  private handleOnline(): void {
    this.isOnline = true;
    if (this.getState().status === 'offline') {
      this.setState('idle');
    }
    log.info('Online — processing offline queue');
    this.processOfflineQueue();
    this.sync().catch((e) => log.error('Online sync failed:', e));
  }

  private handleOffline(): void {
    this.isOnline = false;
    const current = this.getState().status;
    if (current !== 'syncing' && current !== 'error' && current !== 'conflict') {
      this.setState('offline');
    }
    log.info('Offline — sync paused');
  }

  private handleBlur(): void {
    if (this.options.pushOnBlur && this.pendingPaths.size > 0) {
      this.sync().catch((e) => log.error('Blur sync failed:', e));
    }
  }

  private handleVisibilityChange(): void {
    if (typeof document !== 'undefined' && document.hidden) {
      this.activityState = 'hidden';
    } else {
      this.activityState = 'active';
      this.lastActivityAt = Date.now();
    }
  }

  private handleFocus(): void {
    if (this.options.pullOnFocus && this.isOnline) {
      this.sync().catch((e) => log.error('Focus sync failed:', e));
    }
  }

  private handleActivity(): void {
    if (this.activityThrottleTimer) return;

    this.activityThrottleTimer = setTimeout(() => {
      this.activityThrottleTimer = null;
    }, ACTIVITY_THROTTLE_MS);

    this.lastActivityAt = Date.now();

    // Update activity state
    const elapsed = Date.now() - this.lastActivityAt;
    if (elapsed < ACTIVITY_THRESHOLDS.idle) {
      this.activityState = 'active';
    } else if (elapsed < ACTIVITY_THRESHOLDS.veryIdle) {
      this.activityState = 'idle';
    } else {
      this.activityState = 'veryIdle';
    }
  }

  private processOfflineQueue(): void {
    const queue = [...this.offlineQueue];
    this.offlineQueue = [];
    for (const task of queue) {
      task().catch((e) => log.error('Offline queue task failed:', e));
    }
  }
}
