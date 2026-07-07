/**
 * ActiveTimerCard Component - S-Tier Design
 *
 * The timer is the hero. Everything else fades into the background.
 * Clean, focused, zen-like. The numbers command attention without shouting.
 *
 * Design Philosophy:
 * - Monospace digits for easy scanning
 * - Generous negative space creates calm
 * - Controls are discoverable but not distracting
 * - Progress bar is subtle, not anxious
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, Show, For } from 'solid-js';
import { RichText } from '../../shared/components/RichText';
import { tempoDesign } from '../../theme/tempo-design';
import { formatTimeRemaining } from '../../lib/durationUtils';
import {
  Play,
  Pause,
  CheckCircle,
  ArrowsClockwise,
  Minus,
  Plus,
  PencilSimple,
  X,
} from 'phosphor-solid';

export interface ActiveTimerCardProps {
  /** @deprecated Use timeRemaining instead - formatted time is computed internally */
  formattedTime?: string;
  timeRemaining: number | null;
  isTimerRunning: boolean;
  progress: number;
  storyTitle: string;
  timeBoxType: string;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onComplete: () => void;
  onAdjustTime: (minutes: number) => void;
}

/**
 * Timer Digits - The hero element
 * Monospace, clean, zen-like focus
 */
const TimerDigits = (props: { time: string; isLow: boolean; isPaused: boolean }) => {
  // Derived functions to maintain SolidJS reactivity - props accessed inside reactive context
  const minutes = () => props.time.split(':')[0];
  const seconds = () => props.time.split(':')[1];

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'baseline',
        'justify-content': 'center',
        'font-family': tempoDesign.typography.monoFamily,
        'font-weight': '600',
        'letter-spacing': '-0.02em',
        color: props.isLow
          ? tempoDesign.colors.destructive
          : props.isPaused
            ? tempoDesign.colors.mutedForeground
            : tempoDesign.colors.foreground,
        transition: 'color 0.3s ease',
        opacity: props.isPaused ? 0.7 : 1,
      }}
    >
      <span style={{ 'font-size': '56px', 'line-height': '1' }}>{minutes()}</span>
      <span
        style={{
          'font-size': '48px',
          'line-height': '1',
          margin: '0 4px',
          opacity: 0.5,
        }}
      >
        :
      </span>
      <span style={{ 'font-size': '56px', 'line-height': '1' }}>{seconds()}</span>
    </div>
  );
};

/**
 * Subtle progress bar - Calm, not anxious
 */
const ProgressBar = (props: { progress: number; isRunning: boolean }) => {
  // Progress goes from 0 to 100 as time elapses
  const percentComplete = () => 100 - props.progress;

  return (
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
          width: `${percentComplete()}%`,
          background: props.isRunning
            ? tempoDesign.colors.primary
            : tempoDesign.colors.mutedForeground,
          'border-radius': '2px',
          transition: 'width 0.5s linear, background 0.3s ease',
        }}
      />
    </div>
  );
};

/**
 * Control Button - Minimal, functional
 */
const ControlButton = (props: {
  icon: typeof Play;
  onClick: () => void;
  label: string;
  variant?: 'default' | 'primary' | 'success' | 'muted';
  size?: 'sm' | 'md';
  disabled?: boolean;
}) => {
  const size = () => props.size || 'md';
  const buttonSize = () => (size() === 'sm' ? 36 : 44);
  const iconSize = () => (size() === 'sm' ? 16 : 18);

  const getColors = () => {
    switch (props.variant) {
      case 'primary':
        return {
          bg: `${tempoDesign.colors.primary}12`,
          border: `${tempoDesign.colors.primary}30`,
          color: tempoDesign.colors.primary,
          hoverBg: `${tempoDesign.colors.primary}20`,
        };
      case 'success':
        return {
          bg: `${tempoDesign.colors.frog}12`,
          border: `${tempoDesign.colors.frog}30`,
          color: tempoDesign.colors.frog,
          hoverBg: `${tempoDesign.colors.frog}20`,
        };
      case 'muted':
        return {
          bg: 'transparent',
          border: tempoDesign.colors.border,
          color: tempoDesign.colors.mutedForeground,
          hoverBg: tempoDesign.colors.secondary,
        };
      default:
        return {
          bg: 'transparent',
          border: tempoDesign.colors.border,
          color: tempoDesign.colors.foreground,
          hoverBg: tempoDesign.colors.secondary,
        };
    }
  };

  const colors = () => getColors();

  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.disabled}
      title={props.label}
      style={{
        width: `${buttonSize()}px`,
        height: `${buttonSize()}px`,
        'border-radius': '50%',
        border: `1px solid ${colors().border}`,
        background: colors().bg,
        color: colors().color,
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'center',
        cursor: props.disabled ? 'not-allowed' : 'pointer',
        transition: 'all 0.15s ease',
        opacity: props.disabled ? 0.4 : 1,
      }}
      onMouseEnter={(e) => {
        if (!props.disabled) {
          e.currentTarget.style.background = colors().hoverBg;
        }
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = colors().bg;
      }}
    >
      <props.icon size={iconSize()} weight="bold" />
    </button>
  );
};

/**
 * Time Adjustment Panel - Clean, inline controls
 */
