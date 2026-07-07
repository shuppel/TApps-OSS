/**
 * Delete Account API
 *
 * Permanently deletes a user's account after verifying:
 * 1. Valid session token (authenticated user)
 * 2. Correct 6-digit email verification code
 * 3. Exact confirmation phrase "DELETE MY ACCOUNT"
 *
 * On success:
 * - Cancels all active Stripe subscriptions immediately
 * - Soft-deletes user record (is_deleted = 1, deleted_at = now)
 * - Marks all subscriptions as cancelled in billing DB
 *
 * POST /api/auth/delete-account
 * Headers: Authorization: Bearer <session_token>
 * Body: { code: string, confirmationPhrase: string }
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import Stripe from 'stripe';
import { authLog } from '../../lib/logger';
import { validateAuth, type AuthEnv } from '../../lib/auth-middleware';
import { getStripeClient, type StripeEnv } from '../../lib/stripe';

interface Env extends AuthEnv, StripeEnv {
  RATE_LIMIT: KVNamespace;
}

const CONFIRMATION_PHRASE = 'DELETE MY ACCOUNT';

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;

  try {
    // Step 1: Validate authentication
    const authResult = await validateAuth(request, env);
    if (!authResult.success) {
      return authResult.response;
    }

    const { userId, email } = authResult.auth;

    // Step 2: Parse and validate request body
    const body = await request.json().catch(() => ({}));
    const { code, confirmationPhrase } = body as {
      code?: string;
      confirmationPhrase?: string;
    };

    if (!code || !confirmationPhrase) {
      return new Response(
        JSON.stringify({
          error: 'Missing required fields',
          code: 'INVALID_REQUEST',
          message: 'Both verification code and confirmation phrase are required.',
        }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Step 3: Verify confirmation phrase
    if (confirmationPhrase.trim() !== CONFIRMATION_PHRASE) {
      return new Response(
        JSON.stringify({
          error: 'Invalid confirmation phrase',
          code: 'INVALID_CONFIRMATION',
          message: `Please type exactly: ${CONFIRMATION_PHRASE}`,
        }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Step 4: Verify deletion code from KV
    const codeKey = `deletion-code-value:${userId}`;
    const storedData = await env.RATE_LIMIT.get(codeKey);

    if (!storedData) {
      return new Response(
        JSON.stringify({
          error: 'Code expired or not found',
          code: 'CODE_EXPIRED',
          message: 'Your verification code has expired. Please request a new one.',
        }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const parsedData = JSON.parse(storedData) as {
      code: string;
      email: string;
      userId: string;
    };

    if (parsedData.code !== code.trim()) {
      return new Response(
        JSON.stringify({
          error: 'Invalid verification code',
          code: 'INVALID_CODE',
          message: 'The verification code you entered is incorrect.',
        }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Verify the code belongs to this user
    if (parsedData.userId !== userId || parsedData.email !== email) {
      authLog.warn('Deletion code user mismatch', {
        codeUserId: parsedData.userId,
        requestUserId: userId,
      });
      return new Response(
        JSON.stringify({
          error: 'Invalid verification code',
          code: 'INVALID_CODE',
          message: 'The verification code you entered is incorrect.',
        }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Consume the code (delete from KV so it can't be reused)
    await env.RATE_LIMIT.delete(codeKey);

    authLog.info('Account deletion verified, proceeding', { userId, email });

    // Step 5: Cancel all active Stripe subscriptions
    const activeSubscriptions = await env.BILLING_DB.prepare(
      `SELECT DISTINCT stripe_subscription_id
       FROM subscriptions
       WHERE user_id = ? AND status IN ('active', 'trialing') AND stripe_subscription_id IS NOT NULL`
    )
      .bind(userId)
      .all();

    const stripe = getStripeClient(env);
    const cancelResults: Array<{ id: string; status: string; error?: string }> = [];

    for (const row of activeSubscriptions.results || []) {
      const subId = (row as { stripe_subscription_id: string }).stripe_subscription_id;
      if (!subId) continue;

      try {
        await stripe.subscriptions.cancel(subId);
        cancelResults.push({ id: subId, status: 'cancelled' });
        authLog.info('Cancelled Stripe subscription', { userId, subscriptionId: subId });
      } catch (stripeError) {
        // Log but don't fail the deletion — the subscription may already be cancelled
        const errorMessage =
          stripeError instanceof Stripe.errors.StripeError
            ? stripeError.message
            : 'Unknown Stripe error';
        authLog.warn('Failed to cancel Stripe subscription', {
          userId,
          subscriptionId: subId,
          error: errorMessage,
        });
        cancelResults.push({ id: subId, status: 'error', error: errorMessage });
      }
    }

    // Step 6: Mark all subscriptions as cancelled in billing DB
    const now = Date.now();
    await env.BILLING_DB.prepare(
      `UPDATE subscriptions
       SET status = 'cancelled', cancelled_at = ?, updated_at = ?
       WHERE user_id = ? AND status IN ('active', 'trialing')`
    )
      .bind(now, now, userId)
      .run();

    // Step 7: Soft-delete user in auth DB
    await env.AUTH_DB.prepare(`UPDATE users SET is_deleted = 1, deleted_at = ? WHERE id = ?`)
      .bind(now, userId)
      .run();

    authLog.info('Account deleted successfully', {
      userId,
      email,
      subscriptionsCancelled: cancelResults.length,
      cancelResults,
    });

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Your account has been deleted.',
        details: {
          subscriptionsCancelled: cancelResults.filter((r) => r.status === 'cancelled').length,
          subscriptionErrors: cancelResults.filter((r) => r.status === 'error').length,
        },
      }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    authLog.error('Account deletion failed:', error);
    return new Response(
      JSON.stringify({
        error: 'Account deletion failed',
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred. Please try again or contact support.',
      }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
