/**
 * Sync Protocol — v2 API client methods
 *
 * Extracted from TacoSyncEngine to keep the engine class focused on
 * orchestration while the protocol functions handle server communication.
 *
 * These functions receive the engine instance as their first parameter
 * to access document state and methods without creating circular dependencies.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { authFetch } from './auth-shim';
import { logger } from './logger';
import type { SyncError } from './types';
import { mapHttpError } from './sync-errors';
import { getPath, setPath, getWasmSyncModule, loadSyncSnapshot } from './sync-storage';
import type { TacoSyncEngine } from './sync-engine';

const log = logger.create('SyncProtocol');

// v2 API endpoints
const V2_API = {
  meta: '/api/sync/v2/meta',
  pull: '/api/sync/v2/pull',
  push: '/api/sync/v2/push',
  resolve: '/api/sync/v2/resolve',
} as const;

/** Internal conflict interface used by the engine */
interface EngineSyncConflict {
  path: string;
  localVersion: number;
  serverVersion: number;
  recommendedStrategy: string;
  autoResolvable: boolean;
}

export interface MetaResult {
  serverVersion: number;
  outdated: Array<{ path: string; version: number }>;
  missing: Array<{ path: string; version: number }>;
  conflicts: Array<EngineSyncConflict>;
}

export async function callMeta(
  engine: TacoSyncEngine,
  options?: { deviceId?: string; userId?: string; header?: { version: number } }
): Promise<MetaResult | null> {
  const deviceId = options?.deviceId ?? engine.getDeviceId?.() ?? '';
  const version = options?.header?.version ?? 0;

  // Build client unit list from current document
  const units = engine.collectUnitMeta?.() ?? [];

  const body = {
    deviceId,
    clientVersion: version,
    units: units.map((u) => ({ path: u.path, version: u.version, checksum: u.checksum })),
  };

  const response = await authFetch(V2_API.meta, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({ error: 'Unknown error' }));
    const error = mapHttpError(response.status, `Meta failed: ${response.status}`, body);
    throw error;
  }

  const result = (await response.json()) as {
    status: string;
    data?: {
      serverVersion: number;
      outdated: Array<{ path: string; version: number; checksum: string }>;
      missing: Array<{ path: string; version: number; checksum: string }>;
      conflicts: Array<EngineSyncConflict>;
    };
    error?: { message: string };
  };

  if (result.status === 'error') {
    throw new Error(`Meta error: ${result.error?.message ?? 'Unknown'}`);
  }

  if (!result.data) return null;

  return {
    outdated: result.data.outdated,
    missing: result.data.missing,
    conflicts: result.data.conflicts,
    serverVersion: result.data.serverVersion,
  };
}

