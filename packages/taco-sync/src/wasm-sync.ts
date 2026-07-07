/**
 * WASM Sync — Barrel Export
 *
 * Re-exports all public APIs from the split sync modules.
 * Consumers continue importing from './wasm-sync' — zero breaking changes.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// Types
export type {
  TacoSyncOptions,
  UnitMeta,
  ChangeListener,
  StatusChangeListener,
} from './sync-engine';

// Engine
export { TacoSyncEngine } from './sync-engine';

// Lifecycle
export {
  getTacoSyncEngine,
  destroyTacoSyncEngine,
  getOrCreateDeviceId,
  onEngineCreated,
  onEngineReady,
} from './sync-bridge';

// Reactivity
export { useTacoSync } from './sync-reactivity';

// Bridge
export { notifyPathChanged, notifyDataChanged } from './sync-bridge';
