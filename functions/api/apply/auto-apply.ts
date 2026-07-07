/**
 * Auto Apply API
 *
 * POST /api/apply/auto-apply
 *
 * Enqueues a single job for agentic application.
 * The actual browser automation runs inside the Queue consumer.
 *
 * Cost: 5 tokens per application attempt
 *   (covers evaluation re-read + cover letter gen + browser time)
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { authorizeTokenFeature } from '../../lib/auth-middleware';
import { createLogger } from '../../lib/logger';

const log = createLogger('Apply:AutoApply');

// Auto-apply is 1 token. Cover letter, PDF, and form-fill are all included.
const TOKEN_COST_AUTO_APPLY = 1;

interface Env {
  JWT_SECRET: string;
  AUTH_DB: any;
  BILLING_DB: any;
  APPLY_BATCH_QUEUE?: { send: (msg: unknown) => Promise<void> };
}

const RequestSchema = z.object({
  jobId: z.string(),
  batchId: z.string().optional(), // optional — set when triggered from batch
});

export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;

  const authResult = await authorizeTokenFeature(request, env, {
    requiredProducts: ['tenure_extras'],
    tokenCost: TOKEN_COST_AUTO_APPLY,
    resourceName: 'auto_apply',
  });
  if (!authResult.success) return authResult.response;

  const { auth, newTokenBalance } = authResult;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return err('Invalid JSON', 400);
  }

  const v = RequestSchema.safeParse(body);
  if (!v.success) return err('Invalid request', 400, v.error.errors);

  const { jobId, batchId } = v.data;

  // Load job from D1
  const job = await env.BILLING_DB.prepare(`SELECT * FROM apply_jobs WHERE id = ? AND user_id = ?`)
    .bind(jobId, auth.userId)
    .first();

  if (!job) return err('Job not found', 404);

  // Create application record in queued state
  const applicationId = crypto.randomUUID();
  const now = Date.now();

  await env.BILLING_DB.prepare(
    `INSERT INTO apply_applications
     (id, user_id, job_id, batch_id, job_title, company, application_url,
      status, attempt_number, queued_at, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`
  )
    .bind(
      applicationId,
      auth.userId,
      jobId,
      batchId ?? null,
      job.title,
      job.company,
      job.job_url,
      'queued',
      1,
      now,
      now
    )
    .run();

  log.info('Application queued', { applicationId, jobId, company: job.company });

  // Enqueue for async processing
  if (env.APPLY_BATCH_QUEUE) {
    await env.APPLY_BATCH_QUEUE.send({
      type: 'auto_apply',
      applicationId,
      jobId,
      userId: auth.userId,
      batchId: batchId ?? null,
    });
  } else {
    log.warn('APPLY_BATCH_QUEUE not configured — application stuck in queued state');
  }

  return new Response(
    JSON.stringify({
      success: true,
      applicationId,
      status: 'queued',
      tokenBalance: newTokenBalance === -1 ? undefined : newTokenBalance,
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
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

function err(message: string, status: number, details?: unknown): Response {
  return new Response(JSON.stringify({ error: message, ...(details ? { details } : {}) }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
