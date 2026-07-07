/**
 * Event Type Badge & Utilities
 *
 * Provides standardized visual distinction between one-off and recurring events.
 * Use these utilities throughout the app for consistent event type representation.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, JSX } from 'solid-js';
import { ArrowsClockwise, CalendarBlank, CalendarCheck } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import type {
  LedgerEntry,
  Recurrence,
  RecurrenceFrequency,
} from '@shared/core';

// =============================================================================
// TYPES
// =============================================================================

export type EventType = 'one-off' | 'recurring';

export interface EventTypeInfo {
  type: EventType;
  isRecurring: boolean;
  isOneOff: boolean;
  frequency: RecurrenceFrequency | null;
  /** Human-readable label: "One-time event" or "Recurring daily" etc */
  label: string;
  /** Short label for badges: "One-time" or "Daily" etc */
  shortLabel: string;
  /** Icon component to use */
  Icon: typeof CalendarBlank;
  /** Suggested color for the event type */
  color: string;
  /** Background color with transparency */
  bgColor: string;
}

// =============================================================================
// FREQUENCY LABELS
// =============================================================================

const FREQUENCY_LABELS: Record<RecurrenceFrequency, { full: string; short: string }> = {
  daily: { full: 'Recurring daily', short: 'Daily' },
  weekly: { full: 'Recurring weekly', short: 'Weekly' },
  biweekly: { full: 'Recurring bi-weekly', short: 'Bi-weekly' },
  monthly: { full: 'Recurring monthly', short: 'Monthly' },
  quarterly: { full: 'Recurring quarterly', short: 'Quarterly' },
  custom: { full: 'Custom recurrence', short: 'Custom' },
};

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Determine if an entry is a recurring event.
 * Use this as the single source of truth for recurring detection.
 */
export function isRecurringEvent(entry: LedgerEntry | null | undefined): boolean {
  if (!entry) return false;
  return entry.type === 'event' && !!entry.recurrence;
}

/**
 * Determine if an entry is a one-off (non-recurring) event.
 */
export function isOneOffEvent(entry: LedgerEntry | null | undefined): boolean {
  if (!entry) return false;
  return entry.type === 'event' && !entry.recurrence;
}

/**
 * Get comprehensive event type information for an entry.
 * Returns null if the entry is not an event.
 */
export function getEventTypeInfo(entry: LedgerEntry | null | undefined): EventTypeInfo | null {
  if (!entry || entry.type !== 'event') return null;

  const recurring = isRecurringEvent(entry);
  const frequency = entry.recurrence?.frequency || null;

  if (recurring && frequency) {
    const labels = FREQUENCY_LABELS[frequency];
    return {
      type: 'recurring',
      isRecurring: true,
      isOneOff: false,
      frequency,
      label: labels.full,
      shortLabel: labels.short,
      Icon: ArrowsClockwise,
      color: '#6B7280', // Grey for recurring
      bgColor: 'rgba(107, 114, 128, 0.15)',
    };
  }

  return {
    type: 'one-off',
    isRecurring: false,
    isOneOff: true,
    frequency: null,
    label: 'One-time event',
    shortLabel: 'One-time',
    Icon: CalendarCheck,
    color: '#EC4899', // Pink for one-off (same as event type color)
    bgColor: 'rgba(236, 72, 153, 0.15)',
  };
}

/**
 * Get a human-readable recurrence description.
 * Returns empty string if not a recurring event.
 */
export function getRecurrenceDescription(recurrence: Recurrence | undefined): string {
  if (!recurrence) return '';

  const labels = FREQUENCY_LABELS[recurrence.frequency];
  let description = labels.full;

  // Add time if specified
  if (recurrence.time) {
    const [hours, minutes] = recurrence.time.split(':').map(Number);
    const date = new Date();
    date.setHours(hours, minutes);
    const timeStr = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    description += ` at ${timeStr}`;
  }

  // Add days of week for weekly/biweekly
  if (
    recurrence.daysOfWeek &&
    recurrence.daysOfWeek.length > 0 &&
    ['weekly', 'biweekly'].includes(recurrence.frequency)
  ) {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayNames = recurrence.daysOfWeek.map((d) => days[d]);
    const dayStr =
      dayNames.length === 1
        ? `${dayNames[0]}s`
        : dayNames.length === 7
          ? 'every day'
          : dayNames.slice(0, -1).join(', ') + ' and ' + dayNames[dayNames.length - 1];
    description = description.replace('weekly', `weekly on ${dayStr}`);
  }

  // Add day of month for monthly
  if (recurrence.dayOfMonth !== undefined && recurrence.frequency === 'monthly') {
    const suffix = getOrdinalSuffix(recurrence.dayOfMonth);
    description = description.replace(
      'monthly',
      `monthly on the ${recurrence.dayOfMonth}${suffix}`
    );
  }

  return description;
}

function getOrdinalSuffix(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
}

// =============================================================================
// BADGE COMPONENT
// =============================================================================

