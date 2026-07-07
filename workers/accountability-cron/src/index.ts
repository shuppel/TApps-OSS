/**
 * Brain Gate - Accountability Cron Worker
 *
 * Scheduled worker that handles:
 * - Hourly: Check for stale device heartbeats (extension deletion detection)
 * - Daily (9 AM UTC): Generate and send usage reports to accountability buddies
 * - Daily (midnight UTC): Update streak calculations
 * - Weekly (Sunday midnight): Cleanup old/expired data
 *
 * This uses Cloudflare's native scheduled triggers - no external cron service
 * or authentication secrets needed.
 *
 * Copyright (c) 2025 Thoughtful App Co. All rights reserved.
 */

interface Env {
  AUTH_DB: D1Database;
  BILLING_DB: D1Database;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  TACO_ENV?: string;
}

// Time constants
const DELETION_THRESHOLD_MS = 24 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// Types
interface DeviceHeartbeat {
  id: string;
  user_id: string;
  device_id: string;
  browser_name: string | null;
  os_name: string | null;
  last_heartbeat_at: number;
  is_active: number;
}

interface AccountabilityBuddy {
  id: string;
  name: string;
  email: string;
  verified: number;
}

interface UserInfo {
  id: string;
  email: string;
}

interface HistoryReportSettings {
  user_id: string;
  enabled: number;
  frequency: string;
  include_time_spent: number;
  include_site_names: number;
}

interface SiteAccessEntry {
  domain: string;
  category: string;
  total_time_seconds: number;
  access_count: number;
}

interface BrainGateStreak {
  user_id: string;
  current_streak: number;
  longest_streak: number;
  last_active_date: string | null;
}

interface BrainGateAnalytics {
  sites_blocked: number;
  puzzles_solved: number;
  time_saved_ms: number;
}

// Export for Cloudflare Workers
export default {
  /**
   * Scheduled handler - runs on cron trigger
   * Uses cron tag to determine which job to run
   */
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    const cronTag = event.cron;

    console.log(
      `[Accountability Cron] Starting job at ${new Date().toISOString()}, cron: ${cronTag}`
    );

    try {
      // Determine which job to run based on cron schedule
      if (cronTag === '0 * * * *') {
        // Hourly: Check for deleted extensions
        const result = await checkForDeletedExtensions(env);
        console.log(
          `[Accountability Cron] Deletion check: ${result.processed} devices processed, ${result.notified} notifications sent`
        );
      } else if (cronTag === '0 9 * * *') {
        // Daily at 9 AM UTC: Generate usage reports
        const result = await generateHistoryReports(env, 'daily');
        console.log(
          `[Accountability Cron] Daily reports: ${result.reportsSent} sent, ${result.errors.length} errors`
        );
      } else if (cronTag === '0 9 * * 0') {
        // Weekly on Sunday at 9 AM UTC: Generate weekly reports
        const result = await generateHistoryReports(env, 'weekly');
        console.log(
          `[Accountability Cron] Weekly reports: ${result.reportsSent} sent, ${result.errors.length} errors`
        );
      } else if (cronTag === '0 0 * * *') {
        // Daily at midnight UTC: Update streaks
        const result = await updateStreaks(env);
        console.log(
          `[Accountability Cron] Streak update: ${result.updated} updated, ${result.errors.length} errors`
        );
      } else if (cronTag === '0 0 * * 0') {
        // Weekly on Sunday at midnight: Cleanup
        const result = await cleanupOldData(env);
        console.log(
          `[Accountability Cron] Cleanup: ${result.deleted} records deleted, ${result.errors.length} errors`
        );
      } else {
        console.log(`[Accountability Cron] Unknown cron schedule: ${cronTag}`);
      }
    } catch (error) {
      console.error('[Accountability Cron] Error:', error);
      throw error;
    }
  },

  /**
   * HTTP handler - for manual testing only
   * In production, this worker only responds to scheduled triggers
   */
  async fetch(request: Request, env: Env): Promise<Response> {
    // Only allow in development/staging
    if (env.TACO_ENV !== 'development' && env.TACO_ENV !== 'staging') {
      return new Response('Not found', { status: 404 });
    }

    const url = new URL(request.url);
    const job = url.searchParams.get('job') || 'deletion';

    let result: any;
    switch (job) {
      case 'deletion':
        result = await checkForDeletedExtensions(env);
        break;
      case 'reports':
        result = await generateHistoryReports(env, 'daily');
        break;
      case 'streaks':
        result = await updateStreaks(env);
        break;
      case 'cleanup':
        result = await cleanupOldData(env);
        break;
      default:
        return new Response(JSON.stringify({ error: 'Unknown job' }), { status: 400 });
    }

    return new Response(JSON.stringify(result, null, 2), {
      headers: { 'Content-Type': 'application/json' },
    });
  },
};

