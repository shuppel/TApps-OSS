/**
 * Sync Meta API - Tenure
 *
 * Lightweight endpoint to check sync status without downloading data.
 * Used for conflict detection on app load.
 *
 * GET /api/sync/tenure/meta
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../../lib/auth-middleware';
import {
  syncLog,
  SyncMeta,
  getSyncPaths,
  hasAppSyncSubscription,
  errorResponse,
  successResponse,
  corsResponse,
  CORS_HEADERS,
  getSyncMetaCacheKey,
  SYNC_META_CACHE_TTL,
} from '../../../lib/sync-helpers';

interface Env extends AuthEnv {
  BACKUPS: R2Bucket;
}

export async function onRequestGet(context: {
  request: Request;
  env: Env;
  waitUntil?: (promise: Promise<void>) => void;
}): Promise<Response> {
  const { request, env } = context;
  const app = 'tenure' as const;

  try {
    // Authenticate user
    const authResult = await validateAuth(request, env);

    if (!authResult.success) {
      return authResult.response;
    }

    const { auth } = authResult;

    // Check sync subscription
    if (!hasAppSyncSubscription(auth.subscriptions, app)) {
      return errorResponse('Sync subscription required', 'SUBSCRIPTION_REQUIRED', 403, {
        upgradeUrl: '/pricing#sync',
      });
    }

    // Edge cache: check if we have a cached response for this user+app
    const cache = caches.default;
    const cacheKey = getSyncMetaCacheKey(request, auth.userId, app);
    const cacheRequest = new Request(cacheKey);
    const cachedResponse = await cache.match(cacheRequest);

    if (cachedResponse) {
      syncLog.debug('Sync meta cache hit', { userId: auth.userId, app });
      return cachedResponse;
    }

    const paths = getSyncPaths(auth.userId, app);

    // Get meta
    const metaObj = await env.BACKUPS.get(paths.meta);
    if (!metaObj) {
      // No data yet - not an error, just empty
      return successResponse({
        success: true,
        exists: false,
        meta: null,
        availableVersions: [],
      });
    }

    const meta = (await metaObj.json()) as SyncMeta;

    // Get available versions from history
    const historyList = await env.BACKUPS.list({ prefix: paths.historyPrefix });
    const availableVersions = historyList.objects
      .map((obj) => {
        const match = obj.key.match(/\/(\d+)\.json$/);
        return match ? parseInt(match[1], 10) : 0;
      })
      .filter((v) => v > 0)
      .sort((a, b) => b - a);

    // Add current version
    availableVersions.unshift(meta.version);

    syncLog.debug('Sync meta check', {
      userId: auth.userId,
      app,
      version: meta.version,
    });

    const responseBody = JSON.stringify({
      success: true,
      exists: true,
      meta,
      availableVersions,
    });

    const response = new Response(responseBody, {
      headers: {
        ...CORS_HEADERS,
        'Cache-Control': `public, max-age=${SYNC_META_CACHE_TTL}`,
      },
    });

    // Store in edge cache (non-blocking)
    context.waitUntil?.(cache.put(cacheRequest, response.clone()));

    return response;
  } catch (error) {
    syncLog.error('Sync meta error:', error);
    return errorResponse('Failed to fetch sync meta', 'SYNC_ERROR', 500);
  }
}

export async function onRequestOptions(): Promise<Response> {
  return corsResponse();
}
