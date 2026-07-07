/**
 * FloatingTimer Component - S-Tier Design
 *
 * Compact floating timer that appears when the main timer scrolls out of view.
 * Maintains focus without disrupting the workflow.
 *
 * Design Philosophy:
 * - Compact but readable - 40px monospace digits
 * - Clean pill shape, subtle presence
 * - Essential controls only
 * - No visual noise
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, Show, For } from 'solid-js';
import { mentionsToPlainText } from '../../shared/components/RichText';
import { tempoDesign } from '../../theme/tempo-design';
import { formatTimeRemaining } from '../../lib/durationUtils';
import { Play, Pause, CheckCircle, ArrowUp, Minus, Plus, X } from 'phosphor-solid';

export interface FloatingTimerProps {
  isVisible: boolean;
  title: string;
  timeRemaining: number | null;
  isTimerRunning: boolean;
  timeBoxType?: string;
  onPause: () => void;
  onResume: () => void;
  onComplete: () => void;
  onAdjustTime?: (minutes: number) => void;
  onGoToTimeline?: () => void;
}

/**
 * Compact Timer Digits - Clear at a glance
 */
const CompactTimerDigits = (props: { time: string; isLow: boolean; isPaused: boolean }) => {
  return (
    <span
      style={{
        'font-family': tempoDesign.typography.monoFamily,
        'font-size': '40px',
        'font-weight': '600',
        'letter-spacing': '-0.02em',
        'line-height': '1',
        color: props.isLow
          ? tempoDesign.colors.destructive
          : props.isPaused
            ? tempoDesign.colors.mutedForeground
            : tempoDesign.colors.foreground,
        opacity: props.isPaused ? 0.7 : 1,
        transition: 'color 0.3s ease',
      }}
    >
      {props.time}
    </span>
  );
};

/**
 * Compact Control Button
 */
const FloatingButton = (props: {
  icon: typeof Play;
  onClick: () => void;
  label: string;
  variant?: 'default' | 'primary' | 'success';
  disabled?: boolean;
}) => {
  const getColors = () => {
    switch (props.variant) {
      case 'primary':
        return {
          bg: `${tempoDesign.colors.primary}12`,
          border: `${tempoDesign.colors.primary}30`,
          color: tempoDesign.colors.primary,
        };
      case 'success':
        return {
          bg: `${tempoDesign.colors.frog}12`,
          border: `${tempoDesign.colors.frog}30`,
          color: tempoDesign.colors.frog,
        };
      default:
        return {
          bg: 'transparent',
          border: tempoDesign.colors.border,
          color: tempoDesign.colors.mutedForeground,
        };
    }
  };

  return (
    <button
      type="button"
      onClick={() => props.onClick()}
      disabled={props.disabled}
      title={props.label}
      style={{
        width: '36px',
        height: '36px',
        'border-radius': '50%',
        border: `1px solid ${getColors().border}`,
        background: getColors().bg,
        color: getColors().color,
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'center',
        cursor: props.disabled ? 'not-allowed' : 'pointer',
        transition: 'all 0.15s ease',
        opacity: props.disabled ? 0.4 : 1,
      }}
    >
      {(() => {
        const Icon = props.icon;
        return <Icon size={16} weight="bold" />;
      })()}
    </button>
  );
};

/**
 * Inline Time Adjustment
 */
const InlineTimeAdjust = (props: { onAdjust: (minutes: number) => void; onClose: () => void }) => {
  const adjustments = [-5, -1, 1, 5];

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: '6px',
        padding: '8px 12px',
        background: tempoDesign.colors.secondary,
        'border-radius': '8px',
        'margin-top': '12px',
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
              gap: '2px',
              padding: '4px 8px',
              'border-radius': '4px',
              border: 'none',
              background: 'transparent',
              color: mins > 0 ? tempoDesign.colors.frog : tempoDesign.colors.destructive,
              'font-size': '11px',
              'font-weight': '600',
              'font-family': tempoDesign.typography.monoFamily,
              cursor: 'pointer',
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
        onClick={() => props.onClose()}
        style={{
          width: '20px',
          height: '20px',
          'border-radius': '50%',
          border: 'none',
          background: tempoDesign.colors.background,
          color: tempoDesign.colors.mutedForeground,
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          cursor: 'pointer',
          'margin-left': '4px',
        }}
      >
        <X size={10} weight="bold" />
      </button>
    </div>
  );
};

