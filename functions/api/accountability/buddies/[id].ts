/**
 * Brain Gate - Remove Accountability Buddy
 *
 * DELETE /api/accountability/buddies/:id
 * Requires: Authentication + deletion code
 *
 * Copyright (c) 2025 Thoughtful App Co. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../../lib/auth-middleware';

interface Env extends AuthEnv {
  BILLING_DB: any;
}

const CORS_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const MIN_BUDDIES = 2;

export async function onRequestDelete(context: {
  request: Request;
  env: Env;
  params: { id: string };
}): Promise<Response> {
  const { request, env, params } = context;
  const buddyId = params.id;

  try {
    const authResult = await validateAuth(request, env);
    if (!authResult.success) return authResult.response;
    const { auth } = authResult;

    const { deletionCode } = await request.json();

    if (!deletionCode) {
      return new Response(
        JSON.stringify({ error: 'Deletion code is required' }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Validate deletion code
    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(deletionCode));
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const codeHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    const now = Date.now();
    const validCode = await env.BILLING_DB.prepare(
      `SELECT id FROM deletion_codes 
       WHERE user_id = ? AND code_hash = ? AND expires_at > ? AND used_at IS NULL`
    )
      .bind(auth.userId, codeHash, now)
      .first();

    if (!validCode) {
      return new Response(
        JSON.stringify({ error: 'Invalid or expired deletion code' }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Check if buddy exists and belongs to user
    const buddy = await env.BILLING_DB.prepare(
      'SELECT id, email FROM accountability_buddies WHERE id = ? AND user_id = ?'
    )
      .bind(buddyId, auth.userId)
      .first();

    if (!buddy) {
      return new Response(
        JSON.stringify({ error: 'Buddy not found' }),
        { status: 404, headers: CORS_HEADERS }
      );
    }

    // Check minimum buddies count
    const countResult = await env.BILLING_DB.prepare(
      'SELECT COUNT(*) as count FROM accountability_buddies WHERE user_id = ?'
    )
      .bind(auth.userId)
      .first();

    if ((countResult?.count as number) <= MIN_BUDDIES) {
      return new Response(
        JSON.stringify({ error: `Cannot remove buddy. Minimum ${MIN_BUDDIES} buddies required.` }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Delete the buddy
    await env.BILLING_DB.prepare(
      'DELETE FROM accountability_buddies WHERE id = ?'
    )
      .bind(buddyId)
      .run();

    // Mark deletion code as used
    await env.BILLING_DB.prepare(
      'UPDATE deletion_codes SET used_at = ? WHERE id = ?'
    )
      .bind(now, validCode.id)
      .run();

    // Log event
    await env.BILLING_DB.prepare(
      `INSERT INTO accountability_events (id, user_id, event_type, metadata, created_at)
       VALUES (?, ?, 'buddy_removed', ?, ?)`
    )
      .bind(
        crypto.randomUUID(),
        auth.userId,
        JSON.stringify({ buddyId, email: buddy.email }),
        now
      )
      .run();

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error('Remove buddy error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to remove buddy' }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
