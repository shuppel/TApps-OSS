/**
 * Sync Resolve API v2 — Unified
 *
 * Client submits resolved conflicts. Server applies merged data,
 * bumps document version, and records resolution in sync_conflicts.
 *
 * POST /api/sync/v2/resolve
 * Body: { deviceId, resolutions[] }
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../../lib/auth-middleware';
import {
  syncV2Log,
  syncError,
  syncSuccess,
  syncCors,
  hasSyncSubscription,
  getDocumentMeta,
  getSingleUnitMeta,
  upsertDocumentMeta,
  upsertUnit,
  tombstoneUnit,
  insertHistory,
  getDocumentR2Key,
  getHistoryR2Key,
  generateChecksum,
  MAX_SYNC_SIZE,
  type MergeStrategy,
} from '../../../lib/sync-v2-helpers';

interface Env extends AuthEnv {
  BACKUPS: R2Bucket;
}

interface ResolutionEntry {
  path: string;
  strategy: MergeStrategy;
  mergedData: unknown;
  baseVersion: number;
  localVersion: number;
  remoteVersion: number;
}

interface ResolveRequest {
  deviceId: string;
  resolutions: ResolutionEntry[];
}

interface ResolvedUnit {
  path: string;
  version: number;
  checksum: string;
}

interface ResolveResponse {
  success: boolean;
  serverVersion: number;
  resolved: ResolvedUnit[];
  failed: { path: string; message: string }[];
}

function setPath(obj: Record<string, unknown>, path: string, value: unknown): void {
  const parts = path.split('.');
  let current: Record<string, unknown> = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (!current[part] || typeof current[part] !== 'object') {
      current[part] = {};
    }
    current = current[part] as Record<string, unknown>;
  }
  current[parts[parts.length - 1]] = value;
}

export async function onRequestPost(context: {
  request: Request;
  env: Env;
  waitUntil?: (promise: Promise<void>) => void;
}): Promise<Response> {
  const { request, env } = context;

  try {
    // --- Auth ----------------------------------------------------------------
    const authResult = await validateAuth(request, env);
    if (!authResult.success) {
      return authResult.response;
    }
    const { auth } = authResult;

    if (!hasSyncSubscription(auth.subscriptions)) {
      return syncError(
        'subscription_required',
        'Sync subscription required',
        403,
        { upgradeUrl: '/pricing#sync' }
      );
    }

    // --- Parse body ----------------------------------------------------------
    const body = (await request.json().catch(() => ({}))) as Partial<ResolveRequest>;
    const { deviceId, resolutions = [] } = body;

    if (!deviceId || typeof deviceId !== 'string') {
      return syncError('invalid_request', 'deviceId is required', 400);
    }
    if (!Array.isArray(resolutions) || resolutions.length === 0) {
      return syncError('invalid_request', 'resolutions array is required', 400);
    }

    // --- Load server state ---------------------------------------------------
    const serverDoc = await getDocumentMeta(env.BILLING_DB, auth.userId);
    const serverVersion = serverDoc?.version ?? 0;

    if (serverVersion === 0 || !serverDoc) {
      return syncError('version_not_found', 'No sync document found', 404);
    }

    // Fetch current document blob
    let document: { domains?: Record<string, unknown> };
    const blobKey = serverDoc.r2Key || getDocumentR2Key(auth.userId, serverVersion);
    const blobObj = await env.BACKUPS.get(blobKey);
    if (blobObj) {
      try {
        document = JSON.parse(await blobObj.text());
      } catch {
        document = { domains: {} };
      }
    } else {
      document = { domains: {} };
    }

    if (!document.domains) {
      document.domains = {};
    }

    const resolved: ResolvedUnit[] = [];
    const failed: { path: string; message: string }[] = [];
    const now = Date.now();
    const finalVersion = serverVersion + 1;

    for (const resolution of resolutions) {
      const serverUnit = await getSingleUnitMeta(env.BILLING_DB, auth.userId, resolution.path, true);
      if (!serverUnit) {
        failed.push({
          path: resolution.path,
          message: `Unit '${resolution.path}' not found on server`,
        });
        continue;
      }

      // Tombstone wins: if mergedData is null/undefined, or if either side
      // of the conflict was a tombstone, the resolution is a deletion.
      const isTombstoneResolution =
        resolution.mergedData === null ||
        resolution.mergedData === undefined ||
        serverUnit.deletedAt !== null;

      if (isTombstoneResolution) {
        // Remove from document blob
        const parts = resolution.path.split('.');
        let current: Record<string, unknown> = document.domains || {};
        for (let i = 0; i < parts.length - 1; i++) {
          current = (current[parts[i]] as Record<string, unknown>) || {};
        }
        delete current[parts[parts.length - 1]];

        // Soft-delete in D1 (tombstone)
        await tombstoneUnit(env.BILLING_DB, auth.userId, resolution.path, deviceId, now);

        resolved.push({
          path: resolution.path,
          version: finalVersion,
          checksum: '', // Tombstones have no data checksum
        });
      } else {
        // Apply merged data
        setPath(document.domains, resolution.path, resolution.mergedData);

        // Compute unit checksum
        const unitJson = JSON.stringify(resolution.mergedData);
        const unitChecksum = await generateChecksum(unitJson);

        // Update sync_units
        await upsertUnit(env.BILLING_DB, auth.userId, {
          path: resolution.path,
          version: finalVersion,
          checksum: unitChecksum,
          size: unitJson.length,
          modifiedAt: now,
          deviceId,
          r2Key: null,
          deletedAt: null,
        });

        resolved.push({
          path: resolution.path,
          version: finalVersion,
          checksum: unitChecksum,
        });
      }

      // Mark conflict as resolved in sync_conflicts
      await env.BILLING_DB
        .prepare(
          `UPDATE sync_conflicts
           SET resolved_at = ?,
               resolution_strategy = ?,
               resolution_summary = ?,
               resolved_by_device = ?
           WHERE user_id = ? AND path = ? AND resolved_at IS NULL`
        )
        .bind(
          now,
          resolution.strategy,
          JSON.stringify({
            baseVersion: resolution.baseVersion,
            localVersion: resolution.localVersion,
            remoteVersion: resolution.remoteVersion,
          }),
          deviceId,
          auth.userId,
          resolution.path
        )
        .run();
    }

    // If any resolutions succeeded, write new document blob
    if (resolved.length > 0) {
      const serialized = JSON.stringify(document);
      if (serialized.length > MAX_SYNC_SIZE) {
        return syncError(
          'payload_too_large',
          `Document size ${serialized.length} exceeds max ${MAX_SYNC_SIZE}`,
          400
        );
      }

      const checksum = await generateChecksum(serialized);
      const newR2Key = getDocumentR2Key(auth.userId, finalVersion);

      // Store old version in history
      const oldBlob = await env.BACKUPS.get(blobKey);
      if (oldBlob) {
        const historyKey = getHistoryR2Key(auth.userId, serverVersion, now);
        await env.BACKUPS.put(historyKey, await oldBlob.text(), {
          httpMetadata: { contentType: 'application/json' },
          customMetadata: {
            version: serverVersion.toString(),
            timestamp: now.toString(),
            deviceId: serverDoc.deviceId,
          },
        });
      }

      // Write new blob
      await env.BACKUPS.put(newR2Key, serialized, {
        httpMetadata: { contentType: 'application/json' },
        customMetadata: {
          version: finalVersion.toString(),
          timestamp: now.toString(),
          deviceId,
          checksum,
        },
      });

      // Update document meta
      await upsertDocumentMeta(env.BILLING_DB, auth.userId, {
        version: finalVersion,
        checksum,
        compressedSize: serialized.length,
        deviceId,
        modifiedAt: now,
        r2Key: newR2Key,
        schemaVersion: 1,
      });

      // Insert history
      const historyId = `${auth.userId}_${finalVersion}_${now}`;
      await insertHistory(env.BILLING_DB, {
        id: historyId,
        userId: auth.userId,
        version: finalVersion,
        deviceId,
        pushedAt: now,
        r2Key: newR2Key,
        sizeBefore: serverDoc.compressedSize,
        sizeAfter: serialized.length,
        changeSummary: {
          added: [],
          modified: resolved.map((r) => r.path),
          removed: [],
        },
        conflictCount: 0,
        mergeStrategy: 'merge',
      });
    }

    const response: ResolveResponse = {
      success: resolved.length > 0,
      serverVersion: resolved.length > 0 ? finalVersion : serverVersion,
      resolved,
      failed,
    };

    syncV2Log.info('Resolve response', {
      userId: auth.userId,
      resolved: resolved.length,
      failed: failed.length,
      serverVersion: response.serverVersion,
    });

    return syncSuccess(response);
  } catch (error) {
    syncV2Log.error('Resolve endpoint error:', error);
    return syncError('server_error', 'Failed to process sync resolve request', 500);
  }
}

export async function onRequestOptions(): Promise<Response> {
  return syncCors();
}
