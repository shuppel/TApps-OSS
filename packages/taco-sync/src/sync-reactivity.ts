/**
 * Sync Reactivity — SolidJS hooks for sync state
 *
 * Provides reactive signals that update when sync status changes.
 * Used by UI components to display sync status and trigger sync operations.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, createRoot } from 'solid-js';
import { logger } from './logger';
import type { SyncState } from './types';
import type { TacoSyncEngine } from './sync-engine';
import { getGlobalEngine, onEngineCreated } from './sync-bridge';

const log = logger.create('SyncReactivity');

// =============================================================================
// SHARED STATE
// =============================================================================

let _sharedSyncState: ReturnType<typeof createSignal<SyncState>> | undefined;
let _sharedSyncEnabled: ReturnType<typeof createSignal<boolean>> | undefined;
let _engineUnsubscribe: (() => void) | undefined;
let _engineInitQueued = false;

export function getSharedEngineState() {
  if (_sharedSyncState) {
    return { state: _sharedSyncState[0], isEnabled: _sharedSyncEnabled![0] };
  }

  createRoot(() => {
    const [syncState, setSyncState] = createSignal<SyncState>({
      status: 'idle',
      lastSyncedAt: null,
      lastError: null,
      conflict: null,
      pendingChanges: false,
      serverVersion: null,
      localVersion: 0,
    });
    const [isEnabled, setIsEnabled] = createSignal(false);
    _sharedSyncState = [syncState, setSyncState];
    _sharedSyncEnabled = [isEnabled, setIsEnabled];

    // Subscribe to engine status changes when an engine exists
    const subscribeToEngine = (engine: TacoSyncEngine) => {
      setIsEnabled(true);
      setSyncState(engine.getState());

      _engineUnsubscribe = engine.onStatusChange((newState) => {
        setSyncState(newState);
      });

      if (!_engineInitQueued) {
        _engineInitQueued = true;
        queueMicrotask(() => {
          engine.init().catch((err) => {
            log.error('Engine init failed:', err);
          });
        });
      }
    };

    // If engine already exists, subscribe immediately
    const globalEngine = getGlobalEngine();
    if (globalEngine) {
      subscribeToEngine(globalEngine);
    } else {
      // Otherwise wait for engine creation (AuthProvider initializes async)
      const unsub = onEngineCreated((engine) => {
        subscribeToEngine(engine);
        unsub(); // one-shot: only care about first engine
      });
    }
  });

  return {
    state: _sharedSyncState![0],
    isEnabled: _sharedSyncEnabled![0],
  };
}

// =============================================================================
// REACTIVE HOOK
// =============================================================================

/**
 * Reactive hook for sync state.
 * Returns SolidJS signals that update when sync status changes.
 */
export function useTacoSync() {
  const { state, isEnabled } = getSharedEngineState();

  return {
    state,
    isEnabled,

    syncNow: async () => {
      const engine = getGlobalEngine();
      if (engine) {
        await engine.sync();
      }
    },

    resolveConflict: async (
      path: string,
      strategy: 'local' | 'remote' | 'merge',
      mergedData?: unknown
    ) => {
      const engine = getGlobalEngine();
      if (engine) {
        await engine.resolveConflict(path, strategy, mergedData);
      }
    },

    schedulePush: () => {
      const engine = getGlobalEngine();
      if (engine) {
        engine.schedulePush();
      }
    },
  };
}
