/**
 * Unlock Feedback Form API (Public - No Auth Required)
 *
 * Validates the 6-digit access code against a feedback request identified
 * by its link token. On success, returns the decrypted review context
 * (questions, period, requestor info) so the form can be displayed.
 *
 * POST /api/feedback/:token/unlock
 * Body: { accessCode: string }
 *
 * This is the second factor: the link token gets you to the page,
 * the access code unlocks the actual form data.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createLogger } from '../../../lib/logger';
import { decryptData, isExpired, type FeedbackContext } from '../../../lib/feedback-crypto';

const log = createLogger('FeedbackUnlock');

interface Env {
  BILLING_DB: any;
  FEEDBACK_ENCRYPTION_SECRET: string;
}

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}

export async function onRequestPost(context: {
  request: Request;
  env: Env;
  params: Record<string, string>;
}): Promise<Response> {
  const { request, env, params } = context;
  const token = (params.token as string) || '';

  try {
    if (!token || token.length < 20) {
      return new Response(JSON.stringify({ error: 'Invalid feedback link' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    const body = (await request.json()) as { accessCode?: string };

    if (!body.accessCode || typeof body.accessCode !== 'string') {
      return new Response(JSON.stringify({ error: 'Access code is required' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    const accessCode = body.accessCode.toUpperCase().trim();

    if (accessCode.length !== 6) {
      return new Response(JSON.stringify({ error: 'Access code must be 6 characters' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    // Look up the feedback request by link_token
    const feedbackRequest = await env.BILLING_DB.prepare(
      `SELECT id, access_code, encrypted_context, encryption_iv,
              source, status, expires_at, recipient_name
       FROM feedback_requests WHERE link_token = ?`
    )
      .bind(token)
      .first();

    if (!feedbackRequest) {
      return new Response(JSON.stringify({ error: 'Feedback request not found' }), {
        status: 404,
        headers: CORS_HEADERS,
      });
    }

    // Verify access code matches
    if (feedbackRequest.access_code !== accessCode) {
      log.warn('Invalid access code attempt', { requestId: feedbackRequest.id });
      return new Response(
        JSON.stringify({ error: 'Invalid access code. Please check the code from your email.' }),
        { status: 403, headers: CORS_HEADERS }
      );
    }

    // Check expiration
    if (isExpired(feedbackRequest.expires_at as string)) {
      await env.BILLING_DB.prepare('UPDATE feedback_requests SET status = ? WHERE id = ?')
        .bind('expired', feedbackRequest.id)
        .run();

      return new Response(
        JSON.stringify({ error: 'This feedback request has expired. Please ask for a new link.' }),
        { status: 410, headers: CORS_HEADERS }
      );
    }

    // Check if already submitted
    if (feedbackRequest.status === 'submitted') {
      return new Response(
        JSON.stringify({ error: 'Feedback has already been submitted for this request.' }),
        { status: 409, headers: CORS_HEADERS }
      );
    }

    // Decrypt the context
    const feedbackContext = await decryptData<FeedbackContext>(
      {
        ciphertext: feedbackRequest.encrypted_context as string,
        iv: feedbackRequest.encryption_iv as string,
      },
      env.FEEDBACK_ENCRYPTION_SECRET,
      accessCode
    );

    // Mark as viewed (if first time)
    if (feedbackRequest.status === 'pending' || feedbackRequest.status === 'sent') {
      const now = new Date().toISOString();
      await env.BILLING_DB.prepare(
        'UPDATE feedback_requests SET status = ?, viewed_at = ? WHERE id = ? AND viewed_at IS NULL'
      )
        .bind('viewed', now, feedbackRequest.id)
        .run();
    }

    return new Response(
      JSON.stringify({
        requestId: feedbackRequest.id,
        source: feedbackRequest.source,
        recipientName: feedbackRequest.recipient_name,
        context: feedbackContext,
        expiresAt: feedbackRequest.expires_at,
      }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    log.error('Failed to unlock feedback form', error);
    return new Response(
      JSON.stringify({ error: 'Failed to unlock feedback form. The code may be invalid.' }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