export interface EventTypeBadgeProps {
  /** The ledger entry to display badge for */
  entry: LedgerEntry;
  /** Size variant */
  size?: 'sm' | 'md' | 'lg';
  /** Show the full label or just icon */
  showLabel?: boolean;
  /** Custom style overrides */
  style?: JSX.CSSProperties;
  /** Additional class name */
  class?: string;
}

const SIZE_CONFIG = {
  sm: {
    iconSize: 10,
    fontSize: tempoDesign.typography.sizes.xs,
    padding: `2px 6px`,
    gap: '3px',
    borderRadius: tempoDesign.radius.sm,
  },
  md: {
    iconSize: 12,
    fontSize: tempoDesign.typography.sizes.xs,
    padding: `3px 8px`,
    gap: '4px',
    borderRadius: tempoDesign.radius.md,
  },
  lg: {
    iconSize: 14,
    fontSize: tempoDesign.typography.sizes.sm,
    padding: `4px 10px`,
    gap: '5px',
    borderRadius: tempoDesign.radius.md,
  },
};

/**
 * Badge component that displays event type (one-off vs recurring).
 * Automatically determines the correct visual based on entry data.
 *
 * @example
 * // Just icon
 * <EventTypeBadge entry={event} size="sm" />
 *
 * // With label
 * <EventTypeBadge entry={event} size="md" showLabel />
 */
export const EventTypeBadge: Component<EventTypeBadgeProps> = (props) => {
  const info = () => getEventTypeInfo(props.entry);
  const config = () => SIZE_CONFIG[props.size || 'md'];

  return (
    <Show when={info()}>
      {(eventInfo) => {
        const Icon = eventInfo().Icon;
        return (
          <span
            class={props.class}
            style={{
              display: 'inline-flex',
              'align-items': 'center',
              gap: config().gap,
              padding: config().padding,
              background: eventInfo().bgColor,
              color: eventInfo().color,
              'font-size': config().fontSize,
              'font-weight': tempoDesign.typography.weights.medium,
              'border-radius': config().borderRadius,
              'white-space': 'nowrap',
              'line-height': '1',
              border: `1px solid ${eventInfo().color}30`,
              ...props.style,
            }}
            title={eventInfo().label}
          >
            <Icon size={config().iconSize} weight="bold" />
            <Show when={props.showLabel}>
              <span>{eventInfo().shortLabel}</span>
            </Show>
          </span>
        );
      }}
    </Show>
  );
};

// =============================================================================
// CONDITIONAL RENDER HELPERS
// =============================================================================

export interface EventTypeConditionalProps {
  /** The ledger entry to check */
  entry: LedgerEntry | null | undefined;
  /** Content to render for recurring events */
  recurring?: JSX.Element;
  /** Content to render for one-off events */
  oneOff?: JSX.Element;
  /** Content to render for non-event entries */
  fallback?: JSX.Element;
}

/**
 * Conditional rendering component based on event type.
 * Renders different content for recurring vs one-off events.
 *
 * @example
 * <EventTypeConditional
 *   entry={entry}
 *   recurring={<span>This is a recurring event</span>}
 *   oneOff={<span>This is a one-time event</span>}
 *   fallback={<span>Not an event</span>}
 * />
 */
export const EventTypeConditional: Component<EventTypeConditionalProps> = (props) => {
  return (
    <>
      <Show when={props.entry?.type !== 'event'}>{props.fallback}</Show>
      <Show when={isRecurringEvent(props.entry)}>{props.recurring}</Show>
      <Show when={isOneOffEvent(props.entry)}>{props.oneOff}</Show>
    </>
  );
};

// =============================================================================
// INLINE TEXT HELPERS
// =============================================================================

/**
 * Get the appropriate "event" noun based on type.
 * Returns "event" for one-off, "recurring event" or specific frequency for recurring.
 */
export function getEventNoun(entry: LedgerEntry | null | undefined, useShort = false): string {
  if (!entry || entry.type !== 'event') return 'entry';

  const info = getEventTypeInfo(entry);
  if (!info) return 'event';

  if (info.isRecurring) {
    return useShort ? `${info.shortLabel.toLowerCase()} event` : 'recurring event';
  }
  return useShort ? 'event' : 'one-time event';
}

/**
 * Get action text appropriate for the event type.
 * E.g., "Schedule" for one-off, "Set recurrence" for recurring.
 */
export function getEventActionText(
  entry: LedgerEntry | null | undefined,
  action: 'schedule' | 'edit' | 'view' | 'delete'
): string {
  const info = getEventTypeInfo(entry);
  if (!info) return `${action.charAt(0).toUpperCase() + action.slice(1)} event`;

  const actionMap = {
    schedule: info.isRecurring ? 'Edit recurrence' : 'Reschedule',
    edit: info.isRecurring ? 'Edit recurring event' : 'Edit event',
    view: info.isRecurring ? 'View recurrence' : 'View event',
    delete: info.isRecurring ? 'Delete recurring event' : 'Delete event',
  };

  return actionMap[action];
}

export default EventTypeBadge;
