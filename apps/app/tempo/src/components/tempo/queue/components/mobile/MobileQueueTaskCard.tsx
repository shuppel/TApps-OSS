/**
 * MobileQueueTaskCard - Mobile-optimized task card for queue view
 *
 * A touch-friendly task card with two-row layout, long-press selection,
 * and optimized metadata display for mobile screens.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createSignal, onCleanup } from 'solid-js';
import { Clock, Hourglass, CalendarBlank, Check, Tag } from 'phosphor-solid';
import { tempoDesign } from '../../../theme/tempo-design';
import { mobileTokens } from '@shared/ui';
import { haptics } from '@/lib/haptics';
import type { QueueTask } from '../../types';
import {
  PRIORITY_CONFIG,
  formatDuration,
  formatDueDate,
  formatAgeCompact,
  isStale,
  STALE_STYLES,
} from '../../types';

interface MobileQueueTaskCardProps {
  /** The task to display */
  task: QueueTask;
  /** Callback when the card is tapped */
  onTap: (task: QueueTask) => void;
  /** Callback when the card is long-pressed (500ms) */
  onLongPress: (task: QueueTask) => void;
  /** Whether the task is currently selected */
  selected?: boolean;
  /** Callback when the tags chip is clicked */
  onTagsClick?: (task: QueueTask) => void;
}

/** Long press duration in milliseconds */
const LONG_PRESS_DURATION = 500;

