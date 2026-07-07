/**
 * Send Weekly Report API
 *
 * Sends a weekly productivity report via email to the authenticated user.
 * Requires tempo_extras subscription.
 *
 * POST /api/tempo/send-report
 * Body: { analytics: WeeklyAnalytics, tasks: TaskSnapshot[], scheduled?: boolean }
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Resend } from 'resend';
import { tempoLog } from '../../lib/logger';
import { authorizeSubscriptionFeature, type AuthEnv } from '../../lib/auth-middleware';

interface Env extends AuthEnv {
  RESEND_API_KEY: string;
  RESEND_FROM_EMAIL?: string;
  FRONTEND_URL?: string;
}

// Types matching the client-side analytics
interface SessionRatings {
  productivity: number;
  focus: number;
  energy: number;
  stress: number;
  satisfaction: number;
}

interface DayOfWeekPattern {
  dayName: string;
  dayIndex: number;
  sessionCount: number;
  avgProductivity: number | null;
}

interface WeekComparison {
  metric: string;
  thisWeek: number;
  lastWeek: number | null;
  change: number | null;
  changePercent: number | null;
  trend: 'up' | 'down' | 'same' | 'new';
}

interface ExtractedTheme {
  theme: string;
  sentiment: 'positive' | 'negative' | 'neutral';
  frequency: number;
}

interface WeeklyAnalytics {
  periodStart: string;
  periodEnd: string;
  periodLabel: string;
  sessionCount: number;
  totalFocusMinutes: number;
  totalTasksCompleted: number;
  averageRatings: SessionRatings;
  dayOfWeekPatterns: DayOfWeekPattern[];
  weekComparisons: WeekComparison[];
  themes: ExtractedTheme[];
  executiveSummary: string;
  keyInsights: string[];
  recommendations: string[];
  generatedAt: string;
}

interface TaskSnapshot {
  id: string;
  title: string;
  completedAt: string;
  duration: number;
  isFrog: boolean;
  sessionDate: string;
  storyBlockTitle: string;
}

interface RequestBody {
  analytics: WeeklyAnalytics;
  tasks: TaskSnapshot[];
  scheduled?: boolean;
}

// ============================================================================
// EMAIL TEMPLATE HELPERS
// ============================================================================

function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

function getRatingColor(value: number): string {
  if (value <= 3) return '#DC2626'; // Red
  if (value <= 5) return '#F59E0B'; // Amber
  if (value <= 7) return '#FBBF24'; // Yellow
  return '#10B981'; // Green
}

function getTrendIcon(trend: 'up' | 'down' | 'same' | 'new'): string {
  switch (trend) {
    case 'up':
      return '&#x25B2;'; // ▲
    case 'down':
      return '&#x25BC;'; // ▼
    case 'same':
      return '&#x25CF;'; // ●
    default:
      return '&#x2605;'; // ★ (new)
  }
}

function getTrendColor(trend: 'up' | 'down' | 'same' | 'new', metric: string): string {
  // For stress, down is good
  if (metric === 'Stress') {
    if (trend === 'down') return '#10B981';
    if (trend === 'up') return '#DC2626';
  }
  // For all other metrics, up is good
  if (trend === 'up') return '#10B981';
  if (trend === 'down') return '#DC2626';
  return '#6B7280';
}

// ============================================================================
// EMAIL TEMPLATE
// ============================================================================

function generateEmailHtml(
  analytics: WeeklyAnalytics,
  tasks: TaskSnapshot[],
  baseUrl: string,
  scheduled: boolean
): string {
  const { averageRatings, weekComparisons } = analytics;

  // Build metrics table rows
  const metricsRows = [
    { label: 'Sessions', value: analytics.sessionCount.toString() },
    { label: 'Focus Time', value: formatMinutes(analytics.totalFocusMinutes) },
    { label: 'Tasks Completed', value: analytics.totalTasksCompleted.toString() },
  ]
    .map(
      (m) => `
    <tr>
      <td style="padding: 8px 12px; border-bottom: 1px solid #E5E7EB; color: #374151;">${m.label}</td>
      <td style="padding: 8px 12px; border-bottom: 1px solid #E5E7EB; font-weight: 600; color: #111827; text-align: right;">${m.value}</td>
    </tr>
  `
    )
    .join('');

  // Build ratings section
  const ratingsHtml = Object.entries(averageRatings)
    .map(([key, value]) => {
      const label = key.charAt(0).toUpperCase() + key.slice(1);
      const color = getRatingColor(value);
      return `
      <div style="display: inline-block; text-align: center; margin: 0 12px 12px 0;">
        <div style="font-size: 24px; font-weight: 700; color: ${color};">${value}</div>
        <div style="font-size: 12px; color: #6B7280;">${label}</div>
      </div>
    `;
    })
    .join('');

  // Build week-over-week comparison
  const comparisonRows = weekComparisons
    .filter((c) => ['Productivity', 'Focus', 'Sessions', 'Tasks Completed'].includes(c.metric))
    .map((c) => {
      const changeText =
        c.change !== null
          ? `${c.change > 0 ? '+' : ''}${c.change}${c.changePercent !== null ? ` (${c.changePercent > 0 ? '+' : ''}${c.changePercent}%)` : ''}`
          : 'New';
      const trendColor = getTrendColor(c.trend, c.metric);
      return `
      <tr>
        <td style="padding: 6px 12px; border-bottom: 1px solid #E5E7EB; color: #374151;">${c.metric}</td>
        <td style="padding: 6px 12px; border-bottom: 1px solid #E5E7EB; text-align: center; color: #111827;">${c.thisWeek}</td>
        <td style="padding: 6px 12px; border-bottom: 1px solid #E5E7EB; text-align: center; color: #6B7280;">${c.lastWeek ?? '-'}</td>
        <td style="padding: 6px 12px; border-bottom: 1px solid #E5E7EB; text-align: right; color: ${trendColor};">
          <span style="margin-right: 4px;">${getTrendIcon(c.trend)}</span>${changeText}
        </td>
      </tr>
    `;
    })
    .join('');

  // Build insights list
  const insightsHtml = analytics.keyInsights
    .slice(0, 4)
    .map(
      (insight) => `
    <li style="margin-bottom: 8px; color: #374151;">${insight}</li>
  `
    )
    .join('');

  // Build recommendations list
  const recommendationsHtml = analytics.recommendations
    .slice(0, 3)
    .map(
      (rec) => `
    <li style="margin-bottom: 8px; color: #374151;">${rec}</li>
  `
    )
    .join('');

  // Build themes section
  const themesHtml = analytics.themes
    .slice(0, 4)
    .map((t) => {
      const bgColor =
        t.sentiment === 'positive' ? '#ECFDF5' : t.sentiment === 'negative' ? '#FEF2F2' : '#F3F4F6';
      const textColor =
        t.sentiment === 'positive' ? '#059669' : t.sentiment === 'negative' ? '#DC2626' : '#6B7280';
      return `
      <span style="display: inline-block; padding: 4px 10px; margin: 4px; background: ${bgColor}; color: ${textColor}; border-radius: 12px; font-size: 12px;">
        ${t.theme} (${t.frequency})
      </span>
    `;
    })
    .join('');

  // Build tasks appendix (top 10)
  const tasksHtml = tasks
    .slice(0, 10)
    .map(
      (t) => `
    <tr>
      <td style="padding: 6px 12px; border-bottom: 1px solid #E5E7EB; color: #374151; font-size: 13px;">
        ${t.isFrog ? '&#x1F438; ' : ''}${t.title}
      </td>
      <td style="padding: 6px 12px; border-bottom: 1px solid #E5E7EB; color: #6B7280; font-size: 13px; text-align: right;">
        ${t.duration}m
      </td>
    </tr>
  `
    )
    .join('');

  const scheduledNote = scheduled
    ? `
    <p style="font-size: 12px; color: #9CA3AF; margin-top: 24px;">
      This report was automatically sent based on your schedule settings.
      <a href="${baseUrl}/#/tempo" style="color: #5E6AD2;">Manage settings</a>
    </p>
  `
    : '';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px 20px; background-color: #ffffff;">
  
  <!-- Hidden preheader -->
  <div style="display: none; max-height: 0; overflow: hidden;">
    Your weekly productivity report for ${analytics.periodLabel}
  </div>
  
  <!-- Header -->
  <div style="text-align: center; margin-bottom: 24px;">
    <img 
      src="${baseUrl}/icons/taco/apple-touch-icon.png" 
      alt="TACo Logo" 
      width="48" 
      height="48" 
      style="display: block; margin: 0 auto 12px; border-radius: 12px;"
    />
    <h1 style="color: #111827; font-size: 24px; font-weight: 700; margin: 0;">
      Weekly Productivity Report
    </h1>
    <p style="color: #6B7280; font-size: 14px; margin: 8px 0 0 0;">
      ${analytics.periodLabel}
    </p>
  </div>
  
  <!-- Executive Summary -->
  <div style="background: #F9FAFB; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
    <h2 style="color: #111827; font-size: 16px; font-weight: 600; margin: 0 0 8px 0;">
      Summary
    </h2>
    <p style="color: #374151; font-size: 14px; line-height: 1.6; margin: 0;">
      ${analytics.executiveSummary}
    </p>
  </div>
  
  <!-- Key Metrics -->
  <div style="margin-bottom: 24px;">
    <h2 style="color: #111827; font-size: 16px; font-weight: 600; margin: 0 0 12px 0;">
      Key Metrics
    </h2>
    <table style="width: 100%; border-collapse: collapse; background: #ffffff; border: 1px solid #E5E7EB; border-radius: 8px;">
      ${metricsRows}
    </table>
  </div>
  
  <!-- Average Ratings -->
  <div style="margin-bottom: 24px;">
    <h2 style="color: #111827; font-size: 16px; font-weight: 600; margin: 0 0 12px 0;">
      Average Ratings
    </h2>
    <div style="text-align: center;">
      ${ratingsHtml}
    </div>
  </div>
  
  <!-- Week-over-Week Comparison -->
  ${
    weekComparisons.some((c) => c.lastWeek !== null)
      ? `
  <div style="margin-bottom: 24px;">
    <h2 style="color: #111827; font-size: 16px; font-weight: 600; margin: 0 0 12px 0;">
      Week-over-Week
    </h2>
    <table style="width: 100%; border-collapse: collapse; background: #ffffff; border: 1px solid #E5E7EB; border-radius: 8px; font-size: 13px;">
      <thead>
        <tr style="background: #F9FAFB;">
          <th style="padding: 8px 12px; text-align: left; color: #6B7280; font-weight: 500;">Metric</th>
          <th style="padding: 8px 12px; text-align: center; color: #6B7280; font-weight: 500;">This Week</th>
          <th style="padding: 8px 12px; text-align: center; color: #6B7280; font-weight: 500;">Last Week</th>
          <th style="padding: 8px 12px; text-align: right; color: #6B7280; font-weight: 500;">Change</th>
        </tr>
      </thead>
      <tbody>
        ${comparisonRows}
      </tbody>
    </table>
  </div>
  `
      : ''
  }
  
  <!-- Key Insights -->
  ${
    analytics.keyInsights.length > 0
      ? `
  <div style="margin-bottom: 24px;">
    <h2 style="color: #111827; font-size: 16px; font-weight: 600; margin: 0 0 12px 0;">
      Key Insights
    </h2>
    <ul style="margin: 0; padding-left: 20px;">
      ${insightsHtml}
    </ul>
  </div>
  `
      : ''
  }
  
  <!-- Themes -->
  ${
    analytics.themes.length > 0
      ? `
  <div style="margin-bottom: 24px;">
    <h2 style="color: #111827; font-size: 16px; font-weight: 600; margin: 0 0 12px 0;">
      Themes
    </h2>
    <div>
      ${themesHtml}
    </div>
  </div>
  `
      : ''
  }
  
  <!-- Recommendations -->
  ${
    analytics.recommendations.length > 0
      ? `
  <div style="margin-bottom: 24px;">
    <h2 style="color: #111827; font-size: 16px; font-weight: 600; margin: 0 0 12px 0;">
      Recommendations
    </h2>
    <ol style="margin: 0; padding-left: 20px;">
      ${recommendationsHtml}
    </ol>
  </div>
  `
      : ''
  }
  
  <!-- Tasks Appendix -->
  ${
    tasks.length > 0
      ? `
  <div style="margin-bottom: 24px; border-top: 1px solid #E5E7EB; padding-top: 24px;">
    <h2 style="color: #111827; font-size: 16px; font-weight: 600; margin: 0 0 12px 0;">
      Completed Tasks
    </h2>
    <table style="width: 100%; border-collapse: collapse; background: #ffffff; border: 1px solid #E5E7EB; border-radius: 8px;">
      <thead>
        <tr style="background: #F9FAFB;">
          <th style="padding: 8px 12px; text-align: left; color: #6B7280; font-weight: 500; font-size: 12px;">Task</th>
          <th style="padding: 8px 12px; text-align: right; color: #6B7280; font-weight: 500; font-size: 12px;">Duration</th>
        </tr>
      </thead>
      <tbody>
        ${tasksHtml}
      </tbody>
    </table>
    ${tasks.length > 10 ? `<p style="font-size: 12px; color: #9CA3AF; margin-top: 8px;">+ ${tasks.length - 10} more tasks</p>` : ''}
  </div>
  `
      : ''
  }
  
  <!-- CTA -->
  <div style="text-align: center; margin: 32px 0;">
    <a href="${baseUrl}/#/tempo" 
       style="display: inline-block; 
              background: linear-gradient(135deg, #5E6AD2 0%, #7C3AED 100%); 
              color: #ffffff; 
              text-decoration: none; 
              padding: 12px 32px; 
              border-radius: 8px; 
              font-weight: 600; 
              font-size: 14px;">
      View in Tempo
    </a>
  </div>
  
  ${scheduledNote}
  
  <!-- Footer -->
  <div style="margin-top: 32px; padding-top: 24px; border-top: 1px solid #E5E7EB; text-align: center;">
    <p style="color: #9CA3AF; font-size: 11px; line-height: 1.5; margin: 0;">
      &copy; ${new Date().getFullYear()} Thoughtful App Co<br>
      <a href="${baseUrl}/privacy-policy" style="color: #9CA3AF; text-decoration: underline;">Privacy Policy</a>
    </p>
  </div>
  
</body>
</html>
  `;
}

function generateEmailText(analytics: WeeklyAnalytics, tasks: TaskSnapshot[]): string {
  const lines: string[] = [];

  lines.push('WEEKLY PRODUCTIVITY REPORT');
  lines.push(analytics.periodLabel);
  lines.push('');
  lines.push('='.repeat(40));
  lines.push('');

  // Summary
  lines.push('SUMMARY');
  lines.push('-'.repeat(20));
  lines.push(analytics.executiveSummary);
  lines.push('');

  // Key Metrics
  lines.push('KEY METRICS');
  lines.push('-'.repeat(20));
  lines.push(`Sessions: ${analytics.sessionCount}`);
  lines.push(`Focus Time: ${formatMinutes(analytics.totalFocusMinutes)}`);
  lines.push(`Tasks Completed: ${analytics.totalTasksCompleted}`);
  lines.push('');

  // Average Ratings
  lines.push('AVERAGE RATINGS');
  lines.push('-'.repeat(20));
  Object.entries(analytics.averageRatings).forEach(([key, value]) => {
    const label = key.charAt(0).toUpperCase() + key.slice(1);
    lines.push(`${label}: ${value}/10`);
  });
  lines.push('');

  // Key Insights
  if (analytics.keyInsights.length > 0) {
    lines.push('KEY INSIGHTS');
    lines.push('-'.repeat(20));
    analytics.keyInsights.forEach((insight) => {
      lines.push(`- ${insight}`);
    });
    lines.push('');
  }

  // Recommendations
  if (analytics.recommendations.length > 0) {
    lines.push('RECOMMENDATIONS');
    lines.push('-'.repeat(20));
    analytics.recommendations.forEach((rec, i) => {
      lines.push(`${i + 1}. ${rec}`);
    });
    lines.push('');
  }

  // Tasks
  if (tasks.length > 0) {
    lines.push('COMPLETED TASKS');
    lines.push('-'.repeat(20));
    tasks.slice(0, 10).forEach((t) => {
      lines.push(`${t.isFrog ? '[FROG] ' : ''}- ${t.title} (${t.duration}m)`);
    });
    if (tasks.length > 10) {
      lines.push(`+ ${tasks.length - 10} more tasks`);
    }
    lines.push('');
  }

  lines.push('='.repeat(40));
  lines.push(`Generated by Tempo on ${new Date().toLocaleDateString()}`);

  return lines.join('\n');
}

// ============================================================================
// REQUEST HANDLER
// ============================================================================

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;

  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };

  try {
    // Authenticate and check subscription
    const authResult = await authorizeSubscriptionFeature(request, env, {
      requiredProducts: ['tempo_extras'],
    });

    if (!authResult.success) {
      return authResult.response;
    }

    const { auth } = authResult;

    // Parse request body
    const body = (await request.json().catch(() => ({}))) as Partial<RequestBody>;

    if (!body.analytics) {
      return new Response(
        JSON.stringify({ error: 'Missing analytics data', code: 'INVALID_REQUEST' }),
        { status: 400, headers }
      );
    }

    const { analytics, tasks = [], scheduled = false } = body;

    // Build email
    const url = new URL(request.url);
    const baseUrl = env.FRONTEND_URL || `${url.protocol}//${url.host}`;

    const htmlContent = generateEmailHtml(analytics, tasks, baseUrl, scheduled);
    const textContent = generateEmailText(analytics, tasks);

    // Send via Resend
    const resend = new Resend(env.RESEND_API_KEY);
    const fromEmail = env.RESEND_FROM_EMAIL || 'Tempo <reports@thoughtfulapp.co>';

    const emailResult = await resend.emails.send({
      from: fromEmail,
      to: auth.email,
      subject: `Your Weekly Report: ${analytics.periodLabel}`,
      html: htmlContent,
      text: textContent,
    });

    tempoLog.info('Weekly report email sent', {
      userId: auth.userId,
      period: analytics.periodLabel,
      scheduled,
      emailId: emailResult.data?.id,
    });

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Report sent successfully',
        emailId: emailResult.data?.id,
      }),
      { status: 200, headers }
    );
  } catch (error) {
    tempoLog.error('Send report error:', error);

    return new Response(
      JSON.stringify({
        error: 'Failed to send report',
        code: 'INTERNAL_ERROR',
        message: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers }
    );
  }
}

// Handle CORS preflight
export async function onRequestOptions(): Promise<Response> {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
