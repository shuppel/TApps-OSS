/**
 * Sync Push API v2 — Unified
 *
 * Client sends unit changes. Server validates, detects conflicts, merges,
 * writes new document blob to R2, and updates D1 metadata.
 *
 * POST /api/sync/v2/push
 * Body: { deviceId, baseVersion, newVersion, checksum, compressedSize, units[], changeSummary }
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
  getLastHistoryEntry,
  updateHistoryEntry,
  getDocumentR2Key,
  MIN_HISTORY_INTERVAL_MS,
  getHistoryR2Key,
  generateChecksum,
  MAX_SYNC_SIZE,
  MAX_UNIT_SIZE,
  type PushRequest,
  type PushResponse,
  type PushConflict,
  type PushFailure,
  type AcceptedUnit,
  type ServerUnitMeta,
  type MergeStrategy,
} from '../../../lib/sync-v2-helpers';

interface Env extends AuthEnv {
  BACKUPS: R2Bucket;
}

/**
 * Set a nested value in an object by dot-separated path.
 * Creates intermediate objects as needed.
 */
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

/**
 * Get a nested value from an object by dot-separated path.
 */
function getPath(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    if (typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

/**
 * Recursively check if a value is "meaningfully empty".
 */
function isValueEmpty(value: unknown, maxDepth: number): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.length === 0;
  if (typeof value === 'number' || typeof value === 'boolean') return false;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'object') {
    const keys = Object.keys(value as Record<string, unknown>);
    if (keys.length === 0) return true;
    if (maxDepth <= 0) return false;
    return keys.every((k) =>
      isValueEmpty((value as Record<string, unknown>)[k], maxDepth - 1)
    );
  }
  return false;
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
    const body = (await request.json().catch(() => ({}))) as Partial<PushRequest>;
    const {
      deviceId,
      baseVersion = 0,
      newVersion,
      checksum: clientChecksum,
      compressedSize: clientCompressedSize,
      units = [],
      changeSummary = { added: [], modified: [], removed: [] },
    } = body;

    if (!deviceId || typeof deviceId !== 'string') {
      return syncError('invalid_request', 'deviceId is required', 400);
    }
    if (!Array.isArray(units) || units.length === 0) {
      return syncError('invalid_request', 'units array is required', 400);
    }
    if (newVersion === undefined || typeof newVersion !== 'number') {
      return syncError('invalid_request', 'newVersion is required', 400);
    }

    // --- Load current server state -------------------------------------------
    const serverDoc = await getDocumentMeta(env.BILLING_DB, auth.userId);
    const serverVersion = serverDoc?.version ?? 0;

    // Document-level conflict detection
    if (serverVersion > 0 && baseVersion < serverVersion) {
      syncV2Log.warn('Document-level conflict', {
        userId: auth.userId,
        baseVersion,
        serverVersion,
      });

      // Return all modified units as conflicts
      const conflicts: PushConflict[] = units.map((u) => ({
        path: u.path,
        conflictType: 'concurrent_modification',
        baseVersion,
        clientVersion: u.newVersion,
        serverVersion,
        recommendedStrategy: 'merge' as MergeStrategy,
        autoResolved: false,
      }));

      const response: PushResponse = {
        success: false,
        serverVersion,
        checksum: serverDoc?.checksum ?? '',
        unitsAccepted: 0,
        accepted: [],
        conflicts,
        failed: [],
        r2Key: serverDoc?.r2Key ?? '',
        compressedSize: serverDoc?.compressedSize ?? 0,
      };

      return syncSuccess(response);
    }

    // --- Validate each unit --------------------------------------------------
    const accepted: AcceptedUnit[] = [];
    const conflicts: PushConflict[] = [];
    const failed: PushFailure[] = [];

    for (const unit of units) {
      // Validate data format (v1.3.0: only inline JSON supported)
      if (!unit.data || unit.data.type !== 'inline') {
        failed.push({
          path: unit.path,
          code: 'invalid_data',
          message: 'Only inline JSON data is supported in v1.3.0',
        });
        continue;
      }

      // Check unit size
      const unitJson = JSON.stringify(unit.data.json);
      if (unitJson.length > MAX_UNIT_SIZE) {
        failed.push({
          path: unit.path,
          code: 'too_large',
          message: `Unit size ${unitJson.length} exceeds max ${MAX_UNIT_SIZE}`,
        });
        continue;
      }

      // Unit-level conflict detection (if server has this unit)
      const serverUnit = await getSingleUnitMeta(env.BILLING_DB, auth.userId, unit.path);
      if (serverUnit && unit.baseVersion < serverUnit.version) {
        conflicts.push({
          path: unit.path,
          conflictType: 'concurrent_modification',
          baseVersion: unit.baseVersion,
          clientVersion: unit.newVersion,
          serverVersion: serverUnit.version,
          recommendedStrategy: 'merge',
          autoResolved: false,
        });
        continue;
      }

      accepted.push({
        path: unit.path,
        version: unit.newVersion,
        checksum: unit.checksum,
      });
    }

    // If any conflicts or failures, abort the push (no partial writes in v1.3.0)
    if (conflicts.length > 0 || failed.length > 0) {
      const response: PushResponse = {
        success: false,
        serverVersion,
        checksum: serverDoc?.checksum ?? '',
        unitsAccepted: accepted.length,
        accepted,
        conflicts,
        failed,
        r2Key: serverDoc?.r2Key ?? '',
        compressedSize: serverDoc?.compressedSize ?? 0,
      };
      return syncSuccess(response);
    }

    // --- Merge units into document blob --------------------------------------
    let document: { domains?: Record<string, unknown> };
    if (serverDoc) {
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
    } else {
      document = { domains: {} };
    }

    if (!document.domains) {
      document.domains = {};
    }

    for (const unit of units) {
      if (unit.data.type === 'inline') {
        const existing = getPath(document.domains, unit.path);
        const incoming = unit.data.json;

        // Server-side guard: reject push that replaces populated data with
        // empty defaults. This is the final belt-and-suspenders defense
        // against blank-device overwrites.
        if (
          existing !== undefined &&
          !isValueEmpty(existing, 2) &&
          isValueEmpty(incoming, 2)
        ) {
          failed.push({
            path: unit.path,
            code: 'empty_overwrite_rejected',
            message: 'Push rejected: empty data would overwrite populated server data',
          });
          continue;
        }

        setPath(document.domains, unit.path, unit.data.json);
      }
    }

    // Remove units that were deleted (if any)
    for (const removedPath of changeSummary.removed) {
      const parts = removedPath.split('.');
      let current: Record<string, unknown> = document.domains;
      for (let i = 0; i < parts.length - 1; i++) {
        current = (current[parts[i]] as Record<string, unknown>) || {};
      }
      delete current[parts[parts.length - 1]];
    }

    // --- Serialize and validate ----------------------------------------------
    const serialized = JSON.stringify(document);
    if (serialized.length > MAX_SYNC_SIZE) {
      return syncError(
        'payload_too_large',
        `Document size ${serialized.length} exceeds max ${MAX_SYNC_SIZE}`,
        400
      );
    }

    const checksum = await generateChecksum(serialized);
    const now = Date.now();
    const finalVersion = serverVersion > 0 ? serverVersion + 1 : 1;

    // --- Write to R2 ---------------------------------------------------------
    const r2Key = getDocumentR2Key(auth.userId, finalVersion);
    await env.BACKUPS.put(r2Key, serialized, {
      httpMetadata: { contentType: 'application/json' },
      customMetadata: {
        version: finalVersion.toString(),
        timestamp: now.toString(),
        deviceId,
        checksum,
      },
    });

    // Copy old version to history (if there was a previous version)
    if (serverDoc && serverVersion > 0) {
      const oldKey = serverDoc.r2Key || getDocumentR2Key(auth.userId, serverVersion);
      const oldBlob = await env.BACKUPS.get(oldKey);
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
    }

    // --- Update D1 metadata --------------------------------------------------
    await upsertDocumentMeta(env.BILLING_DB, auth.userId, {
      version: finalVersion,
      checksum,
      compressedSize: serialized.length,
      deviceId,
      modifiedAt: now,
      r2Key,
      schemaVersion: 1,
    });

    // Upsert each unit in D1
    for (const unit of units) {
      const unitJson = JSON.stringify(unit.data.type === 'inline' ? unit.data.json : null);
      const unitMeta: ServerUnitMeta = {
        path: unit.path,
        version: finalVersion, // v1.3.0: all units share document version
        checksum: unit.checksum,
        size: unitJson.length,
        modifiedAt: now,
        deviceId,
        r2Key: null, // v1.3.0: embedded in main document
        deletedAt: null, // Live unit
      };
      await upsertUnit(env.BILLING_DB, auth.userId, unitMeta);
    }

    // Soft-delete (tombstone) removed units instead of hard-deleting.
    // This prevents cross-device resurrection: stale clients see the
    // tombstone in meta/pull and remove the unit locally.
    for (const removedPath of changeSummary.removed) {
      await tombstoneUnit(env.BILLING_DB, auth.userId, removedPath, deviceId, now);
    }

    // --- History tracking with consolidation -----------------------------------
    // Snapshot consolidation: if the last history entry is from the same
    // device and within MIN_HISTORY_INTERVAL_MS, update it in-place instead
    // of creating a new entry. This prevents rapid editing from filling the
    // 20-version history with tiny increments, preserving meaningful
    // day+ gaps for recovery.
    const lastEntry = await getLastHistoryEntry(env.BILLING_DB, auth.userId);
    const shouldConsolidate =
      lastEntry &&
      lastEntry.deviceId === deviceId &&
      now - lastEntry.pushedAt < MIN_HISTORY_INTERVAL_MS &&
      !changeSummary.removed?.length; // Don't consolidate deletions

    if (shouldConsolidate) {
      // Merge change summaries (union of paths)
      const mergedSummary = {
        added: Array.from(
          new Set([...(lastEntry.changeSummary?.added || []), ...(changeSummary.added || [])])
        ),
        modified: Array.from(
          new Set([
            ...(lastEntry.changeSummary?.modified || []),
            ...(changeSummary.modified || []),
          ])
        ),
        removed: Array.from(
          new Set([...(lastEntry.changeSummary?.removed || []), ...(changeSummary.removed || [])])
        ),
      };

      await updateHistoryEntry(env.BILLING_DB, lastEntry.id, {
        pushedAt: now,
        sizeAfter: serialized.length,
        changeSummary: mergedSummary,
        conflictCount: lastEntry.conflictCount,
        mergeStrategy: lastEntry.mergeStrategy,
      });

      syncV2Log.info('History consolidated', {
        userId: auth.userId,
        version: lastEntry.version,
        deviceId,
        intervalMs: now - lastEntry.pushedAt,
      });
    } else {
      const historyId = `${auth.userId}_${finalVersion}_${now}`;
      await insertHistory(env.BILLING_DB, {
        id: historyId,
        userId: auth.userId,
        version: finalVersion,
        deviceId,
        pushedAt: now,
        r2Key,
        sizeBefore: serverDoc?.compressedSize ?? 0,
        sizeAfter: serialized.length,
        changeSummary,
        conflictCount: 0,
        mergeStrategy: 'merge',
      });
    }

    // --- Response ------------------------------------------------------------
    const response: PushResponse = {
      success: true,
      serverVersion: finalVersion,
      checksum,
      unitsAccepted: accepted.length,
      accepted,
      conflicts: [],
      failed: [],
      r2Key,
      compressedSize: serialized.length,
    };

    syncV2Log.info('Push successful', {
      userId: auth.userId,
      version: finalVersion,
      units: accepted.length,
      size: serialized.length,
    });

    return syncSuccess(response);
  } catch (error) {
    syncV2Log.error('Push endpoint error:', error);
    return syncError('server_error', 'Failed to process sync push request', 500);
  }
}

export async function onRequestOptions(): Promise<Response> {
  return syncCors();
}