/**
 * Type label - Minimal context
 */
const TypeLabel = (props: { type?: string }) => {
  const getLabel = () => {
    switch (props.type) {
      case 'work':
        return 'Focus';
      case 'short-break':
        return 'Break';
      case 'long-break':
        return 'Long Break';
      default:
        return props.type || '';
    }
  };

  return (
    <Show when={props.type}>
      <span
        style={{
          'font-size': '10px',
          'font-weight': '500',
          'letter-spacing': '0.05em',
          'text-transform': 'uppercase',
          color: tempoDesign.colors.mutedForeground,
        }}
      >
        {getLabel()}
      </span>
    </Show>
  );
};

export const FloatingTimer = (props: FloatingTimerProps) => {
  const [showTimeAdjust, setShowTimeAdjust] = createSignal(false);

  // Direct prop access - no stale closures, no intervals needed
  // Parent updates timeRemaining every second, SolidJS reactivity handles the rest
  const formattedTime = () => formatTimeRemaining(props.timeRemaining);
  const isLow = () => props.timeRemaining !== null && props.timeRemaining < 60;

  return (
    <Show when={props.isVisible}>
      <div
        style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          'z-index': 100,
          background: tempoDesign.colors.card,
          border: `1px solid ${tempoDesign.colors.border}`,
          'border-radius': '16px',
          padding: '20px 24px',
          'min-width': '280px',
          'box-shadow': `0 8px 32px rgba(0, 0, 0, 0.4), 0 0 0 1px ${tempoDesign.colors.border}`,
          animation: 'slideUp 0.2s ease-out',
        }}
      >
        {/* Header: Type + Title */}
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            gap: '2px',
            'margin-bottom': '16px',
          }}
        >
          <TypeLabel type={props.timeBoxType} />
          <span
            style={{
              'font-size': '13px',
              'font-weight': '500',
              color: tempoDesign.colors.foreground,
              'max-width': '220px',
              'white-space': 'nowrap',
              overflow: 'hidden',
              'text-overflow': 'ellipsis',
              'text-align': 'center',
            }}
          >
            {mentionsToPlainText(props.title)}
          </span>
        </div>

        {/* Timer Display */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'margin-bottom': '20px',
          }}
        >
          <CompactTimerDigits
            time={formattedTime()}
            isLow={isLow()}
            isPaused={!props.isTimerRunning}
          />
        </div>

        {/* Controls Row */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            gap: '12px',
          }}
        >
          {/* Go to timeline */}
          <Show when={props.onGoToTimeline}>
            <FloatingButton
              icon={ArrowUp}
              onClick={() => props.onGoToTimeline?.()}
              label="Go to timeline"
            />
          </Show>

          {/* Play/Pause */}
          <Show
            when={props.isTimerRunning}
            fallback={
              <FloatingButton
                icon={Play}
                onClick={props.onResume}
                label="Resume"
                variant="primary"
                disabled={props.timeRemaining === 0}
              />
            }
          >
            <FloatingButton icon={Pause} onClick={props.onPause} label="Pause" variant="primary" />
          </Show>

          {/* Complete */}
          <FloatingButton
            icon={CheckCircle}
            onClick={props.onComplete}
            label="Complete"
            variant="success"
          />

          {/* Time adjust toggle */}
          <Show when={props.onAdjustTime}>
            <button
              type="button"
              onClick={() => setShowTimeAdjust(!showTimeAdjust())}
              style={{
                width: '28px',
                height: '28px',
                'border-radius': '50%',
                border: 'none',
                background: showTimeAdjust() ? tempoDesign.colors.secondary : 'transparent',
                color: tempoDesign.colors.mutedForeground,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                cursor: 'pointer',
                'font-size': '11px',
                'font-weight': '600',
                opacity: showTimeAdjust() ? 1 : 0.6,
              }}
              title="Adjust time"
            >
              +/-
            </button>
          </Show>
        </div>

        {/* Time Adjustment Panel */}
        <Show when={showTimeAdjust() && props.onAdjustTime}>
          <InlineTimeAdjust
            onAdjust={(mins) => {
              props.onAdjustTime?.(mins);
              setShowTimeAdjust(false);
            }}
            onClose={() => setShowTimeAdjust(false)}
          />
        </Show>
      </div>
    </Show>
  );
};
