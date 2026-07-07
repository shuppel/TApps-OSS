/**
 * Feedback Form Public API (No Auth Required)
 *
 * Two-step access control:
 * 1. The link token (long hash) identifies the request via the URL
 * 2. The 6-digit access code (sent via email) unlocks the form data
 *
 * GET  /api/feedback/:token - Check request status (no code needed)
 * POST /api/feedback/:token - Submit feedback (requires accessCode in body)
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createLogger } from '../../lib/logger';
import { encryptData, isExpired, type FeedbackResponseData } from '../../lib/feedback-crypto';

const log = createLogger('FeedbackPublic');

interface Env {
  BILLING_DB: any;
  FEEDBACK_ENCRYPTION_SECRET: string;
}

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}

// ============================================================================
// GET - Check request status (no access code needed)
// Returns minimal info: whether the request exists, its status, and source.
// Does NOT return form data — that requires unlocking with the access code.
// ============================================================================

export async function onRequestGet(context: {
  request: Request;
  env: Env;
  params: Record<string, string>;
}): Promise<Response> {
  const { env, params } = context;
  const token = (params.token as string) || '';

  try {
    if (!token || token.length < 20) {
      return new Response(JSON.stringify({ error: 'Invalid feedback link' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    const request = await env.BILLING_DB.prepare(
      `SELECT id, source, status, expires_at, recipient_name
       FROM feedback_requests WHERE link_token = ?`
    )
      .bind(token)
      .first();

    if (!request) {
      return new Response(JSON.stringify({ error: 'Feedback request not found' }), {
        status: 404,
        headers: CORS_HEADERS,
      });
    }

    // Check expiration
    if (
      request.status !== 'submitted' &&
      request.status !== 'expired' &&
      isExpired(request.expires_at as string)
    ) {
      await env.BILLING_DB.prepare('UPDATE feedback_requests SET status = ? WHERE id = ?')
        .bind('expired', request.id)
        .run();

      return new Response(
        JSON.stringify({
          status: 'expired',
          error: 'This feedback request has expired. Please ask for a new link.',
        }),
        { status: 410, headers: CORS_HEADERS }
      );
    }

    if (request.status === 'expired') {
      return new Response(
        JSON.stringify({
          status: 'expired',
          error: 'This feedback request has expired. Please ask for a new link.',
        }),
        { status: 410, headers: CORS_HEADERS }
      );
    }

    if (request.status === 'submitted') {
      return new Response(
        JSON.stringify({
          status: 'submitted',
          error: 'Feedback has already been submitted for this request.',
        }),
        { status: 409, headers: CORS_HEADERS }
      );
    }

    // Return minimal status info — form data is NOT included
    return new Response(
      JSON.stringify({
        requestId: request.id,
        source: request.source,
        status: request.status,
        requiresCode: true,
      }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    log.error('Failed to check feedback request status', error);
    return new Response(JSON.stringify({ error: 'Failed to load feedback request.' }), {
      status: 500,
      headers: CORS_HEADERS,
    });
  }
}

// ============================================================================
// POST - Submit feedback response (requires access code in body)
// ============================================================================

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

    const body = (await request.json()) as FeedbackResponseData & { accessCode?: string };

    if (!body.accessCode || typeof body.accessCode !== 'string') {
      return new Response(JSON.stringify({ error: 'Access code is required to submit feedback' }), {
        status: 401,
        headers: CORS_HEADERS,
      });
    }

    const accessCode = body.accessCode.toUpperCase();

    // Look up the feedback request by link_token AND verify access_code
    const feedbackRequest = await env.BILLING_DB.prepare(
      `SELECT id, access_code, source, status, expires_at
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
      return new Response(JSON.stringify({ error: 'Invalid access code' }), {
        status: 403,
        headers: CORS_HEADERS,
      });
    }

    if (isExpired(feedbackRequest.expires_at as string)) {
      await env.BILLING_DB.prepare('UPDATE feedback_requests SET status = ? WHERE id = ?')
        .bind('expired', feedbackRequest.id)
        .run();

      return new Response(JSON.stringify({ error: 'This feedback request has expired' }), {
        status: 410,
        headers: CORS_HEADERS,
      });
    }

    if (feedbackRequest.status === 'submitted') {
      return new Response(JSON.stringify({ error: 'Feedback has already been submitted' }), {
        status: 409,
        headers: CORS_HEADERS,
      });
    }

    // Validate response content
    if (
      !body.strengths &&
      !body.areasForImprovement &&
      Object.keys(body.responses || {}).length === 0
    ) {
      return new Response(
        JSON.stringify({ error: 'Please provide at least one piece of feedback' }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (body.ratings) {
      for (const [key, value] of Object.entries(body.ratings)) {
        if (value !== undefined && (typeof value !== 'number' || value < 1 || value > 5)) {
          return new Response(
            JSON.stringify({ error: `Rating '${key}' must be between 1 and 5` }),
            { status: 400, headers: CORS_HEADERS }
          );
        }
      }
    }

    // Encrypt the response data
    const responseData: FeedbackResponseData = {
      submitterName: body.isAnonymous ? undefined : body.submitterName,
      submitterEmail: body.isAnonymous ? undefined : body.submitterEmail,
      relationship: body.relationship || '',
      isAnonymous: body.isAnonymous || false,
      ratings: body.ratings || {},
      responses: body.responses || {},
      strengths: body.strengths || '',
      areasForImprovement: body.areasForImprovement || '',
      additionalComments: body.additionalComments,
    };

    const encrypted = await encryptData(responseData, env.FEEDBACK_ENCRYPTION_SECRET, accessCode);

    // Store response
    const responseId = crypto.randomUUID();
    const now = new Date().toISOString();

    await env.BILLING_DB.prepare(
      `INSERT INTO feedback_responses (
        id, feedback_request_id, encrypted_response, encryption_iv,
        submitter_name, is_anonymous, source, submitted_at, viewed_by_user
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        responseId,
        feedbackRequest.id,
        encrypted.ciphertext,
        encrypted.iv,
        body.isAnonymous ? null : body.submitterName || null,
        body.isAnonymous ? 1 : 0,
        feedbackRequest.source,
        now,
        0
      )
      .run();

    // Update request status
    await env.BILLING_DB.prepare(
      'UPDATE feedback_requests SET status = ?, submitted_at = ? WHERE id = ?'
    )
      .bind('submitted', now, feedbackRequest.id)
      .run();

    log.info('Feedback response submitted', { requestId: feedbackRequest.id });

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Thank you! Your feedback has been submitted.',
      }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    log.error('Failed to submit feedback response', error);
    return new Response(JSON.stringify({ error: 'Failed to submit feedback' }), {
      status: 500,
      headers: CORS_HEADERS,
    });
  }
}
