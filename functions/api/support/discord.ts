/**
 * Discord Invite API
 *
 * Serves the current Discord invite URL from environment variables.
 * Set DISCORD_INVITE_URL in your environment variables.
 *
 * GET /api/support/discord
 * Returns: { inviteUrl: string, serverName: string }
 *
 * No authentication required.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createLogger } from '../../lib/logger';

const log = createLogger('SupportDiscord');

interface Env {
  DISCORD_INVITE_URL: string;
}

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'public, max-age=60',
};

const SERVER_NAME = 'TACo Community';

export async function onRequestGet(context: { request: Request; env: Env }): Promise<Response> {
  try {
    const inviteUrl = context.env.DISCORD_INVITE_URL;

    if (!inviteUrl) {
      log.error('DISCORD_INVITE_URL environment variable not set');
      return new Response(
        JSON.stringify({
          error: 'Discord invite not configured',
          code: 'NOT_CONFIGURED',
        }),
        {
          status: 500,
          headers: CORS_HEADERS,
        }
      );
    }

    log.info('Serving Discord invite URL', { serverName: SERVER_NAME });

    return new Response(
      JSON.stringify({
        inviteUrl,
        serverName: SERVER_NAME,
      }),
      {
        status: 200,
        headers: CORS_HEADERS,
      }
    );
  } catch (error) {
    log.error('Failed to serve Discord invite', error);
    return new Response(
      JSON.stringify({
        error: 'Failed to load Discord invite',
        code: 'DISCORD_INVITE_ERROR',
      }),
      {
        status: 500,
        headers: CORS_HEADERS,
      }
    );
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}
