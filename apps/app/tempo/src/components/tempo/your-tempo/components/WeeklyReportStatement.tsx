/**
 * WeeklyReportStatement Component
 *
 * A polished, bank-statement style read-only presentation of weekly analytics.
 * Designed for print/PDF output and email with a professional, institutional look.
 *
 * Sections:
 * 1. Header with period and branding
 * 2. Executive Summary
 * 3. Key Metrics (stat cards)
 * 4. Productivity Trends (ratings over time)
 * 5. Day-of-Week Analysis
 * 6. Themes & Patterns
 * 7. Correlations & Insights
 * 8. Recommendations
 * 9. Appendix: Completed Tasks (dense table)
 * 10. Footer
 *
 * Reuses design tokens from DebriefStatement for consistency.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show, createMemo, JSX } from 'solid-js';
import type { WeeklyAnalytics } from '../services/weekly-analytics.service';
import type { TaskSnapshot } from '../types';
import { AccomplishmentsTable } from './AccomplishmentsTable';

// ============================================================================
// TYPES
// ============================================================================

export interface WeeklyReportStatementProps {
  analytics: WeeklyAnalytics;
  /** Completed tasks for appendix */
  tasks?: TaskSnapshot[];
  /** Reference for PDF generation */
  ref?: (el: HTMLElement) => void;
}

// ============================================================================
// DESIGN TOKENS - Print-optimized, high contrast
// ============================================================================

const TOKENS = {
  // Brand colors
  brand: {
    primary: '#6366f1',
    primaryLight: '#818cf8',
    primaryDark: '#4f46e5',
    accent: '#8b5cf6',
  },
  // Semantic colors
  semantic: {
    success: '#059669',
    warning: '#d97706',
    error: '#dc2626',
    info: '#0284c7',
  },
  // Neutrals
  neutral: {
    900: '#0f172a',
    800: '#1e293b',
    700: '#334155',
    600: '#475569',
    500: '#64748b',
    400: '#94a3b8',
    300: '#cbd5e1',
    200: '#e2e8f0',
    100: '#f1f5f9',
    50: '#f8fafc',
    white: '#faf8f5', // Warm ivory/cream for inner cards/elements (was pure white)
    paper: '#f5f1e8', // Warmer sundown paper feel for main backgrounds (screen only)
  },
  // Typography
  font: {
    sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
  },
  // Spacing
  space: {
    xs: '4px',
    sm: '8px',
    md: '12px',
    lg: '16px',
    xl: '24px',
    '2xl': '32px',
    '3xl': '48px',
  },
  // Border radius
  radius: {
    sm: '4px',
    md: '6px',
    lg: '8px',
    xl: '12px',
    full: '9999px',
  },
};

// ============================================================================
// CUSTOM SVG ICONS
// ============================================================================

const Icons = {
  chart: (color: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ 'flex-shrink': '0' }}>
      <path
        d="M3 3v18h18"
        stroke={color}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path
        d="M7 16l4-4 4 4 6-6"
        stroke={color}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  ),
  target: (color: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ 'flex-shrink': '0' }}>
      <circle cx="12" cy="12" r="10" stroke={color} stroke-width="2" />
      <circle cx="12" cy="12" r="6" stroke={color} stroke-width="2" />
      <circle cx="12" cy="12" r="2" fill={color} />
    </svg>
  ),
  calendar: (color: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ 'flex-shrink': '0' }}>
      <rect x="3" y="4" width="18" height="18" rx="2" stroke={color} stroke-width="2" />
      <path d="M16 2v4M8 2v4M3 10h18" stroke={color} stroke-width="2" stroke-linecap="round" />
    </svg>
  ),
  lightbulb: (color: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ 'flex-shrink': '0' }}>
      <path
        d="M9 21h6M12 3a6 6 0 00-6 6c0 2.22 1.21 4.16 3 5.19V17h6v-2.81c1.79-1.03 3-2.97 3-5.19a6 6 0 00-6-6z"
        stroke={color}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  ),
  tag: (color: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ 'flex-shrink': '0' }}>
      <path
        d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"
        stroke={color}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle cx="7" cy="7" r="1.5" fill={color} />
    </svg>
  ),
  trendUp: (color: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ 'flex-shrink': '0' }}>
      <path
        d="M23 6l-9.5 9.5-5-5L1 18"
        stroke={color}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path
        d="M17 6h6v6"
        stroke={color}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  ),
  clipboard: (color: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ 'flex-shrink': '0' }}>
      <path
        d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2"
        stroke={color}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <rect x="8" y="2" width="8" height="4" rx="1" stroke={color} stroke-width="2" />
    </svg>
  ),
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function getRatingColor(value: number, inverted = false): string {
  const adjusted = inverted ? 11 - value : value;
  if (adjusted >= 8) return TOKENS.semantic.success;
  if (adjusted >= 5) return TOKENS.semantic.warning;
  return TOKENS.semantic.error;
}

