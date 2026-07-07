/**
 * Ledger Timeline
 *
 * Enhanced vertical timeline component displaying activity history for a ledger entry.
 * Features improved visual weight, better information density, date grouping with
 * relative dates, visual connectors, and full accessibility support.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show, Switch, Match, createMemo, createSignal } from 'solid-js';
import {
  Plus,
  PencilSimple,
  ArrowsClockwise,
  CheckCircle,
  ChatCircle,
  Link as LinkIcon,
  LinkBreak,
  ListBullets,
  CheckSquare,
  Clock,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { RichText } from '../../shared';
import { type TimelineEvent, TIMELINE_EVENT_CONFIG } from '@shared/core';

export interface LedgerTimelineProps {
  events: TimelineEvent[];
  isLoading?: boolean;
  onCheckInClick?: (checkInId: string) => void;
  onEntryClick?: (entryId: string) => void;
}

interface GroupedEvents {
  date: string;
  label: string;
  isToday: boolean;
  events: TimelineEvent[];
}

/**
 * Format time from ISO string to readable format (e.g., "2:30 PM")
 */
const formatTime = (isoString: string): string => {
  return new Date(isoString).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
};

/**
 * Generate aria-label describing the event action
 */
const getEventAriaLabel = (event: TimelineEvent, config: { label: string }): string => {
  const time = formatTime(event.createdAt);
  const summary = event.data.summary || config.label;
  return `${summary} at ${time}`;
};

/**
 * Date separator component with dot connector and label
 */
const DateSeparator: Component<{ label: string; isToday: boolean }> = (props) => {
  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: tempoDesign.spacing.md,
        'margin-bottom': tempoDesign.spacing.md,
        position: 'relative',
      }}
    >
      {/* Date dot */}
      <div
        style={{
          width: '16px',
          height: '16px',
          'border-radius': '50%',
          background: props.isToday
            ? tempoDesign.colors.primary
            : tempoDesign.colors.mutedForeground,
          border: `3px solid ${tempoDesign.colors.card}`,
          'flex-shrink': 0,
          'z-index': 2,
          'box-shadow': `0 0 0 2px ${tempoDesign.colors.background}`,
        }}
      />

      {/* Date label */}
      <span
        style={{
          'font-size': tempoDesign.typography.sizes.sm,
          'font-weight': props.isToday
            ? tempoDesign.typography.weights.semibold
            : tempoDesign.typography.weights.medium,
          color: props.isToday ? tempoDesign.colors.foreground : tempoDesign.colors.mutedForeground,
          'letter-spacing': props.isToday ? '0.01em' : undefined,
        }}
      >
        {props.label}
      </span>

      {/* Horizontal line after label */}
      <div
        style={{
          flex: 1,
          height: '1px',
          background: tempoDesign.colors.cardBorder,
          'margin-left': tempoDesign.spacing.xs,
        }}
      />
    </div>
  );
};

/**
 * Helper to determine if an event is clickable
 */
const isEventClickable = (event: TimelineEvent): boolean => {
  if (event.type === 'check_in' && event.data.checkInId) return true;
  if (event.data.linkedEntryId) return true;
  return false;
};

/**
 * Individual timeline event card with enhanced visual design
 */
