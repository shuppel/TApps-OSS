/**
 * Sync Push API - Brain Gate Journals
 *
 * Pushes journal entries from the Brain Gate extension to cloud storage.
 * Stores entries both in D1 (for structured queries) and R2 (for bulk sync).
 *
 * POST /api/sync/brain-gate/push
 * Body: { entries: JournalEntry[], deviceId: string }
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../../lib/auth-middleware';
import { syncLog, getSyncMetaCacheKey } from '../../../lib/sync-helpers';

interface Env extends AuthEnv {
  BILLING_DB: any; // D1Database
  BACKUPS: R2Bucket;
}

interface JournalEntry {
  id: string;
  prompt: string;
  response: string;
  word_count: number;
  created_at: number;
}

interface PushRequestBody {
  entries: JournalEntry[];
  deviceId: string;
}

const CORS_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function onRequestPost(context: {
  request: Request;
  env: Env;
  waitUntil?: (promise: Promise<void>) => void;
}): Promise<Response> {
  const { request, env } = context;

  try {
    // Validate auth
    const authResult = await validateAuth(request, env);
    if (!authResult.success) return authResult.response;
    const { auth } = authResult;

    // Check subscription
    if (!auth.subscriptions.includes('taco_club') && !auth.subscriptions.includes('brain_gate')) {
      return new Response(
        JSON.stringify({
          error: 'Sync subscription required',
          code: 'SUBSCRIPTION_REQUIRED',
        }),
        { status: 403, headers: CORS_HEADERS }
      );
    }

    // Parse body
    const body = (await request.json().catch(() => ({}))) as PushRequestBody;
    const { entries, deviceId } = body;

    if (!entries || !Array.isArray(entries) || entries.length === 0) {
      return new Response(JSON.stringify({ error: 'No entries provided', code: 'MISSING_DATA' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    if (!deviceId) {
      return new Response(
        JSON.stringify({
          error: 'Device ID required',
          code: 'MISSING_DEVICE_ID',
        }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Upsert each entry into D1
    let syncedCount = 0;
    for (const entry of entries) {
      if (!entry.id || !entry.prompt || !entry.response) continue;

      await env.BILLING_DB.prepare(
        `INSERT INTO brain_gate_journals (id, user_id, prompt, response, word_count, created_at, synced_from_device)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           response = excluded.response,
           word_count = excluded.word_count,
           synced_from_device = excluded.synced_from_device`
      )
        .bind(
          entry.id,
          auth.userId,
          entry.prompt,
          entry.response,
          entry.word_count || 0,
          entry.created_at || Date.now(),
          deviceId
        )
        .run();

      syncedCount++;
    }

    // Get all journal entries for this user and store in R2 for bulk sync
    const allEntries = await env.BILLING_DB.prepare(
      'SELECT * FROM brain_gate_journals WHERE user_id = ? ORDER BY created_at ASC'
    )
      .bind(auth.userId)
      .all();

    const journalData = JSON.stringify(allEntries.results || []);
    const now = new Date().toISOString();

    // Generate checksum
    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(journalData));
    const checksum = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    // Get current version from meta
    const metaPath = `sync/${auth.userId}/brain-gate/journals/meta.json`;
    const currentMeta = await env.BACKUPS.get(metaPath);
    let version = 1;
    if (currentMeta) {
      try {
        const meta = (await currentMeta.json()) as { version: number };
        version = meta.version + 1;
      } catch {
        // Corrupted meta, start fresh
      }
    }

    // Store current data in R2
    const dataPath = `sync/${auth.userId}/brain-gate/journals/current.json`;
    await env.BACKUPS.put(dataPath, journalData, {
      httpMetadata: { contentType: 'application/json' },
      customMetadata: {
        version: version.toString(),
        timestamp: now,
        deviceId,
      },
    });

    // Store meta
    const meta = {
      version,
      lastModified: now,
      deviceId,
      checksum,
      size: journalData.length,
      entryCount: (allEntries.results || []).length,
    };
    await env.BACKUPS.put(metaPath, JSON.stringify(meta), {
      httpMetadata: { contentType: 'application/json' },
    });

    // Invalidate edge cache for meta endpoint so next poll gets fresh data.
    // Awaited (not waitUntil) to prevent race where client polls meta
    // immediately after push response and gets stale cached version.
    const cache = caches.default;
    const cacheKey = getSyncMetaCacheKey(request, auth.userId, 'brain-gate');
    await cache.delete(new Request(cacheKey));

    return new Response(
      JSON.stringify({
        success: true,
        syncedCount,
        version,
        checksum,
        timestamp: now,
      }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    syncLog.error('Brain Gate sync push error:', error);
    return new Response(
      JSON.stringify({
        error: 'Failed to sync journal entries',
        code: 'SYNC_ERROR',
      }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
