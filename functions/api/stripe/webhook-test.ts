/**
 * Stripe Webhook Test Endpoint
 *
 * Simple GET endpoint to verify webhook URL is reachable
 * and check what domain/URL is being hit.
 *
 * GET /api/stripe/webhook-test
 */

import { billingLog } from '../../lib/logger';

export async function onRequestGet(context: { request: Request; env: any }): Promise<Response> {
  const { request, env } = context;

  billingLog.info('Webhook test endpoint hit', {
    url: request.url,
    host: request.headers.get('host'),
    userAgent: request.headers.get('user-agent'),
  });

  return new Response(
    JSON.stringify({
      status: 'ok',
      message: 'Webhook endpoint is reachable',
      url: request.url,
      host: request.headers.get('host'),
      timestamp: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    }
  );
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
