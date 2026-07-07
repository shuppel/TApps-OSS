/**
 * Sync Meta API - Brain Gate Journals
 *
 * Returns sync metadata (version, timestamp, size) without the full data payload.
 * Used by the extension to check if a pull is needed.
 *
 * POST /api/sync/brain-gate/meta
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../../lib/auth-middleware';
import { syncLog, getSyncMetaCacheKey, SYNC_META_CACHE_TTL } from '../../../lib/sync-helpers';

interface Env extends AuthEnv {
  BACKUPS: R2Bucket;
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

    // Edge cache: check if we have a cached response for this user+app
    const cache = caches.default;
    const cacheKey = getSyncMetaCacheKey(request, auth.userId, 'brain-gate');
    const cacheRequest = new Request(cacheKey);
    const cachedResponse = await cache.match(cacheRequest);

    if (cachedResponse) {
      syncLog.debug('Sync meta cache hit', { userId: auth.userId, app: 'brain-gate' });
      return cachedResponse;
    }

    // Get meta
    const metaPath = `sync/${auth.userId}/brain-gate/journals/meta.json`;
    const metaObj = await env.BACKUPS.get(metaPath);

    if (!metaObj) {
      return new Response(
        JSON.stringify({
          exists: false,
          version: 0,
        }),
        { status: 200, headers: CORS_HEADERS }
      );
    }

    const meta = await metaObj.json();

    const responseBody = JSON.stringify({
      exists: true,
      ...meta,
    });

    const response = new Response(responseBody, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        'Cache-Control': `public, max-age=${SYNC_META_CACHE_TTL}`,
      },
    });

    // Store in edge cache (non-blocking)
    context.waitUntil?.(cache.put(cacheRequest, response.clone()));

    return response;
  } catch (error) {
    syncLog.error('Brain Gate sync meta error:', error);
    return new Response(
      JSON.stringify({
        error: 'Failed to get sync metadata',
        code: 'SYNC_ERROR',
      }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
