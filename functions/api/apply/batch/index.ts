/**
 * Batch Job Creation API
 *
 * POST /api/apply/batch
 *
 * Creates a new batch processing job. Reserves credits up front (20% discount).
 * The actual processing happens asynchronously - clients poll /api/apply/batch/:id/status
 * or stream progress from /api/apply/batch/:id/stream (SSE).
 *
 * NOTE: Full async execution requires Cloudflare Queues.
 * See EXTERNAL_SETUP.md for configuration instructions.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import {
  validateAuth,
  hasSubscription,
  getTokenBalance,
  deductTokens,
} from '../../../lib/auth-middleware';
import { createLogger } from '../../../lib/logger';

const log = createLogger('Apply:Batch');

interface Env {
  JWT_SECRET: string;
  AUTH_DB: any;
  BILLING_DB: any;
  // Cloudflare Queue binding (wrangler.toml: [[queues.producers]])
  APPLY_BATCH_QUEUE?: { send: (msg: unknown) => Promise<void> };
}

// Credit costs — all operations are 1 token except full evaluation (3).
// auto_apply bundles cover letter + PDF + browser form-fill into 1 token.
const CREDIT_COSTS = {
  portal_scan: 1,
  job_evaluation: 3,
  quick_evaluation: 1,
  auto_apply: 1,
  cover_letter: 1,
  generate_resume: 1,
  batch_discount: 0.8, // 20% off
} as const;

const BatchCreateSchema = z.object({
  type: z.enum(['scan', 'evaluate', 'generate_resume', 'generate_cover_letter', 'auto_apply']),
  config: z.object({
    targetIds: z.array(z.string()).optional(),
    jobIds: z.array(z.string()).optional(),
    archetype: z.string().optional(),
    quickMode: z.boolean().optional().default(false),
  }),
});

export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;

  // Auth
  const authResult = await validateAuth(request, env);
  if (!authResult.success) return authResult.response;
  const { auth } = authResult;

  // Subscription check
  if (!auth.subscriptions.includes('taco_club')) {
    const subCheck = hasSubscription(auth, ['tenure_extras']);
    if (!subCheck.hasAccess) {
      return jsonError('Subscription required', 'SUBSCRIPTION_REQUIRED', 403);
    }
  }

  // Parse request
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid JSON', 'VALIDATION_ERROR', 400);
  }

  const validation = BatchCreateSchema.safeParse(body);
  if (!validation.success) {
    return jsonError('Invalid request', 'VALIDATION_ERROR', 400, validation.error.errors);
  }

  const { type, config } = validation.data;

  // Count items and calculate credit cost
  const itemCount = Math.max(config.targetIds?.length || 0, config.jobIds?.length || 0);

  if (itemCount === 0) {
    return jsonError('Batch must contain at least one item', 'EMPTY_BATCH', 400);
  }

  // Per-item cost
  const perItemCost =
    type === 'scan'
      ? CREDIT_COSTS.portal_scan
      : type === 'auto_apply'
        ? CREDIT_COSTS.auto_apply
        : type === 'evaluate'
          ? config.quickMode
            ? CREDIT_COSTS.quick_evaluation
            : CREDIT_COSTS.job_evaluation
          : type === 'generate_cover_letter'
            ? CREDIT_COSTS.cover_letter
            : CREDIT_COSTS.generate_resume;

  // Apply 20% batch discount
  const isUnlimited = auth.subscriptions.includes('taco_club');
  const rawCost = Math.ceil(itemCount * perItemCost * CREDIT_COSTS.batch_discount);
  const totalCost = isUnlimited ? 0 : rawCost;

  // Check and reserve credits
  if (!isUnlimited) {
    const balance = await getTokenBalance(auth.userId, env);
    if (balance < totalCost) {
      return jsonError(
        `Insufficient tokens. Batch requires ${totalCost} tokens (${itemCount} items × ${perItemCost} × 0.8 discount), you have ${balance}.`,
        'INSUFFICIENT_TOKENS',
        402,
        { balance, required: totalCost }
      );
    }

    const deductResult = await deductTokens(auth.userId, totalCost, `batch_${type}`, env);
    if (!deductResult.success) return deductResult.response;
  }

  // Build batch items
  const items = buildBatchItems(type, config);

  // Persist batch to D1 (use BILLING_DB as general data store)
  const batchId = crypto.randomUUID();
  const now = Date.now();

  const batchRow = {
    id: batchId,
    userId: auth.userId,
    type,
    config: JSON.stringify(config),
    status: 'queued',
    progress: 0,
    items: JSON.stringify(items),
    creditsReserved: totalCost,
    creditsUsed: 0,
    createdAt: now,
  };

  try {
    await env.BILLING_DB.prepare(
      `INSERT INTO apply_batches (id, user_id, type, config, status, progress, items, credits_reserved, credits_used, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        batchRow.id,
        batchRow.userId,
        batchRow.type,
        batchRow.config,
        batchRow.status,
        batchRow.progress,
        batchRow.items,
        batchRow.creditsReserved,
        batchRow.creditsUsed,
        batchRow.createdAt
      )
      .run();
  } catch (err) {
    log.error('Failed to persist batch', err);
    // Refund tokens if we already deducted them
    if (!isUnlimited && totalCost > 0) {
      // Best-effort refund - if this fails we log it for manual correction
      try {
        await env.BILLING_DB.prepare(
          `UPDATE credits SET balance = balance + ?, updated_at = ? WHERE user_id = ?`
        )
          .bind(totalCost, Date.now(), auth.userId)
          .run();
        log.info('Batch creation failed - tokens refunded', {
          userId: auth.userId,
          amount: totalCost,
        });
      } catch (refundErr) {
        log.error('Token refund failed!', { userId: auth.userId, amount: totalCost, refundErr });
      }
    }
    return jsonError('Failed to create batch', 'DB_ERROR', 500);
  }

  // Enqueue for async processing (if queue available)
  if (env.APPLY_BATCH_QUEUE) {
    try {
      await env.APPLY_BATCH_QUEUE.send({
        batchId,
        userId: auth.userId,
        type,
        config,
        items,
      });
      log.info('Batch enqueued', { batchId, itemCount: items.length });
    } catch (queueErr) {
      // Queue failure is non-fatal - batch will remain in 'queued' state
      // and can be retried via the status endpoint
      log.error('Failed to enqueue batch (will retry on next poll)', queueErr);
    }
  } else {
    log.warn('APPLY_BATCH_QUEUE not configured - batch processing requires Cloudflare Queues');
  }

  return new Response(
    JSON.stringify({
      success: true,
      batch: {
        id: batchId,
        type,
        config,
        status: 'queued',
        progress: 0,
        items: items.map((i) => ({ ...i, input: undefined })), // Strip input data from response
        createdAt: new Date(now).toISOString(),
        creditsReserved: totalCost,
        creditsUsed: 0,
      },
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
}

function buildBatchItems(
  type: string,
  config: { targetIds?: string[]; jobIds?: string[]; archetype?: string; quickMode?: boolean }
) {
  const ids = type === 'scan' ? config.targetIds || [] : config.jobIds || [];

  return ids.map((id) => ({
    id: crypto.randomUUID(),
    status: 'pending' as const,
    input: { id, archetype: config.archetype, quickMode: config.quickMode },
  }));
}

function jsonError(message: string, code: string, status: number, details?: unknown): Response {
  return new Response(JSON.stringify({ error: message, code, ...(details ? { details } : {}) }), {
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