function getTrendIcon(
  trend: 'improving' | 'declining' | 'stable' | 'up' | 'down' | 'same' | 'new'
): string {
  switch (trend) {
    case 'improving':
    case 'up':
      return '↑';
    case 'declining':
    case 'down':
      return '↓';
    default:
      return '→';
  }
}

function getTrendColor(
  trend: 'improving' | 'declining' | 'stable' | 'up' | 'down' | 'same' | 'new',
  metric?: string
): string {
  // For stress, declining is good
  const isStress = metric?.toLowerCase() === 'stress';

  if (trend === 'improving' || trend === 'up') {
    return isStress ? TOKENS.semantic.error : TOKENS.semantic.success;
  }
  if (trend === 'declining' || trend === 'down') {
    return isStress ? TOKENS.semantic.success : TOKENS.semantic.error;
  }
  return TOKENS.neutral[500];
}

function generateReportId(analytics: WeeklyAnalytics): string {
  const startStr = analytics.periodStart.replace(/-/g, '');
  return `TEMPO-WK-${startStr}`;
}

// ============================================================================
// SECTION HEADER COMPONENT
// ============================================================================

interface SectionHeaderProps {
  title: string;
  icon: (color: string) => JSX.Element;
}

const SectionHeader: Component<SectionHeaderProps> = (props) => (
  <div
    style={{
      display: 'flex',
      'align-items': 'center',
      gap: TOKENS.space.sm,
      'margin-bottom': TOKENS.space.lg,
      'padding-bottom': TOKENS.space.md,
      'border-bottom': `2px solid ${TOKENS.brand.primary}`,
    }}
  >
    {props.icon(TOKENS.brand.primary)}
    <h2
      style={{
        'font-size': '13px',
        'font-weight': '700',
        color: TOKENS.neutral[700],
        'text-transform': 'uppercase',
        'letter-spacing': '1.5px',
        margin: 0,
      }}
    >
      {props.title}
    </h2>
  </div>
);

// ============================================================================
// STAT CARD COMPONENT
// ============================================================================

interface StatCardProps {
  label: string;
  value: string | number;
  subValue?: string;
  highlight?: boolean;
  trend?: 'up' | 'down' | 'same' | 'new';
}

const StatCard: Component<StatCardProps> = (props) => (
  <div
    style={{
      flex: '1 1 120px',
      padding: TOKENS.space.lg,
      background: props.highlight ? TOKENS.brand.primary : TOKENS.neutral[50],
      'border-radius': TOKENS.radius.lg,
      border: props.highlight ? 'none' : `1px solid ${TOKENS.neutral[200]}`,
      display: 'flex',
      'flex-direction': 'column',
      'align-items': 'center',
      'justify-content': 'center',
    }}
  >
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: TOKENS.space.xs,
      }}
    >
      <span
        style={{
          'font-size': '28px',
          'font-weight': '800',
          color: props.highlight ? TOKENS.neutral.white : TOKENS.neutral[900],
          'line-height': '1',
          'font-variant-numeric': 'tabular-nums',
        }}
      >
        {props.value}
      </span>
      <Show when={props.trend && props.trend !== 'new'}>
        <span
          style={{
            'font-size': '16px',
            color: props.highlight
              ? TOKENS.neutral.white
              : getTrendColor(props.trend!, props.label),
          }}
        >
          {getTrendIcon(props.trend!)}
        </span>
      </Show>
    </div>
    <Show when={props.subValue}>
      <div
        style={{
          'font-size': '11px',
          color: props.highlight ? `${TOKENS.neutral.white}cc` : TOKENS.neutral[500],
          'margin-top': TOKENS.space.xs,
        }}
      >
        {props.subValue}
      </div>
    </Show>
    <div
      style={{
        'font-size': '10px',
        'font-weight': '600',
        color: props.highlight ? `${TOKENS.neutral.white}cc` : TOKENS.neutral[500],
        'text-transform': 'uppercase',
        'letter-spacing': '0.5px',
        'margin-top': TOKENS.space.sm,
      }}
    >
      {props.label}
    </div>
  </div>
);

