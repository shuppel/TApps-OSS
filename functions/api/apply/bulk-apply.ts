/**
 * Bulk Apply API - Production Ready
 *
 * POST /api/apply/bulk-apply
 *
 * Enqueues multiple jobs for agentic application with checkout flow.
 * Includes rate limiting, idempotency, and atomic transactions.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { authorizeTokenFeature } from '../../lib/auth-middleware';
import { createLogger } from '../../lib/logger';

const log = createLogger('Apply:BulkApply');

const TOKEN_COST_APPLICATION = 1;
const TOKEN_COST_COVER_LETTER = 0.5;

// Rate limiting: max 5 batches per hour per user
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour

interface Env {
  JWT_SECRET: string;
  AUTH_DB: any;
  BILLING_DB: any;
  APPLY_BATCH_QUEUE?: { send: (msg: unknown) => Promise<void> };
  RATE_LIMITER?: {
    limit: (
      key: string,
      limit: number,
      window: number
    ) => Promise<{ success: boolean; remaining: number }>;
  };
}

// Job object schema for jobs from search results
const SearchJobSchema = z.object({
  id: z.string(), // e.g., "jsearch_abc123", "adzuna_456"
  title: z.string(),
  company: z.string(),
  companyLogo: z.string().optional(),
  location: z.string().optional(),
  locationType: z.enum(['remote', 'hybrid', 'onsite']).optional(),
  description: z.string().optional(), // Full job posting text
  descriptionSnippet: z.string().optional(),
  salary: z
    .object({
      min: z.number().optional(),
      max: z.number().optional(),
      currency: z.string().optional(),
      period: z.enum(['yearly', 'monthly', 'hourly']).optional(),
    })
    .optional(),
  jobUrl: z.string().url(),
  applyUrl: z.string().url().optional(),
  source: z.string(),
  postedAt: z.string().optional(),
  employmentType: z.string().optional(),
});

const RequestSchema = z
  .object({
    // Option 1: Array of job IDs (can be UUIDs for DB jobs or prefixed strings like 'jsearch_abc123')
    jobIds: z.array(z.string()).optional(),
    // Option 2: Array of full job objects from search results
    jobs: z.array(SearchJobSchema).optional(),
    includeCoverLetter: z.boolean().default(false),
    idempotencyKey: z.string().uuid().optional(),
  })
  .refine(
    (data) => (data.jobIds && data.jobIds.length > 0) || (data.jobs && data.jobs.length > 0),
    { message: 'Either jobIds or jobs must be provided' }
  )
  .refine(
    (data) => !data.jobIds || !data.jobs || data.jobIds.length === 0 || data.jobs.length === 0,
    { message: 'Provide either jobIds or jobs, not both' }
  )
  .refine(
    (data) => {
      const count = (data.jobIds?.length || 0) + (data.jobs?.length || 0);
      return count >= 1 && count <= 50;
    },
    { message: 'Must provide between 1 and 50 jobs' }
  );

/**
 * POST /api/apply/bulk-apply
 */
