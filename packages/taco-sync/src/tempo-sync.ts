/**
 * Tempo Sync Integration (v1.3.0 shim)
 *
 * Backward-compatibility shim. All sync operations delegate to the unified
 * TacoSyncEngine in `wasm-sync.ts`. This file will be removed in v1.5.0.
 *
 * Migration path for consumers:
 *   - Replace `useTempoSync()` with `useTacoSync()` from `../wasm-sync`
 *   - Replace `notifyTempoDataChanged()` with `notifyPathChanged()` from `../wasm-sync`
 *   - Replace `getTempoSyncManager()` with `getTacoSyncEngine()` from `../wasm-sync`
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { getTacoSyncEngine, useTacoSync, type TacoSyncEngine } from './wasm-sync';
import { notifyDataChanged } from './sync-bridge';
import type { SyncState, StatusChangeListener } from './types';
import { logger } from './logger';

// ============================================================================
// BACKWARD-COMPATIBLE TYPE EXPORT
// ============================================================================

export interface TempoSyncData {
  sessions: Record<string, unknown>;
  queueTasks: unknown[];
  queueSettings: unknown;
  tasks: unknown[];
  debriefs: unknown[];
  ledger: unknown | null;
  userProfile: unknown | null;
  appSettings: unknown | null;
  yourTempo: unknown | null;
}

// ============================================================================
// SHIM NOTE
// ============================================================================
// v1.3.0: All stores now write directly to the unified engine via
// migrateTempoStores() on app mount. No localStorage bridging needed.
// This shim is kept for API compatibility only and will be removed in v1.5.0.

// ============================================================================
// SYNC MANAGER SHIM
// ============================================================================

/** Thin wrapper presenting the legacy `SyncManager` API. */
class TempoSyncManagerShim {
  constructor(private engine: TacoSyncEngine) {}

  async init(): Promise<void> {
    await this.engine.init();
  }

  async push(): Promise<void> {
    await this.engine.sync();
  }

  async pull(): Promise<void> {
    await this.engine.sync();
  }

  pushImmediately(): void {
    this.engine
      .pushImmediately()
      .catch((e: unknown) => logger.sync.error('Tempo pushImmediately failed:', e));
  }

  schedulePush(): void {
    this.engine.schedulePush();
  }

  async resolveConflict(_choice: 'local' | 'remote'): Promise<void> {
    const state = this.engine.getState();
    if (state.status !== 'conflict') return;
    // Resolve first available conflict. In the old API there was only ever
    // one conflict at the document level.
    // TODO(v1.3.2): expose conflict paths from engine for fine-grained UI.
    // We don't have the path here; call sync to re-evaluate
    await this.engine.sync();
  }

  getState(): SyncState {
    return this.engine.getState();
  }

  onStatusChange(cb: StatusChangeListener): () => void {
    return this.engine.onStatusChange(cb);
  }

  isInitialSyncComplete(): boolean {
    return this.engine.isInitialSyncComplete();
  }

  onInitialSyncComplete(cb: (complete: boolean) => void): () => void {
    return this.engine.onInitialSyncComplete(cb);
  }

  destroy(): void {
    // No-op: the unified engine is global; do not destroy from a shim.
  }
}

let _managerShim: TempoSyncManagerShim | null = null;

export function getTempoSyncManager(): TempoSyncManagerShim | null {
  const engine = getTacoSyncEngine();
  if (!engine) return null;
  if (!_managerShim || _managerShim['engine'] !== engine) {
    _managerShim = new TempoSyncManagerShim(engine);
  }
  return _managerShim;
}

export function destroyTempoSyncManager(): void {
  _managerShim = null;
}

// ============================================================================
// REACTIVE HOOK SHIM
// ============================================================================

export function useTempoSync() {
  const { state, isEnabled, syncNow, schedulePush } = useTacoSync();

  return {
    state,
    isEnabled,
    syncNow,
    schedulePush,

    resolveConflict: async (choice: 'local' | 'remote') => {
      const manager = getTempoSyncManager();
      if (manager) await manager.resolveConflict(choice);
    },
  };
}

// ============================================================================
// CHANGE NOTIFICATION SHIM
// ============================================================================

/**
 * @deprecated Use `notifyDataChanged('tempo', immediate)` from `../wasm-sync` instead.
 * Kept for backward compatibility during migration.
 */
export function notifyTempoDataChanged(immediate = true): void {
  notifyDataChanged('tempo', immediate);
}
