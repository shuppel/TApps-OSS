/**
 * Resume Repository - TACoSync Platform
 *
 * Version control for resumes. Powered by SnapshotHistoryEngine.
 * Provides full version history, diff comparison, and restore capability.
 *
 * @module components/tenure/prepare/repository
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, batch } from 'solid-js';
import type { WizardState } from '../../../../schemas/tenure/prepare.schema';
import { logger } from '@shared/auth'
import { unwrap } from 'solid-js/store';
import {
  resumeVersionStore,
  repositoryMetaStore,
  initIdb,
  type IdbStore,
} from '@shared/sync';
import {
  SnapshotHistoryEngine,
  createSnapshotHistoryEngine,
  type Snapshot,
  type SnapshotMetadata,
  type SnapshotDiff,
  type SnapshotHistoryConfig,
} from '@shared/sync';
import type { MasterResume, ResumeVariant } from '../../../../schemas/tenure/prepare.schema';

// ============================================================================
// CONSTANTS
// ============================================================================

const REPOSITORY_ENGINE_ID = 'tenure-resume-repository';
const DEFAULT_MAX_VERSIONS = 50;
const PROTECTED_TAGS = ['protected', 'pinned', 'mutation-base'];

// ============================================================================
// TYPES
// ============================================================================

/**
 * Resume bundle stored in each version snapshot.
 * Captures the complete prepare state at a point in time.
 */
export interface ResumeBundle {
  masterResume: MasterResume | null;
  variants: ResumeVariant[];
  currentVariantId: string | null;
  wizardState?: WizardState;
  exportedAt: string; // ISO timestamp
  version?: number; // Bundle version for migrations
}

/**
 * Extended metadata for resume versions.
 */
export interface ResumeVersionMetadata extends SnapshotMetadata {
  /** Number of variants in this version */
  variantCount: number;
  /** Master resume has raw text */
  hasRawText: boolean;
  /** Experience count */
  experienceCount: number;
  /** Whether this was an AI mutation */
  isMutation?: boolean;
  /** Mutation ID if from AI tailoring */
  mutationId?: string;
}

/**
 * Resume version with UI-friendly properties.
 */
export interface ResumeVersion {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  changeType: SnapshotMetadata['changeType'];
  tags: string[];
  variantCount: number;
  experienceCount: number;
  isMutation: boolean;
  mutationId?: string;
  checksum: string;
}

/**
 * Repository configuration.
 */
export interface RepositoryConfig {
  maxVersions: number;
  autoPrune: boolean;
}

/**
 * Repository statistics.
 */
export interface RepositoryStats {
  totalVersions: number;
  maxVersions: number;
  oldestVersionAt?: number;
  newestVersionAt?: number;
  autoPruneEnabled: boolean;
  lastPrunedAt?: number;
}

// ============================================================================
// ENGINE SINGLETON
// ============================================================================

let engineInstance: SnapshotHistoryEngine<ResumeBundle> | null = null;
let engineInitPromise: Promise<SnapshotHistoryEngine<ResumeBundle>> | null = null;

/**
 * Get or create the resume repository engine.
 * Singleton pattern - all calls share the same engine instance.
 */
export async function getRepositoryEngine(): Promise<SnapshotHistoryEngine<ResumeBundle>> {
  if (engineInstance) {
    return engineInstance;
  }

  if (engineInitPromise) {
    return engineInitPromise;
  }

  engineInitPromise = initEngine();

  try {
    engineInstance = await engineInitPromise;
    return engineInstance;
  } catch (error) {
    engineInitPromise = null;
    throw error;
  }
}

