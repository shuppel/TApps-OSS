/**
 * Brain Gate - Registered Devices
 *
 * Lists all devices registered via heartbeat for the authenticated user.
 *
 * GET /api/accountability/devices
 * Requires: Authentication
 *
 * Copyright (c) 2025 Thoughtful App Co. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../lib/auth-middleware';

interface Env extends AuthEnv {
  BILLING_DB: any;
}

const CORS_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function onRequestGet(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const { request, env } = context;

  try {
    const authResult = await validateAuth(request, env);
    if (!authResult.success) return authResult.response;
    const { auth } = authResult;

    const devices = await env.BILLING_DB.prepare(
      `SELECT device_id, device_type, browser_name, browser_version,
              os_name, os_version, last_heartbeat_at, first_seen_at, is_active
       FROM device_heartbeats
       WHERE user_id = ?
       ORDER BY last_heartbeat_at DESC`
    )
      .bind(auth.userId)
      .all();

    return new Response(
      JSON.stringify({
        devices: devices.results?.map((d: any) => ({
          deviceId: d.device_id,
          deviceType: d.device_type,
          browserInfo: {
            name: d.browser_name,
            version: d.browser_version,
          },
          osInfo: {
            name: d.os_name,
            version: d.os_version,
          },
          lastHeartbeatAt: d.last_heartbeat_at,
          firstSeenAt: d.first_seen_at,
          isActive: d.is_active === 1,
        })) || [],
      }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error('Get devices error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to fetch devices' }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
