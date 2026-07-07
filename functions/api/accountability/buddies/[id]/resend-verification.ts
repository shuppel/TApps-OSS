/**
 * Brain Gate - Resend Buddy Verification Email
 *
 * POST /api/accountability/buddies/:id/resend-verification
 * Requires: Authentication
 *
 * Copyright (c) 2025 Thoughtful App Co. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../../../lib/auth-middleware';
import { Resend } from 'resend';

interface Env extends AuthEnv {
  BILLING_DB: any;
  RESEND_API_KEY: string;
  RESEND_FROM_EMAIL: string;
  TACO_ENV: string;
}

const CORS_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const MAX_RESENDS_PER_HOUR = 3;

export async function onRequestPost(context: {
  request: Request;
  env: Env;
  params: { id: string };
}): Promise<Response> {
  const { request, env, params } = context;
  const buddyId = params.id;

  try {
    const authResult = await validateAuth(request, env);
    if (!authResult.success) return authResult.response;
    const { auth } = authResult;

    // Get buddy
    const buddy = await env.BILLING_DB.prepare(
      `SELECT id, name, email, verified, verification_token, verification_sent_at
       FROM accountability_buddies
       WHERE id = ? AND user_id = ?`
    )
      .bind(buddyId, auth.userId)
      .first();

    if (!buddy) {
      return new Response(JSON.stringify({ error: 'Buddy not found' }), {
        status: 404,
        headers: CORS_HEADERS,
      });
    }

    if (buddy.verified === 1) {
      return new Response(JSON.stringify({ error: 'Buddy is already verified' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    // Rate limit check
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    if (buddy.verification_sent_at && buddy.verification_sent_at > oneHourAgo) {
      // Count resends in the last hour (using events table)
      const recentResends = await env.BILLING_DB.prepare(
        `SELECT COUNT(*) as count FROM accountability_events 
         WHERE user_id = ? AND event_type = 'verification_resent' 
         AND metadata LIKE ? AND created_at > ?`
      )
        .bind(auth.userId, `%"buddyId":"${buddyId}"%`, oneHourAgo)
        .first();

      if ((recentResends?.count as number) >= MAX_RESENDS_PER_HOUR) {
        return new Response(
          JSON.stringify({ error: 'Too many resend attempts. Please try again later.' }),
          { status: 429, headers: CORS_HEADERS }
        );
      }
    }

    const now = Date.now();
    const verificationToken = buddy.verification_token || crypto.randomUUID();

    // Update verification token and sent time
    await env.BILLING_DB.prepare(
      `UPDATE accountability_buddies 
       SET verification_token = ?, verification_sent_at = ?, updated_at = ?
       WHERE id = ?`
    )
      .bind(verificationToken, now, now, buddyId)
      .run();

    // Send verification email
    if (env.TACO_ENV !== 'development' && env.RESEND_API_KEY) {
      try {
        const resend = new Resend(env.RESEND_API_KEY);
        const verifyUrl = `https://www.thoughtfulapp.co/accountability/verify?token=${verificationToken}`;

        await resend.emails.send({
          from: env.RESEND_FROM_EMAIL || 'Brain Gate <noreply@thoughtfulapp.co>',
          to: buddy.email,
          subject: `Reminder: ${auth.email} wants you to be their Brain Gate accountability buddy`,
          html: `
            <h2>Reminder: You've been invited to be an accountability buddy!</h2>
            <p>${auth.email} has asked you to be their accountability buddy on Brain Gate.</p>
            <p>As an accountability buddy, you'll receive notifications if:</p>
            <ul>
              <li>They uninstall the Brain Gate extension</li>
              <li>They modify their protection settings</li>
            </ul>
            <p>
              <a href="${verifyUrl}" style="background: #D84727; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
                Confirm as Accountability Buddy
              </a>
            </p>
            <p style="color: #666; font-size: 12px;">
              If you didn't expect this email, you can safely ignore it.
            </p>
          `,
        });
      } catch (emailError) {
        console.error('Failed to send verification email:', emailError);
        return new Response(JSON.stringify({ error: 'Failed to send verification email' }), {
          status: 500,
          headers: CORS_HEADERS,
        });
      }
    }

    // Log resend event
    await env.BILLING_DB.prepare(
      `INSERT INTO accountability_events (id, user_id, event_type, metadata, created_at)
       VALUES (?, ?, 'verification_resent', ?, ?)`
    )
      .bind(crypto.randomUUID(), auth.userId, JSON.stringify({ buddyId, email: buddy.email }), now)
      .run();

    return new Response(JSON.stringify({ success: true }), { status: 200, headers: CORS_HEADERS });
  } catch (error) {
    console.error('Resend verification error:', error);
    return new Response(JSON.stringify({ error: 'Failed to resend verification' }), {
      status: 500,
      headers: CORS_HEADERS,
    });
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
