/**
 * Request Account Deletion Code API
 *
 * Sends a 6-digit verification code to the user's email address.
 * The code is stored in KV with a 10-minute TTL.
 * Rate limited to 3 requests per hour per user.
 *
 * POST /api/auth/request-deletion-code
 * Headers: Authorization: Bearer <session_token>
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Resend } from 'resend';
import { authLog } from '../../lib/logger';
import { validateAuth, type AuthEnv } from '../../lib/auth-middleware';

interface Env extends AuthEnv {
  RATE_LIMIT: KVNamespace;
  RESEND_API_KEY: string;
  RESEND_FROM_EMAIL?: string;
  FRONTEND_URL?: string;
}

const RATE_LIMIT_MAX = 3; // requests per hour
const RATE_LIMIT_WINDOW = 60 * 60; // 1 hour in seconds
const CODE_EXPIRY = 10 * 60; // 10 minutes in seconds
const CODE_LENGTH = 6;

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function generateDeletionCode(): string {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  // Generate a 6-digit numeric code (100000-999999)
  return String(100000 + (array[0] % 900000));
}

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;

  try {
    // Validate authentication
    const authResult = await validateAuth(request, env);
    if (!authResult.success) {
      return authResult.response;
    }

    const { userId, email } = authResult.auth;

    // Rate limiting
    const rateLimitKey = `deletion-code:${userId}`;
    const currentCount = parseInt((await env.RATE_LIMIT.get(rateLimitKey)) || '0');

    if (currentCount >= RATE_LIMIT_MAX) {
      authLog.warn('Deletion code rate limit exceeded', { userId });
      return new Response(
        JSON.stringify({
          error: 'Too many requests. Please try again later.',
          code: 'RATE_LIMITED',
        }),
        { status: 429, headers: CORS_HEADERS }
      );
    }

    // Increment rate limit counter
    await env.RATE_LIMIT.put(rateLimitKey, String(currentCount + 1), {
      expirationTtl: RATE_LIMIT_WINDOW,
    });

    // Generate and store deletion code
    const code = generateDeletionCode();
    const codeKey = `deletion-code-value:${userId}`;

    await env.RATE_LIMIT.put(
      codeKey,
      JSON.stringify({
        code,
        email,
        userId,
        createdAt: Date.now(),
      }),
      { expirationTtl: CODE_EXPIRY }
    );

    // Send email with deletion code
    const resend = new Resend(env.RESEND_API_KEY);
    const fromEmail = env.RESEND_FROM_EMAIL || 'Thoughtful App Co <auth@thoughtfulapp.co>';
    const url = new URL(request.url);
    const baseUrl = env.FRONTEND_URL || `${url.protocol}//${url.host}`;

    await resend.emails.send({
      from: fromEmail,
      to: email,
      subject: 'Account Deletion Verification Code',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px; background-color: #ffffff;">
          <div style="display: none; max-height: 0; overflow: hidden;">
            Your account deletion verification code - expires in 10 minutes
          </div>

          <div style="text-align: center; margin-bottom: 32px;">
            <img
              src="${baseUrl}/icons/taco/apple-touch-icon.png"
              alt="Thoughtful App Co Logo"
              width="56"
              height="56"
              style="display: block; margin: 0 auto 16px; border-radius: 14px;"
            />
            <h1 style="color: #1F2937; font-size: 24px; font-weight: 700; margin: 0; letter-spacing: -0.025em;">
              Account Deletion Request
            </h1>
          </div>

          <p style="color: #374151; font-size: 16px; line-height: 1.6; text-align: center; margin: 0 0 8px 0;">
            You requested to delete your Thoughtful App Co account.
          </p>
          <p style="color: #6B7280; font-size: 14px; line-height: 1.6; text-align: center; margin: 0 0 32px 0;">
            Enter the code below to proceed. This code expires in <strong>10 minutes</strong>.
          </p>

          <div style="text-align: center; margin: 32px 0;">
            <div style="display: inline-block; background-color: #FEF2F2; border: 2px solid #DC2626; border-radius: 12px; padding: 20px 40px;">
              <span style="font-size: 36px; font-weight: 700; letter-spacing: 8px; color: #DC2626; font-family: 'Courier New', monospace;">
                ${code}
              </span>
            </div>
          </div>

          <div style="background-color: #FEF2F2; border-radius: 8px; padding: 16px; margin: 24px 0;">
            <p style="color: #991B1B; font-size: 14px; line-height: 1.5; margin: 0; text-align: center;">
              <strong>This action is permanent.</strong> Deleting your account will:
            </p>
            <ul style="color: #991B1B; font-size: 13px; line-height: 1.8; margin: 8px 0 0 0; padding-left: 20px;">
              <li>Cancel all active subscriptions</li>
              <li>Remove access to all TACo apps</li>
              <li>Delete your cloud backups and sync data</li>
              <li>Remove your account data</li>
            </ul>
          </div>

          <p style="color: #6B7280; font-size: 14px; line-height: 1.6; text-align: center; margin: 24px 0 0 0;">
            If you did not request this, you can safely ignore this email.<br>
            Your account will remain unchanged.
          </p>

          <div style="margin-top: 40px; text-align: center;">
            <p style="color: #9CA3AF; font-size: 11px; line-height: 1.5; margin: 0;">
              &copy; ${new Date().getFullYear()} Thoughtful App Co<br>
              <a href="${baseUrl}/privacy-policy" style="color: #9CA3AF; text-decoration: underline;">Privacy Policy</a>
            </p>
          </div>
        </body>
        </html>
      `,
      text: `Account Deletion Verification Code\n\nYou requested to delete your Thoughtful App Co account.\n\nYour verification code is: ${code}\n\nThis code expires in 10 minutes.\n\nWARNING: This action is permanent. Deleting your account will cancel all subscriptions, remove cloud backups, and delete your account data.\n\nIf you did not request this, you can safely ignore this email.`,
    });

    authLog.info('Deletion code sent', { userId, email });

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Verification code sent to your email',
        expiresInSeconds: CODE_EXPIRY,
      }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    authLog.error('Failed to send deletion code:', error);
    return new Response(
      JSON.stringify({
        error: 'Failed to send verification code',
        code: 'INTERNAL_ERROR',
      }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
