/**
 * Poll Auth Status API
 *
 * Allows browser extensions to poll for magic link verification status.
 * Used when the extension can't receive a direct callback.
 *
 * GET /api/auth/poll?requestId=xxx
 *
 * Returns:
 * - { status: "pending" } - Magic link not yet clicked
 * - { status: "verified", sessionToken: "xxx" } - User verified, here's the token
 * - { status: "expired" } - Request expired (15 min timeout)
 * - { status: "invalid" } - Unknown requestId
 *
 * POST /api/auth/poll?requestId=xxx
 *
 * Called when user clicks magic link in email. Verifies the request and creates
 * a session token if valid.
 *
 * Returns:
 * - { sessionToken: "..." } - Successfully verified
 * - 400 error if requestId missing
 * - 401 error if request expired or invalid
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { authLog } from '../../lib/logger';
import type { AuthEnv } from '../../lib/auth-config';
import { getJwtSecretEncoded } from '../../lib/auth-config';
import { SignJWT } from 'jose';

interface Env extends AuthEnv {
  AUTH_DB: D1Database;
  BILLING_DB: D1Database;
  RATE_LIMIT: KVNamespace; // Reusing RATE_LIMIT KV for auth requests
}

// Auth request states stored in KV
// Key: `auth:request:{requestId}`
// Value: JSON { email, status: "pending"|"verified", sessionToken?: string, expiresAt: number }

// Allowed origins for CORS
const ALLOWED_ORIGINS = [
  'https://www.thoughtfulapp.co',
  'https://staging.thoughtfulapp.co',
  'http://localhost:8787',
];

/**
 * Get CORS headers based on request origin
 * Validates browser extension origins and web app origins
 */
function getCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin');
  let allowOrigin: string;

  if (
    origin &&
    (ALLOWED_ORIGINS.includes(origin) ||
      origin.startsWith('chrome-extension://') ||
      origin.startsWith('moz-extension://') ||
      origin.startsWith('safari-web-extension://'))
  ) {
    allowOrigin = origin;
  } else {
    allowOrigin = ALLOWED_ORIGINS[0]; // Default to main web app
  }

  return {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

export async function onRequestGet(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;
  const headers = getCorsHeaders(request);

  try {
    const url = new URL(request.url);
    const requestId = url.searchParams.get('requestId');

    if (!requestId) {
      return new Response(
        JSON.stringify({ error: 'Missing requestId parameter', code: 'MISSING_REQUEST_ID' }),
        { status: 400, headers }
      );
    }

    // Look up the auth request in KV
    const kvKey = `auth:request:${requestId}`;
    const storedData = await env.RATE_LIMIT.get(kvKey);

    if (!storedData) {
      return new Response(JSON.stringify({ status: 'invalid' }), { status: 200, headers });
    }

    const authRequest = JSON.parse(storedData) as {
      email: string;
      status: 'pending' | 'verified';
      sessionToken?: string;
      expiresAt: number;
    };

    // Check if expired
    if (Date.now() > authRequest.expiresAt) {
      // Clean up expired request
      await env.RATE_LIMIT.delete(kvKey);
      return new Response(JSON.stringify({ status: 'expired' }), { status: 200, headers });
    }

    // Check status
    if (authRequest.status === 'verified' && authRequest.sessionToken) {
      // User has verified - return the session token and clean up
      await env.RATE_LIMIT.delete(kvKey);

      authLog.info('Auth poll: returning verified session', {
        requestId: requestId.slice(0, 8) + '...',
        email: authRequest.email,
      });

      return new Response(
        JSON.stringify({
          status: 'verified',
          sessionToken: authRequest.sessionToken,
        }),
        { status: 200, headers }
      );
    }

    // Still pending
    return new Response(JSON.stringify({ status: 'pending' }), { status: 200, headers });
  } catch (error) {
    authLog.error('Auth poll error:', error);
    return new Response(JSON.stringify({ error: 'Internal error', code: 'INTERNAL_ERROR' }), {
      status: 500,
      headers,
    });
  }
}

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;
  const headers = getCorsHeaders(request);

  try {
    const url = new URL(request.url);
    const requestId = url.searchParams.get('requestId');

    if (!requestId) {
      return new Response(
        JSON.stringify({ error: 'Missing requestId parameter', code: 'MISSING_REQUEST_ID' }),
        { status: 400, headers }
      );
    }

    // Look up the auth request in KV
    const kvKey = `auth:request:${requestId}`;
    const storedData = await env.RATE_LIMIT.get(kvKey);

    if (!storedData) {
      authLog.warn('Auth poll POST: invalid requestId', {
        requestId: requestId.slice(0, 8) + '...',
      });
      return new Response(
        JSON.stringify({ error: 'Invalid or expired request', code: 'INVALID_REQUEST' }),
        { status: 401, headers }
      );
    }

    const authRequest = JSON.parse(storedData) as {
      email: string;
      status: 'pending' | 'verified';
      sessionToken?: string;
      expiresAt: number;
    };

    // Check if expired
    if (Date.now() > authRequest.expiresAt) {
      // Clean up expired request
      await env.RATE_LIMIT.delete(kvKey);
      authLog.warn('Auth poll POST: request expired', {
        requestId: requestId.slice(0, 8) + '...',
        email: authRequest.email,
      });
      return new Response(JSON.stringify({ error: 'Request expired', code: 'REQUEST_EXPIRED' }), {
        status: 401,
        headers,
      });
    }

    // Check if already verified
    if (authRequest.status === 'verified' && authRequest.sessionToken) {
      authLog.info('Auth poll POST: request already verified', {
        requestId: requestId.slice(0, 8) + '...',
        email: authRequest.email,
      });
      return new Response(JSON.stringify({ sessionToken: authRequest.sessionToken }), {
        status: 200,
        headers,
      });
    }

    // Create or get user in AUTH_DB
    const email = authRequest.email.toLowerCase().trim();

    // Try to find existing user
    const existingUser = await env.AUTH_DB.prepare('SELECT id FROM users WHERE email = ?')
      .bind(email)
      .first<{ id: string }>();

    let userId: string;

    if (existingUser) {
      userId = existingUser.id;
      authLog.info('Auth poll POST: existing user found', { userId });
    } else {
      // Create new user
      userId = crypto.randomUUID();
      const now = new Date().toISOString();

      await env.AUTH_DB.prepare(
        'INSERT INTO users (id, email, created_at, updated_at) VALUES (?, ?, ?, ?)'
      )
        .bind(userId, email, now, now)
        .run();

      authLog.info('Auth poll POST: new user created', { userId, email });
    }

    // Fetch user's active subscriptions from BILLING_DB
    const subscriptionsResult = await env.BILLING_DB.prepare(
      'SELECT product FROM subscriptions WHERE user_id = ? AND status IN (?, ?)'
    )
      .bind(userId, 'active', 'trialing')
      .all<{ product: string }>();

    const activeProducts = subscriptionsResult.results?.map((row) => row.product) ?? [];

    authLog.debug('Auth poll POST: fetched subscriptions', {
      userId,
      subscriptionCount: activeProducts.length,
      subscriptions: activeProducts,
    });

    // Generate JWT session token
    const sessionToken = await new SignJWT({
      userId: userId,
      email: email,
      subscriptions: activeProducts,
      type: 'session',
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('30d')
      .setJti(crypto.randomUUID())
      .sign(getJwtSecretEncoded(env));

    // Update auth request with verified status and session token
    const updatedAuthRequest = {
      ...authRequest,
      status: 'verified',
      sessionToken,
    };

    await env.RATE_LIMIT.put(kvKey, JSON.stringify(updatedAuthRequest), {
      expirationTtl: 300, // Keep for 5 more minutes for polling to retrieve
    });

    authLog.info('Auth poll POST: user verified, token generated', {
      requestId: requestId.slice(0, 8) + '...',
      userId,
      email,
    });

    return new Response(JSON.stringify({ sessionToken }), { status: 200, headers });
  } catch (error) {
    authLog.error('Auth poll POST error:', error);
    return new Response(JSON.stringify({ error: 'Internal error', code: 'INTERNAL_ERROR' }), {
      status: 500,
      headers,
    });
  }
}

// Handle CORS preflight
export async function onRequestOptions(context: { request: Request }): Promise<Response> {
  const headers = getCorsHeaders(context.request);
  return new Response(null, { headers });
}