export const MobileQueueTaskCard: Component<MobileQueueTaskCardProps> = (props) => {
  const [isPressed, setIsPressed] = createSignal(false);
  let longPressTimer: ReturnType<typeof setTimeout> | null = null;
  let touchStartPos = { x: 0, y: 0 };
  let hasMoved = false;

  const priorityConfig = () => PRIORITY_CONFIG[props.task.priority];
  const dueInfo = () => (props.task.dueDate ? formatDueDate(props.task.dueDate) : null);
  const taskIsStale = () => isStale(props.task);
  const ageCompact = () => formatAgeCompact(props.task.createdAt);
  const tagCount = () => props.task.tags?.length || 0;

  const clearLongPressTimer = () => {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  };

  const handleTouchStart = (e: TouchEvent) => {
    hasMoved = false;
    touchStartPos = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
    setIsPressed(true);

    longPressTimer = setTimeout(() => {
      if (!hasMoved) {
        haptics.medium();
        props.onLongPress(props.task);
      }
      longPressTimer = null;
    }, LONG_PRESS_DURATION);
  };

  const handleTouchMove = (e: TouchEvent) => {
    const moveThreshold = 10;
    const dx = Math.abs(e.touches[0].clientX - touchStartPos.x);
    const dy = Math.abs(e.touches[0].clientY - touchStartPos.y);

    if (dx > moveThreshold || dy > moveThreshold) {
      hasMoved = true;
      clearLongPressTimer();
      setIsPressed(false);
    }
  };

  const handleTouchEnd = (_e: TouchEvent) => {
    const timerWasActive = longPressTimer !== null;
    clearLongPressTimer();
    setIsPressed(false);

    // If no movement and timer was still active (quick tap), trigger tap
    if (!hasMoved && timerWasActive) {
      haptics.light();
      props.onTap(props.task);
    }
    // If no movement and timer was null, long press was already handled
  };

  const handleTouchCancel = () => {
    clearLongPressTimer();
    setIsPressed(false);
    hasMoved = false;
  };

  // Cleanup on unmount
  onCleanup(() => {
    clearLongPressTimer();
  });

  const handleTagsClick = (e: Event) => {
    e.stopPropagation();
    haptics.light();
    props.onTagsClick?.(props.task);
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      style={{
        position: 'relative',
        display: 'flex',
        'align-items': 'stretch',
        'min-height': '56px',
        background: props.selected ? `${tempoDesign.colors.primary}15` : tempoDesign.colors.card,
        'border-radius': mobileTokens.radii.lg,
        border: taskIsStale()
          ? `1px ${STALE_STYLES.borderStyle} ${priorityConfig().color}`
          : props.selected
            ? `1px solid ${tempoDesign.colors.primary}`
            : `1px solid ${tempoDesign.colors.cardBorder}`,
        overflow: 'hidden',
        opacity: taskIsStale() ? STALE_STYLES.opacity : 1,
        transform: isPressed() ? 'scale(0.98)' : 'scale(1)',
        transition: `all ${tempoDesign.transitions.fast}`,
        '-webkit-tap-highlight-color': 'transparent',
        'touch-action': 'manipulation',
        'user-select': 'none',
        '-webkit-user-select': 'none',
      }}
    >
      {/* Selection checkmark overlay */}
      <Show when={props.selected}>
        <div
          style={{
            position: 'absolute',
            top: mobileTokens.spacing.xs,
            left: mobileTokens.spacing.xs,
            width: '20px',
            height: '20px',
            'border-radius': mobileTokens.radii.sm,
            background: tempoDesign.colors.primary,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'z-index': 1,
          }}
        >
          <Check size={14} weight="bold" color={tempoDesign.colors.primaryForeground} />
        </div>
      </Show>

      {/* Priority indicator bar */}
      <div
        style={{
          width: '4px',
          'flex-shrink': 0,
          background: priorityConfig().color,
        }}
      />

      {/* Content */}
      <div
        style={{
          flex: 1,
          padding: mobileTokens.spacing.md,
          display: 'flex',
          'flex-direction': 'column',
          gap: mobileTokens.spacing.xs,
          'min-width': 0,
          'padding-left': props.selected ? '28px' : mobileTokens.spacing.md,
        }}
      >
        {/* Row 1: Title and Tags */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: mobileTokens.spacing.sm,
          }}
        >
          {/* Title */}
          <span
            style={{
              flex: 1,
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.medium,
              color: tempoDesign.colors.foreground,
              'line-height': '1.3',
              'white-space': 'nowrap',
              overflow: 'hidden',
              'text-overflow': 'ellipsis',
            }}
          >
            {props.task.title}
          </span>

          {/* Tags chip */}
          <Show when={tagCount() > 0}>
            <button
              type="button"
              onClick={handleTagsClick}
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                gap: '3px',
                padding: '2px 8px',
                'flex-shrink': 0,
                background: `${tempoDesign.colors.primary}15`,
                border: 'none',
                'border-radius': mobileTokens.radii.pill,
                'font-size': '11px',
                color: tempoDesign.colors.primary,
                cursor: 'pointer',
                '-webkit-tap-highlight-color': 'transparent',
                'touch-action': 'manipulation',
              }}
            >
              <Tag size={10} />
              {tagCount() === 1 ? props.task.tags![0] : `+${tagCount()} tags`}
            </button>
          </Show>
        </div>

        {/* Row 2: Metadata */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: mobileTokens.spacing.md,
            'flex-wrap': 'wrap',
          }}
        >
          {/* Duration */}
          <span
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '3px',
              'font-size': tempoDesign.typography.sizes.xs,
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            <Clock size={12} />
            {formatDuration(props.task.duration)}
          </span>

          {/* Age */}
          <span
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '3px',
              'font-size': tempoDesign.typography.sizes.xs,
              color: taskIsStale() ? STALE_STYLES.accentColor : tempoDesign.colors.mutedForeground,
              'font-weight': taskIsStale() ? '500' : '400',
            }}
          >
            <Hourglass size={11} weight={taskIsStale() ? 'fill' : 'regular'} />
            {ageCompact()}
          </span>

          {/* Due date */}
          <Show when={dueInfo()}>
            <span
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '3px',
                'font-size': tempoDesign.typography.sizes.xs,
                color: dueInfo()!.isOverdue
                  ? tempoDesign.colors.destructive
                  : dueInfo()!.isDueSoon
                    ? tempoDesign.colors.amber[600]
                    : tempoDesign.colors.mutedForeground,
                'font-weight': dueInfo()!.isOverdue || dueInfo()!.isDueSoon ? '500' : '400',
              }}
            >
              <CalendarBlank size={11} />
              {dueInfo()!.text}
            </span>
          </Show>

          {/* Priority badge */}
          <span
            style={{
              padding: '2px 6px',
              'border-radius': mobileTokens.radii.xs,
              background: priorityConfig().bg,
              'font-size': '10px',
              'font-weight': '500',
              color: priorityConfig().color,
              'text-transform': 'uppercase',
              'letter-spacing': '0.025em',
            }}
          >
            {priorityConfig().label}
          </span>
        </div>
      </div>
    </div>
  );
};

export default MobileQueueTaskCard;
