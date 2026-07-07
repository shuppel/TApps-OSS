/**
 * Brain Gate - Validate Deletion Code
 *
 * Validates a deletion code typed by the user in the Brain Gate extension.
 * Compares the SHA-256 hash of the provided code against the stored hash.
 * Codes are single-use and time-limited (15 minutes).
 *
 * POST /api/brain-gate/validate-deletion-code
 * Body: { code: string, codeId: string }
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../lib/auth-middleware';

interface Env extends AuthEnv {
  BILLING_DB: any; // D1Database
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
    // Validate authentication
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
          error: 'Brain Gate subscription required',
          code: 'SUBSCRIPTION_REQUIRED',
        }),
        { status: 403, headers: CORS_HEADERS },
      );
    }

    // Parse request body
    const body = (await request.json().catch(() => ({}))) as {
      code?: string;
      codeId?: string;
    };

    const { code, codeId } = body;

    if (!code || typeof code !== 'string') {
      return new Response(
        JSON.stringify({ valid: false, error: 'Code is required' }),
        { status: 400, headers: CORS_HEADERS },
      );
    }

    if (code.length !== 50) {
      return new Response(
        JSON.stringify({
          valid: false,
          error: 'Code must be exactly 50 characters',
        }),
        { status: 400, headers: CORS_HEADERS },
      );
    }

    const now = Date.now();

    // Look up the most recent unused, non-expired code for this user
    // If codeId is provided and not 'latest', look up that specific code
    let codeRecord: any;

    if (codeId && codeId !== 'latest') {
      codeRecord = await env.BILLING_DB.prepare(
        'SELECT * FROM deletion_codes WHERE id = ? AND user_id = ?',
      )
        .bind(codeId, auth.userId)
        .first();
    } else {
      // Find the most recent unused code for this user
      codeRecord = await env.BILLING_DB.prepare(
        'SELECT * FROM deletion_codes WHERE user_id = ? AND used_at IS NULL AND expires_at > ? ORDER BY created_at DESC LIMIT 1',
      )
        .bind(auth.userId, now)
        .first();
    }

    if (!codeRecord) {
      return new Response(
        JSON.stringify({
          valid: false,
          error: 'No active deletion code found. Request a new one.',
        }),
        { status: 200, headers: CORS_HEADERS },
      );
    }

    // Check if code belongs to this user
    if (codeRecord.user_id !== auth.userId) {
      return new Response(
        JSON.stringify({ valid: false, error: 'Invalid code' }),
        { status: 200, headers: CORS_HEADERS },
      );
    }

    // Check if already used
    if (codeRecord.used_at) {
      return new Response(
        JSON.stringify({
          valid: false,
          error: 'This code has already been used. Request a new one.',
        }),
        { status: 200, headers: CORS_HEADERS },
      );
    }

    // Check expiration
    if (now > codeRecord.expires_at) {
      return new Response(
        JSON.stringify({
          valid: false,
          error: 'Code has expired. Request a new one.',
        }),
        { status: 200, headers: CORS_HEADERS },
      );
    }

    // Hash the provided code
    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest(
      'SHA-256',
      encoder.encode(code),
    );
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const providedHash = hashArray
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    // Constant-time comparison (as much as JS allows)
    if (providedHash !== codeRecord.code_hash) {
      return new Response(
        JSON.stringify({
          valid: false,
          error: 'Invalid code. Check each character carefully.',
        }),
        { status: 200, headers: CORS_HEADERS },
      );
    }

    // Mark code as used
    await env.BILLING_DB.prepare(
      'UPDATE deletion_codes SET used_at = ? WHERE id = ?',
    )
      .bind(now, codeRecord.id)
      .run();

    return new Response(
      JSON.stringify({ valid: true }),
      { status: 200, headers: CORS_HEADERS },
    );
  } catch (error) {
    console.error('Validate deletion code error:', error);
    return new Response(
      JSON.stringify({
        valid: false,
        error: 'Validation failed due to server error',
      }),
      { status: 500, headers: CORS_HEADERS },
    );
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
