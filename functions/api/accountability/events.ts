/**
 * Brain Gate - Accountability Events
 *
 * Lists accountability events (deletions, notifications, etc.)
 *
 * GET /api/accountability/events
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

    const url = new URL(request.url);
    const eventType = url.searchParams.get('type');
    const limit = parseInt(url.searchParams.get('limit') || '20', 10);
    const offset = parseInt(url.searchParams.get('offset') || '0', 10);

    let query = `
      SELECT id, event_type, device_id, metadata, buddies_notified, created_at
      FROM accountability_events
      WHERE user_id = ?
    `;
    const params: any[] = [auth.userId];

    if (eventType) {
      query += ' AND event_type = ?';
      params.push(eventType);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(Math.min(limit, 100), offset);

    const events = await env.BILLING_DB.prepare(query)
      .bind(...params)
      .all();

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM accountability_events WHERE user_id = ?';
    const countParams: any[] = [auth.userId];
    if (eventType) {
      countQuery += ' AND event_type = ?';
      countParams.push(eventType);
    }
    const countResult = await env.BILLING_DB.prepare(countQuery)
      .bind(...countParams)
      .first();

    return new Response(
      JSON.stringify({
        events: events.results?.map((e: any) => ({
          id: e.id,
          eventType: e.event_type,
          deviceId: e.device_id,
          metadata: JSON.parse(e.metadata || '{}'),
          buddiesNotified: JSON.parse(e.buddies_notified || '[]'),
          createdAt: e.created_at,
        })) || [],
        total: countResult?.total || 0,
      }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error('Get events error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to fetch events' }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
