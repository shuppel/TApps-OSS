/**
 * Brain Gate - Accountability Heartbeat
 *
 * Receives periodic heartbeats from the extension to confirm it's still installed.
 * If heartbeats stop for >24 hours, server assumes extension was deleted and
 * notifies accountability buddies.
 *
 * POST /api/accountability/heartbeat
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
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

interface HeartbeatPayload {
  deviceId: string;
  browserInfo: {
    name: string;
    version: string;
    userAgent: string;
  };
  osInfo: {
    name: string;
    version: string;
  };
  extensionVersion: string;
}

export async function onRequestPost(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const { request, env } = context;

  try {
    // Validate authentication
    const authResult = await validateAuth(request, env);
    if (!authResult.success) return authResult.response;
    const { auth } = authResult;

    // Parse request body
    const payload: HeartbeatPayload = await request.json();

    if (!payload.deviceId) {
      return new Response(
        JSON.stringify({ error: 'deviceId is required' }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const now = Date.now();

    // Check if device already exists
    const existing = await env.BILLING_DB.prepare(
      'SELECT id, is_active FROM device_heartbeats WHERE user_id = ? AND device_id = ?'
    )
      .bind(auth.userId, payload.deviceId)
      .first();

    if (existing) {
      // Update existing device
      await env.BILLING_DB.prepare(
        `UPDATE device_heartbeats SET
          browser_name = ?,
          browser_version = ?,
          os_name = ?,
          os_version = ?,
          extension_version = ?,
          user_agent = ?,
          last_heartbeat_at = ?,
          is_active = 1,
          deletion_detected_at = NULL,
          updated_at = ?
        WHERE id = ?`
      )
        .bind(
          payload.browserInfo?.name || null,
          payload.browserInfo?.version || null,
          payload.osInfo?.name || null,
          payload.osInfo?.version || null,
          payload.extensionVersion || null,
          payload.browserInfo?.userAgent || null,
          now,
          now,
          existing.id
        )
        .run();

      return new Response(
        JSON.stringify({
          received: true,
          serverTime: now,
          deviceRegistered: true,
        }),
        { status: 200, headers: CORS_HEADERS }
      );
    }

    // Create new device record
    const deviceRecordId = crypto.randomUUID();
    await env.BILLING_DB.prepare(
      `INSERT INTO device_heartbeats (
        id, user_id, device_id, device_type,
        browser_name, browser_version, os_name, os_version,
        extension_version, user_agent,
        last_heartbeat_at, first_seen_at, is_active,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    )
      .bind(
        deviceRecordId,
        auth.userId,
        payload.deviceId,
        'chrome_extension',
        payload.browserInfo?.name || null,
        payload.browserInfo?.version || null,
        payload.osInfo?.name || null,
        payload.osInfo?.version || null,
        payload.extensionVersion || null,
        payload.browserInfo?.userAgent || null,
        now,
        now,
        now,
        now
      )
      .run();

    return new Response(
      JSON.stringify({
        received: true,
        serverTime: now,
        deviceRegistered: true,
      }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error('Heartbeat error:', error);
    return new Response(
      JSON.stringify({ error: 'Heartbeat failed' }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
