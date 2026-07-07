/**
 * DebriefStatement Component
 *
 * A polished, bank-statement style read-only presentation of a session debrief.
 * Designed for print/PDF output with a professional, institutional look.
 *
 * Design Philosophy:
 * - Clean, modern financial report aesthetic
 * - Clear visual hierarchy with distinct section treatments
 * - Accessibility-first with proper ARIA attributes
 * - Print-optimized with appropriate contrast ratios
 * - Custom SVG iconography (no emojis)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createMemo, For, Show, JSX } from 'solid-js';
import type { SessionDebrief, SessionMetricsSnapshot, JournalSectionType } from '../types';
import { JOURNAL_SECTION_CONFIG } from '../types';

// ============================================================================
// TYPES
// ============================================================================

export interface TaskForStatement {
  title: string;
  duration: number; // minutes
  completed: boolean;
}

export interface FocusBlockForStatement {
  /** Focus block title (from story block) */
  title: string;
  /** Total planned duration in minutes */
  plannedDuration: number;
  /** Actual focus time spent in minutes */
  actualDuration: number;
  /** Whether this focus block was completed */
  completed: boolean;
  /** Tasks within this focus block */
  tasks: TaskForStatement[];
  /** Count of completed tasks */
  completedTaskCount: number;
  /** Total task count */
  totalTaskCount: number;
}

export interface SessionDataForStatement {
  /** Total focus time in seconds */
  totalFocusTime?: number;
  /** Total break time in seconds */
  totalBreakTime?: number;
  /** Number of completed tasks */
  completedTasks?: number;
  /** Total number of tasks */
  totalTasks?: number;
  /** Number of completed story/focus blocks */
  completedStoryBlocks?: number;
  /** Total number of story/focus blocks */
  totalStoryBlocks?: number;
  /** Detailed focus blocks with tasks */
  focusBlocks?: FocusBlockForStatement[];
  /** Session start time */
  startTime?: string;
  /** Session end time */
  endTime?: string;
  /** Legacy: storyBlocks for backward compatibility */
  storyBlocks?: Array<{
    title: string;
    tasks: TaskForStatement[];
  }>;
}

export interface DebriefStatementProps {
  debrief: SessionDebrief;
  sessionData?: SessionDataForStatement;

  ref?: (el: HTMLElement) => void;
}

// ============================================================================
// DESIGN TOKENS - Print-optimized, high contrast
// ============================================================================

const TOKENS = {
  // Brand colors
  brand: {
    primary: '#6366f1', // Indigo-500
    primaryLight: '#818cf8',
    primaryDark: '#4f46e5',
    accent: '#8b5cf6', // Violet
  },
  // Semantic colors
  semantic: {
    success: '#059669', // Emerald-600
    warning: '#d97706', // Amber-600
    error: '#dc2626', // Red-600
    info: '#0284c7', // Sky-600
  },
  // Neutrals - optimized for print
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
  // Spacing scale (4px base)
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
// CUSTOM SVG ICONS - Print-safe, no external dependencies
// ============================================================================

const Icons = {
  // Chart/Analytics icon for Session Summary
  chart: (color: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ 'flex-shrink': 0 }}>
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

  // Target icon for Performance Ratings
  target: (color: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ 'flex-shrink': 0 }}>
      <circle cx="12" cy="12" r="10" stroke={color} stroke-width="2" />
      <circle cx="12" cy="12" r="6" stroke={color} stroke-width="2" />
      <circle cx="12" cy="12" r="2" fill={color} />
    </svg>
  ),

  // Checkmark list icon for Completed Work
  checkList: (color: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ 'flex-shrink': 0 }}>
      <path
        d="M9 11l3 3 8-8"
        stroke={color}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path
        d="M20 12v6a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h9"
        stroke={color}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  ),

  // Thought bubble icon for Reflections
  thought: (color: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ 'flex-shrink': 0 }}>
      <path
        d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z"
        stroke={color}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  ),

  // Tag icon for Tags & References
  tag: (color: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ 'flex-shrink': 0 }}>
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

  // Checkmark for completed tasks
  check: (color: string) => (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
      <path
        d="M2.5 6L5 8.5L9.5 4"
        stroke={color}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  ),
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr + 'T12:00:00');
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function getRatingColor(value: number, inverted = false): string {
  const adjusted = inverted ? 11 - value : value;
  if (adjusted >= 8) return TOKENS.semantic.success;
  if (adjusted >= 5) return TOKENS.semantic.warning;
  return TOKENS.semantic.error;
}

