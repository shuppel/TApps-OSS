/**
 * Manual Subscription Fix (Admin Only)
 *
 * POST /api/admin/fix-subscription
 * Body: { email: string, products: string[], stripeCustomerId?: string }
 *
 * This is a TEMPORARY admin endpoint to fix accounts affected by the
 * webhook redirect issue. Should be removed after all affected users are fixed.
 *
 * SECURITY: In production, this should require admin authentication.
 */

import { billingLog } from '../../lib/logger';

interface Env {
  BILLING_DB: D1Database;
  ADMIN_SECRET?: string; // Optional: for simple auth
}

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;

  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };

  try {
    const body = (await request.json()) as {
      email: string;
      products: string[];
      stripeCustomerId?: string;
      secret?: string;
    };

    const { email, products, stripeCustomerId, secret } = body;

    if (!email || !products || !Array.isArray(products)) {
      return new Response(JSON.stringify({ error: 'Missing required fields: email, products' }), {
        status: 400,
        headers,
      });
    }

    // Simple secret check (set ADMIN_SECRET in Cloudflare env vars for protection)
    if (env.ADMIN_SECRET && secret !== env.ADMIN_SECRET) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers });
    }

    billingLog.info('Manual subscription fix requested', { email, products });

    // Find user by email
    const userResult = await env.BILLING_DB.prepare(`SELECT id FROM users WHERE email = ?`)
      .bind(email)
      .first();

    if (!userResult) {
      return new Response(JSON.stringify({ error: 'User not found', email }), {
        status: 404,
        headers,
      });
    }

    const userId = userResult.id as string;
    const results: { product: string; status: string; error?: string }[] = [];

    // Add each subscription
    for (const product of products) {
      try {
        // Check if subscription already exists
        const existing = await env.BILLING_DB.prepare(
          `SELECT id FROM subscriptions 
           WHERE user_id = ? AND product = ? AND status = 'active'`
        )
          .bind(userId, product)
          .first();

        if (existing) {
          results.push({ product, status: 'already_exists' });
          continue;
        }

        // Insert new subscription
        const now = Date.now();
        const oneYearFromNow = now + 365 * 24 * 60 * 60 * 1000;

        await env.BILLING_DB.prepare(
          `INSERT INTO subscriptions (
            id, user_id, product, status,
            stripe_customer_id, stripe_subscription_id, stripe_price_id,
            current_period_start, current_period_end,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(
            crypto.randomUUID(),
            userId,
            product,
            'active',
            stripeCustomerId || `manual_${now}`,
            `manual_${product}_${now}`,
            'manual_price',
            now,
            oneYearFromNow,
            now,
            now
          )
          .run();

        results.push({ product, status: 'created' });
        billingLog.info(`Manual subscription created`, { userId, email, product });
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        results.push({ product, status: 'error', error: errorMsg });
        billingLog.error(`Failed to create manual subscription`, {
          userId,
          email,
          product,
          error: errorMsg,
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        userId,
        email,
        results,
      }),
      { status: 200, headers }
    );
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    billingLog.error('Manual subscription fix failed:', { error: errorMsg });
    return new Response(JSON.stringify({ error: 'Internal server error', details: errorMsg }), {
      status: 500,
      headers,
    });
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