async function initEngine(): Promise<SnapshotHistoryEngine<ResumeBundle>> {
  // Ensure IndexedDB is initialized first (creates object stores)
  await initIdb();

  const config: SnapshotHistoryConfig = {
    maxVersions: DEFAULT_MAX_VERSIONS,
    autoPrune: true,
    protectedTags: PROTECTED_TAGS,
    compression: 'none',
  };

  const engine = await createSnapshotHistoryEngine<ResumeBundle>(
    REPOSITORY_ENGINE_ID,
    resumeVersionStore as unknown as IdbStore<Snapshot<ResumeBundle>>,
    config
  );

  // Initialize metadata if not exists
  const existingMeta = await repositoryMetaStore.get('config');
  if (!existingMeta) {
    await repositoryMetaStore.set('config', {
      engineId: REPOSITORY_ENGINE_ID,
      maxVersions: DEFAULT_MAX_VERSIONS,
      autoPruneEnabled: true,
      versionCount: 0,
    });
  }

  logger.sync.info('Resume repository engine initialized');
  return engine;
}

/**
 * Destroy the engine (for cleanup/testing).
 */
export function destroyRepositoryEngine(): void {
  if (engineInstance) {
    engineInstance.destroy();
    engineInstance = null;
    engineInitPromise = null;
  }
}

// ============================================================================
// REPOSITORY API
// ============================================================================

/**
 * Create a new version from current prepare state.
 */
export async function createVersion(
  bundle: ResumeBundle,
  metadata: Omit<ResumeVersionMetadata, 'variantCount' | 'hasRawText' | 'experienceCount'>
): Promise<ResumeVersion> {
  const engine = await getRepositoryEngine();

  // Compute derived metadata
  const variantCount = bundle.variants?.length ?? 0;
  const hasRawText = !!bundle.masterResume?.rawText && bundle.masterResume.rawText.length > 0;
  const experienceCount = bundle.masterResume?.parsedSections?.experience?.length ?? 0;

  const fullMetadata: SnapshotMetadata & ResumeVersionMetadata = {
    ...metadata,
    variantCount,
    hasRawText,
    experienceCount,
  };

  // Strip SolidJS proxy wrappers before handing to the engine.
  // IndexedDB's structured-clone algorithm cannot serialize Proxy objects.
  const plainBundle: ResumeBundle = {
    masterResume: bundle.masterResume ? unwrap(bundle.masterResume) : null,
    variants: unwrap(bundle.variants),
    currentVariantId: bundle.currentVariantId,
    wizardState: bundle.wizardState ? unwrap(bundle.wizardState) : undefined,
    exportedAt: bundle.exportedAt,
  };

  const snapshot = await engine.createSnapshot(plainBundle, fullMetadata);

  return snapshotToVersion(snapshot as Snapshot<ResumeBundle> & { meta: ResumeVersionMetadata });
}

/**
 * Get a specific version by ID.
 */
export async function getVersion(id: string): Promise<ResumeVersion | undefined> {
  const engine = await getRepositoryEngine();
  const snapshot = await engine.getSnapshot(id);

  if (!snapshot) return undefined;

  return snapshotToVersion(snapshot as Snapshot<ResumeBundle> & { meta: ResumeVersionMetadata });
}

/**
 * Get the full bundle for a version.
 */
export async function getVersionBundle(id: string): Promise<ResumeBundle | undefined> {
  const engine = await getRepositoryEngine();
  const snapshot = await engine.getSnapshot(id);

  return snapshot?.data;
}

/**
 * List all versions, most recent first.
 */
export async function listVersions(options?: {
  limit?: number;
  offset?: number;
  changeType?: SnapshotMetadata['changeType'];
}): Promise<ResumeVersion[]> {
  const engine = await getRepositoryEngine();
  const snapshots = await engine.listSnapshots({
    limit: options?.limit,
    offset: options?.offset,
    changeType: options?.changeType,
    order: 'newest',
  });

  return snapshots.map((s) =>
    snapshotToVersion(s as Snapshot<ResumeBundle> & { meta: ResumeVersionMetadata })
  );
}

/**
 * Compare two versions and get diff details.
 */
export async function compareVersions(fromId: string, toId: string): Promise<SnapshotDiff> {
  const engine = await getRepositoryEngine();
  return engine.compareSnapshots(fromId, toId);
}

/**
 * Compare a version to the latest.
 */
export async function compareToLatest(versionId: string): Promise<SnapshotDiff> {
  const engine = await getRepositoryEngine();
  return engine.compareToLatest(versionId);
}