export async function callPull(
  engine: TacoSyncEngine,
  paths: Array<{ path: string; version: number }>,
  options?: { deviceId?: string; userId?: string; header?: { version: number } }
): Promise<void> {
  const deviceId = options?.deviceId ?? engine.getDeviceId?.() ?? '';
  const version = options?.header?.version ?? 0;

  const units = paths.map((u) => ({
    path: u.path,
    expectedVersion: u.version,
  }));

  const body = {
    deviceId,
    clientVersion: version,
    units,
  };

  const response = await authFetch(V2_API.pull, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Pull failed: ${response.status}`);
  }

  const result = (await response.json()) as {
    status: string;
    data?: {
      serverVersion: number;
      units: Array<{
        path: string;
        version: number;
        checksum: string;
        data: { type: string; json?: unknown };
        modifiedAt: number;
      }>;
      failed: Array<{ path: string; code: string; message: string }>;
    };
  };

  if (result.status === 'error' || !result.data) {
    throw new Error('Pull response error');
  }

  // Apply pulled units
  engine.setPulling?.(true);
  try {
    const domains = engine.getDocumentDomains?.() ?? {};
    const changeListeners = engine.getChangeListeners?.() ?? new Set();
    const pendingPaths = engine.getPendingPaths?.() ?? new Set<string>();

    for (const unit of result.data.units) {
      // CRITICAL: Skip applying server data to paths that have pending local changes.
      // If we overwrite pending changes, they'll be lost before the push happens.
      // The pending push will send our local version; next sync will resolve any conflict.
      if (pendingPaths.has(unit.path)) {
        log.info('Skipping pull for path with pending local changes:', unit.path);
        continue;
      }

      if (unit.data?.type === 'tombstone') {
        // Server has soft-deleted this unit. Remove locally.
        const oldValue = getPath(domains, unit.path);
        if (oldValue !== undefined) {
          const parts = unit.path.split('.');
          let current: Record<string, unknown> = domains;
          for (let i = 0; i < parts.length - 1; i++) {
            current = current[parts[i]] as Record<string, unknown>;
            if (!current) break;
          }
          if (current) {
            delete current[parts[parts.length - 1]];
          }

          // Notify listeners
          for (const listener of changeListeners) {
            try {
              listener(unit.path, undefined, oldValue);
            } catch (e) {
              log.warn('Change listener error during pull:', e);
            }
          }
        }
      } else if (unit.data?.type === 'inline') {
        const oldValue = getPath(domains, unit.path);
        setPath(domains, unit.path, unit.data.json);

        // Notify listeners
        for (const listener of changeListeners) {
          try {
            listener(unit.path, unit.data.json, oldValue);
          } catch (e) {
            log.warn('Change listener error during pull:', e);
          }
        }
      }
    }

    // Update document version to match server
    engine.updateDocumentVersion?.(result.data.serverVersion);
    await engine.persist?.();

    // Remove pulled paths from pending (they're now up to date)
    for (const unit of result.data.units) {
      engine.removePendingPath?.(unit.path);
    }
  } finally {
    engine.setPulling?.(false);
  }

  if (result.data.failed.length > 0) {
    log.warn('Some units failed to pull:', result.data.failed);
  }
}

export async function callPush(
  engine: TacoSyncEngine,
  options?: {
    deviceId?: string;
    userId?: string;
    header?: { version: number };
    pendingPaths?: Set<string>;
    documentDomains?: Record<string, unknown>;
    changeListeners?: Set<(path: string, value: unknown, oldValue: unknown) => void>;
  }
): Promise<void> {
  const deviceId = options?.deviceId ?? engine.getDeviceId?.() ?? '';
  const version = options?.header?.version ?? 0;
  const pendingPaths = options?.pendingPaths ?? engine.getPendingPaths?.() ?? new Set<string>();
  const domains = options?.documentDomains ?? engine.getDocumentDomains?.() ?? {};

  // Build unit list from pending paths
  const units: Array<{
    path: string;
    baseVersion: number;
    newVersion: number;
    checksum: string;
    data: { type: 'inline'; json: unknown };
    size: number;
  }> = [];

  const changeSummary = {
    added: [] as string[],
    modified: [] as string[],
    removed: [] as string[],
  };

  for (const path of pendingPaths) {
    const value = getPath(domains, path);
    const json = JSON.stringify(value);
    const checksum = (await engine.computeChecksum?.(value)) ?? '';

    units.push({
      path,
      baseVersion: version,
      newVersion: version + 1,
      checksum,
      data: { type: 'inline', json: value },
      size: json.length,
    });

    if (value === undefined) {
      changeSummary.removed.push(path);
    } else {
      changeSummary.modified.push(path);
    }
  }

  if (units.length === 0) return;

  const body = {
    deviceId,
    baseVersion: version,
    newVersion: version + 1,
    checksum: (await engine.computeChecksum?.(domains)) ?? '',
    compressedSize: JSON.stringify(domains).length,
    units,
    changeSummary,
  };

  const response = await authFetch(V2_API.push, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Push failed: ${response.status}`);
  }

  const result = (await response.json()) as {
    status: string;
    data?: {
      success: boolean;
      serverVersion: number;
      checksum: string;
      accepted: Array<{ path: string; version: number }>;
      conflicts: Array<EngineSyncConflict>;
    };
  };

  if (result.status === 'error' || !result.data) {
    throw new Error('Push response error');
  }

  if (result.data.success) {
    // Clear pending paths that were accepted
    for (const accepted of result.data.accepted) {
      engine.removePendingPath?.(accepted.path);
    }
    engine.refreshPendingState?.();
    engine.updateDocumentVersion?.(result.data.serverVersion);
    engine.updateDocumentChecksum?.(result.data.checksum);
    await engine.persist?.();
  }

  // Handle push conflicts
  if (result.data.conflicts.length > 0) {
    for (const conflict of result.data.conflicts) {
      engine.addConflict?.(conflict);
    }
    engine.setConflictState?.();
  }
}

