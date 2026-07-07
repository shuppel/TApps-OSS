/**
 * Batch Pause API
 *
 * POST /api/apply/batch/:id/pause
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
    `SELECT status FROM apply_batches WHERE id = ? AND user_id = ?`
  )
    .bind(batchId, auth.userId)
    .first();

  if (!row) return jsonError('Batch not found', 'NOT_FOUND', 404);
  if (row.status !== 'processing' && row.status !== 'queued') {
    return jsonError(`Cannot pause batch in ${row.status} state`, 'INVALID_STATE', 409);
  }

  await env.BILLING_DB.prepare(
    `UPDATE apply_batches SET status = 'paused', updated_at = ? WHERE id = ?`
  )
    .bind(Date.now(), batchId)
    .run();

  log.info('Batch paused', { batchId, userId: auth.userId });

  return new Response(JSON.stringify({ success: true, id: batchId, status: 'paused' }), {
    headers: { 'Content-Type': 'application/json' },
  });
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