/**
 * Restore a version (returns bundle, caller must apply to prepare store).
 */
export async function restoreVersion(id: string): Promise<ResumeBundle> {
  const engine = await getRepositoryEngine();

  const bundle = await engine.restoreSnapshot(id);

  logger.sync.info('Version restored', { versionId: id });

  return bundle;
}

/**
 * Restore and create a new version (recommended for user-initiated restores).
 */
export async function restoreAndCreateVersion(
  id: string,
  restoreReason?: string
): Promise<{ bundle: ResumeBundle; newVersion: ResumeVersion }> {
  const engine = await getRepositoryEngine();

  const bundle = await engine.restoreSnapshot(id);
  const newSnapshot = await engine.createSnapshot(bundle, {
    name: restoreReason || `Restored from ${id.slice(0, 8)}`,
    description: `Restored from version created ${new Date(bundle.exportedAt).toLocaleDateString()}`,
    changeType: 'restore',
    tags: ['restore-point'],
  });

  return {
    bundle,
    newVersion: snapshotToVersion(
      newSnapshot as Snapshot<ResumeBundle> & { meta: ResumeVersionMetadata }
    ),
  };
}

/**
 * Delete a version.
 */
export async function deleteVersion(id: string): Promise<boolean> {
  const engine = await getRepositoryEngine();
  return engine.deleteSnapshot(id);
}

/**
 * Rename a version.
 */
export async function renameVersion(id: string, name: string): Promise<void> {
  const engine = await getRepositoryEngine();
  await engine.setSnapshotName(id, name);
}

/**
 * Tag a version.
 */
export async function tagVersion(id: string, tags: string[]): Promise<void> {
  const engine = await getRepositoryEngine();
  await engine.setSnapshotTags(id, tags);
}

/**
 * Get repository statistics.
 */
export async function getRepositoryStats(): Promise<RepositoryStats> {
  const engine = await getRepositoryEngine();
  const versions = await engine.listSnapshots({ order: 'newest' });

  const meta = await repositoryMetaStore.get('config');

  return {
    totalVersions: versions.length,
    maxVersions: meta?.maxVersions ?? DEFAULT_MAX_VERSIONS,
    oldestVersionAt: versions[versions.length - 1]?.createdAt,
    newestVersionAt: versions[0]?.createdAt,
    autoPruneEnabled: meta?.autoPruneEnabled ?? true,
    lastPrunedAt: meta?.lastPrunedAt,
  };
}

/**
 * Update repository configuration.
 */
export async function updateConfig(config: Partial<RepositoryConfig>): Promise<void> {
  const meta = await repositoryMetaStore.get('config');
  if (meta) {
    await repositoryMetaStore.set('config', {
      ...meta,
      maxVersions: config.maxVersions ?? meta.maxVersions,
      autoPruneEnabled: config.autoPrune ?? meta.autoPruneEnabled,
    });
  }

  // Update engine config if engine exists
  if (engineInstance) {
    // Engine config is immutable, but we can trigger a manual prune
    if (config.autoPrune || config.maxVersions) {
      await engineInstance.autoPrune();
    }
  }
}

/**
 * Manually prune old versions.
 */
export async function pruneVersions(count: number): Promise<number> {
  const engine = await getRepositoryEngine();
  return engine.pruneOldest(count, PROTECTED_TAGS);
}

/**
 * Get the latest version.
 */
export async function getLatestVersion(): Promise<ResumeVersion | undefined> {
  const engine = await getRepositoryEngine();
  const snapshot = await engine.getLatestSnapshot();

  if (!snapshot) return undefined;

  return snapshotToVersion(snapshot as Snapshot<ResumeBundle> & { meta: ResumeVersionMetadata });
}

// ============================================================================
// REACTIVE STATE
// ============================================================================

/**
 * Create reactive signals for the repository.
 * Use in SolidJS components for real-time version list updates.
 */
