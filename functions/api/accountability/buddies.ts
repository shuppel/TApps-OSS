/**
 * Brain Gate - Accountability Buddies
 *
 * Manages accountability buddies who receive notifications about
 * extension deletion and usage reports.
 *
 * GET  /api/accountability/buddies - List buddies
 * POST /api/accountability/buddies - Add a buddy
 *
 * Copyright (c) 2025 Thoughtful App Co. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../lib/auth-middleware';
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
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const MAX_BUDDIES = 4;

export async function onRequestGet(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const { request, env } = context;

  try {
    const authResult = await validateAuth(request, env);
    if (!authResult.success) return authResult.response;
    const { auth } = authResult;

    const buddies = await env.BILLING_DB.prepare(
      `SELECT id, name, email, relationship, added_at, verified, last_notified_at
       FROM accountability_buddies
       WHERE user_id = ?
       ORDER BY added_at ASC`
    )
      .bind(auth.userId)
      .all();

    return new Response(
      JSON.stringify({
        buddies: buddies.results?.map((b: any) => ({
          id: b.id,
          name: b.name,
          email: b.email,
          relationship: b.relationship,
          addedAt: b.added_at,
          verified: b.verified === 1,
          lastNotifiedAt: b.last_notified_at,
        })) || [],
      }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error('Get buddies error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to fetch buddies' }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequestPost(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const { request, env } = context;

  try {
    const authResult = await validateAuth(request, env);
    if (!authResult.success) return authResult.response;
    const { auth } = authResult;

    const { name, email, relationship } = await request.json();

    if (!name || !email) {
      return new Response(
        JSON.stringify({ error: 'Name and email are required' }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Validate email format
    if (!email.includes('@')) {
      return new Response(
        JSON.stringify({ error: 'Invalid email format' }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Check buddy count
    const countResult = await env.BILLING_DB.prepare(
      'SELECT COUNT(*) as count FROM accountability_buddies WHERE user_id = ?'
    )
      .bind(auth.userId)
      .first();

    if ((countResult?.count as number) >= MAX_BUDDIES) {
      return new Response(
        JSON.stringify({ error: `Maximum ${MAX_BUDDIES} buddies allowed` }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Check for duplicate email
    const existing = await env.BILLING_DB.prepare(
      'SELECT id FROM accountability_buddies WHERE user_id = ? AND email = ?'
    )
      .bind(auth.userId, email.toLowerCase())
      .first();

    if (existing) {
      return new Response(
        JSON.stringify({ error: 'This email is already added as a buddy' }),
        { status: 409, headers: CORS_HEADERS }
      );
    }

    const now = Date.now();
    const buddyId = crypto.randomUUID();
    const verificationToken = crypto.randomUUID();

    // Insert buddy
    await env.BILLING_DB.prepare(
      `INSERT INTO accountability_buddies (
        id, user_id, name, email, relationship,
        added_at, verified, verification_token, verification_sent_at,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`
    )
      .bind(
        buddyId,
        auth.userId,
        name,
        email.toLowerCase(),
        relationship || null,
        now,
        verificationToken,
        now,
        now,
        now
      )
      .run();

    // Log event
    await env.BILLING_DB.prepare(
      `INSERT INTO accountability_events (id, user_id, event_type, metadata, created_at)
       VALUES (?, ?, 'buddy_added', ?, ?)`
    )
      .bind(
        crypto.randomUUID(),
        auth.userId,
        JSON.stringify({ buddyId, email: email.toLowerCase(), name }),
        now
      )
      .run();

    // Send verification email
    let verificationSent = false;
    if (env.RESEND_API_KEY) {
      try {
        const resend = new Resend(env.RESEND_API_KEY);
        const baseUrl = env.TACO_ENV === 'production'
          ? 'https://thoughtfulapp.co'
          : env.TACO_ENV === 'development'
            ? 'http://localhost:3000'
            : 'https://staging.thoughtfulapp.co';
        const verifyUrl = `${baseUrl}/brain-gate/verify-buddy?token=${verificationToken}`;

        await resend.emails.send({
          from: env.RESEND_FROM_EMAIL || 'Brain Gate <noreply@thoughtfulapp.co>',
          to: email,
          subject: `${auth.email} wants you to be their Brain Gate accountability buddy`,
          html: `
            <h2>You've been invited to be an accountability buddy!</h2>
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
        verificationSent = true;
      } catch (emailError) {
        console.error('Failed to send verification email:', emailError);
      }
    } else {
      console.warn('RESEND_API_KEY not set — skipping verification email');
    }

    return new Response(
      JSON.stringify({
        buddy: {
          id: buddyId,
          name,
          email: email.toLowerCase(),
          relationship: relationship || null,
          addedAt: now,
          verified: env.TACO_ENV === 'development',
          lastNotifiedAt: null,
        },
        verificationSent,
      }),
      { status: 201, headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error('Add buddy error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to add buddy' }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
