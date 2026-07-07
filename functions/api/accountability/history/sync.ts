/**
 * Brain Gate - Site Access History Sync
 *
 * Receives site access history from the extension for users who have
 * opted into history reporting. This data is used to generate usage
 * reports sent to accountability buddies.
 *
 * POST /api/accountability/history/sync
 * Requires: Authentication + History reporting enabled
 *
 * Copyright (c) 2025 Thoughtful App Co. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../../lib/auth-middleware';
import { createLogger } from '../../../lib/logger';

const log = createLogger('HistorySync');

interface Env extends AuthEnv {
  BILLING_DB: any;
}

const CORS_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

interface SiteAccessEntry {
  domain: string;
  category: 'socialMedia' | 'entertainment' | 'pornography' | string;
  // Support both spec field names and legacy field names
  date?: string; // Spec: YYYY-MM-DD
  accessDate?: string; // Legacy: YYYY-MM-DD
  seconds?: number; // Spec: time in seconds
  totalTimeSeconds?: number; // Legacy: time in seconds
  accessCount: number;
}

interface HistorySyncPayload {
  deviceId: string;
  // Support both spec field name and legacy field name
  history?: SiteAccessEntry[]; // Spec field name
  entries?: SiteAccessEntry[]; // Legacy field name
}

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;

  try {
    // Validate authentication
    const authResult = await validateAuth(request, env);
    if (!authResult.success) return authResult.response;
    const { auth } = authResult;

    // Check if user has history reporting enabled
    const settings = await env.BILLING_DB.prepare(
      'SELECT enabled FROM history_report_settings WHERE user_id = ?'
    )
      .bind(auth.userId)
      .first();

    if (!settings || !settings.enabled) {
      return new Response(
        JSON.stringify({ error: 'History reporting is not enabled for this account' }),
        { status: 403, headers: CORS_HEADERS }
      );
    }

    // Parse request body
    const payload: HistorySyncPayload = await request.json();

    if (!payload.deviceId) {
      return new Response(JSON.stringify({ error: 'deviceId is required' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    // Support both 'history' (spec) and 'entries' (legacy) field names
    const entries = payload.history || payload.entries;

    if (!entries || !Array.isArray(entries)) {
      return new Response(JSON.stringify({ error: 'history array is required' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    const now = Date.now();
    let synced = 0;
    let errors = 0;

    // Process each entry using upsert pattern
    for (const entry of entries) {
      // Support both 'date' (spec) and 'accessDate' (legacy) field names
      const accessDate = entry.date || entry.accessDate;

      if (!entry.domain || !accessDate) {
        errors++;
        continue;
      }

      try {
        // Check if entry exists
        const existing = await env.BILLING_DB.prepare(
          `SELECT id, total_time_seconds, access_count 
           FROM site_access_history 
           WHERE user_id = ? AND device_id = ? AND domain = ? AND access_date = ?`
        )
          .bind(auth.userId, payload.deviceId, entry.domain, accessDate)
          .first();

        if (existing) {
          // Update existing entry - merge time and count
          // Support both 'seconds' (spec) and 'totalTimeSeconds' (legacy)
          const totalTimeSeconds = entry.seconds ?? entry.totalTimeSeconds ?? 0;

          await env.BILLING_DB.prepare(
            `UPDATE site_access_history SET
              category = ?,
              total_time_seconds = ?,
              access_count = ?,
              synced_at = ?
            WHERE id = ?`
          )
            .bind(
              entry.category || 'uncategorized',
              totalTimeSeconds,
              entry.accessCount || 0,
              now,
              existing.id
            )
            .run();
        } else {
          // Insert new entry
          // Support both 'seconds' (spec) and 'totalTimeSeconds' (legacy)
          const totalTimeSeconds = entry.seconds ?? entry.totalTimeSeconds ?? 0;

          const entryId = crypto.randomUUID();
          await env.BILLING_DB.prepare(
            `INSERT INTO site_access_history (
              id, user_id, device_id, category, domain,
              access_date, total_time_seconds, access_count, synced_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              entryId,
              auth.userId,
              payload.deviceId,
              entry.category || 'uncategorized',
              entry.domain,
              accessDate,
              totalTimeSeconds,
              entry.accessCount || 0,
              now
            )
            .run();
        }

        synced++;
      } catch (entryError) {
        log.error('Error syncing entry:', entryError);
        errors++;
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        entriesSynced: synced, // Spec field name
        synced, // Legacy field name (backward compat)
        errors,
        serverTime: now,
      }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    log.error('History sync error:', error);
    return new Response(JSON.stringify({ error: 'History sync failed' }), {
      status: 500,
      headers: CORS_HEADERS,
    });
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
