/**
 * Verify Magic Link API
 *
 * Verifies the magic link token and creates a session.
 * Redirects user back to the app with a session token.
 *
 * GET /api/auth/verify?token=xxx
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { jwtVerify, SignJWT } from 'jose';
import { authLog } from '../../lib/logger';
import { getJwtSecretEncoded, type AuthEnv } from '../../lib/auth-config';

interface Env extends AuthEnv {
  AUTH_DB: D1Database;
  BILLING_DB: D1Database;
  RATE_LIMIT: KVNamespace; // For updating polling status
  FRONTEND_URL?: string; // URL of the frontend app (for redirects after auth)
}

const SESSION_EXPIRY = '30d';

export async function onRequestGet(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);
  const token = url.searchParams.get('token');
  const redirectTo = url.searchParams.get('redirect') || '/';

  // Build base URL for redirects
  // Use FRONTEND_URL if set (for local dev), otherwise use current host (production)
  const baseUrl = env.FRONTEND_URL || `${url.protocol}//${url.host}`;

  if (!token) {
    return Response.redirect(`${baseUrl}/?auth_error=missing_token`, 302);
  }

  try {
    // Verify magic link token
    const secret = getJwtSecretEncoded(env);

    // DEBUG: Log environment info (remove after fixing)
    console.log('[AUTH DEBUG] TACO_ENV:', env.TACO_ENV);
    console.log('[AUTH DEBUG] JWT_SECRET_PROD exists:', !!env.JWT_SECRET_PROD);
    console.log('[AUTH DEBUG] JWT_SECRET_PROD length:', env.JWT_SECRET_PROD?.length || 0);
    console.log('[AUTH DEBUG] Secret bytes length:', secret.length);

    const { payload } = await jwtVerify(token, secret);

    // Validate token type
    if (payload.type !== 'magic-link') {
      return Response.redirect(`${baseUrl}/?auth_error=invalid_token`, 302);
    }

    const userId = payload.userId as string;
    const email = payload.email as string;
    const requestId = payload.requestId as string | undefined;

    // Update last login time
    await env.AUTH_DB.prepare('UPDATE users SET last_login_at = ? WHERE id = ?')
      .bind(Date.now(), userId)
      .run();

    // Get user's active subscriptions from billing DB
    const subscriptions = await env.BILLING_DB.prepare(
      `
      SELECT product, status, current_period_end 
      FROM subscriptions 
      WHERE user_id = ? AND status IN ('active', 'trialing')
    `
    )
      .bind(userId)
      .all();

    const activeProducts = subscriptions.results?.map((s: any) => s.product) || [];

    // Generate session token (30 day expiry)
    const sessionToken = await new SignJWT({
      userId,
      email,
      subscriptions: activeProducts,
      type: 'session',
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime(SESSION_EXPIRY)
      .setIssuedAt()
      .setJti(crypto.randomUUID())
      .sign(secret);

    // Update polling status for browser extensions
    // If this magic link was requested with a requestId, mark it as verified
    if (requestId) {
      const authRequestKey = `auth:request:${requestId}`;
      const existingRequest = await env.RATE_LIMIT.get(authRequestKey);
      
      if (existingRequest) {
        const authRequest = JSON.parse(existingRequest);
        
        // Update status to verified and store the session token
        await env.RATE_LIMIT.put(
          authRequestKey,
          JSON.stringify({
            ...authRequest,
            status: 'verified',
            sessionToken,
          }),
          { expirationTtl: 60 * 5 } // Keep for 5 more minutes for polling
        );
        
        authLog.info('Magic link verified, updated polling status', { 
          requestId: requestId.slice(0, 8) + '...',
          email 
        });
      }
    }

    // Redirect to app with token
    // The client will extract the token from URL and store it
    const redirectUrl = new URL(redirectTo, baseUrl);
    redirectUrl.searchParams.set('auth_token', sessionToken);

    return Response.redirect(redirectUrl.toString(), 302);
  } catch (error) {
    // DEBUG: Detailed error logging (remove after fixing)
    console.error('[AUTH DEBUG] Verification FAILED');
    console.error('[AUTH DEBUG] Error type:', error?.constructor?.name);
    console.error('[AUTH DEBUG] Error message:', error instanceof Error ? error.message : String(error));
    console.error('[AUTH DEBUG] Full error:', error);

    authLog.error('Token verification error:', error);

    // Check if it's an expiration error
    if (error instanceof Error && error.message.includes('exp')) {
      return Response.redirect(`${baseUrl}/?auth_error=expired_token`, 302);
    }

    return Response.redirect(`${baseUrl}/?auth_error=invalid_token`, 302);
  }
}
