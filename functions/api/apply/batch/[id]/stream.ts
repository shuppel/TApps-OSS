/**
 * Batch Progress SSE Stream
 *
 * GET /api/apply/batch/:id/stream
 *
 * Server-Sent Events (SSE) endpoint for real-time batch progress.
 * Polls the D1 batch record every 2 seconds and pushes updates.
 * Closes automatically when batch reaches terminal state (completed/failed).
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { validateAuth } from '../../../../lib/auth-middleware';
import { createLogger } from '../../../../lib/logger';

const log = createLogger('Apply:Batch:Stream');

interface Env {
  JWT_SECRET: string;
  AUTH_DB: any;
  BILLING_DB: any;
}

const POLL_INTERVAL_MS = 2000;
const MAX_STREAM_DURATION_MS = 5 * 60 * 1000; // 5 minutes max

export async function onRequestGet(context: {
  request: Request;
  env: Env;
  params: { id: string };
}) {
  const { request, env, params } = context;
  const batchId = params.id;

  // Auth (token passed as query param since EventSource doesn't support headers)
  // Fallback: accept token from Authorization header or ?token= param
  const url = new URL(request.url);
  const tokenParam = url.searchParams.get('token');

  let authRequest = request;
  if (tokenParam && !request.headers.get('Authorization')) {
    // Clone request with Authorization header
    const newHeaders = new Headers(request.headers);
    newHeaders.set('Authorization', `Bearer ${tokenParam}`);
    authRequest = new Request(request.url, {
      method: request.method,
      headers: newHeaders,
    });
  }

  const authResult = await validateAuth(authRequest, env);
  if (!authResult.success) {
    return new Response('Unauthorized', { status: 401 });
  }
  const { auth } = authResult;

  // Verify batch belongs to this user
  const row = await env.BILLING_DB.prepare(
    `SELECT id, user_id FROM apply_batches WHERE id = ? AND user_id = ?`
  )
    .bind(batchId, auth.userId)
    .first();

  if (!row) {
    return new Response('Not found', { status: 404 });
  }

  log.info('SSE stream opened', { batchId, userId: auth.userId });

  // Create SSE stream using TransformStream
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();

  const startTime = Date.now();

  // Stream polling loop (runs in background)
  const streamLoop = async () => {
    try {
      let lastStatus = '';

      while (Date.now() - startTime < MAX_STREAM_DURATION_MS) {
        // Fetch current batch state
        const batch = await env.BILLING_DB.prepare(
          `SELECT status, progress, items, credits_used, started_at, completed_at FROM apply_batches WHERE id = ?`
        )
          .bind(batchId)
          .first();

        if (!batch) {
          await sendEvent(writer, encoder, 'error', { message: 'Batch not found' });
          break;
        }

        const items = JSON.parse(batch.items as string) as any[];
        const completed = items.filter((i: any) => i.status === 'completed').length;
        const failed = items.filter((i: any) => i.status === 'failed').length;
        const total = items.length;
        const status = batch.status as string;

        const payload = {
          status,
          progress: batch.progress,
          items: { total, completed, failed, pending: total - completed - failed },
          creditsUsed: batch.credits_used,
        };

        // Always send on status change, or every poll
        await sendEvent(writer, encoder, 'progress', payload);

        // Terminal states - send final event and close
        if (status === 'completed' || status === 'failed') {
          await sendEvent(writer, encoder, status === 'completed' ? 'complete' : 'failed', payload);
          log.info('SSE stream closed - batch terminal', { batchId, status });
          break;
        }

        lastStatus = status;

        // Wait before next poll
        await sleep(POLL_INTERVAL_MS);
      }

      // Timeout reached
      if (Date.now() - startTime >= MAX_STREAM_DURATION_MS) {
        await sendEvent(writer, encoder, 'timeout', {
          message: 'Stream timeout - reconnect to continue',
        });
        log.info('SSE stream timeout', { batchId });
      }
    } catch (err) {
      log.error('SSE stream error', err);
      try {
        await sendEvent(writer, encoder, 'error', {
          message: err instanceof Error ? err.message : 'Stream error',
        });
      } catch {
        // Ignore write errors on teardown
      }
    } finally {
      try {
        await writer.close();
      } catch {
        // Already closed
      }
    }
  };

  // Start loop without awaiting (background)
  void streamLoop();

  return new Response(readable, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

async function sendEvent(
  writer: WritableStreamDefaultWriter,
  encoder: TextEncoder,
  event: string,
  data: unknown
): Promise<void> {
  const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  await writer.write(encoder.encode(message));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
