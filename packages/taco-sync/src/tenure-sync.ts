/**
 * Tenure Sync Integration (v1.3.0 shim)
 *
 * Backward-compatibility shim. All sync operations delegate to the unified
 * TacoSyncEngine in `wasm-sync.ts`. This file will be removed in v1.5.0.
 *
 * Migration path for consumers:
 *   - Replace `useTenureSync()` with `useTacoSync()` from `../wasm-sync`
 *   - Replace `notifyTenureDataChanged()` with `notifyPathChanged()` from `../wasm-sync`
 *   - Replace `getTenureSyncManager()` with `getTacoSyncEngine()` from `../wasm-sync`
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

export interface TenureSyncData {
  applications: unknown[];
  profile: unknown | null;
  settings: unknown;
  masterResume: unknown | null;
  variants: unknown[];
  wizardState: unknown;
  currentVariantId: string | null;
  mutationHistory: unknown[];
  salaryHistory: unknown | null;
  checkIns: unknown[];
  accomplishments: unknown[];
  employmentState: unknown;
  reviewCycles: unknown[];
  selfReviews: unknown[];
  externalFeedback: unknown[];
  accolades: unknown[];
  riasecAnswers: unknown | null;
  assessments: unknown | null;
  searchHistory: unknown[];
  favoriteSearches: unknown[];
  appliedJobs: unknown[];
  featureFlags: unknown;
}

// ============================================================================
// SHIM NOTE
// ============================================================================
// v1.3.0: All stores now write directly to the unified engine via
// migrateTenureStores() on app mount. No localStorage bridging needed.
// This shim is kept for API compatibility only and will be removed in v1.5.0.

// ============================================================================
// SYNC MANAGER SHIM
// ============================================================================

/** Thin wrapper presenting the legacy `SyncManager` API. */
class TenureSyncManagerShim {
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
      .catch((e: unknown) => logger.sync.error('Tenure pushImmediately failed:', e));
  }

  schedulePush(): void {
    this.engine.schedulePush();
  }

  async resolveConflict(_choice: 'local' | 'remote'): Promise<void> {
    const state = this.engine.getState();
    if (state.status !== 'conflict') return;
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
    // No-op: unified engine is global.
  }
}

let _managerShim: TenureSyncManagerShim | null = null;

export function getTenureSyncManager(): TenureSyncManagerShim | null {
  const engine = getTacoSyncEngine();
  if (!engine) return null;
  if (!_managerShim || _managerShim['engine'] !== engine) {
    _managerShim = new TenureSyncManagerShim(engine);
  }
  return _managerShim;
}

export function destroyTenureSyncManager(): void {
  _managerShim = null;
}

// ============================================================================
// REACTIVE HOOK SHIM
// ============================================================================

export function useTenureSync() {
  const { state, isEnabled, syncNow, schedulePush } = useTacoSync();

  return {
    state,
    isEnabled,
    syncNow,
    schedulePush,

    resolveConflict: async (choice: 'local' | 'remote') => {
      const manager = getTenureSyncManager();
      if (manager) await manager.resolveConflict(choice);
    },
  };
}

// ============================================================================
// CHANGE NOTIFICATION SHIM
// ============================================================================

/**
 * @deprecated Use `notifyDataChanged('tenure', immediate)` from `../wasm-sync` instead.
 * Kept for backward compatibility during migration.
 */
export function notifyTenureDataChanged(immediate = true): void {
  notifyDataChanged('tenure', immediate);
}
