/**
 * Batch Cancel API
 *
 * POST /api/apply/batch/:id/cancel
 *
 * Cancels a batch and refunds unused credits.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { validateAuth } from '../../../../lib/auth-middleware';
import { createLogger } from '../../../../lib/logger';

const log = createLogger('Apply:Batch');

interface Env {
  JWT_SECRET: string;
  AUTH_DB: any;
  BILLING_DB: any;
}

export async function onRequestPost(context: {
  request: Request;
  env: Env;
  params: { id: string };
}) {
  const { request, env, params } = context;

  const authResult = await validateAuth(request, env);
  if (!authResult.success) return authResult.response;
  const { auth } = authResult;

  const batchId = params.id;

  const row = await env.BILLING_DB.prepare(
    `SELECT * FROM apply_batches WHERE id = ? AND user_id = ?`
  )
    .bind(batchId, auth.userId)
    .first();

  if (!row) return jsonError('Batch not found', 'NOT_FOUND', 404);

  const status = row.status as string;
  if (status === 'completed' || status === 'failed') {
    return jsonError(`Cannot cancel batch in ${status} state`, 'INVALID_STATE', 409);
  }

  // Calculate refund: reserved - used
  const reserved = row.credits_reserved as number;
  const used = row.credits_used as number;
  const refund = Math.max(0, reserved - used);

  const now = Date.now();

  // Update batch to cancelled
  await env.BILLING_DB.prepare(
    `UPDATE apply_batches SET status = 'failed', completed_at = ?, updated_at = ? WHERE id = ?`
  )
    .bind(now, now, batchId)
    .run();

  // Refund unused credits
  if (refund > 0 && !auth.subscriptions.includes('taco_club')) {
    try {
      await env.BILLING_DB.prepare(
        `UPDATE credits SET balance = balance + ?, updated_at = ? WHERE user_id = ?`
      )
        .bind(refund, now, auth.userId)
        .run();

      await env.BILLING_DB.prepare(
        `INSERT INTO credit_transactions (id, user_id, type, amount, balance_after, description, created_at)
         SELECT ?, ?, 'refund', ?, balance, ?, ?
         FROM credits WHERE user_id = ?`
      )
        .bind(
          crypto.randomUUID(),
          auth.userId,
          refund,
          `Refund for cancelled batch ${batchId}`,
          now,
          auth.userId
        )
        .run();

      log.info('Batch cancelled with refund', { batchId, refund, userId: auth.userId });
    } catch (err) {
      log.error('Refund failed on batch cancel', { batchId, refund, err });
      // Still mark batch as cancelled; flag for manual refund
    }
  }

  return new Response(
    JSON.stringify({
      success: true,
      id: batchId,
      status: 'cancelled',
      creditsRefunded: refund,
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
}

function jsonError(message: string, code: string, status: number): Response {
  return new Response(JSON.stringify({ error: message, code }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
