/**
 * Validate Session API
 *
 * Validates a session token and returns user info + subscription status.
 * Called by the client on app load to check if user is logged in.
 *
 * POST /api/auth/validate
 * Headers: Authorization: Bearer <token>
 *
 * Returns: {
 *   userId, email, subscriptions: string[],
 *   subscriptionDetails: Record<string, SubscriptionDetail>
 * }
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { jwtVerify } from 'jose';
import { authLog } from '../../lib/logger';
import { getJwtSecretEncoded, type AuthEnv } from '../../lib/auth-config';

interface Env extends AuthEnv {
  AUTH_DB: D1Database;
  BILLING_DB: D1Database;
}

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
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Dev-Mode',
  };
}

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;

  const headers = getCorsHeaders(request);

  // Extract token from Authorization header
  const authHeader = request.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ error: 'Missing authorization', code: 'UNAUTHORIZED' }), {
      status: 401,
      headers,
    });
  }

  const token = authHeader.replace('Bearer ', '');

  // ========================================================================
  // STEP 1: Verify JWT token (auth errors → 401)
  // Separated from DB queries so D1 errors don't masquerade as auth failures
  // ========================================================================
  let userId: string;
  let email: string;

  try {
    const secret = getJwtSecretEncoded(env);
    const { payload } = await jwtVerify(token, secret);

    if (payload.type !== 'session') {
      authLog.warn('Invalid token type received', { type: payload.type });
      return new Response(JSON.stringify({ error: 'Invalid token type', code: 'INVALID_TOKEN' }), {
        status: 401,
        headers,
      });
    }

    userId = payload.userId as string;
    email = payload.email as string;
  } catch (error) {
    // JWT verification failed - this IS a legitimate auth error → 401
    if (error instanceof Error && error.message.includes('exp')) {
      authLog.info('Session token expired', { tokenPrefix: token.slice(0, 20) + '...' });
      return new Response(JSON.stringify({ error: 'Session expired', code: 'SESSION_EXPIRED' }), {
        status: 401,
        headers,
      });
    }

    authLog.warn('JWT verification failed', {
      error: error instanceof Error ? error.message : 'Unknown',
    });
    return new Response(JSON.stringify({ error: 'Invalid session', code: 'INVALID_SESSION' }), {
      status: 401,
      headers,
    });
  }

  // ========================================================================
  // STEP 2: Fetch user data from D1 (DB errors → 500, NOT 401)
  // D1 cold starts, timeouts, or transient failures must NOT invalidate
  // the user's auth token on the client side.
  // ========================================================================
  try {
    // Fetch subscription data and user info in parallel.
    // These hit separate D1 databases (BILLING_DB and AUTH_DB) and are independent,
    // so parallelizing saves one full D1 round-trip (~50-200ms, more on cold starts).
    const [subscriptions, user] = await Promise.all([
      env.BILLING_DB.prepare(
        `
      SELECT 
        product, 
        status, 
        current_period_end, 
        cancel_at_period_end, 
        lifetime_access,
        total_payments,
        max_payments,
        total_paid_cents
      FROM subscriptions 
      WHERE user_id = ? 
        AND (status IN ('active', 'trialing') OR lifetime_access = 1)
    `
      )
        .bind(userId)
        .all(),
      env.AUTH_DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first(),
    ]);

    const activeProducts = subscriptions.results?.map((s: any) => s.product) || [];

    // Build detailed subscription info for frontend display
    const subscriptionDetails: Record<
      string,
      {
        status: string;
        lifetimeAccess: boolean;
        totalPayments: number | null;
        maxPayments: number | null;
        totalPaidCents: number | null;
        currentPeriodEnd: number | null;
        cancelAtPeriodEnd: boolean;
      }
    > = {};

    for (const sub of subscriptions.results || []) {
      const s = sub as any;
      subscriptionDetails[s.product] = {
        status: s.status,
        lifetimeAccess: s.lifetime_access === 1,
        totalPayments: s.total_payments ?? null,
        maxPayments: s.max_payments ?? null,
        totalPaidCents: s.total_paid_cents ?? null,
        currentPeriodEnd: s.current_period_end ?? null,
        cancelAtPeriodEnd: s.cancel_at_period_end === 1,
      };
    }

    if (!user || user.is_deleted) {
      authLog.warn('User not found or deleted', { userId });
      return new Response(JSON.stringify({ error: 'User not found', code: 'USER_NOT_FOUND' }), {
        status: 401,
        headers,
      });
    }

    return new Response(
      JSON.stringify({
        userId,
        email,
        subscriptions: activeProducts,
        subscriptionDetails,
        stripeCustomerId: user.stripe_customer_id || null,
        createdAt: user.created_at,
      }),
      { status: 200, headers }
    );
  } catch (error) {
    // D1 database error - NOT an auth error. Return 500 so the client
    // knows to retry instead of nuking the auth token.
    authLog.error('Database error during session validation (NOT auth failure)', {
      userId,
      error: error instanceof Error ? error.message : 'Unknown',
      stack: error instanceof Error ? error.stack : undefined,
    });

    return new Response(
      JSON.stringify({
        error: 'Server error during validation',
        code: 'SERVER_ERROR',
        message: 'Your session is valid but we had a temporary server issue. Please retry.',
      }),
      {
        status: 500,
        headers,
      }
    );
  }
}

// Handle CORS preflight
export async function onRequestOptions(context: { request: Request }): Promise<Response> {
  const headers = getCorsHeaders(context.request);
  return new Response(null, { headers });
}
