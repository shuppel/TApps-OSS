/**
 * Sync Restore API v2 — Restore from a historical backup version
 *
 * POST /api/sync/v2/restore
 * Body: { version: number }
 *
 * Restores a historical version as the new current version.
 * Creates a new version number so all devices sync normally.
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
  getHistoryEntryByVersion,
  getDocumentMeta,
  upsertDocumentMeta,
  insertHistory,
  generateChecksum,
  getDocumentR2Key,
  type HistoryEntry,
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
    const body = (await request.json().catch(() => ({}))) as { version?: number };
    const { version } = body;

    if (typeof version !== 'number' || version <= 0) {
      return syncError('invalid_request', 'version (positive number) is required', 400);
    }

    // --- Find history entry --------------------------------------------------
    const entry = await getHistoryEntryByVersion(env.BILLING_DB, auth.userId, version);
    if (!entry) {
      return syncError('version_not_found', `Version ${version} not found in history`, 404);
    }

    // --- Load historical blob from R2 ----------------------------------------
    const blobObj = await env.BACKUPS.get(entry.r2Key);
    if (!blobObj) {
      syncV2Log.error('History blob missing from R2', {
        userId: auth.userId,
        version,
        r2Key: entry.r2Key,
      });
      return syncError('server_error', 'Backup data no longer available', 500);
    }

    const blobText = await blobObj.text();
    let document: { domains?: Record<string, unknown> };
    try {
      document = JSON.parse(blobText);
    } catch {
      return syncError('server_error', 'Corrupted backup data', 500);
    }

    // --- Create new version from restored data -------------------------------
    const currentMeta = await getDocumentMeta(env.BILLING_DB, auth.userId);
    const newVersion = (currentMeta?.version ?? 0) + 1;
    const now = Date.now();
    const checksum = await generateChecksum(blobText);
    const r2Key = getDocumentR2Key(auth.userId, newVersion);

    await env.BACKUPS.put(r2Key, blobText, {
      httpMetadata: { contentType: 'application/json' },
      customMetadata: {
        version: newVersion.toString(),
        timestamp: now.toString(),
        deviceId: 'restore',
        checksum,
      },
    });

    // --- Update D1 metadata --------------------------------------------------
    await upsertDocumentMeta(env.BILLING_DB, auth.userId, {
      version: newVersion,
      checksum,
      compressedSize: blobText.length,
      deviceId: 'restore',
      modifiedAt: now,
      r2Key,
      schemaVersion: 1,
    });

    // --- Record restore action in history ------------------------------------
    const historyId = `${auth.userId}_${newVersion}_${now}`;
    await insertHistory(env.BILLING_DB, {
      id: historyId,
      userId: auth.userId,
      version: newVersion,
      deviceId: 'restore',
      pushedAt: now,
      r2Key,
      sizeBefore: currentMeta?.compressedSize ?? 0,
      sizeAfter: blobText.length,
      changeSummary: { added: [], modified: ['RESTORED'], removed: [] },
      conflictCount: 0,
      mergeStrategy: 'local_wins',
    });

    syncV2Log.info('Restore successful', {
      userId: auth.userId,
      fromVersion: version,
      toVersion: newVersion,
    });

    return syncSuccess({
      success: true,
      restoredVersion: version,
      newVersion,
      timestamp: now,
    });
  } catch (error) {
    syncV2Log.error('Restore endpoint error:', error);
    return syncError('server_error', 'Failed to restore backup', 500);
  }
}

export async function onRequestOptions(): Promise<Response> {
  return syncCors();
}
