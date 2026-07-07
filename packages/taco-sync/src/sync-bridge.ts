/**
 * Sync Bridge — Singleton management and lifecycle
 *
 * Provides global access to the sync engine instance and handles
 * device identification, engine creation/destruction, and notifications.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from './logger';
import { TacoSyncEngine } from './sync-engine';

const log = logger.create('SyncBridge');

// =============================================================================
// SINGLETON MANAGEMENT
// =============================================================================

let _globalEngine: TacoSyncEngine | null = null;
const _engineCreatedCallbacks = new Set<(engine: TacoSyncEngine) => void>();
const _engineReadyCallbacks = new Set<(engine: TacoSyncEngine) => void>();

/**
 * Get the current global engine instance (if any).
 * Used by sync-reactivity.ts to subscribe to engine state.
 */
export function getGlobalEngine(): TacoSyncEngine | null {
  return _globalEngine;
}

/**
 * Register a callback that fires when the global engine is created.
 * Returns an unsubscribe function.
 *
 * Note: The engine exists but may not have loaded IDB data yet.
 * Use `onEngineReady()` to wait until init() completes.
 */
export function onEngineCreated(callback: (engine: TacoSyncEngine) => void): () => void {
  _engineCreatedCallbacks.add(callback);
  return () => _engineCreatedCallbacks.delete(callback);
}

/**
 * Register a callback that fires when the global engine is fully initialized
 * (IDB data loaded, document ready for reads/writes).
 *
 * If the engine is already initialized, fires immediately.
 */
export function onEngineReady(callback: (engine: TacoSyncEngine) => void): () => void {
  if (_globalEngine?.isInitialized) {
    callback(_globalEngine);
    return () => {};
  }
  _engineReadyCallbacks.add(callback);
  return () => _engineReadyCallbacks.delete(callback);
}

/**
 * Get or create a stable device identifier for this browser.
 * Persists in localStorage so the same device ID is reused across sessions.
 */
export function getOrCreateDeviceId(): string {
  const LS_KEY = 'taco_device_id';
  try {
    const existing = localStorage.getItem(LS_KEY);
    if (existing) return existing;
  } catch {
    // localStorage may be unavailable in private mode
  }
  const id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try {
    localStorage.setItem(LS_KEY, id);
  } catch {
    // Unavailable — will generate a new one next session, but that's acceptable
  }
  return id;
}

/**
 * Get or create the global sync engine instance.
 * This is the primary entry point for all sync operations.
 */
export function getTacoSyncEngine(userId?: string, deviceId?: string): TacoSyncEngine | null {
  if (_globalEngine) return _globalEngine;
  if (!userId || !deviceId) return null;

  _globalEngine = new TacoSyncEngine(userId, deviceId);

  // Fire created callbacks immediately (backwards compat)
  for (const cb of _engineCreatedCallbacks) {
    try {
      cb(_globalEngine);
    } catch (e) {
      log.warn('Engine creation callback error:', e);
    }
  }

  // Initialize engine and fire ready callbacks when IDB is loaded
  _globalEngine
    .init()
    .then(() => {
      for (const cb of _engineReadyCallbacks) {
        try {
          cb(_globalEngine!);
        } catch (e) {
          log.warn('Engine ready callback error:', e);
        }
      }
      _engineReadyCallbacks.clear();
    })
    .catch((err) => {
      log.error('Engine initialization failed:', err);
    });

  return _globalEngine;
}

export function destroyTacoSyncEngine(): void {
  if (_globalEngine) {
    _globalEngine.destroy();
    _globalEngine = null;
  }
}

// =============================================================================
// NOTIFICATION HELPERS
// =============================================================================

/**
 * Notify the sync engine that a path has changed.
 * Call this from stores when data is modified.
 *
 * @param path - The domain-scoped data path that changed (e.g. 'tenure.pipeline', 'tempo.sessions')
 * @param immediate - Whether to push immediately (true) or schedule a debounced push (false)
 */
export function notifyDataChanged(path: string, immediate = true): void {
  if (!_globalEngine) return;

  if (immediate) {
    _globalEngine
      .pushImmediately()
      .catch((e) => log.error(`Immediate push failed for ${path}:`, e));
  } else {
    _globalEngine.schedulePush();
  }
}

/**
 * @deprecated Use `notifyDataChanged(path, immediate)` with an explicit domain path.
 * This alias is kept for backward compatibility during migration.
 */
export function notifyPathChanged(path: string, immediate = true): void {
  notifyDataChanged(path, immediate);
}
