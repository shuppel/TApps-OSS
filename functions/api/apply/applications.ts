/**
 * Applications List API
 *
 * GET /api/apply/applications
 *
 * Returns all application attempts for the current user, newest first.
 * Used by ApplicationsView for live status polling.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { validateAuth } from '../../lib/auth-middleware';
import { createLogger } from '../../lib/logger';

const log = createLogger('Apply:Applications');

interface Env {
  JWT_SECRET: string;
  AUTH_DB: any;
  BILLING_DB: any;
}

export async function onRequestGet(context: { request: Request; env: Env }) {
  const { request, env } = context;

  const authResult = await validateAuth(request, env);
  if (!authResult.success) return authResult.response;
  const { auth } = authResult;

  try {
    const url = new URL(request.url);
    const limit = Math.min(parseInt(url.searchParams.get('limit') ?? '50'), 100);
    const status = url.searchParams.get('status'); // optional filter

    const query = status
      ? `SELECT id, job_id, job_title, company, application_url,
               status, attempt_number, error_message, fail_reason,
               cover_letter, answers,
               form_fields_detected, form_fields_filled,
               steps_total, steps_completed,
               confirmation_url, confirmation_text,
               queued_at, started_at, completed_at
         FROM apply_applications
         WHERE user_id = ? AND status = ?
         ORDER BY created_at DESC LIMIT ?`
      : `SELECT id, job_id, job_title, company, application_url,
               status, attempt_number, error_message, fail_reason,
               cover_letter, answers,
               form_fields_detected, form_fields_filled,
               steps_total, steps_completed,
               confirmation_url, confirmation_text,
               queued_at, started_at, completed_at
         FROM apply_applications
         WHERE user_id = ?
         ORDER BY created_at DESC LIMIT ?`;

    const result = status
      ? await env.BILLING_DB.prepare(query).bind(auth.userId, status, limit).all()
      : await env.BILLING_DB.prepare(query).bind(auth.userId, limit).all();

    const applications = (result.results || []).map((row: any) => ({
      id: row.id,
      jobId: row.job_id,
      jobTitle: row.job_title,
      company: row.company,
      applicationUrl: row.application_url,
      status: row.status,
      attemptNumber: row.attempt_number,
      errorMessage: row.error_message ?? undefined,
      failReason: row.fail_reason ?? undefined,
      coverLetter: row.cover_letter ?? undefined,
      answers: row.answers ? JSON.parse(row.answers) : undefined,
      fieldsDetected: row.form_fields_detected,
      fieldsFilled: row.form_fields_filled,
      stepsTotal: row.steps_total,
      stepsCompleted: row.steps_completed,
      confirmationUrl: row.confirmation_url ?? undefined,
      confirmationText: row.confirmation_text ?? undefined,
      queuedAt: new Date(row.queued_at as number).toISOString(),
      startedAt: row.started_at ? new Date(row.started_at as number).toISOString() : undefined,
      completedAt: row.completed_at
        ? new Date(row.completed_at as number).toISOString()
        : undefined,
    }));

    log.debug('Applications fetched', { userId: auth.userId, count: applications.length });

    return new Response(JSON.stringify({ success: true, applications }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    log.error('Applications list error', err);
    return new Response(
      JSON.stringify({ error: 'Failed to list applications', code: 'DB_ERROR' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
