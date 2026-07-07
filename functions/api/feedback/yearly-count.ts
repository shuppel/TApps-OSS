/**
 * Yearly Feedback Request Count API
 *
 * Returns the number of feedback requests created by the user in the current
 * calendar year. Used for enforcing the 5/year free tier limit across devices.
 *
 * GET /api/feedback/yearly-count
 *
 * Response: {
 *   count: number,
 *   year: number,
 *   limit: number,
 *   remaining: number | null,
 *   isPremium: boolean
 * }
 *
 * Requires: authenticated user (any subscription level)
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../lib/auth-middleware';
import { createLogger } from '../../lib/logger';

const log = createLogger('FeedbackYearlyCount');

const FREE_REQUEST_LIMIT = 5;

type Env = AuthEnv;

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}

export async function onRequestGet(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;

  try {
    // Authorize request (any authenticated user)
    const authResult = await validateAuth(request, env);
    if (!authResult.success) {
      return authResult.response;
    }

    const { userId, subscriptions } = authResult.auth;

    // Check if user has premium (tenure_extras or taco_club)
    const isPremium =
      subscriptions.includes('tenure_extras') || subscriptions.includes('taco_club');

    // Get current year bounds (UTC)
    const currentYear = new Date().getUTCFullYear();
    const yearStart = `${currentYear}-01-01T00:00:00.000Z`;
    const yearEnd = `${currentYear + 1}-01-01T00:00:00.000Z`;

    // Query D1 for count of requests created this year
    const result = (await env.BILLING_DB.prepare(
      `
      SELECT COUNT(*) as count 
      FROM feedback_requests 
      WHERE user_id = ? 
        AND created_at >= ? 
        AND created_at < ?
      `
    )
      .bind(userId, yearStart, yearEnd)
      .first()) as { count: number } | null;

    const count = result?.count ?? 0;
    const remaining = isPremium ? Infinity : Math.max(0, FREE_REQUEST_LIMIT - count);

    log.info('Yearly count retrieved', {
      userId,
      year: currentYear,
      count,
      isPremium,
    });

    return new Response(
      JSON.stringify({
        count,
        year: currentYear,
        limit: FREE_REQUEST_LIMIT,
        remaining: isPremium ? null : remaining, // null = unlimited
        isPremium,
      }),
      {
        status: 200,
        headers: CORS_HEADERS,
      }
    );
  } catch (error) {
    log.error('Failed to get yearly count', error);
    return new Response(
      JSON.stringify({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error',
      }),
      {
        status: 500,
        headers: CORS_HEADERS,
      }
    );
  }
}
