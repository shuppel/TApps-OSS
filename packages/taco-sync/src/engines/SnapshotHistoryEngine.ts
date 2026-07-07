/**
 * SnapshotHistoryEngine - TACoSync Platform
 *
 * Full-document versioning with diff capability.
 * Powers the Resume Repository for Tenure.
 *
 * @module lib/sync/engines/SnapshotHistoryEngine
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { generateId } from '@shared/core';
import { logger } from '../logger';
import type { IdbStore } from '../storage/idb';
import type {
  SnapshotHistoryEngine as ISnapshotHistoryEngine,
  Snapshot,
  SnapshotMetadata,
  SnapshotDiff,
  FieldChange,
  DiffStats,
  ListSnapshotsOptions,
  SnapshotHistoryConfig,
} from './types';

// ============================================================================
// CONSTANTS
// ============================================================================

const META_KEY = '__meta__';
const LATEST_KEY = '__latest__';
const DEFAULT_MAX_VERSIONS = 50;

// ============================================================================
// ENGINE IMPLEMENTATION
// ============================================================================

export class SnapshotHistoryEngine<T = unknown> implements ISnapshotHistoryEngine<T> {
  readonly engineId: string;
  readonly type = 'snapshot-history' as const;

  private store: IdbStore<Snapshot<T>>;
  private config: Required<SnapshotHistoryConfig>;
  private callbacks = {
    onCreated: new Set<(snapshot: Snapshot<T>) => void>(),
    onDeleted: new Set<(id: string) => void>(),
  };
  private initialized = false;

  constructor(engineId: string, store: IdbStore<Snapshot<T>>, config: SnapshotHistoryConfig) {
    this.engineId = engineId;
    this.store = store;
    this.config = {
      maxVersions: config.maxVersions ?? DEFAULT_MAX_VERSIONS,
      autoPrune: config.autoPrune ?? true,
      protectedTags: config.protectedTags ?? ['protected', 'pinned'],
      compression: config.compression ?? 'none',
    };
  }

  // ============================================================================
  // LIFECYCLE
  // ============================================================================

  async init(): Promise<void> {
    if (this.initialized) return;

    logger.sync.info('Initializing SnapshotHistoryEngine', {
      engineId: this.engineId,
      config: this.config,
    });

    // Ensure we have metadata
    const meta = await this.getMeta();
    if (!meta) {
      await this.setMeta({
        engineId: this.engineId,
        versionCount: 0,
        createdAt: Date.now(),
      });
    }

    this.initialized = true;
  }

  destroy(): void {
    this.callbacks.onCreated.clear();
    this.callbacks.onDeleted.clear();
    this.initialized = false;
    logger.sync.info('Destroyed SnapshotHistoryEngine', { engineId: this.engineId });
  }

  // ============================================================================
  // VERSION MANAGEMENT
  // ============================================================================

  async createSnapshot(data: T, meta: SnapshotMetadata, parentId?: string): Promise<Snapshot<T>> {
    await this.ensureInit();

    const snapshot: Snapshot<T> = {
      id: generateId(),
      data: this.clone(data),
      meta: { ...meta },
      createdAt: Date.now(),
      checksum: await this.computeChecksum(data),
      parentId,
    };

    // Store the snapshot
    await this.store.set(snapshot.id, snapshot);

    // Update latest pointer
    await this.store.set(LATEST_KEY, snapshot);

    // Update metadata
    await this.incrementVersionCount();

    // Auto-prune if enabled
    if (this.config.autoPrune) {
      await this.autoPrune();
    }

    // Notify listeners
    this.callbacks.onCreated.forEach((cb) => cb(snapshot));

    logger.sync.debug('Created snapshot', {
      engineId: this.engineId,
      snapshotId: snapshot.id,
      parentId,
      changeType: meta.changeType,
    });

    return snapshot;
  }

  async getSnapshot(id: string): Promise<Snapshot<T> | undefined> {
    await this.ensureInit();

    if (id === LATEST_KEY) {
      return this.getLatestSnapshot();
    }

    const snapshot = await this.store.get(id);
    return snapshot ? this.cloneSnapshot(snapshot) : undefined;
  }

  async getLatestSnapshot(): Promise<Snapshot<T> | undefined> {
    await this.ensureInit();

    const latest = await this.store.get(LATEST_KEY);
    return latest ? this.cloneSnapshot(latest) : undefined;
  }

  async listSnapshots(options: ListSnapshotsOptions = {}): Promise<Snapshot<T>[]> {
    await this.ensureInit();

    const allEntries = await this.store.entries();

    // Filter out metadata keys
    let snapshots = allEntries
      .filter(([key]) => !key.startsWith('__'))
      .map(([, snapshot]) => this.cloneSnapshot(snapshot));

    // Apply filters
    if (options.changeType) {
      snapshots = snapshots.filter((s) => s.meta.changeType === options.changeType);
    }

    if (options.tags && options.tags.length > 0) {
      snapshots = snapshots.filter((s) => options.tags!.every((tag) => s.meta.tags?.includes(tag)));
    }

    if (options.after) {
      snapshots = snapshots.filter((s) => s.createdAt >= options.after!);
    }

    if (options.before) {
      snapshots = snapshots.filter((s) => s.createdAt <= options.before!);
    }

    // Sort
    const order = options.order ?? 'newest';
    snapshots.sort((a, b) => {
      return order === 'newest' ? b.createdAt - a.createdAt : a.createdAt - b.createdAt;
    });

    // Apply pagination
    const offset = options.offset ?? 0;
    const limit = options.limit ?? snapshots.length;

    return snapshots.slice(offset, offset + limit);
  }

  async deleteSnapshot(id: string): Promise<boolean> {
    await this.ensureInit();

    if (id.startsWith('__')) {
      throw new Error(`Cannot delete internal key: ${id}`);
    }

    const exists = await this.store.has(id);
    if (!exists) return false;

    // Check if this is the latest snapshot
    const latest = await this.getLatestSnapshot();
    const isLatest = latest?.id === id;

    // Delete the snapshot
    await this.store.delete(id);

    // If we deleted the latest, update the pointer to the new latest
    if (isLatest) {
      const remaining = await this.listSnapshots({ limit: 1, order: 'newest' });
      if (remaining.length > 0) {
        await this.store.set(LATEST_KEY, remaining[0]);
      } else {
        await this.store.delete(LATEST_KEY);
      }
    }

    // Update metadata
    await this.decrementVersionCount();

    // Notify listeners
    this.callbacks.onDeleted.forEach((cb) => cb(id));

    logger.sync.debug('Deleted snapshot', { engineId: this.engineId, snapshotId: id });

    return true;
  }

  // ============================================================================
  // DIFF CAPABILITY
  // ============================================================================

  async compareSnapshots(fromId: string, toId: string): Promise<SnapshotDiff> {
    await this.ensureInit();

    const fromSnapshot = await this.getSnapshot(fromId);
    const toSnapshot = await this.getSnapshot(toId);

    if (!fromSnapshot) {
      throw new Error(`Source snapshot not found: ${fromId}`);
    }
    if (!toSnapshot) {
      throw new Error(`Target snapshot not found: ${toId}`);
    }

    const changes = this.computeDiff(fromSnapshot.data, toSnapshot.data);
    const stats = this.computeStats(changes);
    const summary = this.generateSummary(changes, stats, fromSnapshot, toSnapshot);

    return {
      fromId,
      toId,
      changes,
      stats,
      summary,
    };
  }

  async compareToLatest(snapshotId: string): Promise<SnapshotDiff> {
    const latest = await this.getLatestSnapshot();
    if (!latest) {
      throw new Error('No latest snapshot available');
    }
    return this.compareSnapshots(snapshotId, latest.id);
  }

  // ============================================================================
  // RESTORE CAPABILITY
  // ============================================================================

  async restoreSnapshot(id: string): Promise<T> {
    await this.ensureInit();

    const snapshot = await this.getSnapshot(id);
    if (!snapshot) {
      throw new Error(`Snapshot not found: ${id}`);
    }

    logger.sync.info('Restoring snapshot', {
      engineId: this.engineId,
      snapshotId: id,
      createdAt: snapshot.createdAt,
    });

    return this.clone(snapshot.data);
  }

  async restoreAndCreate(id: string, restoreMeta: SnapshotMetadata): Promise<T> {
    await this.ensureInit();

    const snapshot = await this.getSnapshot(id);
    if (!snapshot) {
      throw new Error(`Snapshot not found: ${id}`);
    }

    const data = this.clone(snapshot.data);

    // Create a new snapshot marking this as a restore
    await this.createSnapshot(data, {
      ...restoreMeta,
      changeType: 'restore',
      tags: [...(restoreMeta.tags ?? []), 'restore-point'],
    });

    logger.sync.info('Restored and created new snapshot', {
      engineId: this.engineId,
      fromSnapshotId: id,
      changeType: restoreMeta.changeType,
    });

    return data;
  }

  // ============================================================================
  // PRUNING
  // ============================================================================

  async pruneOldest(count: number, excludeTags?: string[]): Promise<number> {
    await this.ensureInit();

    const protectedTags = new Set([...(this.config.protectedTags ?? []), ...(excludeTags ?? [])]);

    // Get all snapshots sorted oldest first
    const allSnapshots = await this.listSnapshots({ order: 'oldest' });

    let pruned = 0;
    for (const snapshot of allSnapshots) {
      if (pruned >= count) break;

      // Check for protected tags
      const hasProtectedTag = snapshot.meta.tags?.some((tag) => protectedTags.has(tag));
      if (hasProtectedTag) continue;

      // Don't prune the latest snapshot
      const latest = await this.getLatestSnapshot();
      if (snapshot.id === latest?.id) continue;

      await this.deleteSnapshot(snapshot.id);
      pruned++;
    }

    logger.sync.info('Pruned oldest snapshots', {
      engineId: this.engineId,
      requested: count,
      pruned,
    });

    return pruned;
  }

  async pruneBefore(timestamp: number, excludeTags?: string[]): Promise<number> {
    await this.ensureInit();

    const oldSnapshots = await this.listSnapshots({ before: timestamp });

    const protectedTags = new Set([...(this.config.protectedTags ?? []), ...(excludeTags ?? [])]);
    const latest = await this.getLatestSnapshot();

    let pruned = 0;
    for (const snapshot of oldSnapshots) {
      const hasProtectedTag = snapshot.meta.tags?.some((tag) => protectedTags.has(tag));
      if (hasProtectedTag) continue;
      if (snapshot.id === latest?.id) continue;

      await this.deleteSnapshot(snapshot.id);
      pruned++;
    }

    return pruned;
  }

  async autoPrune(): Promise<number> {
    await this.ensureInit();

    const meta = await this.getMeta();
    if (!meta || meta.versionCount <= this.config.maxVersions) {
      return 0;
    }

    const toPrune = meta.versionCount - this.config.maxVersions;
    return this.pruneOldest(toPrune);
  }

  // ============================================================================
  // METADATA MANAGEMENT
  // ============================================================================

  async setSnapshotName(id: string, name: string): Promise<void> {
    await this.ensureInit();

    const snapshot = await this.store.get(id);
    if (!snapshot) {
      throw new Error(`Snapshot not found: ${id}`);
    }

    snapshot.meta.name = name;
    await this.store.set(id, snapshot);

    // Update latest pointer if needed
    const latest = await this.store.get(LATEST_KEY);
    if (latest?.id === id) {
      await this.store.set(LATEST_KEY, snapshot);
    }
  }

  async setSnapshotTags(id: string, tags: string[]): Promise<void> {
    await this.ensureInit();

    const snapshot = await this.store.get(id);
    if (!snapshot) {
      throw new Error(`Snapshot not found: ${id}`);
    }

    snapshot.meta.tags = [...tags];
    await this.store.set(id, snapshot);

    // Update latest pointer if needed
    const latest = await this.store.get(LATEST_KEY);
    if (latest?.id === id) {
      await this.store.set(LATEST_KEY, snapshot);
    }
  }

  // ============================================================================
  // EVENTS
  // ============================================================================

  onSnapshotCreated(callback: (snapshot: Snapshot<T>) => void): () => void {
    this.callbacks.onCreated.add(callback);
    return () => this.callbacks.onCreated.delete(callback);
  }

  onSnapshotDeleted(callback: (id: string) => void): () => void {
    this.callbacks.onDeleted.add(callback);
    return () => this.callbacks.onDeleted.delete(callback);
  }

  // ============================================================================
  // PRIVATE HELPERS
  // ============================================================================

  private async ensureInit(): Promise<void> {
    if (!this.initialized) {
      await this.init();
    }
  }

  private clone<T>(data: T): T {
    return JSON.parse(JSON.stringify(data));
  }

  private cloneSnapshot(snapshot: Snapshot<T>): Snapshot<T> {
    return {
      ...snapshot,
      data: this.clone(snapshot.data),
      meta: { ...snapshot.meta },
    };
  }

  private async computeChecksum(data: T): Promise<string> {
    const json = JSON.stringify(data);
    const encoder = new TextEncoder();
    const buffer = encoder.encode(json);
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  private async getMeta(): Promise<
    { engineId: string; versionCount: number; createdAt: number } | undefined
  > {
    return this.store.get(META_KEY) as Promise<
      { engineId: string; versionCount: number; createdAt: number } | undefined
    >;
  }

  private async setMeta(meta: {
    engineId: string;
    versionCount: number;
    createdAt: number;
  }): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await this.store.set(META_KEY, meta as any);
  }

  private async incrementVersionCount(): Promise<void> {
    const meta = await this.getMeta();
    if (meta) {
      meta.versionCount++;
      await this.setMeta(meta);
    }
  }

  private async decrementVersionCount(): Promise<void> {
    const meta = await this.getMeta();
    if (meta) {
      meta.versionCount = Math.max(0, meta.versionCount - 1);
      await this.setMeta(meta);
    }
  }

  // ============================================================================
  // DIFF COMPUTATION
  // ============================================================================

  private computeDiff(oldData: unknown, newData: unknown, path = ''): FieldChange[] {
    const changes: FieldChange[] = [];

    // Handle primitives
    if (typeof oldData !== 'object' || typeof newData !== 'object') {
      if (oldData !== newData) {
        changes.push({
          path,
          type: 'modified',
          oldValue: oldData,
          newValue: newData,
        });
      }
      return changes;
    }

    // Handle null
    if (oldData === null || newData === null) {
      if (oldData !== newData) {
        changes.push({
          path,
          type: oldData === null ? 'added' : 'removed',
          oldValue: oldData,
          newValue: newData,
        });
      }
      return changes;
    }

    // Handle arrays
    if (Array.isArray(oldData) || Array.isArray(newData)) {
      if (!Array.isArray(oldData) || !Array.isArray(newData)) {
        changes.push({
          path,
          type: 'modified',
          oldValue: oldData,
          newValue: newData,
        });
        return changes;
      }

      // Compare array items
      const maxLen = Math.max(oldData.length, newData.length);
      for (let i = 0; i < maxLen; i++) {
        const itemPath = path ? `${path}[${i}]` : `[${i}]`;
        if (i >= oldData.length) {
          changes.push({ path: itemPath, type: 'added', newValue: newData[i] });
        } else if (i >= newData.length) {
          changes.push({ path: itemPath, type: 'removed', oldValue: oldData[i] });
        } else {
          changes.push(...this.computeDiff(oldData[i], newData[i], itemPath));
        }
      }
      return changes;
    }

    // Handle objects
    const oldObj = oldData as Record<string, unknown>;
    const newObj = newData as Record<string, unknown>;
    const allKeys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);

    for (const key of allKeys) {
      const fieldPath = path ? `${path}.${key}` : key;
      if (!(key in oldObj)) {
        changes.push({ path: fieldPath, type: 'added', newValue: newObj[key] });
      } else if (!(key in newObj)) {
        changes.push({ path: fieldPath, type: 'removed', oldValue: oldObj[key] });
      } else {
        changes.push(...this.computeDiff(oldObj[key], newObj[key], fieldPath));
      }
    }

    return changes;
  }

  private computeStats(changes: FieldChange[]): DiffStats {
    return {
      totalChanges: changes.length,
      additions: changes.filter((c) => c.type === 'added').length,
      removals: changes.filter((c) => c.type === 'removed').length,
      modifications: changes.filter((c) => c.type === 'modified').length,
    };
  }

  private generateSummary(
    changes: FieldChange[],
    stats: DiffStats,
    from: Snapshot<T>,
    to: Snapshot<T>
  ): string {
    const parts: string[] = [];

    if (stats.additions > 0)
      parts.push(`${stats.additions} addition${stats.additions === 1 ? '' : 's'}`);
    if (stats.removals > 0)
      parts.push(`${stats.removals} removal${stats.removals === 1 ? '' : 's'}`);
    if (stats.modifications > 0)
      parts.push(`${stats.modifications} modification${stats.modifications === 1 ? '' : 's'}`);

    const dateStr = new Date(to.createdAt).toLocaleDateString();
    const base = `Version from ${dateStr}`;

    if (to.meta.name) {
      return `${base}: "${to.meta.name}" - ${parts.join(', ')}`;
    }

    return `${base} - ${parts.join(', ')}`;
  }
}

// ============================================================================
// FACTORY
// ============================================================================

export async function createSnapshotHistoryEngine<T>(
  engineId: string,
  store: IdbStore<Snapshot<T>>,
  config: SnapshotHistoryConfig
): Promise<SnapshotHistoryEngine<T>> {
  const engine = new SnapshotHistoryEngine<T>(engineId, store, config);
  await engine.init();
  return engine;
}