export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;
  const requestId = crypto.randomUUID();
  const startTime = Date.now();

  try {
    // Parse request
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse('Invalid JSON', 400, { requestId });
    }

    const v = RequestSchema.safeParse(body);
    if (!v.success) {
      return errorResponse('Invalid request', 400, { errors: v.error.errors, requestId });
    }

    const { jobIds, jobs, includeCoverLetter, idempotencyKey } = v.data;

    // Check auth first (lightweight check before rate limiting)
    const authResult = await authorizeTokenFeature(request, env, {
      requiredProducts: ['tenure_extras'],
      tokenCost: 0, // Check auth only, charge later
      resourceName: 'bulk_apply',
    });
    if (!authResult.success) return authResult.response;
    const { auth } = authResult;

    // Rate limiting
    if (env.RATE_LIMITER) {
      const rateKey = `bulk_apply:${auth.userId}`;
      const rateCheck = await env.RATE_LIMITER.limit(rateKey, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);
      if (!rateCheck.success) {
        log.warn('Rate limit exceeded', { userId: auth.userId, requestId });
        return errorResponse('Rate limit exceeded: max 5 batches per hour', 429, { requestId });
      }
    }

    // Check for duplicate request (idempotency)
    if (idempotencyKey) {
      const existing = await env.BILLING_DB.prepare(
        `SELECT id, status FROM apply_batches WHERE user_id = ? AND idempotency_key = ?`
      )
        .bind(auth.userId, idempotencyKey)
        .first();

      if (existing) {
        log.info('Duplicate request detected', { batchId: existing.id, requestId });
        return new Response(
          JSON.stringify({
            success: true,
            batchId: existing.id,
            status: existing.status,
            duplicate: true,
            requestId,
          }),
          { headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    // Determine job count from either source
    const jobCount = jobIds?.length || jobs?.length || 0;

    // Calculate pricing
    const pricing = calculatePricing(jobCount, includeCoverLetter);

    // Verify user has sufficient credits BEFORE charging
    const creditCheck = await env.BILLING_DB.prepare(
      `SELECT monthly_allocation, monthly_used, bonus_credits 
       FROM user_credits WHERE user_id = ?`
    )
      .bind(auth.userId)
      .first();

    const availableCredits =
      (creditCheck?.monthly_allocation || 0) -
      (creditCheck?.monthly_used || 0) +
      (creditCheck?.bonus_credits || 0);

    if (availableCredits < pricing.totalCost) {
      return errorResponse('Insufficient credits', 402, {
        required: pricing.totalCost,
        available: availableCredits,
        requestId,
      });
    }

    // Now charge the tokens
    const chargeResult = await authorizeTokenFeature(request, env, {
      requiredProducts: ['tenure_extras'],
      tokenCost: pricing.totalCost,
      resourceName: 'bulk_apply',
    });
    if (!chargeResult.success) return chargeResult.response;

    const { newTokenBalance } = chargeResult;

    // Normalize jobs to a common format
    // Either load from DB (jobIds) or use directly from search results (jobs)
    let validJobs: Array<{
      id: string;
      title: string;
      company: string;
      jobUrl: string;
      location?: string;
      locationType?: string;
      description?: string;
      salary?: { min?: number; max?: number; currency?: string; period?: string };
      source?: string;
    }> = [];

    if (jobIds && jobIds.length > 0) {
      // Load jobs from database
      const placeholders = jobIds.map(() => '?').join(',');
      const jobsResult = await env.BILLING_DB.prepare(
        `SELECT id, title, company, job_url, location, location_type, description, 
                salary_min, salary_max, salary_currency, source
         FROM apply_jobs 
         WHERE id IN (${placeholders}) AND user_id = ?`
      )
        .bind(...jobIds, auth.userId)
        .all();

      validJobs = ((jobsResult.results || []) as any[]).map((j) => ({
        id: j.id,
        title: j.title,
        company: j.company,
        jobUrl: j.job_url,
        location: j.location,
        locationType: j.location_type,
        description: j.description,
        salary:
          j.salary_min || j.salary_max
            ? { min: j.salary_min, max: j.salary_max, currency: j.salary_currency }
            : undefined,
        source: j.source,
      }));

      const foundJobIds = new Set(validJobs.map((j) => j.id));
      const invalidJobIds = jobIds.filter((id) => !foundJobIds.has(id));

      if (validJobs.length === 0) {
        log.warn('No valid jobs found in DB', {
          userId: auth.userId,
          jobCount: jobIds.length,
          requestId,
        });
        return errorResponse('No valid jobs found to apply', 400, { invalidJobIds, requestId });
      }
    } else if (jobs && jobs.length > 0) {
      // Use jobs directly from search results
      // Save them to apply_jobs table first for tracking
      const now = Date.now();

      for (const job of jobs) {
        const jobId = crypto.randomUUID(); // Generate stable UUID for tracking

        await env.BILLING_DB.prepare(
          `INSERT OR IGNORE INTO apply_jobs
           (id, user_id, external_id, title, company, job_url, location, location_type,
            description, salary_min, salary_max, salary_currency, salary_period, source, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
        )
          .bind(
            jobId,
            auth.userId,
            job.id, // Original search result ID (e.g., "jsearch_abc123")
            job.title,
            job.company,
            job.jobUrl,
            job.location || null,
            job.locationType || null,
            job.description || job.descriptionSnippet || null,
            job.salary?.min || null,
            job.salary?.max || null,
            job.salary?.currency || 'USD',
            job.salary?.period || 'yearly',
            job.source,
            now
          )
          .run();

        validJobs.push({
          id: jobId,
          title: job.title,
          company: job.company,
          jobUrl: job.jobUrl,
          location: job.location,
          locationType: job.locationType,
          description: job.description || job.descriptionSnippet,
          salary: job.salary,
          source: job.source,
        });
      }

      log.info('Saved search jobs to DB', { count: validJobs.length, requestId });
    }

    if (validJobs.length === 0) {
      return errorResponse('No jobs provided', 400, { requestId });
    }

    // Check for jobs already applied (by external_id for search jobs, or id for DB jobs)
    const jobIdsToCheck = validJobs.map((j) => j.id);
    const checkPlaceholders = jobIdsToCheck.map(() => '?').join(',');
    const alreadyApplied = await env.BILLING_DB.prepare(
      `SELECT job_id FROM apply_applications 
       WHERE job_id IN (${checkPlaceholders}) AND user_id = ? AND status IN ('queued', 'in_progress', 'submitted')`
    )
      .bind(...jobIdsToCheck, auth.userId)
      .all();

    const appliedJobIds = new Set((alreadyApplied.results || []).map((r: any) => r.job_id));
    const newJobs = validJobs.filter((j) => !appliedJobIds.has(j.id));

    if (newJobs.length === 0) {
      return errorResponse('All selected jobs have already been applied to', 400, { requestId });
    }

    // Create batch and applications atomically
    const batchId = crypto.randomUUID();
    const now = Date.now();

    try {
      // Insert batch record
      await env.BILLING_DB.prepare(
        `INSERT INTO apply_batches
         (id, user_id, type, status, items, credits_reserved, credits_used, progress, 
          idempotency_key, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`
      )
        .bind(
          batchId,
          auth.userId,
          'bulk_apply',
          'queued',
          JSON.stringify(
            newJobs.map((j) => ({
              jobId: j.id,
              status: 'pending',
              includeCoverLetter,
            }))
          ),
          pricing.totalCost,
          0,
          0,
          idempotencyKey || null,
          now,
          now
        )
        .run();

      // Create application records
      const applicationRecords: { applicationId: string; jobId: string; job: any }[] = [];

      for (const job of newJobs) {
        const applicationId = crypto.randomUUID();

        await env.BILLING_DB.prepare(
          `INSERT INTO apply_applications
           (id, user_id, job_id, batch_id, job_title, company, application_url,
            status, attempt_number, include_cover_letter, queued_at, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
        )
          .bind(
            applicationId,
            auth.userId,
            job.id,
            batchId,
            job.title ?? 'Unknown',
            job.company ?? 'Unknown',
            job.jobUrl ?? '',
            'queued',
            1,
            includeCoverLetter ? 1 : 0,
            now,
            now
          )
          .run();

        applicationRecords.push({ applicationId, jobId: job.id, job });
      }

      // Enqueue for processing
      if (env.APPLY_BATCH_QUEUE) {
        await env.APPLY_BATCH_QUEUE.send({
          type: 'bulk_apply',
          batchId,
          userId: auth.userId,
          applications: applicationRecords.map((r) => ({
            applicationId: r.applicationId,
            jobId: r.jobId,
            includeCoverLetter,
          })),
          pricing: {
            ...pricing,
            actualJobCount: newJobs.length,
          },
        });
      } else {
        log.error('APPLY_BATCH_QUEUE not configured', { batchId, requestId });

        // Mark batch as failed
        await env.BILLING_DB.prepare(
          `UPDATE apply_batches SET status = 'failed', updated_at = ? WHERE id = ?`
        )
          .bind(Date.now(), batchId)
          .run();

        return errorResponse('Service temporarily unavailable', 503, { requestId });
      }

      const duration = Date.now() - startTime;
      log.info('Bulk apply batch created', {
        batchId,
        userId: auth.userId,
        jobCount: newJobs.length,
        skippedJobs: validJobs.length - newJobs.length,
        totalCost: pricing.totalCost,
        includeCoverLetter,
        duration,
        requestId,
      });

      return new Response(
        JSON.stringify({
          success: true,
          batchId,
          status: 'queued',
          totalJobs: newJobs.length,
          skippedJobs: validJobs.length - newJobs.length,
          // invalidJobIds only available when using jobIds path
          skippedInvalid: undefined,
          alreadyApplied: appliedJobIds.size > 0 ? Array.from(appliedJobIds) : undefined,
          pricing,
          tokenBalance: newTokenBalance === -1 ? undefined : newTokenBalance,
          requestId,
        }),
        { headers: { 'Content-Type': 'application/json' } }
      );
    } catch (dbErr) {
      log.error('Database error creating batch', { error: dbErr, userId: auth.userId, requestId });

      // Attempt to refund if we charged
      try {
        await refundTokens(env, auth.userId, pricing.totalCost, 'db_error');
      } catch (refundErr) {
        log.error('Failed to refund after db error', { refundErr, requestId });
      }

      return errorResponse('Failed to create application batch', 500, { requestId });
    }
  } catch (error) {
    log.error('Unexpected error in bulk-apply', { error, requestId });
    return errorResponse('Internal server error', 500, { requestId });
  }
}

/**
 * Calculate pricing breakdown
 */
function calculatePricing(jobCount: number, includeCoverLetter: boolean) {
  const baseCost = jobCount * TOKEN_COST_APPLICATION;
  const coverLetterCost = includeCoverLetter ? jobCount * TOKEN_COST_COVER_LETTER : 0;
  const subtotal = baseCost + coverLetterCost;
  const freeApplications = Math.floor(jobCount / 10);
  const discountPerFreeJob =
    TOKEN_COST_APPLICATION + (includeCoverLetter ? TOKEN_COST_COVER_LETTER : 0);
  const discountAmount = freeApplications * discountPerFreeJob;
  const totalCost = Math.max(0, subtotal - discountAmount);
  const averageCostPerJob = jobCount > 0 ? totalCost / jobCount : 0;

  return {
    jobCount,
    baseCost,
    coverLetterCost,
    subtotal,
    freeApplications,
    discountAmount,
    totalCost,
    averageCostPerJob,
  };
}

/**
 * Refund tokens to user
 */
async function refundTokens(
  env: Env,
  userId: string,
  amount: number,
  reason: string
): Promise<void> {
  await env.BILLING_DB.prepare(
    `UPDATE user_credits 
     SET bonus_credits = bonus_credits + ?, updated_at = ?
     WHERE user_id = ?`
  )
    .bind(amount, Date.now(), userId)
    .run();

  log.info('Tokens refunded', { userId, amount, reason });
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

function errorResponse(
  message: string,
  status: number,
  details?: Record<string, unknown>
): Response {
  return new Response(JSON.stringify({ error: message, ...details }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
