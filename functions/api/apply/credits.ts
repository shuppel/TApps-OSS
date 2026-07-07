/**
 * Apply Credits API - Credit Balance Check
 *
 * Returns the user's current credit balance and subscription status.
 *
 * GET /api/apply/credits
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { validateAuth, getTokenBalance, type AuthEnv } from '../../lib/auth-middleware';
import { createLogger } from '../../lib/logger';

const log = createLogger('Apply:Credits');

/**
 * Credit costs for Apply module operations
 * Defined inline since frontend schemas can't be imported in workers
 */
// All costs are 1 token except full evaluation (3).
// auto_apply bundles cover letter + PDF + browser form-fill into 1 token.
const CREDIT_COSTS = {
  portal_scan: 1,
  job_evaluation: 3,
  quick_evaluation: 1,
  auto_apply: 1, // includes cover letter, PDF, and browser automation
  resume_mutation: 1,
  cover_letter: 1, // standalone; bundled in auto_apply
  ats_pdf: 1,
  batch_discount: 0.8,
} as const;

interface Env extends AuthEnv {
  TACO_ENV?: 'production' | 'staging' | 'preview';
}

export async function onRequestGet(context: { request: Request; env: Env }) {
  const { request, env } = context;

  // Validate authentication
  const authResult = await validateAuth(request, env);
  if (!authResult.success) {
    return authResult.response;
  }

  const { auth } = authResult;

  try {
    // Get token balance
    const balance = await getTokenBalance(auth.userId, env);

    // Check if user has unlimited (TACo Club)
    const isUnlimited = auth.subscriptions.includes('taco_club');

    // Check if user has tenure_extras subscription
    const hasApplyAccess = isUnlimited || auth.subscriptions.includes('tenure_extras');

    log.info('Credits check', { userId: auth.userId, balance, hasApplyAccess });

    return new Response(
      JSON.stringify({
        success: true,
        balance: isUnlimited ? 'unlimited' : balance,
        hasApplyAccess,
        subscriptions: auth.subscriptions,
        costs: CREDIT_COSTS,
      }),
      {
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    log.error('Credits check error:', error);
    return new Response(
      JSON.stringify({
        error: 'Failed to check credits',
        code: 'INTERNAL_ERROR',
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}

// Handle CORS preflight
export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