/**
 * Resolve a conflict using the specified strategy.
 */
export async function resolveConflict(
  engine: TacoSyncEngine,
  path: string,
  strategy: 'local' | 'remote' | 'merge',
  mergedData?: unknown,
  options?: {
    deviceId?: string;
    userId?: string;
    documentDomains?: Record<string, unknown>;
    changeListeners?: Set<(path: string, value: unknown, oldValue: unknown) => void>;
    conflicts?: Map<string, EngineSyncConflict>;
    setState?: (status: string, error?: SyncError | null) => void;
  }
): Promise<void> {
  const deviceId = options?.deviceId ?? engine.getDeviceId?.() ?? '';
  const domains = options?.documentDomains ?? engine.getDocumentDomains?.() ?? {};
  const conflicts =
    options?.conflicts ?? engine.getConflicts?.() ?? new Map<string, EngineSyncConflict>();
  const changeListeners = options?.changeListeners ?? engine.getChangeListeners?.() ?? new Set();

  const conflict = conflicts.get(path);
  if (!conflict) {
    log.warn('No conflict found for path:', path);
    return;
  }

  let resolutionData: unknown;

  if (strategy === 'local') {
    resolutionData = getPath(domains, path);
  } else if (strategy === 'remote') {
    // Pull the remote version first
    await callPull(engine, [{ path, version: conflict.serverVersion }], options);
    resolutionData = getPath(domains, path);
  } else if (strategy === 'merge') {
    if (mergedData !== undefined) {
      resolutionData = mergedData;
    } else {
      // Three-way merge using WASM SyncEngine
      try {
        const mod = await getWasmSyncModule();

        // 1. Load base (last synced snapshot)
        const userId = engine.getUserId?.() ?? '';
        const baseSnapshot = await loadSyncSnapshot(userId);
        const base = baseSnapshot ? getPath(baseSnapshot, path) : undefined;

        // 2. Local = current document at path
        const local = getPath(domains, path);

        // 3. Fetch remote from server
        await callPull(engine, [{ path, version: conflict.serverVersion }], options);
        const remote = getPath(domains, path);

        if (base === undefined) {
          log.warn('No sync snapshot for base; falling back to local wins', { path });
          resolutionData = local;
        } else {
          // Call WASM three-way merge
          // Note: SyncEngine is a class in WASM; we need to instantiate it.
          // The existing Rust SyncEngine::new takes ResolutionStrategy.
          const mergeResult = new mod.SyncEngine(mod.ResolutionStrategy.Merge).merge_js(
            JSON.stringify(base),
            JSON.stringify(local),
            JSON.stringify(remote)
          );

          if (mergeResult && typeof mergeResult === 'object' && 'status' in mergeResult) {
            if (mergeResult.status === 'Success') {
              resolutionData = mergeResult.data;
              log.info('WASM three-way merge resolved conflict', { path });
            } else {
              log.error('WASM merge failed:', mergeResult.error);
              resolutionData = local; // Fallback
            }
          } else {
            // WASM returned plain JS value (fallback path)
            resolutionData = mergeResult ?? local;
          }
        }
      } catch (e) {
        log.error('Three-way merge error:', e);
        resolutionData = getPath(domains, path); // Fallback to local
      }
    }
  }

  const body = {
    deviceId,
    resolutions: [
      {
        path,
        strategy:
          strategy === 'local' ? 'local_wins' : strategy === 'remote' ? 'remote_wins' : 'merge',
        mergedData: resolutionData,
        baseVersion: conflict.localVersion,
        localVersion: conflict.localVersion,
        remoteVersion: conflict.serverVersion,
      },
    ],
  };

  const response = await authFetch(V2_API.resolve, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Resolve failed: ${response.status}`);
  }

  engine.removeConflict?.(path);
  if (conflicts.size === 0) {
    options?.setState?.('idle');
    engine.setIdleState?.();
  }

  // Apply resolved data locally
  if (resolutionData !== undefined) {
    setPath(domains, path, resolutionData);
    await engine.persist?.();

    for (const listener of changeListeners) {
      try {
        listener(path, resolutionData, undefined);
      } catch (e) {
        log.warn('Change listener error during resolve:', e);
      }
    }
  }
}
