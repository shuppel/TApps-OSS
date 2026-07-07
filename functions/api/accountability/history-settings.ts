/**
 * Brain Gate - History Report Settings
 *
 * Manages user preferences for usage history reporting.
 *
 * GET /api/accountability/history-settings - Get settings
 * PUT /api/accountability/history-settings - Update settings
 *
 * Copyright (c) 2025 Thoughtful App Co. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../lib/auth-middleware';

interface Env extends AuthEnv {
  BILLING_DB: any;
}

const CORS_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function onRequestGet(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const { request, env } = context;

  try {
    const authResult = await validateAuth(request, env);
    if (!authResult.success) return authResult.response;
    const { auth } = authResult;

    const settings = await env.BILLING_DB.prepare(
      `SELECT enabled, frequency, include_time_spent, include_site_names,
              opted_in_at, last_report_sent_at
       FROM history_report_settings
       WHERE user_id = ?`
    )
      .bind(auth.userId)
      .first();

    if (!settings) {
      return new Response(
        JSON.stringify({
          enabled: false,
          frequency: 'weekly',
          includeTimeSpent: true,
          includeSiteNames: true,
          optedInAt: null,
          lastReportSentAt: null,
        }),
        { status: 200, headers: CORS_HEADERS }
      );
    }

    return new Response(
      JSON.stringify({
        enabled: settings.enabled === 1,
        frequency: settings.frequency,
        includeTimeSpent: settings.include_time_spent === 1,
        includeSiteNames: settings.include_site_names === 1,
        optedInAt: settings.opted_in_at,
        lastReportSentAt: settings.last_report_sent_at,
      }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error('Get history settings error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to fetch settings' }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequestPut(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const { request, env } = context;

  try {
    const authResult = await validateAuth(request, env);
    if (!authResult.success) return authResult.response;
    const { auth } = authResult;

    const { enabled, frequency, includeTimeSpent, includeSiteNames } = await request.json();

    // Validate frequency
    if (frequency && !['daily', 'weekly'].includes(frequency)) {
      return new Response(
        JSON.stringify({ error: 'Frequency must be "daily" or "weekly"' }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const now = Date.now();

    // Check if settings exist
    const existing = await env.BILLING_DB.prepare(
      'SELECT user_id FROM history_report_settings WHERE user_id = ?'
    )
      .bind(auth.userId)
      .first();

    if (existing) {
      // Update existing
      await env.BILLING_DB.prepare(
        `UPDATE history_report_settings SET
          enabled = ?,
          frequency = ?,
          include_time_spent = ?,
          include_site_names = ?,
          opted_in_at = CASE WHEN ? = 1 AND opted_in_at IS NULL THEN ? ELSE opted_in_at END,
          updated_at = ?
        WHERE user_id = ?`
      )
        .bind(
          enabled ? 1 : 0,
          frequency || 'weekly',
          includeTimeSpent !== false ? 1 : 0,
          includeSiteNames !== false ? 1 : 0,
          enabled ? 1 : 0,
          now,
          now,
          auth.userId
        )
        .run();
    } else {
      // Insert new
      await env.BILLING_DB.prepare(
        `INSERT INTO history_report_settings (
          user_id, enabled, frequency, include_time_spent, include_site_names,
          opted_in_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          auth.userId,
          enabled ? 1 : 0,
          frequency || 'weekly',
          includeTimeSpent !== false ? 1 : 0,
          includeSiteNames !== false ? 1 : 0,
          enabled ? now : null,
          now,
          now
        )
        .run();
    }

    // Fetch updated settings
    const updated = await env.BILLING_DB.prepare(
      `SELECT enabled, frequency, include_time_spent, include_site_names,
              opted_in_at, last_report_sent_at
       FROM history_report_settings
       WHERE user_id = ?`
    )
      .bind(auth.userId)
      .first();

    return new Response(
      JSON.stringify({
        enabled: updated.enabled === 1,
        frequency: updated.frequency,
        includeTimeSpent: updated.include_time_spent === 1,
        includeSiteNames: updated.include_site_names === 1,
        optedInAt: updated.opted_in_at,
        lastReportSentAt: updated.last_report_sent_at,
      }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error('Update history settings error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to update settings' }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
