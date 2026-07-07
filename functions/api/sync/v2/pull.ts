/**
 * Sync Pull API v2 — Unified
 *
 * Client requests specific units. Server returns them inline (embedded in doc)
 * or as blob references (if stored separately in R2).
 *
 * POST /api/sync/v2/pull
 * Body: { deviceId, clientVersion, units[] }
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
  getDocumentR2Key,
  type PullRequest,
  type PullResponse,
  type PulledUnit,
  type PullFailure,
  type UnitData,
} from '../../../lib/sync-v2-helpers';

interface Env extends AuthEnv {
  BACKUPS: R2Bucket;
}

/**
 * Extract a nested value from an object by dot-separated path.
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
    const body = (await request.json().catch(() => ({}))) as Partial<PullRequest>;
    const { deviceId, clientVersion = 0, units = [] } = body;

    if (!deviceId || typeof deviceId !== 'string') {
      return syncError('invalid_request', 'deviceId is required', 400);
    }
    if (!Array.isArray(units) || units.length === 0) {
      return syncError('invalid_request', 'units array is required', 400);
    }

    // --- Load server document meta -------------------------------------------
    const docMeta = await getDocumentMeta(env.BILLING_DB, auth.userId);
    if (!docMeta) {
      return syncError('version_not_found', 'No sync document found', 404);
    }

    // --- Fetch document blob from R2 -----------------------------------------
    // v1.3.0: all units are embedded in the main document blob.
    // Future: per-unit R2 keys for large units.
    const blobKey = docMeta.r2Key || getDocumentR2Key(auth.userId, docMeta.version);
    const blobObj = await env.BACKUPS.get(blobKey);
    if (!blobObj) {
      syncV2Log.error('Document blob missing from R2', { userId: auth.userId, r2Key: blobKey });
      return syncError('server_error', 'Document blob not found on storage', 500);
    }

    const blobText = await blobObj.text();
    let document: { domains?: Record<string, unknown> };
    try {
      document = JSON.parse(blobText);
    } catch {
      return syncError('server_error', 'Corrupted document blob', 500);
    }

    // --- Process each requested unit -----------------------------------------
    const pulledUnits: PulledUnit[] = [];
    const failedUnits: PullFailure[] = [];

    for (const reqUnit of units) {
      const { path, expectedVersion } = reqUnit;

      // Validate unit exists in D1 (include tombstones so clients can
      // learn about deletions)
      const serverUnit = await getSingleUnitMeta(env.BILLING_DB, auth.userId, path, true);
      if (!serverUnit) {
        failedUnits.push({
          path,
          code: 'not_found',
          message: `Unit '${path}' not found on server`,
        });
        continue;
      }

      // Validate expected version matches server
      if (expectedVersion !== undefined && expectedVersion !== serverUnit.version) {
        failedUnits.push({
          path,
          code: 'version_mismatch',
          message: `Expected version ${expectedVersion}, server has ${serverUnit.version}`,
          serverVersion: serverUnit.version,
        });
        continue;
      }

      // Tombstoned unit: return tombstone marker so client deletes locally
      if (serverUnit.deletedAt !== null) {
        const data: UnitData = { type: 'tombstone' };
        pulledUnits.push({
          path: serverUnit.path,
          version: serverUnit.version,
          checksum: serverUnit.checksum,
          data,
          modifiedAt: serverUnit.modifiedAt,
        });
        continue;
      }

      // Extract unit data from document blob
      // Path format: "domain.subdomain.field" (e.g., "tenure.prepare.master_resume")
      const unitData = getPath(document.domains || {}, path);
      if (unitData === undefined) {
        failedUnits.push({
          path,
          code: 'not_found',
          message: `Unit '${path}' not found in document blob`,
        });
        continue;
      }

      // v1.3.0: always return inline JSON (blobRef / delta deferred)
      const data: UnitData = { type: 'inline', json: unitData };

      pulledUnits.push({
        path: serverUnit.path,
        version: serverUnit.version,
        checksum: serverUnit.checksum,
        data,
        modifiedAt: serverUnit.modifiedAt,
      });
    }

    const response: PullResponse = {
      serverVersion: docMeta.version,
      units: pulledUnits,
      failed: failedUnits,
      complete: failedUnits.length === 0,
    };

    syncV2Log.info('Pull response', {
      userId: auth.userId,
      requested: units.length,
      pulled: pulledUnits.length,
      failed: failedUnits.length,
      serverVersion: docMeta.version,
    });

    return syncSuccess(response);
  } catch (error) {
    syncV2Log.error('Pull endpoint error:', error);
    return syncError('server_error', 'Failed to process sync pull request', 500);
  }
}

export async function onRequestOptions(): Promise<Response> {
  return syncCors();
}
