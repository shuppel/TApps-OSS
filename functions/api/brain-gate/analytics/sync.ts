/**
 * Brain Gate - Analytics Sync
 *
 * Receives aggregated daily analytics from the extension.
 * Called periodically (every 4 hours) with cumulative daily stats.
 *
 * POST /api/brain-gate/analytics/sync
 * Requires: Authentication
 *
 * Copyright (c) 2025 Thoughtful App Co. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../../lib/auth-middleware';
import { createLogger } from '../../../lib/logger';

const log = createLogger('BrainGateAnalytics');

interface Env extends AuthEnv {
  BILLING_DB: any;
}

const CORS_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

interface AnalyticsSyncPayload {
  deviceId: string;
  date: string;
  stats: {
    sitesBlocked: number;
    puzzlesSolved: number;
    puzzlesFailed: number;
    timeSavedMs: number;
    pornBlocks: number;
    socialBlocks: number;
    entertainmentBlocks: number;
    fatigueEvents: number;
    accessGranted: number;
  };
  topDomains?: Array<{
    domain: string;
    category: string;
    count: number;
  }>;
  streak?: {
    current: number;
    lastActiveDate: string;
  };
}

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;

  try {
    const authResult = await validateAuth(request, env);
    if (!authResult.success) return authResult.response;
    const { auth } = authResult;

    const payload: AnalyticsSyncPayload = await request.json();

    if (!payload.deviceId || !payload.date || !payload.stats) {
      return new Response(JSON.stringify({ error: 'deviceId, date, and stats are required' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    // Validate date format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.date)) {
      return new Response(JSON.stringify({ error: 'date must be YYYY-MM-DD format' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    const now = Date.now();
    const stats = payload.stats;

    // Upsert analytics record (cumulative for the day per device)
    const existing = await env.BILLING_DB.prepare(
      'SELECT id FROM brain_gate_analytics WHERE user_id = ? AND device_id = ? AND date = ?'
    )
      .bind(auth.userId, payload.deviceId, payload.date)
      .first();

    if (existing) {
      await env.BILLING_DB.prepare(
        `UPDATE brain_gate_analytics SET
          sites_blocked = ?,
          puzzles_solved = ?,
          puzzles_failed = ?,
          time_saved_ms = ?,
          porn_blocks = ?,
          social_blocks = ?,
          entertainment_blocks = ?,
          fatigue_events = ?,
          access_granted = ?,
          synced_at = ?,
          updated_at = ?
        WHERE id = ?`
      )
        .bind(
          stats.sitesBlocked,
          stats.puzzlesSolved,
          stats.puzzlesFailed,
          stats.timeSavedMs,
          stats.pornBlocks,
          stats.socialBlocks,
          stats.entertainmentBlocks,
          stats.fatigueEvents,
          stats.accessGranted,
          now,
          now,
          existing.id
        )
        .run();
    } else {
      const id = crypto.randomUUID();
      await env.BILLING_DB.prepare(
        `INSERT INTO brain_gate_analytics (
          id, user_id, device_id, date,
          sites_blocked, puzzles_solved, puzzles_failed, time_saved_ms,
          porn_blocks, social_blocks, entertainment_blocks,
          fatigue_events, access_granted,
          synced_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          id,
          auth.userId,
          payload.deviceId,
          payload.date,
          stats.sitesBlocked,
          stats.puzzlesSolved,
          stats.puzzlesFailed,
          stats.timeSavedMs,
          stats.pornBlocks,
          stats.socialBlocks,
          stats.entertainmentBlocks,
          stats.fatigueEvents,
          stats.accessGranted,
          now,
          now,
          now
        )
        .run();
    }

    // Upsert top domains if provided
    if (payload.topDomains && payload.topDomains.length > 0) {
      for (const domainEntry of payload.topDomains) {
        const existingDomain = await env.BILLING_DB.prepare(
          'SELECT id FROM brain_gate_top_domains WHERE user_id = ? AND device_id = ? AND domain = ? AND date = ?'
        )
          .bind(auth.userId, payload.deviceId, domainEntry.domain, payload.date)
          .first();

        if (existingDomain) {
          await env.BILLING_DB.prepare(
            `UPDATE brain_gate_top_domains SET
              block_count = ?, category = ?, last_blocked_at = ?, synced_at = ?
            WHERE id = ?`
          )
            .bind(domainEntry.count, domainEntry.category, now, now, existingDomain.id)
            .run();
        } else {
          await env.BILLING_DB.prepare(
            `INSERT INTO brain_gate_top_domains (
              id, user_id, device_id, domain, category, block_count, last_blocked_at, date, synced_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              crypto.randomUUID(),
              auth.userId,
              payload.deviceId,
              domainEntry.domain,
              domainEntry.category,
              domainEntry.count,
              now,
              payload.date,
              now
            )
            .run();
        }
      }
    }

    // Upsert streak data if provided
    if (payload.streak) {
      const existingStreak = await env.BILLING_DB.prepare(
        'SELECT current_streak, longest_streak FROM brain_gate_streaks WHERE user_id = ?'
      )
        .bind(auth.userId)
        .first();

      if (existingStreak) {
        const longestStreak = Math.max(
          existingStreak.longest_streak as number,
          payload.streak.current
        );
        await env.BILLING_DB.prepare(
          `UPDATE brain_gate_streaks SET
            current_streak = ?, longest_streak = ?, last_active_date = ?, updated_at = ?
          WHERE user_id = ?`
        )
          .bind(
            payload.streak.current,
            longestStreak,
            payload.streak.lastActiveDate,
            now,
            auth.userId
          )
          .run();
      } else {
        await env.BILLING_DB.prepare(
          `INSERT INTO brain_gate_streaks (user_id, current_streak, longest_streak, last_active_date, updated_at)
           VALUES (?, ?, ?, ?, ?)`
        )
          .bind(
            auth.userId,
            payload.streak.current,
            payload.streak.current,
            payload.streak.lastActiveDate,
            now
          )
          .run();
      }
    }

    log.info('Analytics synced', {
      userId: auth.userId,
      date: payload.date,
      deviceId: payload.deviceId,
    });

    return new Response(JSON.stringify({ success: true, syncedAt: now }), {
      status: 200,
      headers: CORS_HEADERS,
    });
  } catch (error) {
    log.error('Analytics sync error:', error);
    return new Response(JSON.stringify({ error: 'Analytics sync failed' }), {
      status: 500,
      headers: CORS_HEADERS,
    });
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
