/**
 * Brain Gate - Request Deletion Code
 *
 * Generates a cryptographically random 50-character code that the user
 * must manually type into the Brain Gate extension to unlock settings.
 * The code is displayed in a non-copyable format on the TACo web app.
 *
 * POST /api/brain-gate/request-deletion-code
 * Requires: Authentication + brain_gate or taco_club subscription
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

const CODE_LENGTH = 50;
const CODE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const MAX_CODES_PER_HOUR = 3;
const CODE_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';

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

    // Check subscription: taco_club or brain_gate
    if (
      !auth.subscriptions.includes('taco_club') &&
      !auth.subscriptions.includes('brain_gate')
    ) {
      return new Response(
        JSON.stringify({
          error: 'Brain Gate subscription required',
          code: 'SUBSCRIPTION_REQUIRED',
          message:
            'You need a Brain Gate subscription or TACo Club membership to manage settings.',
        }),
        { status: 403, headers: CORS_HEADERS },
      );
    }

    // Rate limit: max 3 code requests per hour
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const recentCodes = await env.BILLING_DB.prepare(
      'SELECT COUNT(*) as count FROM deletion_codes WHERE user_id = ? AND created_at > ?',
    )
      .bind(auth.userId, oneHourAgo)
      .first();

    if ((recentCodes?.count as number) >= MAX_CODES_PER_HOUR) {
      return new Response(
        JSON.stringify({
          error: 'Too many code requests. Please try again in an hour.',
          code: 'RATE_LIMITED',
        }),
        { status: 429, headers: CORS_HEADERS },
      );
    }

    // Generate 50-char random code
    const codeArray = new Uint8Array(CODE_LENGTH);
    crypto.getRandomValues(codeArray);
    const code = Array.from(codeArray)
      .map((b) => CODE_CHARS[b % CODE_CHARS.length])
      .join('');

    // Hash the code with SHA-256
    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest(
      'SHA-256',
      encoder.encode(code),
    );
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const codeHash = hashArray
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    const codeId = crypto.randomUUID();
    const now = Date.now();
    const expiresAt = now + CODE_TTL_MS;

    // Store the hash in the database (never the plain code)
    await env.BILLING_DB.prepare(
      'INSERT INTO deletion_codes (id, user_id, code_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
    )
      .bind(codeId, auth.userId, codeHash, expiresAt, now)
      .run();

    // Clean up expired codes for this user
    await env.BILLING_DB.prepare(
      'DELETE FROM deletion_codes WHERE user_id = ? AND expires_at < ? AND used_at IS NULL',
    )
      .bind(auth.userId, now)
      .run();

    return new Response(
      JSON.stringify({
        codeId,
        code, // Returned to the TACo web UI which renders it non-copyable
        expiresAt,
        expiresInMinutes: 15,
      }),
      { status: 200, headers: CORS_HEADERS },
    );
  } catch (error) {
    console.error('Request deletion code error:', error);
    return new Response(
      JSON.stringify({
        error: 'Failed to generate deletion code',
        code: 'INTERNAL_ERROR',
      }),
      { status: 500, headers: CORS_HEADERS },
    );
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
