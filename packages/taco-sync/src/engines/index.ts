/**
 * Sync Engines Index - TACoSync Platform
 *
 * Central export point for all sync engines.
 *
 * v1.2.0: Only SnapshotHistoryEngine ships. AppendLogEngine and
 * EntityCrudEngine were removed because they had zero production consumers.
 * Re-add them from git history when the corresponding feature lands
 * (mutation audit log consumer, entity-CRUD sync consumer).
 * See: docs/core/IDB_MIGRATION_PLAN_v1.2.0.md §WI-1 scope decisions
 *
 * @module lib/sync/engines
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// Re-export all types (interfaces, unions, supporting shapes) from types.ts.
// `export type *` emits only type declarations, so it does NOT conflict with
// the value-side class re-export of `SnapshotHistoryEngine` below. The class
// takes precedence as a runtime value; the interface form is still available
// via explicit type imports if needed.
export type * from './types';

// Re-export class implementations (these are the concrete engine classes).
// Only SnapshotHistoryEngine ships in v1.2.0. See module-level comment above.
export { SnapshotHistoryEngine, createSnapshotHistoryEngine } from './SnapshotHistoryEngine';