const TimelineEventCard: Component<{
  event: TimelineEvent;
  isLast: boolean;
  onCheckInClick?: (checkInId: string) => void;
  onEntryClick?: (entryId: string) => void;
}> = (props) => {
  const [isHovered, setIsHovered] = createSignal(false);
  const [isFocused, setIsFocused] = createSignal(false);

  const config = () => TIMELINE_EVENT_CONFIG[props.event.type];
  const ariaLabel = () => getEventAriaLabel(props.event, config());
  const clickable = () => isEventClickable(props.event);

  const handleClick = () => {
    if (props.event.type === 'check_in' && props.event.data.checkInId && props.onCheckInClick) {
      props.onCheckInClick(props.event.data.checkInId);
    } else if (props.event.data.linkedEntryId && props.onEntryClick) {
      props.onEntryClick(props.event.data.linkedEntryId);
    }
  };

  return (
    <div
      role="article"
      aria-label={ariaLabel()}
      tabIndex={0}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      onClick={() => (clickable() ? handleClick() : undefined)}
      onKeyDown={(e) => {
        if (clickable() && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          handleClick();
        }
      }}
      style={{
        position: 'relative',
        display: 'flex',
        gap: tempoDesign.spacing.md,
        padding: tempoDesign.spacing.md,
        'padding-left': tempoDesign.spacing.lg,
        background: isHovered() || isFocused() ? tempoDesign.colors.secondary : 'transparent',
        'border-radius': tempoDesign.radius.md,
        cursor: clickable() ? 'pointer' : 'default',
        transition: `background ${tempoDesign.transitions.fast}`,
        outline: 'none',
        'box-shadow': isFocused() ? `0 0 0 2px ${tempoDesign.colors.ring}` : 'none',
        'margin-left': tempoDesign.spacing.sm,
      }}
    >
      {/* Connector dot on left side */}
      <div
        style={{
          position: 'absolute',
          left: '-4px',
          top: '50%',
          transform: 'translateY(-50%)',
          width: '8px',
          height: '8px',
          'border-radius': '50%',
          background: config().color,
          'z-index': 2,
          'box-shadow': `0 0 0 2px ${tempoDesign.colors.background}`,
        }}
      />

      {/* Vertical line connecting to next event */}
      <Show when={!props.isLast}>
        <div
          style={{
            position: 'absolute',
            left: '-1px',
            top: 'calc(50% + 8px)',
            bottom: '-8px',
            width: '2px',
            background: tempoDesign.colors.cardBorder,
            'z-index': 1,
          }}
        />
      </Show>

      {/* Icon container - 40px with colored background */}
      <div
        style={{
          width: '40px',
          height: '40px',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          background: `${config().color}20`,
          'border-radius': tempoDesign.radius.md,
          'flex-shrink': 0,
        }}
      >
        <Switch>
          <Match when={props.event.type === 'created'}>
            <Plus size={20} color={config().color} weight="bold" />
          </Match>
          <Match when={props.event.type === 'updated'}>
            <PencilSimple size={20} color={config().color} weight="bold" />
          </Match>
          <Match when={props.event.type === 'status_change'}>
            <ArrowsClockwise size={20} color={config().color} weight="bold" />
          </Match>
          <Match when={props.event.type === 'check_in'}>
            <CheckCircle size={20} color={config().color} weight="bold" />
          </Match>
          <Match
            when={props.event.type === 'comment_added' || props.event.type === 'comment_reply'}
          >
            <ChatCircle size={20} color={config().color} weight="bold" />
          </Match>
          <Match when={props.event.type === 'link_added'}>
            <LinkIcon size={20} color={config().color} weight="bold" />
          </Match>
          <Match when={props.event.type === 'link_removed'}>
            <LinkBreak size={20} color={config().color} weight="bold" />
          </Match>
          <Match when={props.event.type === 'task_linked'}>
            <ListBullets size={20} color={config().color} weight="bold" />
          </Match>
          <Match when={props.event.type === 'task_completed'}>
            <CheckSquare size={20} color={config().color} weight="bold" />
          </Match>
        </Switch>
      </div>

      {/* Content - two-line layout */}
      <div
        style={{
          flex: 1,
          'min-width': 0,
          display: 'flex',
          'flex-direction': 'column',
          'justify-content': 'center',
          gap: '2px',
        }}
      >
        {/* Line 1: Summary */}
        <p
          style={{
            margin: 0,
            'font-size': tempoDesign.typography.sizes.base,
            'font-weight': tempoDesign.typography.weights.medium,
            color: tempoDesign.colors.foreground,
            'line-height': tempoDesign.typography.lineHeights.normal,
            overflow: 'hidden',
            'text-overflow': 'ellipsis',
            'white-space': 'nowrap',
          }}
        >
          <Show when={props.event.data.summary} fallback={<>{config().label}</>}>
            <RichText content={props.event.data.summary!} onMentionClick={props.onEntryClick} />
          </Show>
        </p>

        {/* Line 2: Time + event type label */}
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.xs,
            color: tempoDesign.colors.mutedForeground,
            'line-height': tempoDesign.typography.lineHeights.normal,
          }}
        >
          {formatTime(props.event.createdAt)} · {config().label}
        </span>
      </div>
    </div>
  );
};