export function createRepositorySignals() {
  const [versions, setVersions] = createSignal<ResumeVersion[]>([]);
  const [stats, setStats] = createSignal<RepositoryStats | null>(null);
  const [isLoading, setIsLoading] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  // Load versions
  const loadVersions = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const [versionList, repoStats] = await Promise.all([listVersions(), getRepositoryStats()]);

      batch(() => {
        setVersions(versionList);
        setStats(repoStats);
        setIsLoading(false);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load versions');
      setIsLoading(false);
    }
  };

  // Refresh on mount and after operations
  const refresh = () => loadVersions();

  return {
    versions,
    stats,
    isLoading,
    error,
    loadVersions,
    refresh,
  };
}

// ============================================================================
// AUTO-SNAPSHOT INTEGRATION
// ============================================================================

/**
 * Create an auto-snapshot on significant changes.
 * Call this from prepare store effects.
 */
export async function maybeAutoSnapshot(
  bundle: ResumeBundle,
  changeType: 'manual' | 'mutation',
  description?: string
): Promise<ResumeVersion | null> {
  // Only snapshot if we have a master resume
  if (!bundle.masterResume) {
    return null;
  }

  // Unwrap SolidJS proxies before the bundle reaches IDB.
  const plainBundle: ResumeBundle = {
    masterResume: bundle.masterResume ? unwrap(bundle.masterResume) : null,
    variants: unwrap(bundle.variants),
    currentVariantId: bundle.currentVariantId,
    wizardState: bundle.wizardState ? unwrap(bundle.wizardState) : undefined,
    exportedAt: bundle.exportedAt,
  };

  // v1.2.0: Auto-snapshot on every manual/mutation change.
  // TODO: Add deduplication by comparing current bundle data against
  // the latest snapshot before creating a new one. For now, we always
  // snapshot to ensure no edits are lost.

  // Create snapshot
  const version = await createVersion(plainBundle, {
    name: changeType === 'mutation' ? 'AI Mutation' : 'Manual Edit',
    description: description || `Auto-snapshot on ${changeType} change`,
    changeType,
  });

  logger.sync.debug('Auto-snapshot created', { versionId: version.id, changeType });

  return version;
}

// ============================================================================
// HELPERS
// ============================================================================

function snapshotToVersion(
  snapshot: Snapshot<ResumeBundle> & { meta: ResumeVersionMetadata }
): ResumeVersion {
  return {
    id: snapshot.id,
    name: snapshot.meta.name || `Version ${snapshot.id.slice(0, 8)}`,
    description: snapshot.meta.description || '',
    createdAt: snapshot.createdAt,
    changeType: snapshot.meta.changeType,
    tags: snapshot.meta.tags ?? [],
    variantCount: snapshot.meta.variantCount ?? 0,
    experienceCount: snapshot.meta.experienceCount ?? 0,
    isMutation: snapshot.meta.isMutation ?? snapshot.meta.changeType === 'mutation',
    mutationId: snapshot.meta.mutationId,
    checksum: snapshot.checksum,
  };
}

// ============================================================================
// FEATURE GATING
// ============================================================================

/**
 * Check if Resume Repository is available.
 * Requires IndexedDB support and tenure_extras subscription.
 *
 * Awaits `initIdb()` via the auto-init in `createStore()` to guarantee
 * the repository object store exists before probing. Previously this
 * function could throw `NotFoundError` when called as the first IDB
 * operation in a fresh session. See: IDB_MIGRATION_PLAN_v1.2.0.md §WI-2.1
 */
export async function isRepositoryAvailable(): Promise<boolean> {
  // Check IndexedDB availability
  if (typeof window === 'undefined' || !window.indexedDB) {
    return false;
  }

  try {
    // Explicit init for defense-in-depth. createStore's auto-init also
    // awaits this, but doing it here makes the intent obvious at the
    // availability-check callsite.
    await initIdb();

    // Use the actual repository meta store for testing
    await repositoryMetaStore.set('__availability_test__', {
      engineId: 'test',
      versionCount: 0,
      maxVersions: 10,
      autoPruneEnabled: false,
    });
    await repositoryMetaStore.delete('__availability_test__');
  } catch {
    return false;
  }

  return true;
}