// ============================================================================
// RATING BAR COMPONENT
// ============================================================================

interface RatingBarProps {
  label: string;
  value: number;
  trend?: 'improving' | 'declining' | 'stable';
  inverted?: boolean;
}

const RatingBar: Component<RatingBarProps> = (props) => {
  const color = () => getRatingColor(props.value, props.inverted);
  const percentage = () => (props.value / 10) * 100;

  return (
    <div
      style={{
        display: 'grid',
        'grid-template-columns': '90px 1fr 70px',
        'align-items': 'center',
        gap: TOKENS.space.md,
        padding: `${TOKENS.space.sm} 0`,
      }}
    >
      <div style={{ 'font-size': '12px', 'font-weight': '500', color: TOKENS.neutral[700] }}>
        {props.label}
      </div>

      <div
        style={{
          height: '6px',
          background: TOKENS.neutral[200],
          'border-radius': TOKENS.radius.full,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${percentage()}%`,
            background: color(),
            'border-radius': TOKENS.radius.full,
          }}
        />
      </div>

      <div style={{ display: 'flex', 'align-items': 'center', gap: TOKENS.space.xs }}>
        <span
          style={{
            'font-size': '16px',
            'font-weight': '700',
            color: color(),
            'font-variant-numeric': 'tabular-nums',
          }}
        >
          {props.value}
        </span>
        <span style={{ 'font-size': '11px', color: TOKENS.neutral[400] }}>/10</span>
        <Show when={props.trend}>
          <span
            style={{
              'font-size': '12px',
              color: getTrendColor(props.trend!, props.label),
              'margin-left': TOKENS.space.xs,
            }}
          >
            {getTrendIcon(props.trend!)}
          </span>
        </Show>
      </div>
    </div>
  );
};

// ============================================================================
// DAY OF WEEK ROW COMPONENT
// ============================================================================

interface DayRowProps {
  dayName: string;
  sessionCount: number;
  avgProductivity: number | null;
  avgFocus: number | null;
  avgStress: number | null;
}

const DayRow: Component<DayRowProps> = (props) => (
  <tr style={{ 'border-bottom': `1px solid ${TOKENS.neutral[100]}` }}>
    <td
      style={{
        padding: `${TOKENS.space.sm} ${TOKENS.space.md}`,
        'font-weight': '500',
        color: TOKENS.neutral[700],
      }}
    >
      {props.dayName}
    </td>
    <td
      style={{
        padding: `${TOKENS.space.sm} ${TOKENS.space.md}`,
        'text-align': 'center',
        color: TOKENS.neutral[600],
      }}
    >
      {props.sessionCount}
    </td>
    <td style={{ padding: `${TOKENS.space.sm} ${TOKENS.space.md}`, 'text-align': 'center' }}>
      <Show
        when={props.avgProductivity !== null}
        fallback={<span style={{ color: TOKENS.neutral[400] }}>-</span>}
      >
        <span style={{ color: getRatingColor(props.avgProductivity!), 'font-weight': '600' }}>
          {props.avgProductivity!.toFixed(1)}
        </span>
      </Show>
    </td>
    <td style={{ padding: `${TOKENS.space.sm} ${TOKENS.space.md}`, 'text-align': 'center' }}>
      <Show
        when={props.avgFocus !== null}
        fallback={<span style={{ color: TOKENS.neutral[400] }}>-</span>}
      >
        <span style={{ color: getRatingColor(props.avgFocus!), 'font-weight': '600' }}>
          {props.avgFocus!.toFixed(1)}
        </span>
      </Show>
    </td>
    <td style={{ padding: `${TOKENS.space.sm} ${TOKENS.space.md}`, 'text-align': 'center' }}>
      <Show
        when={props.avgStress !== null}
        fallback={<span style={{ color: TOKENS.neutral[400] }}>-</span>}
      >
        <span style={{ color: getRatingColor(props.avgStress!, true), 'font-weight': '600' }}>
          {props.avgStress!.toFixed(1)}
        </span>
      </Show>
    </td>
  </tr>
);

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const WeeklyReportStatement: Component<WeeklyReportStatementProps> = (props) => {
  const reportId = () => generateReportId(props.analytics);

  // Find week-over-week comparisons
  const getComparison = (metric: string) =>
    props.analytics.weekComparisons.find((c) => c.metric === metric);

  // Filter days with sessions
  const daysWithSessions = createMemo(() =>
    props.analytics.dayOfWeekPatterns.filter((d) => d.sessionCount > 0)
  );

  return (
    <>
      <article
        ref={props.ref}
        style={{
          width: '100%',
          'max-width': '800px',
          margin: '0 auto',
          background: TOKENS.neutral.paper,
          'font-family': TOKENS.font.sans,
          'line-height': '1.6',
          color: TOKENS.neutral[800],
          'box-shadow': '0 1px 3px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.06)',
          'border-radius': TOKENS.radius.xl,
          overflow: 'hidden',
        }}
        class="tempo-report-statement"
      >
        {/* ============================================================ */}
        {/* HEADER */}
        {/* ============================================================ */}
        <header
          data-pdf-section="header"
          style={{
            background: `linear-gradient(135deg, ${TOKENS.neutral[900]} 0%, ${TOKENS.neutral[800]} 100%)`,
            color: TOKENS.neutral.white,
            padding: TOKENS.space['2xl'],
          }}
        >
          <div
            style={{
              display: 'flex',
              'justify-content': 'space-between',
              'align-items': 'flex-start',
              'flex-wrap': 'wrap',
              gap: TOKENS.space.lg,
            }}
          >
            <div>
              <div style={{ display: 'flex', 'align-items': 'baseline', gap: TOKENS.space.sm }}>
                <span
                  style={{
                    'font-size': '28px',
                    'font-weight': '800',
                    color: TOKENS.brand.primaryLight,
                    'letter-spacing': '-0.5px',
                  }}
                >
                  TEMPO
                </span>
                <span
                  style={{ 'font-size': '24px', 'font-weight': '300', color: TOKENS.neutral[300] }}
                >
                  Weekly Report
                </span>
              </div>
              <div
                style={{
                  'font-size': '13px',
                  color: TOKENS.neutral[400],
                  'margin-top': TOKENS.space.xs,
                }}
              >
                Productivity & Focus Analytics
              </div>
            </div>

            <div style={{ 'text-align': 'right' }}>
              <div
                style={{ 'font-size': '18px', 'font-weight': '600', color: TOKENS.neutral.white }}
              >
                {props.analytics.periodLabel}
              </div>
              <div
                style={{
                  'font-size': '11px',
                  color: TOKENS.neutral[500],
                  'margin-top': TOKENS.space.xs,
                  'font-family': TOKENS.font.mono,
                  'letter-spacing': '0.5px',
                }}
              >
                {reportId()}
              </div>
            </div>
          </div>
        </header>

        {/* ============================================================ */}
        {/* EXECUTIVE SUMMARY */}
        {/* ============================================================ */}
        <section
          data-pdf-section="summary"
          style={{
            padding: TOKENS.space['2xl'],
            background: `linear-gradient(180deg, ${TOKENS.brand.primary}08, transparent)`,
          }}
        >
          <SectionHeader title="Executive Summary" icon={Icons.chart} />
          <div
            style={{
              'font-size': '14px',
              'line-height': '1.75',
              color: TOKENS.neutral[700],
              padding: TOKENS.space.lg,
              background: TOKENS.neutral.white,
              'border-radius': TOKENS.radius.lg,
              border: `1px solid ${TOKENS.neutral[200]}`,
            }}
          >
            {props.analytics.executiveSummary}
            <Show when={props.analytics.aiEnhanced}>
              <div
                style={{
                  'margin-top': TOKENS.space.md,
                  'font-size': '11px',
                  color: TOKENS.brand.primary,
                  display: 'flex',
                  'align-items': 'center',
                  gap: TOKENS.space.xs,
                }}
              >
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    'border-radius': '50%',
                    background: TOKENS.brand.primary,
                  }}
                />
                AI-enhanced analysis
              </div>
            </Show>
          </div>
        </section>

        {/* ============================================================ */}
        {/* KEY METRICS */}
        {/* ============================================================ */}
        <section
          data-pdf-section="metrics"
          style={{ padding: TOKENS.space['2xl'], 'padding-top': 0 }}
        >
          <div style={{ display: 'flex', gap: TOKENS.space.md, 'flex-wrap': 'wrap' }}>
            <StatCard
              label="Sessions"
              value={props.analytics.sessionCount}
              trend={getComparison('Sessions')?.trend}
              highlight
            />
            <StatCard
              label="Focus Time"
              value={`${Math.round(props.analytics.totalFocusMinutes / 60)}h`}
              subValue={`${props.analytics.totalFocusMinutes % 60}m`}
              trend={getComparison('Focus Minutes')?.trend}
            />
            <StatCard
              label="Tasks Done"
              value={props.analytics.totalTasksCompleted}
              trend={getComparison('Tasks Completed')?.trend}
            />
            <StatCard
              label="Avg Productivity"
              value={props.analytics.averageRatings.productivity.toFixed(1)}
              subValue="/10"
              trend={getComparison('Productivity')?.trend}
            />
            <StatCard
              label="Avg Satisfaction"
              value={props.analytics.averageRatings.satisfaction.toFixed(1)}
              subValue="/10"
              trend={getComparison('Satisfaction')?.trend}
            />
          </div>
        </section>

        {/* ============================================================ */}
        {/* PRODUCTIVITY RATINGS */}
        {/* ============================================================ */}
        <section
          data-pdf-section="ratings"
          style={{
            padding: TOKENS.space['2xl'],
            background: TOKENS.neutral[50],
            'border-top': `1px solid ${TOKENS.neutral[200]}`,
            'border-bottom': `1px solid ${TOKENS.neutral[200]}`,
          }}
        >
          <SectionHeader title="Average Ratings" icon={Icons.target} />
          <div
            style={{
              background: TOKENS.neutral.white,
              'border-radius': TOKENS.radius.lg,
              padding: TOKENS.space.lg,
              border: `1px solid ${TOKENS.neutral[200]}`,
            }}
          >
            <RatingBar
              label="Productivity"
              value={props.analytics.averageRatings.productivity}
              trend={props.analytics.ratingTrends.find((t) => t.metric === 'productivity')?.trend}
            />
            <RatingBar
              label="Focus"
              value={props.analytics.averageRatings.focus}
              trend={props.analytics.ratingTrends.find((t) => t.metric === 'focus')?.trend}
            />
            <RatingBar
              label="Energy"
              value={props.analytics.averageRatings.energy}
              trend={props.analytics.ratingTrends.find((t) => t.metric === 'energy')?.trend}
            />
            <RatingBar
              label="Stress"
              value={props.analytics.averageRatings.stress}
              trend={props.analytics.ratingTrends.find((t) => t.metric === 'stress')?.trend}
              inverted
            />
            <RatingBar
              label="Satisfaction"
              value={props.analytics.averageRatings.satisfaction}
              trend={props.analytics.ratingTrends.find((t) => t.metric === 'satisfaction')?.trend}
            />
          </div>
        </section>

        {/* ============================================================ */}
        {/* DAY-OF-WEEK ANALYSIS */}
        {/* ============================================================ */}
        <Show when={daysWithSessions().length > 1}>
          <section data-pdf-section="day-analysis" style={{ padding: TOKENS.space['2xl'] }}>
            <SectionHeader title="Day-of-Week Analysis" icon={Icons.calendar} />
            <table
              style={{
                width: '100%',
                'border-collapse': 'collapse',
                'font-size': '12px',
                background: TOKENS.neutral.white,
                'border-radius': TOKENS.radius.lg,
                overflow: 'hidden',
                border: `1px solid ${TOKENS.neutral[200]}`,
              }}
            >
              <thead>
                <tr style={{ background: TOKENS.neutral[100] }}>
                  <th
                    style={{
                      padding: `${TOKENS.space.sm} ${TOKENS.space.md}`,
                      'text-align': 'left',
                      'font-weight': '600',
                      color: TOKENS.neutral[600],
                    }}
                  >
                    Day
                  </th>
                  <th
                    style={{
                      padding: `${TOKENS.space.sm} ${TOKENS.space.md}`,
                      'text-align': 'center',
                      'font-weight': '600',
                      color: TOKENS.neutral[600],
                    }}
                  >
                    Sessions
                  </th>
                  <th
                    style={{
                      padding: `${TOKENS.space.sm} ${TOKENS.space.md}`,
                      'text-align': 'center',
                      'font-weight': '600',
                      color: TOKENS.neutral[600],
                    }}
                  >
                    Productivity
                  </th>
                  <th
                    style={{
                      padding: `${TOKENS.space.sm} ${TOKENS.space.md}`,
                      'text-align': 'center',
                      'font-weight': '600',
                      color: TOKENS.neutral[600],
                    }}
                  >
                    Focus
                  </th>
                  <th
                    style={{
                      padding: `${TOKENS.space.sm} ${TOKENS.space.md}`,
                      'text-align': 'center',
                      'font-weight': '600',
                      color: TOKENS.neutral[600],
                    }}
                  >
                    Stress
                  </th>
                </tr>
              </thead>
              <tbody>
                <For each={daysWithSessions()}>
                  {(day) => (
                    <DayRow
                      dayName={day.dayName}
                      sessionCount={day.sessionCount}
                      avgProductivity={day.avgProductivity}
                      avgFocus={day.avgFocus}
                      avgStress={day.avgStress}
                    />
                  )}
                </For>
              </tbody>
            </table>
          </section>
        </Show>

        {/* ============================================================ */}
        {/* KEY INSIGHTS */}
        {/* ============================================================ */}
        <Show when={props.analytics.keyInsights.length > 0}>
          <section
            data-pdf-section="insights"
            style={{
              padding: TOKENS.space['2xl'],
              background: TOKENS.neutral[50],
              'border-top': `1px solid ${TOKENS.neutral[200]}`,
            }}
          >
            <SectionHeader title="Key Insights" icon={Icons.lightbulb} />
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: TOKENS.space.sm }}>
              <For each={props.analytics.keyInsights}>
                {(insight) => (
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'flex-start',
                      gap: TOKENS.space.md,
                      padding: TOKENS.space.md,
                      background: TOKENS.neutral.white,
                      'border-radius': TOKENS.radius.md,
                      border: `1px solid ${TOKENS.neutral[200]}`,
                    }}
                  >
                    <span
                      style={{
                        color: TOKENS.brand.primary,
                        'font-size': '14px',
                        'line-height': '1.5',
                      }}
                    >
                      •
                    </span>
                    <span
                      style={{
                        'font-size': '13px',
                        color: TOKENS.neutral[700],
                        'line-height': '1.5',
                      }}
                    >
                      {insight}
                    </span>
                  </div>
                )}
              </For>
            </div>
          </section>
        </Show>

        {/* ============================================================ */}
        {/* THEMES & PATTERNS */}
        {/* ============================================================ */}
        <Show when={props.analytics.themes.length > 0}>
          <section data-pdf-section="themes" style={{ padding: TOKENS.space['2xl'] }}>
            <SectionHeader title="Themes & Patterns" icon={Icons.tag} />
            <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: TOKENS.space.md }}>
              <For each={props.analytics.themes.slice(0, 6)}>
                {(theme) => (
                  <div
                    style={{
                      padding: `${TOKENS.space.sm} ${TOKENS.space.md}`,
                      background:
                        theme.sentiment === 'positive'
                          ? `${TOKENS.semantic.success}10`
                          : theme.sentiment === 'negative'
                            ? `${TOKENS.semantic.error}10`
                            : TOKENS.neutral[100],
                      border: `1px solid ${
                        theme.sentiment === 'positive'
                          ? `${TOKENS.semantic.success}30`
                          : theme.sentiment === 'negative'
                            ? `${TOKENS.semantic.error}30`
                            : TOKENS.neutral[200]
                      }`,
                      'border-radius': TOKENS.radius.md,
                    }}
                  >
                    <div
                      style={{
                        'font-size': '12px',
                        'font-weight': '600',
                        color:
                          theme.sentiment === 'positive'
                            ? TOKENS.semantic.success
                            : theme.sentiment === 'negative'
                              ? TOKENS.semantic.error
                              : TOKENS.neutral[700],
                      }}
                    >
                      {theme.theme}
                    </div>
                    <div
                      style={{
                        'font-size': '10px',
                        color: TOKENS.neutral[500],
                        'margin-top': '2px',
                      }}
                    >
                      {theme.frequency}x mentioned
                    </div>
                  </div>
                )}
              </For>
            </div>
          </section>
        </Show>

        {/* ============================================================ */}
        {/* RECOMMENDATIONS */}
        {/* ============================================================ */}
        <Show when={props.analytics.recommendations.length > 0}>
          <section
            data-pdf-section="recommendations"
            style={{
              padding: TOKENS.space['2xl'],
              background: `linear-gradient(180deg, ${TOKENS.brand.primary}05, ${TOKENS.brand.primary}10)`,
              'border-top': `1px solid ${TOKENS.neutral[200]}`,
            }}
          >
            <SectionHeader title="Recommendations" icon={Icons.trendUp} />
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: TOKENS.space.sm }}>
              <For each={props.analytics.recommendations}>
                {(rec, index) => (
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'flex-start',
                      gap: TOKENS.space.md,
                      padding: TOKENS.space.md,
                      background: TOKENS.neutral.white,
                      'border-radius': TOKENS.radius.md,
                      border: `1px solid ${TOKENS.neutral[200]}`,
                    }}
                  >
                    <span
                      style={{
                        'min-width': '20px',
                        height: '20px',
                        'border-radius': '50%',
                        background: TOKENS.brand.primary,
                        color: TOKENS.neutral.white,
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                        'font-size': '11px',
                        'font-weight': '600',
                      }}
                    >
                      {index() + 1}
                    </span>
                    <span
                      style={{
                        'font-size': '13px',
                        color: TOKENS.neutral[700],
                        'line-height': '1.5',
                      }}
                    >
                      {rec}
                    </span>
                  </div>
                )}
              </For>
            </div>
          </section>
        </Show>

        {/* ============================================================ */}
        {/* APPENDIX: COMPLETED TASKS */}
        {/* ============================================================ */}
        <Show when={props.tasks && props.tasks.length > 0}>
          <section
            data-pdf-section="appendix"
            style={{
              padding: TOKENS.space['2xl'],
              'border-top': `1px solid ${TOKENS.neutral[200]}`,
            }}
          >
            <SectionHeader title="Appendix: Completed Tasks" icon={Icons.clipboard} />
            <AccomplishmentsTable
              tasks={props.tasks!}
              viewMode="table"
              compact={true}
              groupByDate={true}
            />
          </section>
        </Show>

        {/* ============================================================ */}
        {/* FOOTER */}
        {/* ============================================================ */}
        <footer
          data-pdf-section="footer"
          style={{
            padding: `${TOKENS.space.lg} ${TOKENS.space['2xl']}`,
            background: TOKENS.neutral[100],
            'border-top': `1px solid ${TOKENS.neutral[200]}`,
            display: 'flex',
            'justify-content': 'space-between',
            'align-items': 'center',
            'flex-wrap': 'wrap',
            gap: TOKENS.space.md,
          }}
        >
          <div>
            <div style={{ 'font-size': '11px', color: TOKENS.neutral[500] }}>
              Report ID:{' '}
              <span style={{ 'font-family': TOKENS.font.mono, color: TOKENS.neutral[600] }}>
                {reportId()}
              </span>
            </div>
            <div style={{ 'font-size': '11px', color: TOKENS.neutral[500], 'margin-top': '2px' }}>
              Generated: {new Date(props.analytics.generatedAt).toLocaleString()}
            </div>
          </div>

          <div style={{ 'text-align': 'right' }}>
            <div style={{ 'font-size': '12px', 'font-weight': '600', color: TOKENS.neutral[700] }}>
              Thoughtful App Co.
            </div>
            <div style={{ 'font-size': '11px', color: TOKENS.neutral[500], 'margin-top': '2px' }}>
              tempo.thoughtfulapp.co
            </div>
          </div>
        </footer>
      </article>

      {/* Print-only styles */}
      <style>{`
        @media print {
          .tempo-report-statement {
            background: transparent !important;
            box-shadow: none !important;
          }
        }
      `}</style>
    </>
  );
};

export default WeeklyReportStatement;
