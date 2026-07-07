/**
 * Sync Engine Types - TACoSync Platform
 *
 * Type definitions for sync engines.
 *
 * v1.2.0 ships a single engine:
 * - SnapshotHistoryEngine: Full-document versioning with diff capability
 *   (powers the Resume Repository feature; device-local, not synced).
 *
 * AppendLogEngine and EntityCrudEngine were removed in v1.2.0 because
 * they had zero production consumers. Re-add from git history when the
 * corresponding feature lands.
 *
 * @module lib/sync/engines/types
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type { IdbStore } from '../storage/idb';

// ============================================================================
// BASE INTERFACES
// ============================================================================

/**
 * All sync engines implement this base interface.
 */
export interface SyncEngine {
  /** Unique engine identifier */
  readonly engineId: string;
  /** Engine type discriminator */
  readonly type: SyncEngineType;
  /** Initialize the engine */
  init(): Promise<void>;
  /** Destroy the engine and cleanup resources */
  destroy(): void;
}

/**
 * Sync engine type discriminator.
 *
 * v1.2.0: only `snapshot-history` is shipped. The other values will be
 * re-added when AppendLogEngine / EntityCrudEngine are needed for real
 * features. Keeping the union narrow ensures `SyncEngine.type` stays
 * exhaustive across switch statements.
 */
export type SyncEngineType = 'snapshot-history';

// ============================================================================
// SNAPSHOT HISTORY ENGINE (for Resume Repository)
// ============================================================================

/**
 * Configuration for SnapshotHistoryEngine.
 */
export interface SnapshotHistoryConfig {
  /** Maximum number of versions to keep (oldest auto-pruned) */
  maxVersions: number;
  /** Enable automatic pruning when limit exceeded */
  autoPrune: boolean;
  /** Retain versions with specific tags even if old */
  protectedTags?: string[];
  /** Compress snapshots to save space */
  compression?: 'none' | 'gzip';
}

/**
 * A version snapshot in the history.
 */
export interface Snapshot<T = unknown> {
  /** Unique version ID (ULID) */
  id: string;
  /** Snapshot payload */
  data: T;
  /** Version metadata */
  meta: SnapshotMetadata;
  /** Creation timestamp (Unix ms) */
  createdAt: number;
  /** SHA-256 checksum of data */
  checksum: string;
  /** Parent version ID (for lineage tracking) */
  parentId?: string;
}

export interface SnapshotMetadata {
  /** Human-readable name */
  name?: string;
  /** Description of changes */
  description?: string;
  /** Change categorization */
  changeType: 'manual' | 'mutation' | 'import' | 'restore' | 'auto';
  /** User-defined tags */
  tags?: string[];
  /** User ID who created this version */
  createdBy?: string;
  /** Source device identifier */
  deviceId?: string;
}

/**
 * Diff result between two snapshots.
 */
export interface SnapshotDiff {
  /** Source version ID */
  fromId: string;
  /** Target version ID */
  toId: string;
  /** Field-level changes */
  changes: FieldChange[];
  /** Summary statistics */
  stats: DiffStats;
  /** Human-readable summary */
  summary: string;
}

export interface FieldChange {
  /** JSON path to changed field (e.g., "parsedSections.summary") */
  path: string;
  /** Change type */
  type: 'added' | 'removed' | 'modified';
  /** Old value (undefined for additions) */
  oldValue?: unknown;
  /** New value (undefined for removals) */
  newValue?: unknown;
  /** For text fields: line-by-line diff */
  textDiff?: TextDiff[];
}

export interface TextDiff {
  type: 'unchanged' | 'added' | 'removed';
  value: string;
  lineNum: { old?: number; new?: number };
}

export interface DiffStats {
  totalChanges: number;
  additions: number;
  removals: number;
  modifications: number;
}

/**
 * SnapshotHistoryEngine API.
 */
export interface SnapshotHistoryEngine<T = unknown> extends SyncEngine {
  readonly type: 'snapshot-history';

  // Version management
  createSnapshot(data: T, meta: SnapshotMetadata, parentId?: string): Promise<Snapshot<T>>;
  getSnapshot(id: string): Promise<Snapshot<T> | undefined>;
  getLatestSnapshot(): Promise<Snapshot<T> | undefined>;
  listSnapshots(options?: ListSnapshotsOptions): Promise<Snapshot<T>[]>;
  deleteSnapshot(id: string): Promise<boolean>;

  // Diff capability
  compareSnapshots(fromId: string, toId: string): Promise<SnapshotDiff>;
  compareToLatest(snapshotId: string): Promise<SnapshotDiff>;

  // Restore capability
  restoreSnapshot(id: string): Promise<T>;
  restoreAndCreate(id: string, restoreMeta: SnapshotMetadata): Promise<T>;

  // Pruning
  pruneOldest(count: number, excludeTags?: string[]): Promise<number>;
  pruneBefore(timestamp: number, excludeTags?: string[]): Promise<number>;
  autoPrune(): Promise<number>;

  // Metadata
  setSnapshotName(id: string, name: string): Promise<void>;
  setSnapshotTags(id: string, tags: string[]): Promise<void>;

  // Events
  onSnapshotCreated(callback: (snapshot: Snapshot<T>) => void): () => void;
  onSnapshotDeleted(callback: (id: string) => void): () => void;
}

export interface ListSnapshotsOptions {
  /** Limit number of results */
  limit?: number;
  /** Offset for pagination */
  offset?: number;
  /** Filter by change type */
  changeType?: SnapshotMetadata['changeType'];
  /** Filter by tags (must have all) */
  tags?: string[];
  /** Filter by time range */
  after?: number;
  before?: number;
  /** Sort order */
  order?: 'newest' | 'oldest';
}

// ============================================================================
// ENGINE FACTORY (placeholder — only SnapshotHistoryEngine ships in v1.2.0)
// ============================================================================

/**
 * Options for creating a sync engine.
 *
 * v1.2.0: `type` is always `'snapshot-history'`. When additional engines
 * are re-introduced (AppendLog, EntityCrud), expand `SyncEngineType` and
 * the config union accordingly.
 */
export interface EngineOptions {
  /** Engine identifier (unique per data domain) */
  engineId: string;
  /** Engine type */
  type: SyncEngineType;
  /** IndexedDB store for persistence */
  store: IdbStore<unknown>;
  /** Engine-specific configuration */
  config: SnapshotHistoryConfig;
}

/**
 * Factory function type for creating engines.
 */
export type EngineFactory = (options: EngineOptions) => Promise<SyncEngine>;
