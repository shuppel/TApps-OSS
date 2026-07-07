/**
 * Brain Gate - Buddy Verification
 *
 * Verifies an accountability buddy via email verification token.
 * This is called when a buddy clicks the verification link in their email.
 *
 * GET /api/accountability/buddies/verify?token=<verification_token>
 * No authentication required (public endpoint with token verification)
 *
 * Copyright (c) 2025 Thoughtful App Co. All rights reserved.
 */

interface Env {
  AUTH_DB: any;
  BILLING_DB: any;
}

const CORS_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function onRequestGet(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;

  try {
    const url = new URL(request.url);
    const token = url.searchParams.get('token');

    if (!token) {
      return new Response(JSON.stringify({ error: 'Verification token is required' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    // Find buddy by verification token
    const buddy = await env.BILLING_DB.prepare(
      `SELECT id, user_id, name, email, verified 
       FROM accountability_buddies 
       WHERE verification_token = ?`
    )
      .bind(token)
      .first();

    if (!buddy) {
      return new Response(JSON.stringify({ error: 'Invalid or expired verification token' }), {
        status: 404,
        headers: CORS_HEADERS,
      });
    }

    if (buddy.verified) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'This buddy has already been verified',
          buddy: {
            name: buddy.name,
            email: buddy.email,
          },
        }),
        { status: 200, headers: CORS_HEADERS }
      );
    }

    // Mark buddy as verified
    const now = Date.now();
    await env.BILLING_DB.prepare(
      `UPDATE accountability_buddies 
       SET verified = 1, verification_token = NULL, updated_at = ?
       WHERE id = ?`
    )
      .bind(now, buddy.id)
      .run();

    // Get user info for the response
    const user = await env.AUTH_DB.prepare('SELECT email FROM users WHERE id = ?')
      .bind(buddy.user_id)
      .first();

    // Log the verification event
    const eventId = crypto.randomUUID();
    await env.BILLING_DB.prepare(
      `INSERT INTO accountability_events (
        id, user_id, event_type, metadata, created_at
      ) VALUES (?, ?, ?, ?, ?)`
    )
      .bind(
        eventId,
        buddy.user_id,
        'buddy_verified',
        JSON.stringify({ buddyId: buddy.id, email: buddy.email }),
        now
      )
      .run();

    return new Response(
      JSON.stringify({
        success: true,
        message: 'You have been verified as an accountability buddy',
        buddy: {
          name: buddy.name,
          email: buddy.email,
        },
        user: {
          email: user?.email || 'Unknown user',
        },
      }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error('Buddy verification error:', error);
    return new Response(JSON.stringify({ error: 'Verification failed' }), {
      status: 500,
      headers: CORS_HEADERS,
    });
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