const TimeAdjustPanel = (props: { onAdjust: (minutes: number) => void; onClose: () => void }) => {
  const adjustments = [-5, -1, 1, 5];

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'center',
        gap: '8px',
        padding: '12px 0',
      }}
    >
      <For each={adjustments}>
        {(mins) => (
          <button
            type="button"
            onClick={() => props.onAdjust(mins)}
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              gap: '2px',
              padding: '6px 10px',
              'border-radius': '6px',
              border: `1px solid ${mins > 0 ? tempoDesign.colors.frog : tempoDesign.colors.destructive}30`,
              background: 'transparent',
              color: mins > 0 ? tempoDesign.colors.frog : tempoDesign.colors.destructive,
              'font-size': '12px',
              'font-weight': '600',
              'font-family': tempoDesign.typography.monoFamily,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background =
                mins > 0 ? `${tempoDesign.colors.frog}10` : `${tempoDesign.colors.destructive}10`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
            }}
          >
            <Show when={mins > 0} fallback={<Minus size={10} weight="bold" />}>
              <Plus size={10} weight="bold" />
            </Show>
            {Math.abs(mins)}m
          </button>
        )}
      </For>
      <button
        type="button"
        onClick={props.onClose}
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          width: '24px',
          height: '24px',
          'border-radius': '50%',
          border: 'none',
          background: tempoDesign.colors.secondary,
          color: tempoDesign.colors.mutedForeground,
          cursor: 'pointer',
          'margin-left': '4px',
        }}
      >
        <X size={12} weight="bold" />
      </button>
    </div>
  );
};

/**
 * Type Badge - Subtle context
 */
const TypeBadge = (props: { type: string }) => {
  const getConfig = () => {
    switch (props.type) {
      case 'work':
        return { label: 'Focus', color: tempoDesign.colors.primary };
      case 'short-break':
        return { label: 'Short Break', color: tempoDesign.colors.frog };
      case 'long-break':
        return { label: 'Long Break', color: tempoDesign.colors.frog };
      default:
        return { label: props.type, color: tempoDesign.colors.mutedForeground };
    }
  };

  const config = () => getConfig();

  return (
    <span
      style={{
        'font-size': '11px',
        'font-weight': '500',
        'letter-spacing': '0.05em',
        'text-transform': 'uppercase',
        color: config().color,
        opacity: 0.8,
      }}
    >
      {config().label}
    </span>
  );
};

/**
 * Main Active Timer Card
 */
export const ActiveTimerCard = (props: ActiveTimerCardProps) => {
  const [showTimeAdjust, setShowTimeAdjust] = createSignal(false);

  // Compute formatted time directly from timeRemaining - no stale closures
  const formattedTime = () => formatTimeRemaining(props.timeRemaining);
  const isLow = () => props.timeRemaining !== null && props.timeRemaining < 60;

  return (
    <div
      style={{
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.border}`,
        'border-radius': '16px',
        padding: '28px 24px 24px',
        display: 'flex',
        'flex-direction': 'column',
        'align-items': 'center',
        gap: '20px',
      }}
    >
      {/* Story context - Subtle */}
      <div
        style={{
          display: 'flex',
          'flex-direction': 'column',
          'align-items': 'center',
          gap: '4px',
          'max-width': '100%',
        }}
      >
        <TypeBadge type={props.timeBoxType} />
        <div
          style={{
            'font-size': '14px',
            'font-weight': '500',
            color: tempoDesign.colors.foreground,
            'text-align': 'center',
            'max-width': '280px',
            'white-space': 'nowrap',
            overflow: 'hidden',
            'text-overflow': 'ellipsis',
          }}
        >
          <RichText content={props.storyTitle} />
        </div>
      </div>

      {/* Timer Display - The Hero */}
      <div style={{ position: 'relative', padding: '8px 0' }}>
        <TimerDigits time={formattedTime()} isLow={isLow()} isPaused={!props.isTimerRunning} />

        {/* Edit button - Subtle, top right */}
        <button
          type="button"
          onClick={() => setShowTimeAdjust(!showTimeAdjust())}
          style={{
            position: 'absolute',
            top: '0',
            right: '-32px',
            width: '24px',
            height: '24px',
            'border-radius': '50%',
            border: 'none',
            background: showTimeAdjust() ? tempoDesign.colors.secondary : 'transparent',
            color: tempoDesign.colors.mutedForeground,
            cursor: 'pointer',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            opacity: showTimeAdjust() ? 1 : 0.5,
            transition: 'all 0.15s ease',
          }}
          title="Adjust time"
          onMouseEnter={(e) => {
            e.currentTarget.style.opacity = '1';
            e.currentTarget.style.background = tempoDesign.colors.secondary;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.opacity = showTimeAdjust() ? '1' : '0.5';
            e.currentTarget.style.background = showTimeAdjust()
              ? tempoDesign.colors.secondary
              : 'transparent';
          }}
        >
          <PencilSimple size={12} weight="bold" />
        </button>
      </div>

      {/* Time Adjustment Panel */}
      <Show when={showTimeAdjust()}>
        <TimeAdjustPanel onAdjust={props.onAdjustTime} onClose={() => setShowTimeAdjust(false)} />
      </Show>

      {/* Progress Bar */}
      <div style={{ width: '100%', 'max-width': '240px' }}>
        <ProgressBar progress={props.progress} isRunning={props.isTimerRunning} />
      </div>

      {/* Controls */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          gap: '16px',
        }}
      >
        <ControlButton
          icon={ArrowsClockwise}
          onClick={props.onReset}
          label="Reset"
          variant="muted"
          size="sm"
        />

        <Show
          when={props.isTimerRunning}
          fallback={
            <ControlButton
              icon={Play}
              onClick={props.onResume}
              label="Resume"
              variant="primary"
              disabled={props.timeRemaining === 0}
            />
          }
        >
          <ControlButton icon={Pause} onClick={props.onPause} label="Pause" variant="primary" />
        </Show>

        <ControlButton
          icon={CheckCircle}
          onClick={props.onComplete}
          label="Complete"
          variant="success"
          size="sm"
        />
      </div>
    </div>
  );
};
