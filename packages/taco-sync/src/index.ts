// @shared/sync — Universal Sync Engine
// One engine, one API, domain-scoped paths.
// TacoSyncEngine, storage adapters, reactivity hooks, protocol.

export { getTacoSyncEngine, destroyTacoSyncEngine, getOrCreateDeviceId } from './wasm-sync';
export { useTacoSync } from './sync-reactivity';
export { notifyDataChanged } from './sync-bridge';
export { onEngineReady, onEngineCreated } from './engine-bridge';
export { migrateSignalFromLocalStorage, migrateSignalsBatch } from './engine-bridge';
export type { TacoSyncEngine, SyncStatus, SyncError, SyncConflict } from './types';
export { EngineStorageService } from './engine-storage-service';
export { subscribeToTempoSync } from './storage/event-bus';
export { loadFromEngine, saveWithBackupEngine } from './storage/engine-solidjs-storage';
export * from './sync-protocol';
export * from './sync-errors';

// Backward-compatible tenure / tempo shims
export {
  useTenureSync,
  getTenureSyncManager,
  destroyTenureSyncManager,
  notifyTenureDataChanged,
} from './tenure-sync';
export type { TenureSyncData } from './tenure-sync';
export {
  useTempoSync,
  getTempoSyncManager,
  destroyTempoSyncManager,
  notifyTempoDataChanged,
} from './tempo-sync';
export type { TempoSyncData } from './tempo-sync';
