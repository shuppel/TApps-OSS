/**
 * Stripe Prices API
 *
 * Serves Stripe price IDs from backend environment variables to the frontend.
 * This eliminates the need for duplicate VITE_STRIPE_PRICE_* environment variables.
 *
 * GET /api/billing/prices
 * Returns: { prices: StripePrices }
 *
 * No authentication required - price IDs are public (not secrets).
 * Responses are cached for 5 minutes to reduce load.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { getStripePrices, type StripeEnv } from '../../lib/stripe';
import { billingLog } from '../../lib/logger';

interface Env extends StripeEnv {}

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'public, max-age=300', // 5 minute cache
};

export async function onRequestGet(context: { request: Request; env: Env }): Promise<Response> {
  try {
    const prices = getStripePrices(context.env);

    billingLog.debug('Serving Stripe prices to frontend');

    return new Response(JSON.stringify({ prices }), {
      status: 200,
      headers: CORS_HEADERS,
    });
  } catch (error) {
    billingLog.error('Failed to serve Stripe prices', error);
    return new Response(JSON.stringify({ error: 'Failed to load prices', code: 'PRICES_ERROR' }), {
      status: 500,
      headers: CORS_HEADERS,
    });
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}
