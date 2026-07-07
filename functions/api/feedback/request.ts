/**
 * Create Feedback Request API
 *
 * Creates a new feedback request with a 6-digit access code,
 * encrypts the review context, and optionally sends an email
 * invitation via Resend.
 *
 * POST /api/feedback/request
 * Body: {
 *   reviewCycleId: string,
 *   source: 'manager' | 'peer' | 'client' | 'direct-report' | 'other',
 *   recipientEmail?: string,
 *   recipientName?: string,
 *   cycleName: string,
 *   periodStart: string,
 *   periodEnd: string,
 *   questions: Array<{ id, text, category, isRequired }>,
 *   requestorName?: string,
 * }
 *
 * Requires: tenure_extras or taco_club subscription (PREMIUM)
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Resend } from 'resend';
import { authorizeSubscriptionFeature, type AuthEnv } from '../../lib/auth-middleware';
import { createLogger } from '../../lib/logger';
import {
  generateAccessCode,
  generateLinkToken,
  encryptData,
  getExpirationDate,
  type FeedbackContext,
} from '../../lib/feedback-crypto';

const log = createLogger('FeedbackRequest');

interface Env extends AuthEnv {
  BILLING_DB: any;
  FEEDBACK_ENCRYPTION_SECRET: string;
  RESEND_FEEDBACK_API_KEY: string;
  RESEND_FROM_EMAIL?: string;
  FRONTEND_URL?: string;
  TACO_ENV?: string;
}

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;

  try {
    // ========================================================================
    // PREMIUM GATE: Require tenure_extras or taco_club
    // ========================================================================
    const authResult = await authorizeSubscriptionFeature(request, env, {
      requiredProducts: ['tenure_extras', 'taco_club'],
    });

    if (!authResult.success) {
      return authResult.response;
    }

    const { auth } = authResult;

    // ========================================================================
    // PARSE & VALIDATE REQUEST
    // ========================================================================
    const body = (await request.json()) as Record<string, unknown>;

    const {
      reviewCycleId,
      source,
      recipientEmail,
      recipientName,
      cycleName,
      periodStart,
      periodEnd,
      questions,
      requestorName,
    } = body as {
      reviewCycleId: string;
      source: string;
      recipientEmail?: string;
      recipientName?: string;
      cycleName: string;
      periodStart: string;
      periodEnd: string;
      questions: Array<{ id: string; text: string; category: string; isRequired: boolean }>;
      requestorName?: string;
    };

    if (!reviewCycleId || !source || !cycleName || !periodStart || !periodEnd) {
      return new Response(
        JSON.stringify({
          error:
            'Missing required fields: reviewCycleId, source, cycleName, periodStart, periodEnd',
        }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const validSources = ['manager', 'peer', 'client', 'direct-report', 'other'];
    if (!validSources.includes(source)) {
      return new Response(
        JSON.stringify({ error: `Invalid source. Must be one of: ${validSources.join(', ')}` }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (recipientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
      return new Response(JSON.stringify({ error: 'Invalid recipient email format' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    // ========================================================================
    // GENERATE LINK TOKEN + ACCESS CODE (ensure uniqueness of both)
    // ========================================================================
    let linkToken = generateLinkToken();
    let accessCode = generateAccessCode();
    let attempts = 0;
    const MAX_ATTEMPTS = 10;

    // Ensure link token is unique
    while (attempts < MAX_ATTEMPTS) {
      const existing = await env.BILLING_DB.prepare(
        'SELECT id FROM feedback_requests WHERE link_token = ?'
      )
        .bind(linkToken)
        .first();

      if (!existing) break;
      linkToken = generateLinkToken();
      attempts++;
    }

    if (attempts >= MAX_ATTEMPTS) {
      log.error('Failed to generate unique link token after max attempts');
      return new Response(
        JSON.stringify({ error: 'Failed to generate unique link. Please try again.' }),
        { status: 500, headers: CORS_HEADERS }
      );
    }

    // Ensure access code is unique
    attempts = 0;
    while (attempts < MAX_ATTEMPTS) {
      const existing = await env.BILLING_DB.prepare(
        'SELECT id FROM feedback_requests WHERE access_code = ?'
      )
        .bind(accessCode)
        .first();

      if (!existing) break;
      accessCode = generateAccessCode();
      attempts++;
    }

    if (attempts >= MAX_ATTEMPTS) {
      log.error('Failed to generate unique access code after max attempts');
      return new Response(
        JSON.stringify({ error: 'Failed to generate unique access code. Please try again.' }),
        { status: 500, headers: CORS_HEADERS }
      );
    }

    // ========================================================================
    // ENCRYPT REVIEW CONTEXT
    // ========================================================================
    const feedbackContext: FeedbackContext = {
      cycleName,
      periodStart,
      periodEnd,
      questions: questions || [],
      requestorName,
      source,
    };

    const encrypted = await encryptData(
      feedbackContext,
      env.FEEDBACK_ENCRYPTION_SECRET,
      accessCode
    );

    // ========================================================================
    // STORE IN DATABASE
    // ========================================================================
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const expiresAt = getExpirationDate();

    await env.BILLING_DB.prepare(
      `INSERT INTO feedback_requests (
        id, user_id, review_cycle_id, link_token, access_code,
        encrypted_context, encryption_iv,
        recipient_email, recipient_name, source,
        status, created_at, expires_at, sent_at, resend_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        auth.userId,
        reviewCycleId,
        linkToken,
        accessCode,
        encrypted.ciphertext,
        encrypted.iv,
        recipientEmail || null,
        recipientName || null,
        source,
        recipientEmail ? 'sent' : 'pending',
        now,
        expiresAt,
        recipientEmail ? now : null,
        0
      )
      .run();

    // ========================================================================
    // SEND EMAIL (if recipient email provided)
    // ========================================================================
    let emailSent = false;
    const requestOrigin = new URL(request.url).origin;
    const frontendUrl = env.FRONTEND_URL || requestOrigin || 'https://thoughtfulapp.co';
    const feedbackUrl = `${frontendUrl}/feedback/${linkToken}`;

    if (recipientEmail && env.RESEND_FEEDBACK_API_KEY && env.TACO_ENV !== 'development') {
      try {
        const resend = new Resend(env.RESEND_FEEDBACK_API_KEY);
        const fromEmail = env.RESEND_FROM_EMAIL || 'Tenure <feedback@thoughtfulapp.co>';

        const sourceLabel = source === 'direct-report' ? 'direct report' : source;
        const forName = requestorName ? ` for ${requestorName}` : '';
        const greeting = recipientName ? `Hi ${recipientName},` : 'Hello,';

        await resend.emails.send({
          from: fromEmail,
          to: recipientEmail,
          subject: `Feedback Request${forName} - ${cycleName}`,
          html: buildFeedbackEmailHtml({
            greeting,
            forName,
            cycleName,
            periodStart,
            periodEnd,
            sourceLabel,
            accessCode,
            feedbackUrl,
            expiresAt,
          }),
        });

        emailSent = true;
        log.info('Feedback request email sent', { requestId: id, to: recipientEmail });
      } catch (emailError) {
        log.error('Failed to send feedback request email', emailError);
        // Don't fail the request - the link still works
      }
    }

    // ========================================================================
    // RESPONSE
    // ========================================================================
    return new Response(
      JSON.stringify({
        id,
        linkToken,
        accessCode,
        feedbackUrl,
        expiresAt,
        emailSent,
        status: recipientEmail ? 'sent' : 'pending',
      }),
      { status: 201, headers: CORS_HEADERS }
    );
  } catch (error) {
    log.error('Failed to create feedback request', error);
    return new Response(JSON.stringify({ error: 'Failed to create feedback request' }), {
      status: 500,
      headers: CORS_HEADERS,
    });
  }
}

// ============================================================================
// EMAIL TEMPLATE
// ============================================================================

function buildFeedbackEmailHtml(params: {
  greeting: string;
  forName: string;
  cycleName: string;
  periodStart: string;
  periodEnd: string;
  sourceLabel: string;
  accessCode: string;
  feedbackUrl: string;
  expiresAt: string;
}): string {
  const expiresDate = new Date(params.expiresAt).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; background-color: #F3F4F6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #F3F4F6; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background-color: #FFFFFF; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #9333EA, #7C3AED); padding: 32px 40px; text-align: center;">
              <h1 style="margin: 0; color: #FFFFFF; font-size: 24px; font-weight: 700; letter-spacing: -0.5px;">
                Feedback Request
              </h1>
              <p style="margin: 8px 0 0; color: rgba(255,255,255,0.8); font-size: 14px;">
                via Tenure by Thoughtful App Co.
              </p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 40px;">
              <p style="margin: 0 0 16px; font-size: 16px; color: #1F2937; line-height: 1.5;">
                ${params.greeting}
              </p>
              <p style="margin: 0 0 24px; font-size: 16px; color: #1F2937; line-height: 1.5;">
                You've been asked to provide ${params.sourceLabel} feedback${params.forName} as part of the
                <strong>${params.cycleName}</strong> review cycle
                (${params.periodStart} &ndash; ${params.periodEnd}).
              </p>

              <!-- Access Code Box -->
              <div style="background: #F9FAFB; border: 2px dashed #9333EA; border-radius: 12px; padding: 24px; text-align: center; margin: 0 0 24px;">
                <p style="margin: 0 0 8px; font-size: 13px; color: #6B7280; text-transform: uppercase; letter-spacing: 1px; font-weight: 600;">
                  Your Access Code
                </p>
                <p style="margin: 0; font-size: 36px; font-weight: 800; color: #9333EA; letter-spacing: 6px; font-family: 'Courier New', monospace;">
                  ${params.accessCode}
                </p>
              </div>

              <!-- CTA Button -->
              <div style="text-align: center; margin: 0 0 24px;">
                <a href="${params.feedbackUrl}"
                   style="display: inline-block; background: #9333EA; color: #FFFFFF; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px;">
                  Open Feedback Form
                </a>
              </div>

              <p style="margin: 0 0 8px; font-size: 14px; color: #6B7280; line-height: 1.5;">
                Or visit <a href="${params.feedbackUrl}" style="color: #9333EA;">${params.feedbackUrl}</a>
              </p>

              <hr style="border: none; border-top: 1px solid #E5E7EB; margin: 24px 0;">

              <p style="margin: 0; font-size: 13px; color: #9CA3AF; line-height: 1.5;">
                This link expires on <strong>${expiresDate}</strong>. Your feedback is confidential
                and will only be shared with the person who requested it. No account is required to submit feedback.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background: #F9FAFB; padding: 20px 40px; text-align: center; border-top: 1px solid #E5E7EB;">
              <p style="margin: 0; font-size: 12px; color: #9CA3AF;">
                Tenure by <a href="https://thoughtfulapp.co" style="color: #9333EA; text-decoration: none;">Thoughtful App Co.</a>
                &mdash; Career tools that care.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
