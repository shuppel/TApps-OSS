/**
 * List Feedback Requests for a Review Cycle
 *
 * GET /api/feedback/requests/:cycleId
 *
 * Returns all feedback requests for a given review cycle,
 * including response data (decrypted) if submitted.
 *
 * Requires: tenure_extras or taco_club subscription (PREMIUM)
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { authorizeSubscriptionFeature, type AuthEnv } from '../../../lib/auth-middleware';
import { createLogger } from '../../../lib/logger';
import { decryptData, isExpired, type FeedbackResponseData } from '../../../lib/feedback-crypto';

const log = createLogger('FeedbackRequests');

interface Env extends AuthEnv {
  BILLING_DB: any;
  FEEDBACK_ENCRYPTION_SECRET: string;
}

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}

export async function onRequestGet(context: {
  request: Request;
  env: Env;
  params: Record<string, string>;
}): Promise<Response> {
  const { request, env, params } = context;
  const cycleId = params.cycleId;

  try {
    // Premium gate
    const authResult = await authorizeSubscriptionFeature(request, env, {
      requiredProducts: ['tenure_extras', 'taco_club'],
    });

    if (!authResult.success) {
      return authResult.response;
    }

    const { auth } = authResult;

    if (!cycleId) {
      return new Response(JSON.stringify({ error: 'Missing cycleId parameter' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    // Get all feedback requests for this cycle (owned by this user)
    const requests = await env.BILLING_DB.prepare(
      `SELECT fr.*, 
              fres.id as response_id,
              fres.encrypted_response,
              fres.encryption_iv as response_iv,
              fres.submitter_name,
              fres.is_anonymous,
              fres.submitted_at as response_submitted_at,
              fres.viewed_by_user
       FROM feedback_requests fr
       LEFT JOIN feedback_responses fres ON fres.feedback_request_id = fr.id
       WHERE fr.user_id = ? AND fr.review_cycle_id = ?
       ORDER BY fr.created_at DESC`
    )
      .bind(auth.userId, cycleId)
      .all();

    // Process results, checking for expiration and decrypting responses
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const results: Record<string, any>[] = [];

    for (const row of requests.results || []) {
      // Auto-expire if past expiration date
      let status = row.status as string;
      if (status !== 'submitted' && status !== 'expired' && isExpired(row.expires_at as string)) {
        status = 'expired';
        await env.BILLING_DB.prepare('UPDATE feedback_requests SET status = ? WHERE id = ?')
          .bind('expired', row.id)
          .run();
      }

      // Build result object
      const result: Record<string, unknown> = {
        id: row.id,
        reviewCycleId: row.review_cycle_id,
        linkToken: row.link_token,
        accessCode: row.access_code,
        recipientEmail: row.recipient_email,
        recipientName: row.recipient_name,
        source: row.source,
        status,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        sentAt: row.sent_at,
        viewedAt: row.viewed_at,
        submittedAt: row.submitted_at,
        resendCount: row.resend_count,
        lastResendAt: row.last_resend_at,
      };

      // Decrypt response if available
      if (row.response_id && row.encrypted_response) {
        try {
          const responseData = await decryptData<FeedbackResponseData>(
            {
              ciphertext: row.encrypted_response as string,
              iv: row.response_iv as string,
            },
            env.FEEDBACK_ENCRYPTION_SECRET,
            row.access_code as string
          );

          result.response = {
            id: row.response_id,
            submitterName: row.is_anonymous ? 'Anonymous' : row.submitter_name,
            isAnonymous: !!row.is_anonymous,
            ratings: responseData.ratings,
            responses: responseData.responses,
            strengths: responseData.strengths,
            areasForImprovement: responseData.areasForImprovement,
            additionalComments: responseData.additionalComments,
            relationship: responseData.relationship,
            submittedAt: row.response_submitted_at,
            viewedByUser: !!row.viewed_by_user,
          };

          // Mark as viewed
          if (!row.viewed_by_user) {
            await env.BILLING_DB.prepare(
              'UPDATE feedback_responses SET viewed_by_user = 1, viewed_at = ? WHERE id = ?'
            )
              .bind(new Date().toISOString(), row.response_id)
              .run();
          }
        } catch (decryptError) {
          log.error('Failed to decrypt feedback response', decryptError);
          result.response = { error: 'Failed to decrypt response' };
        }
      }

      results.push(result);
    }

    return new Response(JSON.stringify({ requests: results }), {
      status: 200,
      headers: CORS_HEADERS,
    });
  } catch (error) {
    log.error('Failed to list feedback requests', error);
    return new Response(JSON.stringify({ error: 'Failed to load feedback requests' }), {
      status: 500,
      headers: CORS_HEADERS,
    });
  }
}