/**
 * Empty state component
 */
const EmptyState: Component = () => {
  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        'align-items': 'center',
        'justify-content': 'center',
        padding: tempoDesign.spacing['3xl'],
        gap: tempoDesign.spacing.md,
      }}
    >
      <Clock size={32} color={tempoDesign.colors.mutedForeground} weight="duotone" />
      <p
        style={{
          margin: 0,
          'font-size': tempoDesign.typography.sizes.sm,
          color: tempoDesign.colors.mutedForeground,
          'text-align': 'center',
        }}
      >
        No activity yet
      </p>
    </div>
  );
};

/**
 * Loading state component
 */
const LoadingState: Component = () => {
  return (
    <div
      style={{
        padding: tempoDesign.spacing.xl,
        'text-align': 'center',
        color: tempoDesign.colors.mutedForeground,
        'font-size': tempoDesign.typography.sizes.sm,
      }}
      aria-busy="true"
      aria-live="polite"
    >
      Loading activity...
    </div>
  );
};

/**
 * Main LedgerTimeline component
 */
export const LedgerTimeline: Component<LedgerTimelineProps> = (props) => {
  // Get today's date string for comparisons
  const today = () => new Date().toISOString().split('T')[0];
  const yesterday = () => new Date(Date.now() - 86400000).toISOString().split('T')[0];

  // Group events by date with relative date labels
  const groupedEvents = createMemo((): GroupedEvents[] => {
    const groups = new Map<string, TimelineEvent[]>();

    for (const event of props.events) {
      const date = event.createdAt.split('T')[0];
      if (!groups.has(date)) {
        groups.set(date, []);
      }
      groups.get(date)!.push(event);
    }

    const todayStr = today();
    const yesterdayStr = yesterday();

    return Array.from(groups.entries())
      .sort(([a], [b]) => b.localeCompare(a)) // Sort descending (newest first)
      .map(([date, events]) => ({
        date,
        isToday: date === todayStr,
        label:
          date === todayStr
            ? 'Today'
            : date === yesterdayStr
              ? 'Yesterday'
              : new Date(date).toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year:
                    new Date(date).getFullYear() !== new Date().getFullYear()
                      ? 'numeric'
                      : undefined,
                }),
        events: events.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
      }));
  });

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
      }}
    >
      {/* Loading State */}
      <Show when={props.isLoading}>
        <LoadingState />
      </Show>

      {/* Empty State */}
      <Show when={!props.isLoading && props.events.length === 0}>
        <EmptyState />
      </Show>

      {/* Timeline */}
      <Show when={!props.isLoading && props.events.length > 0}>
        <div
          role="list"
          aria-label="Activity timeline"
          style={{
            position: 'relative',
            'padding-left': tempoDesign.spacing.lg,
          }}
        >
          {/* Main vertical line */}
          <div
            style={{
              position: 'absolute',
              left: '7px',
              top: '20px',
              bottom: '20px',
              width: '2px',
              background: tempoDesign.colors.cardBorder,
              'border-radius': '1px',
              'z-index': 0,
            }}
          />

          <For each={groupedEvents()}>
            {(group, groupIndex) => (
              <div
                role="listitem"
                aria-label={`Events from ${group.label}`}
                style={{
                  'margin-bottom':
                    groupIndex() < groupedEvents().length - 1 ? tempoDesign.spacing.xl : '0',
                }}
              >
                {/* Date Separator */}
                <DateSeparator label={group.label} isToday={group.isToday} />

                {/* Events for this date */}
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    gap: tempoDesign.spacing.xs,
                    'padding-left': tempoDesign.spacing.sm,
                  }}
                >
                  <For each={group.events}>
                    {(event, eventIndex) => (
                      <TimelineEventCard
                        event={event}
                        isLast={
                          groupIndex() === groupedEvents().length - 1 &&
                          eventIndex() === group.events.length - 1
                        }
                        onCheckInClick={props.onCheckInClick}
                        onEntryClick={props.onEntryClick}
                      />
                    )}
                  </For>
                </div>
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
};
