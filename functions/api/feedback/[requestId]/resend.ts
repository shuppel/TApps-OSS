/**
 * Resend Feedback Request API
 *
 * Regenerates the access code if expired, and resends the email invitation.
 * Rate limited to prevent abuse.
 *
 * POST /api/feedback/:requestId/resend
 * Body: { recipientEmail?: string } (optional, to update email)
 *
 * Requires: tenure_extras or taco_club subscription (PREMIUM)
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Resend } from 'resend';
import { authorizeSubscriptionFeature, type AuthEnv } from '../../../lib/auth-middleware';
import { createLogger } from '../../../lib/logger';
import {
  generateAccessCode,
  generateLinkToken,
  encryptData,
  decryptData,
  getExpirationDate,
  isExpired,
  type FeedbackContext,
} from '../../../lib/feedback-crypto';

const log = createLogger('FeedbackResend');

const MAX_RESENDS = 5;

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

export async function onRequestPost(context: {
  request: Request;
  env: Env;
  params: Record<string, string>;
}): Promise<Response> {
  const { request, env, params } = context;
  const requestId = params.requestId;

  try {
    // Premium gate
    const authResult = await authorizeSubscriptionFeature(request, env, {
      requiredProducts: ['tenure_extras', 'taco_club'],
    });

    if (!authResult.success) {
      return authResult.response;
    }

    const { auth } = authResult;

    if (!requestId) {
      return new Response(JSON.stringify({ error: 'Missing requestId parameter' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    // Get the feedback request (must be owned by this user)
    const feedbackRequest = await env.BILLING_DB.prepare(
      `SELECT * FROM feedback_requests WHERE id = ? AND user_id = ?`
    )
      .bind(requestId, auth.userId)
      .first();

    if (!feedbackRequest) {
      return new Response(JSON.stringify({ error: 'Feedback request not found' }), {
        status: 404,
        headers: CORS_HEADERS,
      });
    }

    if (feedbackRequest.status === 'submitted') {
      return new Response(
        JSON.stringify({ error: 'Cannot resend - feedback has already been submitted' }),
        { status: 409, headers: CORS_HEADERS }
      );
    }

    if ((feedbackRequest.resend_count as number) >= MAX_RESENDS) {
      return new Response(
        JSON.stringify({ error: `Maximum resend limit (${MAX_RESENDS}) reached` }),
        { status: 429, headers: CORS_HEADERS }
      );
    }

    // Parse optional body for updated email
    let recipientEmail = feedbackRequest.recipient_email as string | null;
    try {
      const body = (await request.json()) as Record<string, unknown>;
      if (body.recipientEmail && typeof body.recipientEmail === 'string') {
        recipientEmail = body.recipientEmail;
      }
    } catch {
      // Body is optional
    }

    // Decrypt the existing context using old access code
    const oldCode = feedbackRequest.access_code as string;
    let feedbackContext: FeedbackContext;

    try {
      feedbackContext = await decryptData<FeedbackContext>(
        {
          ciphertext: feedbackRequest.encrypted_context as string,
          iv: feedbackRequest.encryption_iv as string,
        },
        env.FEEDBACK_ENCRYPTION_SECRET,
        oldCode
      );
    } catch (decryptError) {
      log.error('Failed to decrypt context for resend', decryptError);
      return new Response(
        JSON.stringify({ error: 'Failed to process resend - context decryption failed' }),
        { status: 500, headers: CORS_HEADERS }
      );
    }

    // Track current tokens
    let newCode = oldCode;
    let newLinkToken = feedbackRequest.link_token as string;
    let newExpiresAt = feedbackRequest.expires_at as string;

    if (isExpired(feedbackRequest.expires_at as string)) {
      // Generate new unique link token
      newLinkToken = generateLinkToken();
      let attempts = 0;
      while (attempts < 10) {
        const existing = await env.BILLING_DB.prepare(
          'SELECT id FROM feedback_requests WHERE link_token = ?'
        )
          .bind(newLinkToken)
          .first();
        if (!existing) break;
        newLinkToken = generateLinkToken();
        attempts++;
      }

      // Generate new unique access code
      newCode = generateAccessCode();
      attempts = 0;
      while (attempts < 10) {
        const existing = await env.BILLING_DB.prepare(
          'SELECT id FROM feedback_requests WHERE access_code = ?'
        )
          .bind(newCode)
          .first();
        if (!existing) break;
        newCode = generateAccessCode();
        attempts++;
      }

      // Re-encrypt context with new code
      const encrypted = await encryptData(feedbackContext, env.FEEDBACK_ENCRYPTION_SECRET, newCode);

      newExpiresAt = getExpirationDate();

      // Update database with new tokens and expiration
      await env.BILLING_DB.prepare(
        `UPDATE feedback_requests 
         SET link_token = ?, access_code = ?, encrypted_context = ?, encryption_iv = ?,
             expires_at = ?, status = ?, resend_count = resend_count + 1,
             last_resend_at = ?, recipient_email = COALESCE(?, recipient_email)
         WHERE id = ?`
      )
        .bind(
          newLinkToken,
          newCode,
          encrypted.ciphertext,
          encrypted.iv,
          newExpiresAt,
          recipientEmail ? 'sent' : 'pending',
          new Date().toISOString(),
          recipientEmail,
          requestId
        )
        .run();
    } else {
      // Just update resend count and optionally email
      await env.BILLING_DB.prepare(
        `UPDATE feedback_requests 
         SET resend_count = resend_count + 1, last_resend_at = ?,
             status = ?, recipient_email = COALESCE(?, recipient_email)
         WHERE id = ?`
      )
        .bind(
          new Date().toISOString(),
          recipientEmail ? 'sent' : feedbackRequest.status,
          recipientEmail,
          requestId
        )
        .run();
    }

    // Send email if we have a recipient
    let emailSent = false;
    const requestOrigin = new URL(request.url).origin;
    const frontendUrl = env.FRONTEND_URL || requestOrigin || 'https://thoughtfulapp.co';
    const feedbackUrl = `${frontendUrl}/feedback/${newLinkToken}`;

    if (recipientEmail && env.RESEND_FEEDBACK_API_KEY && env.TACO_ENV !== 'development') {
      try {
        const resend = new Resend(env.RESEND_FEEDBACK_API_KEY);
        const fromEmail = env.RESEND_FROM_EMAIL || 'Tenure <feedback@thoughtfulapp.co>';
        const sourceLabel =
          feedbackContext.source === 'direct-report' ? 'direct report' : feedbackContext.source;
        const forName = feedbackContext.requestorName
          ? ` for ${feedbackContext.requestorName}`
          : '';

        await resend.emails.send({
          from: fromEmail,
          to: recipientEmail,
          subject: `Reminder: Feedback Request${forName} - ${feedbackContext.cycleName}`,
          html: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#F3F4F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F4F6;padding:40px 20px;">
    <tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#FFF;border-radius:12px;overflow:hidden;box-shadow:0 4px 6px rgba(0,0,0,0.05);">
        <tr><td style="background:linear-gradient(135deg,#9333EA,#7C3AED);padding:32px 40px;text-align:center;">
          <h1 style="margin:0;color:#FFF;font-size:24px;font-weight:700;">Feedback Reminder</h1>
          <p style="margin:8px 0 0;color:rgba(255,255,255,0.8);font-size:14px;">via Tenure by Thoughtful App Co.</p>
        </td></tr>
        <tr><td style="padding:40px;">
          <p style="margin:0 0 16px;font-size:16px;color:#1F2937;line-height:1.5;">
            This is a reminder to provide your ${sourceLabel} feedback${forName} for the
            <strong>${feedbackContext.cycleName}</strong> review cycle.
          </p>
          <div style="background:#F9FAFB;border:2px dashed #9333EA;border-radius:12px;padding:24px;text-align:center;margin:0 0 24px;">
            <p style="margin:0 0 8px;font-size:13px;color:#6B7280;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Your Access Code</p>
            <p style="margin:0;font-size:36px;font-weight:800;color:#9333EA;letter-spacing:6px;font-family:'Courier New',monospace;">${newCode}</p>
          </div>
          <div style="text-align:center;margin:0 0 24px;">
            <a href="${feedbackUrl}" style="display:inline-block;background:#9333EA;color:#FFF;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:600;font-size:16px;">Open Feedback Form</a>
          </div>
          <p style="margin:0;font-size:13px;color:#9CA3AF;line-height:1.5;">
            This link expires on <strong>${new Date(newExpiresAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</strong>.
            No account required.
          </p>
        </td></tr>
        <tr><td style="background:#F9FAFB;padding:20px 40px;text-align:center;border-top:1px solid #E5E7EB;">
          <p style="margin:0;font-size:12px;color:#9CA3AF;">Tenure by <a href="https://thoughtfulapp.co" style="color:#9333EA;text-decoration:none;">Thoughtful App Co.</a></p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`,
        });

        emailSent = true;
        log.info('Feedback resend email sent', { requestId, to: recipientEmail });
      } catch (emailError) {
        log.error('Failed to resend feedback email', emailError);
      }
    }

    return new Response(
      JSON.stringify({
        id: requestId,
        linkToken: newLinkToken,
        accessCode: newCode,
        feedbackUrl,
        expiresAt: newExpiresAt,
        emailSent,
        resendCount: (feedbackRequest.resend_count as number) + 1,
      }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    log.error('Failed to resend feedback request', error);
    return new Response(JSON.stringify({ error: 'Failed to resend feedback request' }), {
      status: 500,
      headers: CORS_HEADERS,
    });
  }
}
