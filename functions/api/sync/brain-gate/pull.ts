/**
 * Sync Pull API - Brain Gate Journals
 *
 * Pulls journal entries from R2 cloud storage for the Brain Gate extension.
 *
 * POST /api/sync/brain-gate/pull
 * Body: { localVersion?: number, deviceId: string }
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../../lib/auth-middleware';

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
}): Promise<Response> {
  const { request, env } = context;

  try {
    // Validate auth
    const authResult = await validateAuth(request, env);
    if (!authResult.success) return authResult.response;
    const { auth } = authResult;

    // Check subscription
    if (
      !auth.subscriptions.includes('taco_club') &&
      !auth.subscriptions.includes('brain_gate')
    ) {
      return new Response(
        JSON.stringify({
          error: 'Sync subscription required',
          code: 'SUBSCRIPTION_REQUIRED',
        }),
        { status: 403, headers: CORS_HEADERS },
      );
    }

    // Parse body
    const body = (await request.json().catch(() => ({}))) as {
      localVersion?: number;
      deviceId?: string;
    };

    // Get meta
    const metaPath = `sync/${auth.userId}/brain-gate/journals/meta.json`;
    const metaObj = await env.BACKUPS.get(metaPath);

    if (!metaObj) {
      return new Response(
        JSON.stringify({
          entries: [],
          version: 0,
          upToDate: true,
        }),
        { status: 200, headers: CORS_HEADERS },
      );
    }

    const meta = (await metaObj.json()) as {
      version: number;
      lastModified: string;
      checksum: string;
    };

    // Check if client is up to date
    if (
      body.localVersion !== undefined &&
      body.localVersion >= meta.version
    ) {
      return new Response(
        JSON.stringify({
          upToDate: true,
          version: meta.version,
        }),
        { status: 200, headers: CORS_HEADERS },
      );
    }

    // Fetch current data
    const dataPath = `sync/${auth.userId}/brain-gate/journals/current.json`;
    const dataObj = await env.BACKUPS.get(dataPath);

    if (!dataObj) {
      return new Response(
        JSON.stringify({
          entries: [],
          version: meta.version,
          checksum: meta.checksum,
        }),
        { status: 200, headers: CORS_HEADERS },
      );
    }

    const entries = await dataObj.json();

    return new Response(
      JSON.stringify({
        entries,
        version: meta.version,
        checksum: meta.checksum,
        lastModified: meta.lastModified,
      }),
      { status: 200, headers: CORS_HEADERS },
    );
  } catch (error) {
    console.error('Brain Gate sync pull error:', error);
    return new Response(
      JSON.stringify({
        error: 'Failed to pull journal entries',
        code: 'SYNC_ERROR',
      }),
      { status: 500, headers: CORS_HEADERS },
    );
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
