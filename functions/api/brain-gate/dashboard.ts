/**
 * Brain Gate - Dashboard Data
 *
 * Aggregates analytics, devices, buddies, and streak data
 * for the authenticated user's BrainGate dashboard.
 *
 * GET /api/brain-gate/dashboard
 * Requires: Authentication + active account
 *
 * Copyright (c) 2025 Thoughtful App Co. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../lib/auth-middleware';
import { createLogger } from '../../lib/logger';

const log = createLogger('BrainGateDashboard');

interface Env extends AuthEnv {
  BILLING_DB: any;
}

const CORS_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function getDateString(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split('T')[0];
}

export async function onRequestGet(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;

  try {
    const authResult = await validateAuth(request, env);
    if (!authResult.success) return authResult.response;
    const { auth } = authResult;

    const today = getDateString(0);
    const weekAgo = getDateString(7);
    const monthAgo = getDateString(30);

    // Run all queries in parallel
    const [
      todayStats,
      weekStats,
      monthStats,
      allTimeStats,
      streakData,
      devices,
      buddies,
      topDomains,
      dailyBreakdown,
    ] = await Promise.all([
      // Today's stats (aggregated across devices)
      env.BILLING_DB.prepare(
        `SELECT
          COALESCE(SUM(sites_blocked), 0) as sites_blocked,
          COALESCE(SUM(puzzles_solved), 0) as puzzles_solved,
          COALESCE(SUM(puzzles_failed), 0) as puzzles_failed,
          COALESCE(SUM(time_saved_ms), 0) as time_saved_ms,
          COALESCE(SUM(porn_blocks), 0) as porn_blocks,
          COALESCE(SUM(social_blocks), 0) as social_blocks,
          COALESCE(SUM(entertainment_blocks), 0) as entertainment_blocks,
          COALESCE(SUM(fatigue_events), 0) as fatigue_events,
          COALESCE(SUM(access_granted), 0) as access_granted
        FROM brain_gate_analytics
        WHERE user_id = ? AND date = ?`
      )
        .bind(auth.userId, today)
        .first(),

      // Week stats
      env.BILLING_DB.prepare(
        `SELECT
          COALESCE(SUM(sites_blocked), 0) as sites_blocked,
          COALESCE(SUM(puzzles_solved), 0) as puzzles_solved,
          COALESCE(SUM(time_saved_ms), 0) as time_saved_ms,
          COALESCE(SUM(porn_blocks), 0) as porn_blocks,
          COALESCE(SUM(social_blocks), 0) as social_blocks,
          COALESCE(SUM(entertainment_blocks), 0) as entertainment_blocks
        FROM brain_gate_analytics
        WHERE user_id = ? AND date >= ?`
      )
        .bind(auth.userId, weekAgo)
        .first(),

      // Month stats
      env.BILLING_DB.prepare(
        `SELECT
          COALESCE(SUM(sites_blocked), 0) as sites_blocked,
          COALESCE(SUM(puzzles_solved), 0) as puzzles_solved,
          COALESCE(SUM(time_saved_ms), 0) as time_saved_ms
        FROM brain_gate_analytics
        WHERE user_id = ? AND date >= ?`
      )
        .bind(auth.userId, monthAgo)
        .first(),

      // All-time stats
      env.BILLING_DB.prepare(
        `SELECT
          COALESCE(SUM(sites_blocked), 0) as sites_blocked,
          COALESCE(SUM(puzzles_solved), 0) as puzzles_solved,
          COALESCE(SUM(time_saved_ms), 0) as time_saved_ms
        FROM brain_gate_analytics
        WHERE user_id = ?`
      )
        .bind(auth.userId)
        .first(),

      // Streak
      env.BILLING_DB.prepare(
        'SELECT current_streak, longest_streak, last_active_date FROM brain_gate_streaks WHERE user_id = ?'
      )
        .bind(auth.userId)
        .first(),

      // Devices
      env.BILLING_DB.prepare(
        `SELECT device_id, device_type, browser_name, os_name, last_heartbeat_at, is_active
         FROM device_heartbeats
         WHERE user_id = ?
         ORDER BY last_heartbeat_at DESC
         LIMIT 10`
      )
        .bind(auth.userId)
        .all(),

      // Buddies
      env.BILLING_DB.prepare(
        `SELECT id, name, email, relationship, verified
         FROM accountability_buddies
         WHERE user_id = ?
         ORDER BY added_at ASC`
      )
        .bind(auth.userId)
        .all(),

      // Top blocked domains (last 30 days, aggregated)
      env.BILLING_DB.prepare(
        `SELECT domain, category, SUM(block_count) as total_blocks
         FROM brain_gate_top_domains
         WHERE user_id = ? AND date >= ?
         GROUP BY domain
         ORDER BY total_blocks DESC
         LIMIT 10`
      )
        .bind(auth.userId, monthAgo)
        .all(),

      // Daily breakdown (last 7 days for chart)
      env.BILLING_DB.prepare(
        `SELECT date,
          COALESCE(SUM(sites_blocked), 0) as sites_blocked,
          COALESCE(SUM(puzzles_solved), 0) as puzzles_solved,
          COALESCE(SUM(time_saved_ms), 0) as time_saved_ms,
          COALESCE(SUM(porn_blocks), 0) as porn_blocks,
          COALESCE(SUM(social_blocks), 0) as social_blocks,
          COALESCE(SUM(entertainment_blocks), 0) as entertainment_blocks
        FROM brain_gate_analytics
        WHERE user_id = ? AND date >= ?
        GROUP BY date
        ORDER BY date ASC`
      )
        .bind(auth.userId, weekAgo)
        .all(),
    ]);

    const response = {
      stats: {
        today: {
          sitesBlocked: todayStats?.sites_blocked ?? 0,
          puzzlesSolved: todayStats?.puzzles_solved ?? 0,
          puzzlesFailed: todayStats?.puzzles_failed ?? 0,
          timeSavedMs: todayStats?.time_saved_ms ?? 0,
          fatigueEvents: todayStats?.fatigue_events ?? 0,
          accessGranted: todayStats?.access_granted ?? 0,
        },
        week: {
          sitesBlocked: weekStats?.sites_blocked ?? 0,
          puzzlesSolved: weekStats?.puzzles_solved ?? 0,
          timeSavedMs: weekStats?.time_saved_ms ?? 0,
        },
        month: {
          sitesBlocked: monthStats?.sites_blocked ?? 0,
          puzzlesSolved: monthStats?.puzzles_solved ?? 0,
          timeSavedMs: monthStats?.time_saved_ms ?? 0,
        },
        allTime: {
          sitesBlocked: allTimeStats?.sites_blocked ?? 0,
          puzzlesSolved: allTimeStats?.puzzles_solved ?? 0,
          timeSavedMs: allTimeStats?.time_saved_ms ?? 0,
        },
      },
      categories: {
        today: {
          pornography: todayStats?.porn_blocks ?? 0,
          socialMedia: todayStats?.social_blocks ?? 0,
          entertainment: todayStats?.entertainment_blocks ?? 0,
        },
        week: {
          pornography: weekStats?.porn_blocks ?? 0,
          socialMedia: weekStats?.social_blocks ?? 0,
          entertainment: weekStats?.entertainment_blocks ?? 0,
        },
      },
      streak: {
        current: streakData?.current_streak ?? 0,
        longest: streakData?.longest_streak ?? 0,
        lastActiveDate: streakData?.last_active_date ?? null,
      },
      devices: (devices.results || []).map((d: any) => ({
        deviceId: d.device_id,
        deviceType: d.device_type,
        browserName: d.browser_name,
        osName: d.os_name,
        lastHeartbeatAt: d.last_heartbeat_at,
        isActive: d.is_active === 1,
      })),
      buddies: (buddies.results || []).map((b: any) => ({
        id: b.id,
        name: b.name,
        email: b.email,
        relationship: b.relationship,
        verified: b.verified === 1,
      })),
      topDomains: (topDomains.results || []).map((d: any) => ({
        domain: d.domain,
        category: d.category,
        count: d.total_blocks,
      })),
      dailyBreakdown: (dailyBreakdown.results || []).map((d: any) => ({
        date: d.date,
        sitesBlocked: d.sites_blocked,
        puzzlesSolved: d.puzzles_solved,
        timeSavedMs: d.time_saved_ms,
        pornBlocks: d.porn_blocks,
        socialBlocks: d.social_blocks,
        entertainmentBlocks: d.entertainment_blocks,
      })),
    };

    return new Response(JSON.stringify(response), { status: 200, headers: CORS_HEADERS });
  } catch (error) {
    log.error('Dashboard data error:', error);
    return new Response(JSON.stringify({ error: 'Failed to fetch dashboard data' }), {
      status: 500,
      headers: CORS_HEADERS,
    });
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
