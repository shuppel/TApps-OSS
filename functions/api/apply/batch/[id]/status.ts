/**
 * Batch Status API
 *
 * GET /api/apply/batch/:id/status
 *
 * Returns current status and progress of a batch job.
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

export async function onRequestGet(context: {
  request: Request;
  env: Env;
  params: { id: string };
}) {
  const { request, env, params } = context;
  const batchId = params.id;

  const authResult = await validateAuth(request, env);
  if (!authResult.success) return authResult.response;
  const { auth } = authResult;

  try {
    const row = await env.BILLING_DB.prepare(
      `SELECT * FROM apply_batches WHERE id = ? AND user_id = ?`
    )
      .bind(batchId, auth.userId)
      .first();

    if (!row) {
      return jsonError('Batch not found', 'NOT_FOUND', 404);
    }

    const items = JSON.parse(row.items as string) as any[];
    const completed = items.filter((i) => i.status === 'completed').length;
    const failed = items.filter((i) => i.status === 'failed').length;
    const total = items.length;

    log.debug('Batch status', { batchId, status: row.status, progress: row.progress });

    return new Response(
      JSON.stringify({
        id: row.id,
        type: row.type,
        status: row.status,
        progress: row.progress,
        items: {
          total,
          completed,
          failed,
          pending: total - completed - failed,
        },
        creditsReserved: row.credits_reserved,
        creditsUsed: row.credits_used,
        createdAt: new Date(row.created_at as number).toISOString(),
        startedAt: row.started_at ? new Date(row.started_at as number).toISOString() : null,
        completedAt: row.completed_at ? new Date(row.completed_at as number).toISOString() : null,
        estimatedTimeRemaining: estimateTimeRemaining(
          row.status as string,
          completed,
          total,
          row.started_at as number | null
        ),
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    log.error('Batch status error', err);
    return jsonError('Failed to fetch batch status', 'DB_ERROR', 500);
  }
}

function estimateTimeRemaining(
  status: string,
  completed: number,
  total: number,
  startedAt: number | null
): number | null {
  if (status !== 'processing' || !startedAt || completed === 0) return null;

  const elapsed = Date.now() - startedAt;
  const avgPerItem = elapsed / completed;
  const remaining = total - completed;

  return Math.ceil((remaining * avgPerItem) / 1000); // seconds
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
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
