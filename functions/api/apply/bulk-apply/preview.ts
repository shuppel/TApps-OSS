/**
 * Bulk Apply Preview API
 *
 * POST /api/apply/bulk-apply/preview
 *
 * Returns pricing breakdown without charging (for checkout UI)
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { validateAuth } from '../../../lib/auth-middleware';
import { createLogger } from '../../../lib/logger';

const log = createLogger('Apply:BulkApply:Preview');

const TOKEN_COST_APPLICATION = 1;
const TOKEN_COST_COVER_LETTER = 0.5;
const FREE_EVERY_N = 10;

interface Env {
  JWT_SECRET: string;
  AUTH_DB: any;
  BILLING_DB: any;
}

const PreviewRequestSchema = z.object({
  jobCount: z.number().int().min(1).max(50),
  includeCoverLetter: z.boolean().default(false),
});

export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;

  const authResult = await validateAuth(request, env);
  if (!authResult.success) return authResult.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return err('Invalid JSON', 400);
  }

  const v = PreviewRequestSchema.safeParse(body);
  if (!v.success) return err('Invalid request', 400, v.error.errors);

  const { jobCount, includeCoverLetter } = v.data;

  // Calculate pricing
  const breakdown = calculatePricing(jobCount, includeCoverLetter);

  return new Response(
    JSON.stringify({
      success: true,
      ...breakdown,
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
}

/**
 * Calculate pricing breakdown for bulk applications
 */
function calculatePricing(
  jobCount: number,
  includeCoverLetter: boolean
): {
  jobCount: number;
  baseCost: number;
  coverLetterCost: number;
  subtotal: number;
  freeApplications: number;
  discountAmount: number;
  totalCost: number;
  averageCostPerJob: number;
} {
  // Base cost: 1 token per job
  const baseCost = jobCount * TOKEN_COST_APPLICATION;

  // Cover letter addon: 0.5 tokens per job
  const coverLetterCost = includeCoverLetter ? jobCount * TOKEN_COST_COVER_LETTER : 0;

  // Subtotal before discounts
  const subtotal = baseCost + coverLetterCost;

  // Every 10th is free
  const freeApplications = Math.floor(jobCount / FREE_EVERY_N);
  const discountPerFreeJob =
    TOKEN_COST_APPLICATION + (includeCoverLetter ? TOKEN_COST_COVER_LETTER : 0);
  const discountAmount = freeApplications * discountPerFreeJob;

  // Total after discount
  const totalCost = Math.max(0, subtotal - discountAmount);

  // Average cost per job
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
