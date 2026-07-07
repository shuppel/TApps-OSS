/**
 * ZenTimer Component
 *
 * Minimal, de-emphasized timer display for the zen break screen.
 * A thin progress arc with soft time readout below.
 * Designed to inform without creating urgency.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { formatTimeRemaining } from '../../../lib/durationUtils';

interface ZenTimerProps {
  /** Time remaining in seconds */
  timeRemaining: number | null;
  /** Total break duration in seconds */
  totalDuration: number;
  /** Whether the timer is actively counting */
  isRunning: boolean;
}

export const ZenTimer = (props: ZenTimerProps) => {
  const progress = () => {
    if (props.timeRemaining === null || props.totalDuration === 0) return 0;
    return Math.max(0, Math.min(1, props.timeRemaining / props.totalDuration));
  };

  const formattedTime = () => formatTimeRemaining(props.timeRemaining);

  // SVG arc calculations for a thin circular progress indicator
  const radius = 28;
  const strokeWidth = 1.5;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = () => circumference * (1 - progress());

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        'align-items': 'center',
        gap: '8px',
      }}
    >
      {/* Circular progress arc */}
      <svg width="64" height="64" viewBox="0 0 64 64" style={{ transform: 'rotate(-90deg)' }}>
        {/* Background track */}
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="rgba(255, 255, 255, 0.06)"
          stroke-width={strokeWidth}
        />
        {/* Progress arc */}
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="rgba(255, 255, 255, 0.2)"
          stroke-width={strokeWidth}
          stroke-dasharray={`${circumference}`}
          stroke-dashoffset={`${dashOffset()}`}
          stroke-linecap="round"
          style={{ transition: 'stroke-dashoffset 1s linear' }}
        />
      </svg>

      {/* Time readout */}
      <span
        style={{
          'font-size': '14px',
          'font-family': "'Geist Mono', 'Monaco', 'Menlo', monospace",
          'font-weight': '400',
          color: 'rgba(255, 255, 255, 0.25)',
          'letter-spacing': '0.05em',
        }}
      >
        {formattedTime()}
      </span>
    </div>
  );
};
