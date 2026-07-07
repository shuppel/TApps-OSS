/**
 * Batch List API
 *
 * GET /api/apply/batch/list
 *
 * Returns all batches for the current user, newest first.
 * Used by BatchDashboard to populate the batch management UI.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { validateAuth } from '../../../lib/auth-middleware';
import { createLogger } from '../../../lib/logger';

const log = createLogger('Apply:Batch');

interface Env {
  JWT_SECRET: string;
  AUTH_DB: any;
  BILLING_DB: any;
}

export async function onRequestGet(context: { request: Request; env: Env }) {
  const { request, env } = context;

  const authResult = await validateAuth(request, env);
  if (!authResult.success) return authResult.response;
  const { auth } = authResult;

  try {
    const url = new URL(request.url);
    const limit = Math.min(parseInt(url.searchParams.get('limit') ?? '20'), 50);
    const status = url.searchParams.get('status'); // optional filter

    const query = status
      ? `SELECT id, type, config, status, progress, credits_reserved, credits_used,
               created_at, started_at, completed_at, items
         FROM apply_batches
         WHERE user_id = ? AND status = ?
         ORDER BY created_at DESC LIMIT ?`
      : `SELECT id, type, config, status, progress, credits_reserved, credits_used,
               created_at, started_at, completed_at, items
         FROM apply_batches
         WHERE user_id = ?
         ORDER BY created_at DESC LIMIT ?`;

    const result = status
      ? await env.BILLING_DB.prepare(query).bind(auth.userId, status, limit).all()
      : await env.BILLING_DB.prepare(query).bind(auth.userId, limit).all();

    const batches = (result.results || []).map((row: any) => {
      const items: any[] = JSON.parse(row.items || '[]');
      const completed = items.filter((i) => i.status === 'completed').length;
      const failed = items.filter((i) => i.status === 'failed').length;
      const total = items.length;

      return {
        id: row.id,
        type: row.type,
        config: JSON.parse(row.config || '{}'),
        status: row.status,
        progress: row.progress,
        creditsReserved: row.credits_reserved,
        creditsUsed: row.credits_used,
        createdAt: new Date(row.created_at as number).toISOString(),
        startedAt: row.started_at ? new Date(row.started_at as number).toISOString() : null,
        completedAt: row.completed_at ? new Date(row.completed_at as number).toISOString() : null,
        items: { total, completed, failed, pending: total - completed - failed },
      };
    });

    log.debug('Batch list fetched', { userId: auth.userId, count: batches.length });

    return new Response(JSON.stringify({ success: true, batches }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    log.error('Batch list error', err);
    return new Response(JSON.stringify({ error: 'Failed to list batches', code: 'DB_ERROR' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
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
