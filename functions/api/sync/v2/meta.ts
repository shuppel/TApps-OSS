/**
 * Sync Meta API v2 — Unified
 *
 * Client asks: "What do I need?"
 * Server answers: "Here's what changed."
 *
 * POST /api/sync/v2/meta
 * Body: { deviceId, clientVersion, units[], pathsFilter? }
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
  getAllUnitMeta,
  getUnitMetaForPaths,
  type MetaRequest,
  type MetaResponse,
  type ServerUnitMeta,
  type UnitConflict,
  type ClientUnitMeta,
  type ConflictType,
} from '../../../lib/sync-v2-helpers';

interface Env extends AuthEnv {
  BACKUPS: R2Bucket;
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
    const body = (await request.json().catch(() => ({}))) as Partial<MetaRequest>;
    const { deviceId, clientVersion = 0, units = [], pathsFilter } = body;

    if (!deviceId || typeof deviceId !== 'string') {
      return syncError('invalid_request', 'deviceId is required', 400);
    }

    // --- Load server state ---------------------------------------------------
    const docMeta = await getDocumentMeta(env.BILLING_DB, auth.userId);

    // No server document yet → everything client has is "current" (server has nothing)
    if (!docMeta) {
      const emptyResponse: MetaResponse = {
        serverVersion: 0,
        serverDeviceId: '',
        serverModifiedAt: 0,
        outdated: [],
        missing: [],
        current: units.map((u) => ({ path: u.path, version: u.version, checksum: u.checksum })),
        conflicts: [],
        schemaVersion: 1,
      };
      return syncSuccess(emptyResponse);
    }

    // Load server unit metadata (include tombstones so stale clients
    // learn about deletions and converge)
    let serverUnits: ServerUnitMeta[];
    if (pathsFilter && pathsFilter.length > 0) {
      serverUnits = await getUnitMetaForPaths(env.BILLING_DB, auth.userId, pathsFilter, true);
    } else {
      serverUnits = await getAllUnitMeta(env.BILLING_DB, auth.userId, true);
    }

    // Build lookup maps
    const serverUnitMap = new Map(serverUnits.map((u) => [u.path, u]));
    const clientUnitMap = new Map(units.map((u) => [u.path, u]));

    const outdated: ServerUnitMeta[] = [];
    const missing: ServerUnitMeta[] = [];
    const current: ClientUnitMeta[] = [];
    const conflicts: UnitConflict[] = [];

    for (const serverUnit of serverUnits) {
      const clientUnit = clientUnitMap.get(serverUnit.path);

      // Tombstoned units must always be sent to clients so they can
      // converge on the deletion. A tombstone is effectively "newer"
      // than any live version.
      if (serverUnit.deletedAt !== null) {
        if (!clientUnit) {
          // Client never had this unit — no action needed, but include
          // in missing so the client records the tombstone and knows
          // not to create it later.
          missing.push(serverUnit);
        } else {
          // Client has a live version of a tombstoned unit — must pull
          // the tombstone to delete locally.
          outdated.push(serverUnit);
        }
        continue;
      }

      if (!clientUnit) {
        // Client missing this unit entirely
        missing.push(serverUnit);
        continue;
      }

      if (serverUnit.version > clientUnit.version) {
        // Server has newer version
        outdated.push(serverUnit);
      } else if (serverUnit.version === clientUnit.version) {
        // Versions match — verify checksum for integrity
        if (serverUnit.checksum === clientUnit.checksum) {
          current.push({
            path: clientUnit.path,
            version: clientUnit.version,
            checksum: clientUnit.checksum,
          });
        } else {
          // Same version, different checksum → data corruption or hash mismatch
          // Treat as outdated so client re-downloads
          outdated.push(serverUnit);
        }
      } else {
        // Client version > server version → conflict
        // This happens when client pushed from another device
        const conflictType: ConflictType = 'concurrent_modification';
        conflicts.push({
          path: serverUnit.path,
          conflictType,
          clientVersion: clientUnit.version,
          serverVersion: serverUnit.version,
          baseVersion: serverUnit.version, // Best known common ancestor
          recommendedStrategy: 'merge',
          autoResolvable: false,
        });
      }
    }

    // Check for units client has but server doesn't (client-only units)
    // These are not conflicts per se, but the server should know about them
    // For now, we ignore them in meta — they'll be included in the client's push

    const response: MetaResponse = {
      serverVersion: docMeta.version,
      serverDeviceId: docMeta.deviceId,
      serverModifiedAt: docMeta.modifiedAt,
      outdated,
      missing,
      current,
      conflicts,
      schemaVersion: docMeta.schemaVersion,
    };

    syncV2Log.debug('Meta response', {
      userId: auth.userId,
      serverVersion: docMeta.version,
      outdated: outdated.length,
      missing: missing.length,
      current: current.length,
      conflicts: conflicts.length,
    });

    // Short cache TTL for meta (3s) — same as v1
    return syncSuccess(response, 3);
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    syncV2Log.error('Meta endpoint error:', { message: errMsg, stack: error instanceof Error ? error.stack : undefined });

    // Detect common D1 setup errors and give actionable messages
    if (errMsg.includes('no such table') || errMsg.includes('does not exist')) {
      return syncError(
        'server_error',
        'Sync tables not found. Run migration 0018_sync_schema.sql on this D1 database.',
        500,
        { details: 'Missing sync_documents / sync_units tables. Apply migration 0018.' }
      );
    }

    if (errMsg.includes('BILLING_DB') || errMsg.includes('binding')) {
      return syncError(
        'server_error',
        'D1 database binding missing. Check wrangler.toml for BILLING_DB.',
        500
      );
    }

    return syncError('server_error', 'Failed to process sync meta request', 500);
  }
}

export async function onRequestOptions(): Promise<Response> {
  return syncCors();
}
