/**
 * SessionMetrics Component - S-Tier Design
 *
 * Data at a glance. Numbers speak, decoration is silent.
 * Clean horizontal rhythm with clear hierarchy.
 *
 * Design Philosophy:
 * - Values are heroes, labels are whispers
 * - Monospace numbers for easy scanning
 * - Horizontal layout creates natural reading flow
 * - Subtle dividers, not colored boxes
 * - Progress bar as ambient awareness, not anxiety
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Show } from 'solid-js';
import { tempoDesign } from '../../theme/tempo-design';

export interface SessionMetricsData {
  frogsCompleted: number;
  frogsTotal: number;
  tasksCompleted: number;
  tasksTotal: number;
  timeWorkedMinutes: number;
  timeRemainingMinutes: number;
  completedPercentage: number;
}

export interface SessionMetricsProps {
  metrics: SessionMetricsData;
}

/**
 * Format duration as compact string
 */
const formatDuration = (minutes: number): string => {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
};

/**
 * Single Metric - Clean, minimal
 */
const Metric = (props: {
  label: string;
  value: string | number;
  total?: number;
  suffix?: string;
  highlight?: boolean;
}) => (
  <div
    style={{
      display: 'flex',
      'flex-direction': 'column',
      'align-items': 'center',
      gap: '2px',
      'min-width': '64px',
    }}
  >
    {/* Value - The hero */}
    <div
      style={{
        display: 'flex',
        'align-items': 'baseline',
        gap: '2px',
      }}
    >
      <span
        style={{
          'font-family': tempoDesign.typography.monoFamily,
          'font-size': '20px',
          'font-weight': '600',
          color: props.highlight ? tempoDesign.colors.frog : tempoDesign.colors.foreground,
          'line-height': '1',
        }}
      >
        {props.value}
      </span>
      <Show when={props.total !== undefined}>
        <span
          style={{
            'font-family': tempoDesign.typography.monoFamily,
            'font-size': '13px',
            color: tempoDesign.colors.mutedForeground,
            'line-height': '1',
          }}
        >
          /{props.total}
        </span>
      </Show>
      <Show when={props.suffix}>
        <span
          style={{
            'font-size': '12px',
            color: tempoDesign.colors.mutedForeground,
            'line-height': '1',
            'margin-left': '1px',
          }}
        >
          {props.suffix}
        </span>
      </Show>
    </div>

    {/* Label - The whisper */}
    <span
      style={{
        'font-size': '11px',
        color: tempoDesign.colors.mutedForeground,
        'text-transform': 'uppercase',
        'letter-spacing': '0.04em',
        'font-weight': '500',
      }}
    >
      {props.label}
    </span>
  </div>
);

/**
 * Vertical Divider
 */
const Divider = () => (
  <div
    style={{
      width: '1px',
      height: '32px',
      background: tempoDesign.colors.border,
      opacity: 0.5,
    }}
  />
);

/**
 * Progress Bar - Ambient awareness
 */
const ProgressBar = (props: { percent: number }) => (
  <div
    style={{
      width: '100%',
      height: '3px',
      background: tempoDesign.colors.secondary,
      'border-radius': '2px',
      overflow: 'hidden',
    }}
  >
    <div
      style={{
        height: '100%',
        width: `${props.percent}%`,
        background:
          props.percent === 100
            ? tempoDesign.colors.frog
            : props.percent > 50
              ? tempoDesign.colors.primary
              : tempoDesign.colors.mutedForeground,
        'border-radius': '2px',
        transition: 'width 0.5s ease, background 0.3s ease',
      }}
    />
  </div>
);

export const SessionMetrics = (props: SessionMetricsProps) => {
  const m = () => props.metrics;
  const isComplete = () => m().completedPercentage === 100;

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: '16px',
      }}
    >
      {/* Metrics Row */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          gap: '20px',
          padding: '8px 0',
          'flex-wrap': 'wrap',
        }}
      >
        {/* Frogs (Stories) */}
        <Metric
          label="Stories"
          value={m().frogsCompleted}
          total={m().frogsTotal}
          highlight={m().frogsCompleted === m().frogsTotal && m().frogsTotal > 0}
        />

        <Divider />

        {/* Tasks */}
        <Metric
          label="Tasks"
          value={m().tasksCompleted}
          total={m().tasksTotal}
          highlight={m().tasksCompleted === m().tasksTotal && m().tasksTotal > 0}
        />

        <Divider />

        {/* Time Worked */}
        <Metric label="Worked" value={formatDuration(m().timeWorkedMinutes)} />

        <Divider />

        {/* Time Remaining */}
        <Metric
          label="Left"
          value={formatDuration(m().timeRemainingMinutes)}
          highlight={m().timeRemainingMinutes === 0}
        />

        <Divider />

        {/* Progress */}
        <Metric
          label="Progress"
          value={m().completedPercentage}
          suffix="%"
          highlight={isComplete()}
        />
      </div>

      {/* Progress Bar */}
      <ProgressBar percent={m().completedPercentage} />
    </div>
  );
};

/**
 * Helper to compute metrics from session data
 */
export function computeSessionMetrics(
  storyBlocks: Array<{
    timeBoxes: Array<{
      type: string;
      status?: string;
      duration: number;
      tasks?: Array<{ status?: string }>;
    }>;
  }>,
  totalDuration: number,
  completedPercentage: number
): SessionMetricsData {
  let frogsCompleted = 0;
  let tasksCompleted = 0;
  let tasksTotal = 0;
  let timeWorkedMinutes = 0;

  for (const story of storyBlocks) {
    const workBoxes = story.timeBoxes.filter((tb) => tb.type === 'work');
    const allWorkComplete = workBoxes.every((tb) => tb.status === 'completed');
    if (allWorkComplete && workBoxes.length > 0) frogsCompleted++;

    for (const tb of story.timeBoxes) {
      if (tb.status === 'completed') {
        timeWorkedMinutes += tb.duration;
      }
      if (tb.tasks) {
        tasksTotal += tb.tasks.length;
        tasksCompleted += tb.tasks.filter((t) => t.status === 'completed').length;
      }
    }
  }

  return {
    frogsCompleted,
    frogsTotal: storyBlocks.length,
    tasksCompleted,
    tasksTotal,
    timeWorkedMinutes,
    timeRemainingMinutes: totalDuration - timeWorkedMinutes,
    completedPercentage,
  };
}