// =============================================================================
// JOB 1: Heartbeat Monitoring (Hourly)
// =============================================================================

async function checkForDeletedExtensions(env: Env): Promise<{
  processed: number;
  notified: number;
  errors: string[];
}> {
  const now = Date.now();
  const threshold = now - DELETION_THRESHOLD_MS;

  const staleDevices = await env.BILLING_DB.prepare(
    `SELECT id, user_id, device_id, browser_name, os_name, last_heartbeat_at, is_active
     FROM device_heartbeats
     WHERE is_active = 1 AND last_heartbeat_at < ? AND deletion_detected_at IS NULL`
  )
    .bind(threshold)
    .all();

  if (!staleDevices.results || staleDevices.results.length === 0) {
    return { processed: 0, notified: 0, errors: [] };
  }

  let processed = 0;
  let notified = 0;
  const errors: string[] = [];

  for (const device of staleDevices.results as DeviceHeartbeat[]) {
    try {
      // Mark device as deletion detected
      await env.BILLING_DB.prepare(
        `UPDATE device_heartbeats 
         SET is_active = 0, deletion_detected_at = ?, updated_at = ?
         WHERE id = ?`
      )
        .bind(now, now, device.id)
        .run();

      // Get user info
      const user = (await env.AUTH_DB.prepare('SELECT email FROM users WHERE id = ?')
        .bind(device.user_id)
        .first()) as UserInfo | null;

      // Get verified accountability buddies
      const buddies = await env.BILLING_DB.prepare(
        `SELECT id, name, email, verified
         FROM accountability_buddies
         WHERE user_id = ? AND verified = 1`
      )
        .bind(device.user_id)
        .all();

      const verifiedBuddies = (buddies.results || []) as AccountabilityBuddy[];

      const fromEmail = env.RESEND_FROM_EMAIL || 'Brain Gate <noreply@thoughtfulapp.co>';

      if (verifiedBuddies.length > 0 && env.RESEND_API_KEY) {
        for (const buddy of verifiedBuddies) {
          try {
            await sendDeletionNotificationEmail(
              env.RESEND_API_KEY,
              fromEmail,
              buddy.email,
              buddy.name,
              user?.email || 'Unknown user',
              device.browser_name || 'Unknown browser',
              device.os_name || 'Unknown OS',
              new Date(device.last_heartbeat_at).toLocaleString()
            );
            notified++;
          } catch (emailError) {
            console.error(`Failed to send email to ${buddy.email}:`, emailError);
            errors.push(`Email to ${buddy.email} failed`);
          }
        }

        // Update notification timestamp
        await env.BILLING_DB.prepare(
          `UPDATE accountability_buddies 
           SET last_notified_at = ?, updated_at = ?
           WHERE user_id = ? AND verified = 1`
        )
          .bind(now, now, device.user_id)
          .run();

        await env.BILLING_DB.prepare(
          `UPDATE device_heartbeats SET deletion_notified_at = ? WHERE id = ?`
        )
          .bind(now, device.id)
          .run();
      }

      // Log event
      await env.BILLING_DB.prepare(
        `INSERT INTO accountability_events (id, user_id, event_type, device_id, metadata, buddies_notified, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          crypto.randomUUID(),
          device.user_id,
          'extension_deletion_detected',
          device.device_id,
          JSON.stringify({ lastHeartbeat: device.last_heartbeat_at }),
          JSON.stringify(verifiedBuddies.map((b) => b.email)),
          now
        )
        .run();

      processed++;
    } catch (deviceError) {
      console.error(`Error processing device ${device.id}:`, deviceError);
      errors.push(`Device ${device.id} processing failed`);
    }
  }

  return { processed, notified, errors };
}

// =============================================================================
// JOB 2: History Report Generation (Daily/Weekly)
// =============================================================================

async function generateHistoryReports(
  env: Env,
  frequency: 'daily' | 'weekly'
): Promise<{
  reportsSent: number;
  errors: string[];
}> {
  const reportsSent = 0;
  const errors: string[] = [];

  // Get users with history reporting enabled for this frequency
  const settings = await env.BILLING_DB.prepare(
    `SELECT user_id, frequency, include_time_spent, include_site_names
     FROM history_report_settings
     WHERE enabled = 1 AND frequency = ?`
  )
    .bind(frequency)
    .all();

  if (!settings.results || settings.results.length === 0) {
    return { reportsSent: 0, errors: [] };
  }

  // Calculate date range
  const now = new Date();
  const endDate = now.toISOString().split('T')[0];
  const startDateObj = new Date(now);
  startDateObj.setDate(startDateObj.getDate() - (frequency === 'daily' ? 1 : 7));
  const startDate = startDateObj.toISOString().split('T')[0];

  for (const setting of settings.results as HistoryReportSettings[]) {
    try {
      const userId = setting.user_id;

      // Get user info
      const user = (await env.AUTH_DB.prepare('SELECT email FROM users WHERE id = ?')
        .bind(userId)
        .first()) as UserInfo | null;

      if (!user) continue;

      // Get verified buddies
      const buddies = await env.BILLING_DB.prepare(
        `SELECT id, name, email, verified FROM accountability_buddies WHERE user_id = ? AND verified = 1`
      )
        .bind(userId)
        .all();

      const verifiedBuddies = (buddies.results || []) as AccountabilityBuddy[];
      if (verifiedBuddies.length === 0) continue;

      // Get site access data for the period
      const siteData = await env.BILLING_DB.prepare(
        `SELECT domain, category, SUM(total_time_seconds) as total_time, SUM(access_count) as total_access
         FROM site_access_history
         WHERE user_id = ? AND access_date >= ? AND access_date <= ?
         GROUP BY domain, category
         ORDER BY total_time DESC
         LIMIT 10`
      )
        .bind(userId, startDate, endDate)
        .all();

      // Get analytics summary
      const analytics = await env.BILLING_DB.prepare(
        `SELECT COALESCE(SUM(sites_blocked), 0) as sites_blocked, 
                COALESCE(SUM(puzzles_solved), 0) as puzzles_solved,
                COALESCE(SUM(time_saved_ms), 0) as time_saved_ms
         FROM brain_gate_analytics
         WHERE user_id = ? AND date >= ? AND date <= ?`
      )
        .bind(userId, startDate, endDate)
        .first();

      const analyticsData = analytics as BrainGateAnalytics;
      const timeSavedMinutes = Math.round((analyticsData.time_saved_ms || 0) / 60000);

      // Format site data for email
      const topSites = (siteData.results || []).slice(0, 5).map((site: any) => ({
        domain: site.domain,
        category: site.category,
        time: formatTimeSeconds(site.total_time),
        count: site.total_access,
      }));

      const fromEmail = env.RESEND_FROM_EMAIL || 'Brain Gate <noreply@thoughtfulapp.co>';

      // Send report to each buddy
      if (env.RESEND_API_KEY) {
        for (const buddy of verifiedBuddies) {
          try {
            await sendHistoryReportEmail(
              env.RESEND_API_KEY,
              fromEmail,
              buddy.email,
              buddy.name,
              user.email,
              frequency,
              startDate,
              endDate,
              {
                sitesBlocked: analyticsData.sites_blocked || 0,
                puzzlesSolved: analyticsData.puzzles_solved || 0,
                timeSavedMinutes,
                topSites: setting.include_site_names ? topSites : [],
                includeTimeSpent: setting.include_time_spent,
              }
            );
          } catch (emailError) {
            console.error(`Failed to send report to ${buddy.email}:`, emailError);
            errors.push(`Report to ${buddy.email} failed`);
          }
        }
      }

      // Update last report sent timestamp
      await env.BILLING_DB.prepare(
        `UPDATE history_report_settings SET last_report_sent_at = ? WHERE user_id = ?`
      )
        .bind(Date.now(), userId)
        .run();
    } catch (reportError) {
      console.error(`Error generating report for user ${setting.user_id}:`, reportError);
      errors.push(`Report generation failed for user ${setting.user_id}`);
    }
  }

  return { reportsSent, errors };
}

// =============================================================================
// JOB 3: Streak Calculation (Daily)
// =============================================================================

async function updateStreaks(env: Env): Promise<{
  updated: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let updated = 0;

  // Get all streaks
  const streaks = await env.BILLING_DB.prepare(
    `SELECT user_id, current_streak, longest_streak, last_active_date
     FROM brain_gate_streaks`
  ).all();

  if (!streaks.results || streaks.results.length === 0) {
    return { updated: 0, errors: [] };
  }

  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - ONE_DAY_MS).toISOString().split('T')[0];

  for (const streak of streaks.results as BrainGateStreak[]) {
    try {
      let newStreak = streak.current_streak;
      const lastActive = streak.last_active_date;

      if (lastActive === today) {
        // Already processed today
        continue;
      } else if (lastActive === yesterday) {
        // User was active yesterday - increment streak
        newStreak = streak.current_streak + 1;
      } else if (lastActive === null || lastActive < yesterday) {
        // User missed days - reset streak
        newStreak = 0;
      }

      // Check if user had activity today in analytics
      const todayActivity = await env.BILLING_DB.prepare(
        `SELECT id FROM brain_gate_analytics WHERE user_id = ? AND date = ? AND sites_blocked > 0`
      )
        .bind(streak.user_id, today)
        .first();

      if (todayActivity) {
        // User was active today - update streak
        const newLongest = Math.max(streak.longest_streak, newStreak);

        await env.BILLING_DB.prepare(
          `UPDATE brain_gate_streaks SET current_streak = ?, longest_streak = ?, last_active_date = ?, updated_at = ?
           WHERE user_id = ?`
        )
          .bind(newStreak, newLongest, today, Date.now(), streak.user_id)
          .run();

        updated++;
      }
    } catch (streakError) {
      console.error(`Error updating streak for user ${streak.user_id}:`, streakError);
      errors.push(`Streak update failed for user ${streak.user_id}`);
    }
  }

  return { updated, errors };
}

// =============================================================================
// JOB 4: Cleanup (Weekly)
// =============================================================================

async function cleanupOldData(env: Env): Promise<{
  deleted: number;
  errors: string[];
}> {
  const now = Date.now();
  const ninetyDaysAgo = new Date(now - 90 * ONE_DAY_MS).toISOString().split('T')[0];
  const oneDayAgo = new Date(now - ONE_DAY_MS).getTime();
  let deleted = 0;
  const errors: string[] = [];

  try {
    // Delete old site access history (keep last 90 days)
    const historyResult = await env.BILLING_DB.prepare(
      `DELETE FROM site_access_history WHERE access_date < ?`
    )
      .bind(ninetyDaysAgo)
      .run();

    deleted += historyResult.meta.changes || 0;
  } catch (error) {
    console.error('Error cleaning up site_access_history:', error);
    errors.push('site_access_history cleanup failed');
  }

  try {
    // Delete expired deletion codes
    const codesResult = await env.BILLING_DB.prepare(
      `DELETE FROM deletion_codes WHERE expires_at < ? AND used_at IS NULL`
    )
      .bind(now)
      .run();

    deleted += codesResult.meta.changes || 0;
  } catch (error) {
    console.error('Error cleaning up deletion_codes:', error);
    errors.push('deletion_codes cleanup failed');
  }

  try {
    // Clean up old verification tokens (24+ hours old)
    await env.BILLING_DB.prepare(
      `UPDATE accountability_buddies 
       SET verification_token = NULL, verification_sent_at = NULL
       WHERE verification_token IS NOT NULL 
       AND verification_sent_at < ?`
    )
      .bind(oneDayAgo)
      .run();
  } catch (error) {
    console.error('Error cleaning up verification tokens:', error);
    errors.push('verification tokens cleanup failed');
  }

  try {
    // Archive old accountability events (keep last 90 days)
    const eventsResult = await env.BILLING_DB.prepare(
      `DELETE FROM accountability_events WHERE created_at < ?`
    )
      .bind(now - 90 * ONE_DAY_MS)
      .run();

    deleted += eventsResult.meta.changes || 0;
  } catch (error) {
    console.error('Error cleaning up accountability_events:', error);
    errors.push('accountability_events cleanup failed');
  }

  return { deleted, errors };
}

// =============================================================================
// Helper Functions
// =============================================================================

function formatTimeSeconds(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  const hours = Math.floor(seconds / 3600);
  const mins = Math.round((seconds % 3600) / 60);
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

async function sendDeletionNotificationEmail(
  apiKey: string,
  fromEmail: string,
  toEmail: string,
  buddyName: string,
  userEmail: string,
  browserName: string,
  osName: string,
  lastSeen: string
): Promise<void> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [toEmail],
      subject: `Alert: Brain Gate Extension May Have Been Removed`,
      html: generateDeletionEmailHtml(buddyName, userEmail, browserName, osName, lastSeen),
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Resend API error: ${error}`);
  }
}

async function sendHistoryReportEmail(
  apiKey: string,
  fromEmail: string,
  toEmail: string,
  buddyName: string,
  userEmail: string,
  frequency: string,
  startDate: string,
  endDate: string,
  data: {
    sitesBlocked: number;
    puzzlesSolved: number;
    timeSavedMinutes: number;
    topSites: Array<{ domain: string; category: string; time: string; count: number }>;
    includeTimeSpent: number;
  }
): Promise<void> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [toEmail],
      subject: `Brain Gate ${frequency === 'daily' ? 'Daily' : 'Weekly'} Usage Report`,
      html: generateHistoryReportHtml(buddyName, userEmail, frequency, startDate, endDate, data),
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Resend API error: ${error}`);
  }
}

function generateDeletionEmailHtml(
  buddyName: string,
  userEmail: string,
  browserName: string,
  osName: string,
  lastSeen: string
): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #0F0F1A;">
  <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <div style="background: linear-gradient(135deg, rgba(216, 71, 39, 0.1) 0%, rgba(26, 26, 46, 1) 100%); border: 1px solid rgba(216, 71, 39, 0.3); border-radius: 16px; padding: 32px;">
      <div style="text-align: center; margin-bottom: 24px;">
        <img src="https://www.thoughtfulapp.co/brain-gate/brain-gate-logo.svg" alt="Brain Gate" width="48" height="48" style="margin-bottom: 16px;">
        <h1 style="color: #D84727; font-size: 24px; font-weight: 600; margin: 0;">Extension Alert</h1>
      </div>
      
      <p style="color: #FFFFFF; font-size: 16px; line-height: 1.6; margin: 0 0 16px 0;">Hi ${buddyName},</p>
      
      <p style="color: rgba(255, 255, 255, 0.8); font-size: 15px; line-height: 1.6; margin: 0 0 24px 0;">
        You're receiving this because you're an accountability buddy for <strong style="color: #FFFFFF;">${userEmail}</strong>.
      </p>
      
      <div style="background: rgba(216, 71, 39, 0.15); border: 1px solid rgba(216, 71, 39, 0.4); border-radius: 12px; padding: 20px; margin-bottom: 24px;">
        <p style="color: #D84727; font-size: 14px; font-weight: 600; margin: 0 0 8px 0;">Potential Extension Removal Detected</p>
        <p style="color: rgba(255, 255, 255, 0.7); font-size: 13px; line-height: 1.5; margin: 0;">
          The Brain Gate extension on their device hasn't checked in for over 24 hours.
        </p>
      </div>
      
      <div style="background: rgba(255, 255, 255, 0.03); border-radius: 8px; padding: 16px; margin-bottom: 24px;">
        <p style="color: rgba(255, 255, 255, 0.5); font-size: 12px; margin: 0 0 8px 0;">Device Details</p>
        <p style="color: rgba(255, 255, 255, 0.8); font-size: 13px; margin: 0;">
          <strong>Browser:</strong> ${browserName}<br>
          <strong>OS:</strong> ${osName}<br>
          <strong>Last seen:</strong> ${lastSeen}
        </p>
      </div>
      
      <p style="color: rgba(255, 255, 255, 0.6); font-size: 13px; line-height: 1.5; margin: 0;">
        Consider reaching out to check in with them.
      </p>
      
      <div style="border-top: 1px solid rgba(255, 255, 255, 0.1); margin-top: 32px; padding-top: 24px; text-align: center;">
        <p style="color: rgba(255, 255, 255, 0.4); font-size: 11px; margin: 0;">
          Brain Gate by Thoughtful App Co.<br>
          <a href="https://www.thoughtfulapp.co" style="color: #4ECDC4; text-decoration: none;">www.thoughtfulapp.co</a>
        </p>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function generateHistoryReportHtml(
  buddyName: string,
  userEmail: string,
  frequency: string,
  startDate: string,
  endDate: string,
  data: {
    sitesBlocked: number;
    puzzlesSolved: number;
    timeSavedMinutes: number;
    topSites: Array<{ domain: string; category: string; time: string; count: number }>;
    includeTimeSpent: number;
  }
): string {
  const topSitesHtml =
    data.topSites.length > 0
      ? data.topSites
          .map(
            (site) => `
        <tr>
          <td style="padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.1);">
            <span style="color: #FFFFFF;">${site.domain}</span>
            <span style="color: rgba(255,255,255,0.4); font-size: 11px; margin-left: 8px;">${site.category}</span>
          </td>
          <td style="padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.1); text-align: right; color: rgba(255,255,255,0.7);">${site.count} blocks</td>
          ${data.includeTimeSpent ? `<td style="padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.1); text-align: right; color: rgba(255,255,255,0.7);">${site.time}</td>` : ''}
        </tr>
      `
          )
          .join('')
      : '<tr><td colspan="3" style="padding: 16px 0; color: rgba(255,255,255,0.5);">No blocked sites this period</td></tr>';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #0F0F1A;">
  <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <div style="background: linear-gradient(135deg, rgba(78, 205, 196, 0.1) 0%, rgba(26, 26, 46, 1) 100%); border: 1px solid rgba(78, 205, 196, 0.3); border-radius: 16px; padding: 32px;">
      <div style="text-align: center; margin-bottom: 24px;">
        <img src="https://www.thoughtfulapp.co/brain-gate/brain-gate-logo.svg" alt="Brain Gate" width="48" height="48" style="margin-bottom: 16px;">
        <h1 style="color: #4ECDC4; font-size: 24px; font-weight: 600; margin: 0;">Usage Report</h1>
        <p style="color: rgba(255,255,255,0.5); font-size: 14px; margin: 8px 0 0 0;">${startDate} - ${endDate}</p>
      </div>
      
      <p style="color: #FFFFFF; font-size: 16px; line-height: 1.6; margin: 0 0 24px 0;">Hi ${buddyName},</p>
      
      <p style="color: rgba(255, 255, 255, 0.8); font-size: 14px; line-height: 1.6; margin: 0 0 24px 0;">
        Here's the ${frequency} usage report for <strong style="color: #FFFFFF;">${userEmail}</strong>'s Brain Gate activity.
      </p>
      
      <!-- Summary Stats -->
      <div style="display: flex; gap: 16px; margin-bottom: 24px;">
        <div style="flex: 1; background: rgba(255,255,255,0.05); border-radius: 12px; padding: 16px; text-align: center;">
          <div style="color: #4ECDC4; font-size: 28px; font-weight: 700;">${data.sitesBlocked}</div>
          <div style="color: rgba(255,255,255,0.5); font-size: 12px;">Sites Blocked</div>
        </div>
        <div style="flex: 1; background: rgba(255,255,255,0.05); border-radius: 12px; padding: 16px; text-align: center;">
          <div style="color: #4ECDC4; font-size: 28px; font-weight: 700;">${data.puzzlesSolved}</div>
          <div style="color: rgba(255,255,255,0.5); font-size: 12px;">Puzzles Solved</div>
        </div>
        ${
          data.includeTimeSpent
            ? `
        <div style="flex: 1; background: rgba(255,255,255,0.05); border-radius: 12px; padding: 16px; text-align: center;">
          <div style="color: #4ECDC4; font-size: 28px; font-weight: 700;">${data.timeSavedMinutes}</div>
          <div style="color: rgba(255,255,255,0.5); font-size: 12px;">Minutes Saved</div>
        </div>
        `
            : ''
        }
      </div>
      
      <!-- Top Sites -->
      ${
        data.topSites.length > 0
          ? `
      <div style="background: rgba(255,255,255,0.03); border-radius: 12px; padding: 16px; margin-bottom: 24px;">
        <h3 style="color: #FFFFFF; font-size: 14px; font-weight: 600; margin: 0 0 16px 0;">Top Blocked Sites</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr>
              <th style="text-align: left; padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.2); color: rgba(255,255,255,0.5); font-size: 12px; font-weight: 500;">Site</th>
              <th style="text-align: right; padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.2); color: rgba(255,255,255,0.5); font-size: 12px; font-weight: 500;">Blocks</th>
              ${data.includeTimeSpent ? `<th style="text-align: right; padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.2); color: rgba(255,255,255,0.5); font-size: 12px; font-weight: 500;">Time</th>` : ''}
            </tr>
          </thead>
          <tbody>
            ${topSitesHtml}
          </tbody>
        </table>
      </div>
      `
          : ''
      }
      
      <p style="color: rgba(255, 255, 255, 0.5); font-size: 12px; line-height: 1.5; margin: 0;">
        This report was sent because you're an accountability buddy for ${userEmail}.
      </p>
      
      <div style="border-top: 1px solid rgba(255, 255, 255, 0.1); margin-top: 32px; padding-top: 24px; text-align: center;">
        <p style="color: rgba(255, 255, 255, 0.4); font-size: 11px; margin: 0;">
          Brain Gate by Thoughtful App Co.<br>
          <a href="https://www.thoughtfulapp.co" style="color: #4ECDC4; text-decoration: none;">www.thoughtfulapp.co</a>
        </p>
      </div>
    </div>
  </div>
</body>
</html>`;
}