function generateStatementId(debrief: SessionDebrief): string {
  const dateStr = debrief.sessionDate.replace(/-/g, '');
  const idPart = debrief.id.substring(0, 8).toUpperCase();
  return `TEMPO-${dateStr}-${idPart}`;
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
// RATING BAR COMPONENT
// ============================================================================

interface RatingBarProps {
  label: string;
  value: number;
  inverted?: boolean;
}

const RatingBar: Component<RatingBarProps> = (props) => {
  const color = () => getRatingColor(props.value, props.inverted);
  const percentage = () => (props.value / 10) * 100;

  return (
    <div
      style={{
        display: 'grid',
        'grid-template-columns': '120px 1fr 48px',
        'align-items': 'center',
        gap: TOKENS.space.lg,
        padding: `${TOKENS.space.md} 0`,
      }}
      role="meter"
      aria-label={props.label}
      aria-valuenow={props.value}
      aria-valuemin={0}
      aria-valuemax={10}
    >
      <div
        style={{
          'font-size': '14px',
          'font-weight': '500',
          color: TOKENS.neutral[700],
        }}
      >
        {props.label}
      </div>

      <div
        style={{
          height: '8px',
          background: TOKENS.neutral[200],
          'border-radius': TOKENS.radius.full,
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            height: '100%',
            width: `${percentage()}%`,
            background: `linear-gradient(90deg, ${color()}cc, ${color()})`,
            'border-radius': TOKENS.radius.full,
            transition: 'width 0.3s ease',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            'justify-content': 'space-between',
            padding: '0 1px',
          }}
        >
          <For each={[...Array(11)]}>
            {(_, i) => (
              <div
                style={{
                  width: '1px',
                  height: '100%',
                  background: i() === 0 || i() === 10 ? 'transparent' : `${TOKENS.neutral[400]}40`,
                }}
              />
            )}
          </For>
        </div>
      </div>

      <div
        style={{
          'font-size': '20px',
          'font-weight': '700',
          color: color(),
          'text-align': 'right',
          'font-variant-numeric': 'tabular-nums',
        }}
      >
        {props.value}
        <span
          style={{
            'font-size': '12px',
            'font-weight': '400',
            color: TOKENS.neutral[400],
          }}
        >
          /10
        </span>
      </div>
    </div>
  );
};

// ============================================================================
// STAT CARD COMPONENT
// ============================================================================

interface StatCardProps {
  label: string;
  value: string | number;
  subValue?: string;
  highlight?: boolean;
}

const StatCard: Component<StatCardProps> = (props) => (
  <div
    style={{
      flex: '1 1 140px',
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
        'font-size': '32px',
        'font-weight': '800',
        color: props.highlight ? TOKENS.neutral.white : TOKENS.neutral[900],
        'line-height': '1',
        'font-variant-numeric': 'tabular-nums',
        'text-align': 'center',
      }}
    >
      {props.value}
    </div>
    <Show when={props.subValue}>
      <div
        style={{
          'font-size': '12px',
          color: props.highlight ? `${TOKENS.neutral.white}cc` : TOKENS.neutral[500],
          'margin-top': TOKENS.space.xs,
          'text-align': 'center',
        }}
      >
        {props.subValue}
      </div>
    </Show>
    <div
      style={{
        'font-size': '11px',
        'font-weight': '600',
        color: props.highlight ? `${TOKENS.neutral.white}cc` : TOKENS.neutral[500],
        'text-transform': 'uppercase',
        'letter-spacing': '0.5px',
        'margin-top': TOKENS.space.sm,
        'text-align': 'center',
      }}
    >
      {props.label}
    </div>
  </div>
);

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const DebriefStatement: Component<DebriefStatementProps> = (props) => {
  const metrics = createMemo((): SessionMetricsSnapshot | undefined => {
    if (props.debrief.sessionMetrics) return props.debrief.sessionMetrics;
    if (props.sessionData) {
      return {
        totalFocusTime: props.sessionData.totalFocusTime || 0,
        totalBreakTime: 0,
        completedTasks: props.sessionData.completedTasks || 0,
        totalTasks: props.sessionData.totalTasks || 0,
        completedStoryBlocks: props.sessionData.completedStoryBlocks || 0,
        totalStoryBlocks: props.sessionData.totalStoryBlocks || 0,
      };
    }
    return undefined;
  });

  const journalEntries = createMemo(() =>
    props.debrief.journal.filter((j) => j.content.trim().length > 0)
  );

  const allTags = createMemo(() => props.debrief.extracted.tags.map((t) => t.name));
  const allMentions = createMemo(() => props.debrief.extracted.mentions);
  const statementId = () => generateStatementId(props.debrief);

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
        {/* HEADER */}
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
              <div
                style={{
                  display: 'flex',
                  'align-items': 'baseline',
                  gap: TOKENS.space.sm,
                }}
              >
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
                  style={{
                    'font-size': '24px',
                    'font-weight': '300',
                    color: TOKENS.neutral[300],
                  }}
                >
                  Daily Report
                </span>
              </div>
              <div
                style={{
                  'font-size': '13px',
                  color: TOKENS.neutral[400],
                  'margin-top': TOKENS.space.xs,
                }}
              >
                Productivity & Focus Summary
              </div>
            </div>

            <div style={{ 'text-align': 'right' }}>
              <div
                style={{
                  'font-size': '18px',
                  'font-weight': '600',
                  color: TOKENS.neutral.white,
                }}
              >
                {formatDate(props.debrief.sessionDate)}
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
                {statementId()}
              </div>
            </div>
          </div>
        </header>

        {/* SESSION SUMMARY */}
        <Show when={metrics()}>
          <section data-pdf-section="summary" style={{ padding: TOKENS.space['2xl'] }}>
            <SectionHeader title="Session Summary" icon={Icons.chart} />
            <div
              style={{
                display: 'flex',
                gap: TOKENS.space.md,
                'flex-wrap': 'wrap',
              }}
            >
              <StatCard
                label="Focus Time"
                value={formatTime(metrics()!.totalFocusTime)}
                highlight
              />
              <StatCard
                label="Tasks Done"
                value={metrics()!.completedTasks}
                subValue={`of ${metrics()!.totalTasks} total`}
              />
              <StatCard
                label="Story Blocks"
                value={metrics()!.completedStoryBlocks}
                subValue={`of ${metrics()!.totalStoryBlocks} planned`}
              />
              <Show when={metrics()!.totalTasks > 0}>
                <StatCard
                  label="Completion"
                  value={`${Math.round((metrics()!.completedTasks / metrics()!.totalTasks) * 100)}%`}
                />
              </Show>
            </div>
          </section>
        </Show>

        {/* PERFORMANCE RATINGS */}
        <section
          data-pdf-section="ratings"
          style={{
            padding: TOKENS.space['2xl'],
            background: TOKENS.neutral[50],
            'border-top': `1px solid ${TOKENS.neutral[200]}`,
            'border-bottom': `1px solid ${TOKENS.neutral[200]}`,
          }}
        >
          <SectionHeader title="Performance Ratings" icon={Icons.target} />
          <div
            style={{
              background: TOKENS.neutral.white,
              'border-radius': TOKENS.radius.lg,
              padding: `${TOKENS.space.sm} ${TOKENS.space.lg}`,
              border: `1px solid ${TOKENS.neutral[200]}`,
            }}
          >
            <RatingBar label="Productivity" value={props.debrief.ratings.productivity} />
            <RatingBar label="Focus" value={props.debrief.ratings.focus} />
            <RatingBar label="Energy" value={props.debrief.ratings.energy} />
            <RatingBar label="Stress" value={props.debrief.ratings.stress} inverted />
            <RatingBar label="Satisfaction" value={props.debrief.ratings.satisfaction} />
          </div>
        </section>

        {/* WORK COMPLETED - Detailed Focus Blocks */}
        <Show when={props.sessionData?.focusBlocks && props.sessionData.focusBlocks.length > 0}>
          <section data-pdf-section="work-completed" style={{ padding: TOKENS.space['2xl'] }}>
            <SectionHeader title="Work Completed" icon={Icons.checkList} />
            <For each={props.sessionData!.focusBlocks}>
              {(block) => (
                <div
                  style={{
                    'margin-bottom': TOKENS.space.xl,
                    background: TOKENS.neutral.white,
                    'border-radius': TOKENS.radius.lg,
                    border: `1px solid ${TOKENS.neutral[200]}`,
                    overflow: 'hidden',
                  }}
                >
                  {/* Focus Block Header */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'space-between',
                      padding: `${TOKENS.space.md} ${TOKENS.space.lg}`,
                      background: block.completed
                        ? `linear-gradient(90deg, ${TOKENS.semantic.success}15, ${TOKENS.semantic.success}05)`
                        : `linear-gradient(90deg, ${TOKENS.brand.primary}15, ${TOKENS.brand.primary}05)`,
                      'border-left': `4px solid ${block.completed ? TOKENS.semantic.success : TOKENS.brand.primary}`,
                    }}
                  >
                    <div style={{ display: 'flex', 'align-items': 'center', gap: TOKENS.space.md }}>
                      <div
                        style={{
                          width: '24px',
                          height: '24px',
                          'border-radius': TOKENS.radius.full,
                          background: block.completed
                            ? TOKENS.semantic.success
                            : TOKENS.neutral[300],
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'center',
                          'flex-shrink': 0,
                        }}
                      >
                        <Show when={block.completed}>{Icons.check(TOKENS.neutral.white)}</Show>
                      </div>
                      <div>
                        <div
                          style={{
                            'font-size': '15px',
                            'font-weight': '600',
                            color: TOKENS.neutral[800],
                          }}
                        >
                          {block.title}
                        </div>
                        <div
                          style={{
                            'font-size': '12px',
                            color: TOKENS.neutral[500],
                            'margin-top': '2px',
                          }}
                        >
                          {block.completedTaskCount} of {block.totalTaskCount} tasks completed
                        </div>
                      </div>
                    </div>
                    <div style={{ 'text-align': 'right' }}>
                      <div
                        style={{
                          'font-size': '18px',
                          'font-weight': '700',
                          color: block.completed ? TOKENS.semantic.success : TOKENS.neutral[700],
                          'font-variant-numeric': 'tabular-nums',
                        }}
                      >
                        {block.actualDuration}m
                      </div>
                      <div
                        style={{
                          'font-size': '11px',
                          color: TOKENS.neutral[500],
                        }}
                      >
                        of {block.plannedDuration}m planned
                      </div>
                    </div>
                  </div>

                  {/* Task List */}
                  <Show when={block.tasks.length > 0}>
                    <div style={{ 'border-top': `1px solid ${TOKENS.neutral[200]}` }}>
                      <For each={block.tasks}>
                        {(task, i) => (
                          <div
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              gap: TOKENS.space.md,
                              padding: `${TOKENS.space.sm} ${TOKENS.space.lg}`,
                              background: i() % 2 === 0 ? TOKENS.neutral.white : TOKENS.neutral[50],
                              'border-bottom':
                                i() < block.tasks.length - 1
                                  ? `1px solid ${TOKENS.neutral[100]}`
                                  : 'none',
                            }}
                          >
                            <div
                              style={{
                                width: '18px',
                                height: '18px',
                                'border-radius': TOKENS.radius.full,
                                background: task.completed
                                  ? TOKENS.semantic.success
                                  : TOKENS.neutral[300],
                                display: 'flex',
                                'align-items': 'center',
                                'justify-content': 'center',
                                'flex-shrink': 0,
                              }}
                            >
                              <Show when={task.completed}>{Icons.check(TOKENS.neutral.white)}</Show>
                            </div>
                            <span
                              style={{
                                flex: 1,
                                'font-size': '14px',
                                color: task.completed ? TOKENS.neutral[700] : TOKENS.neutral[400],
                                'text-decoration': task.completed ? 'none' : 'line-through',
                              }}
                            >
                              {task.title}
                            </span>
                            <span
                              style={{
                                'font-size': '12px',
                                color: TOKENS.neutral[400],
                                'font-family': TOKENS.font.mono,
                                'font-variant-numeric': 'tabular-nums',
                              }}
                            >
                              {task.duration}m
                            </span>
                          </div>
                        )}
                      </For>
                    </div>
                  </Show>

                  {/* Empty State for blocks with no tasks */}
                  <Show when={block.tasks.length === 0}>
                    <div
                      style={{
                        padding: TOKENS.space.lg,
                        'text-align': 'center',
                        color: TOKENS.neutral[400],
                        'font-size': '13px',
                        'font-style': 'italic',
                      }}
                    >
                      Focus time without specific tasks
                    </div>
                  </Show>
                </div>
              )}
            </For>
          </section>
        </Show>

        {/* Fallback: Legacy storyBlocks format */}
        <Show
          when={
            !props.sessionData?.focusBlocks?.length &&
            props.sessionData?.storyBlocks &&
            props.sessionData.storyBlocks.length > 0
          }
        >
          <section
            data-pdf-section="work-completed-legacy"
            style={{ padding: TOKENS.space['2xl'] }}
          >
            <SectionHeader title="Completed Work" icon={Icons.checkList} />
            <For each={props.sessionData!.storyBlocks}>
              {(block) => (
                <div style={{ 'margin-bottom': TOKENS.space.xl }}>
                  <div
                    style={{
                      'font-size': '14px',
                      'font-weight': '600',
                      color: TOKENS.neutral[800],
                      padding: `${TOKENS.space.sm} ${TOKENS.space.md}`,
                      background: `linear-gradient(90deg, ${TOKENS.brand.primary}15, transparent)`,
                      'border-left': `3px solid ${TOKENS.brand.primary}`,
                      'margin-bottom': TOKENS.space.sm,
                    }}
                  >
                    {block.title}
                  </div>
                  <div
                    style={{
                      'border-radius': TOKENS.radius.md,
                      border: `1px solid ${TOKENS.neutral[200]}`,
                      overflow: 'hidden',
                    }}
                  >
                    <For each={block.tasks}>
                      {(task, i) => (
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: TOKENS.space.md,
                            padding: `${TOKENS.space.sm} ${TOKENS.space.md}`,
                            background: i() % 2 === 0 ? TOKENS.neutral.white : TOKENS.neutral[50],
                            'border-bottom':
                              i() < block.tasks.length - 1
                                ? `1px solid ${TOKENS.neutral[200]}`
                                : 'none',
                          }}
                        >
                          <div
                            style={{
                              width: '20px',
                              height: '20px',
                              'border-radius': TOKENS.radius.full,
                              background: task.completed
                                ? TOKENS.semantic.success
                                : TOKENS.neutral[300],
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'center',
                              'flex-shrink': 0,
                            }}
                          >
                            <Show when={task.completed}>{Icons.check(TOKENS.neutral.white)}</Show>
                          </div>
                          <span
                            style={{
                              flex: 1,
                              'font-size': '14px',
                              color: task.completed ? TOKENS.neutral[800] : TOKENS.neutral[500],
                              'text-decoration': task.completed ? 'none' : 'line-through',
                            }}
                          >
                            {task.title}
                          </span>
                          <span
                            style={{
                              'font-size': '12px',
                              color: TOKENS.neutral[500],
                              'font-family': TOKENS.font.mono,
                              'font-variant-numeric': 'tabular-nums',
                            }}
                          >
                            {task.duration}m
                          </span>
                        </div>
                      )}
                    </For>
                  </div>
                </div>
              )}
            </For>
          </section>
        </Show>

        {/* REFLECTIONS */}
        <Show when={journalEntries().length > 0}>
          <section
            data-pdf-section="reflections"
            style={{
              padding: TOKENS.space['2xl'],
              background: TOKENS.neutral[50],
              'border-top': `1px solid ${TOKENS.neutral[200]}`,
            }}
          >
            <SectionHeader title="Reflections" icon={Icons.thought} />
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: TOKENS.space.lg }}>
              <For each={journalEntries()}>
                {(entry) => {
                  const config = JOURNAL_SECTION_CONFIG[entry.type as JournalSectionType];
                  return (
                    <div
                      style={{
                        background: TOKENS.neutral.white,
                        'border-radius': TOKENS.radius.lg,
                        padding: TOKENS.space.lg,
                        border: `1px solid ${TOKENS.neutral[200]}`,
                      }}
                    >
                      <div
                        style={{
                          'font-size': '12px',
                          'font-weight': '700',
                          color: TOKENS.brand.primary,
                          'text-transform': 'uppercase',
                          'letter-spacing': '0.5px',
                          'margin-bottom': TOKENS.space.sm,
                        }}
                      >
                        {config?.label || entry.type}
                      </div>
                      <div
                        style={{
                          'font-size': '14px',
                          color: TOKENS.neutral[700],
                          'line-height': '1.75',
                          'white-space': 'pre-wrap',
                        }}
                      >
                        {entry.content}
                      </div>
                    </div>
                  );
                }}
              </For>
            </div>
          </section>
        </Show>

        {/* TAGS & REFERENCES */}
        <Show when={allTags().length > 0 || allMentions().length > 0}>
          <section
            data-pdf-section="tags"
            style={{
              padding: TOKENS.space['2xl'],
              'border-top': `1px solid ${TOKENS.neutral[200]}`,
            }}
          >
            <SectionHeader title="Tags & References" icon={Icons.tag} />
            <div style={{ display: 'flex', gap: TOKENS.space.xl, 'flex-wrap': 'wrap' }}>
              <Show when={allTags().length > 0}>
                <div style={{ flex: 1, 'min-width': '200px' }}>
                  <div
                    style={{
                      'font-size': '11px',
                      'font-weight': '600',
                      color: TOKENS.neutral[500],
                      'text-transform': 'uppercase',
                      'margin-bottom': TOKENS.space.sm,
                    }}
                  >
                    Tags
                  </div>
                  <div style={{ display: 'flex', gap: TOKENS.space.sm, 'flex-wrap': 'wrap' }}>
                    <For each={allTags()}>
                      {(tag) => (
                        <span
                          style={{
                            'font-size': '13px',
                            padding: `${TOKENS.space.xs} ${TOKENS.space.md}`,
                            background: TOKENS.neutral[100],
                            color: TOKENS.neutral[700],
                            'border-radius': TOKENS.radius.full,
                            border: `1px solid ${TOKENS.neutral[200]}`,
                          }}
                        >
                          #{tag}
                        </span>
                      )}
                    </For>
                  </div>
                </div>
              </Show>

              <Show when={allMentions().length > 0}>
                <div style={{ flex: 1, 'min-width': '200px' }}>
                  <div
                    style={{
                      'font-size': '11px',
                      'font-weight': '600',
                      color: TOKENS.neutral[500],
                      'text-transform': 'uppercase',
                      'margin-bottom': TOKENS.space.sm,
                    }}
                  >
                    Referenced
                  </div>
                  <div style={{ display: 'flex', gap: TOKENS.space.sm, 'flex-wrap': 'wrap' }}>
                    <For each={allMentions()}>
                      {(mention) => (
                        <span
                          style={{
                            'font-size': '13px',
                            padding: `${TOKENS.space.xs} ${TOKENS.space.md}`,
                            background: `${TOKENS.brand.primary}10`,
                            color: TOKENS.brand.primary,
                            'border-radius': TOKENS.radius.full,
                            border: `1px solid ${TOKENS.brand.primary}30`,
                            'font-weight': '500',
                          }}
                        >
                          @{mention.name}
                        </span>
                      )}
                    </For>
                  </div>
                </div>
              </Show>
            </div>
          </section>
        </Show>

        {/* FOOTER */}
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
            <div
              style={{
                'font-size': '11px',
                color: TOKENS.neutral[500],
              }}
            >
              Statement ID:{' '}
              <span style={{ 'font-family': TOKENS.font.mono, color: TOKENS.neutral[600] }}>
                {statementId()}
              </span>
            </div>
            <div
              style={{
                'font-size': '11px',
                color: TOKENS.neutral[500],
                'margin-top': '2px',
              }}
            >
              Generated: {new Date().toLocaleString()}
            </div>
          </div>

          <div style={{ 'text-align': 'right' }}>
            <div
              style={{
                'font-size': '12px',
                'font-weight': '600',
                color: TOKENS.neutral[700],
              }}
            >
              Thoughtful App Co.
            </div>
            <div
              style={{
                'font-size': '11px',
                color: TOKENS.neutral[500],
                'margin-top': '2px',
              }}
            >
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

export default DebriefStatement;
