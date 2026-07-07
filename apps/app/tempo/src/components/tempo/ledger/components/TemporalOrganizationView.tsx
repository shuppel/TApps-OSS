/**
 * Temporal Organization View
 *
 * A horizon/swimlane visualization for ledger entries organized by time.
 * Shows entries in temporal buckets: Overdue, Today, Tomorrow, This Week, Later, No Date.
 * Each entry is placed based on its temporal anchor (nextCheckIn, eventMeta.startDate, etc.)
 *
 * This is NOT a calendar - it's a spatial representation of time that helps users
 * see the "shape" of their commitments across the temporal landscape.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  For,
  Show,
  Switch,
  Match,
  createSignal,
  createMemo,
  createEffect,
  onMount,
} from 'solid-js';
import {
  User,
  Buildings,
  CalendarBlank,
  MapPin,
  Cube,
  Clock,
  Warning,
  CaretRight,
  Sun,
  Moon,
  Hourglass,
  CheckCircle,
} from 'phosphor-solid';
import { useNavigate } from '@tanstack/solid-router';
import { tempoDesign } from '../../theme/tempo-design';
import { LedgerService } from '../services/ledger.service';
import { EventTypeBadge } from '../../shared';
import { type LedgerEntry } from '@shared/core';
import { logger } from '@shared/auth';
import { parseLocalDateTime, formatLocalTime, startOfLocalDay } from '../../lib/date-utils';
import { Grid } from '@shared/ui';

const log = logger.create('TemporalOrganizationView');

// Entry type colors (same as LedgerEntryCard)
const ENTRY_TYPE_COLORS = {
  person: { bg: 'rgba(59, 130, 246, 0.15)', border: '#3B82F6', icon: '#3B82F6' },
  organization: { bg: 'rgba(139, 92, 246, 0.15)', border: '#8B5CF6', icon: '#8B5CF6' },
  event: { bg: 'rgba(236, 72, 153, 0.15)', border: '#EC4899', icon: '#EC4899' },
  place: { bg: 'rgba(16, 185, 129, 0.15)', border: '#10B981', icon: '#10B981' },
  thing: { bg: 'rgba(245, 158, 11, 0.15)', border: '#F59E0B', icon: '#F59E0B' },
} as const;

// Temporal bucket configuration - enhanced with gradients and better visual hierarchy
interface TemporalBucket {
  id: string;
  label: string;
  sublabel?: string;
  color: string;
  bgColor: string;
  gradientFrom: string;
  gradientTo: string;
  icon: typeof Warning;
  priority: number; // Lower = more urgent
}

const TEMPORAL_BUCKETS: TemporalBucket[] = [
  {
    id: 'overdue',
    label: 'Overdue',
    sublabel: 'Needs attention',
    color: '#EF4444',
    bgColor: 'rgba(239, 68, 68, 0.08)',
    gradientFrom: 'rgba(239, 68, 68, 0.15)',
    gradientTo: 'rgba(239, 68, 68, 0.02)',
    icon: Warning,
    priority: 0,
  },
  {
    id: 'today',
    label: 'Today',
    sublabel: 'Focus now',
    color: '#10B981',
    bgColor: 'rgba(16, 185, 129, 0.08)',
    gradientFrom: 'rgba(16, 185, 129, 0.15)',
    gradientTo: 'rgba(16, 185, 129, 0.02)',
    icon: Sun,
    priority: 1,
  },
  {
    id: 'tomorrow',
    label: 'Tomorrow',
    sublabel: 'Coming up',
    color: '#3B82F6',
    bgColor: 'rgba(59, 130, 246, 0.08)',
    gradientFrom: 'rgba(59, 130, 246, 0.12)',
    gradientTo: 'rgba(59, 130, 246, 0.02)',
    icon: Moon,
    priority: 2,
  },
  {
    id: 'this-week',
    label: 'This Week',
    sublabel: 'Plan ahead',
    color: '#8B5CF6',
    bgColor: 'rgba(139, 92, 246, 0.08)',
    gradientFrom: 'rgba(139, 92, 246, 0.10)',
    gradientTo: 'rgba(139, 92, 246, 0.02)',
    icon: CalendarBlank,
    priority: 3,
  },
  {
    id: 'later',
    label: 'Later',
    sublabel: 'On the horizon',
    color: '#6B7280',
    bgColor: 'rgba(107, 114, 128, 0.06)',
    gradientFrom: 'rgba(107, 114, 128, 0.08)',
    gradientTo: 'rgba(107, 114, 128, 0.01)',
    icon: Hourglass,
    priority: 4,
  },
  {
    id: 'no-date',
    label: 'Anytime',
    sublabel: 'No deadline',
    color: '#52525B',
    bgColor: 'rgba(82, 82, 91, 0.04)',
    gradientFrom: 'rgba(82, 82, 91, 0.06)',
    gradientTo: 'transparent',
    icon: Cube,
    priority: 5,
  },
];

export interface TemporalOrganizationViewProps {
  refreshTrigger?: number;
  onEntryClick?: (entryId: string) => void;
  /** Pre-filtered entries from parent. If provided, component won't load its own data */
  entries?: LedgerEntry[];
  /** Whether entries are being loaded by parent */
  isLoading?: boolean;
}

interface TemporalEntry extends LedgerEntry {
  temporalAnchor: Date | null;
  temporalSource: 'nextCheckIn' | 'eventStart' | 'lastCheckIn' | 'none';
  bucketId: string;
}

/**
 * Get the occurrence time for a recurring event on a specific date.
 * Uses eventMeta.startDate time or recurrence.time, defaulting to 9:00 AM.
 */
function getOccurrenceTimeForDate(entry: LedgerEntry, date: Date): Date {
  const result = startOfLocalDay(date);

  // Prefer eventMeta.startDate as the canonical time source
  if (entry.eventMeta?.startDate) {
    const startDate = parseLocalDateTime(entry.eventMeta.startDate);
    result.setHours(startDate.getHours(), startDate.getMinutes(), 0, 0);
  }
  // Fall back to recurrence time if set
  else if (entry.recurrence?.time) {
    const [hours, minutes] = entry.recurrence.time.split(':').map(Number);
    result.setHours(hours || 9, minutes || 0, 0, 0);
  }
  // Default to 9:00 AM
  else {
    result.setHours(9, 0, 0, 0);
  }

  return result;
}

/**
 * Check if a recurring event occurs on a specific date.
 */
function occursOnDate(entry: LedgerEntry, date: Date): boolean {
  if (!entry.recurrence) return false;

  const dayOfWeek = date.getDay();
  const dayOfMonth = date.getDate();
  const recurrence = entry.recurrence;

  switch (recurrence.frequency) {
    case 'daily':
      return true;

    case 'weekly':
      return recurrence.daysOfWeek?.includes(dayOfWeek) ?? false;

    case 'biweekly': {
      if (!recurrence.daysOfWeek?.includes(dayOfWeek)) return false;
      const startDate = entry.eventMeta?.startDate
        ? parseLocalDateTime(entry.eventMeta.startDate)
        : new Date();
      const weeksDiff = Math.floor(
        (date.getTime() - startOfLocalDay(startDate).getTime()) / (7 * 24 * 60 * 60 * 1000)
      );
      return weeksDiff % 2 === 0;
    }

    case 'monthly':
      return recurrence.dayOfMonth === dayOfMonth;

    case 'quarterly': {
      if (recurrence.dayOfMonth !== dayOfMonth) return false;
      const month = date.getMonth();
      return month % 3 === 0;
    }

    case 'custom':
      if (recurrence.daysOfWeek !== undefined) {
        return recurrence.daysOfWeek.includes(dayOfWeek);
      }
      return false;

    default:
      return false;
  }
}

/**
 * Get the temporal anchor date for an entry.
 *
 * For recurring events:
 * - If event occurs TODAY, return today's occurrence time
 * - Otherwise, find the next future occurrence
 *
 * For non-recurring events, uses the event start date.
 * For other entry types, uses nextCheckIn or lastCheckIn.
 */
function getTemporalAnchor(entry: LedgerEntry): {
  date: Date | null;
  source: TemporalEntry['temporalSource'];
} {
  // For recurring events, check today first, then future dates
  if (entry.type === 'event' && entry.recurrence) {
    const today = startOfLocalDay(new Date());

    // Check if event occurs today - show it in "Today" bucket regardless of time
    if (occursOnDate(entry, today)) {
      return { date: getOccurrenceTimeForDate(entry, today), source: 'eventStart' };
    }

    // Find next future occurrence (up to 365 days out)
    for (let i = 1; i <= 365; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(checkDate.getDate() + i);

      if (occursOnDate(entry, checkDate)) {
        return { date: getOccurrenceTimeForDate(entry, checkDate), source: 'eventStart' };
      }
    }

    // No future occurrence found, fall through
  }

  if (entry.nextCheckIn) {
    const date = parseLocalDateTime(entry.nextCheckIn);
    if (!isNaN(date.getTime())) {
      return { date, source: 'nextCheckIn' };
    }
  }

  // For non-recurring events, use the event start date
  if (entry.type === 'event' && entry.eventMeta?.startDate) {
    const date = parseLocalDateTime(entry.eventMeta.startDate);
    if (!isNaN(date.getTime())) {
      return { date, source: 'eventStart' };
    }
  }

  if (entry.lastCheckIn) {
    const date = parseLocalDateTime(entry.lastCheckIn);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    if (!isNaN(date.getTime()) && date >= thirtyDaysAgo) {
      return { date, source: 'lastCheckIn' };
    }
  }

  return { date: null, source: 'none' };
}

/**
 * Determine which bucket an entry belongs to
 */
function getBucketId(anchorDate: Date | null): string {
  if (!anchorDate) return 'no-date';

  const now = new Date();
  const today = startOfLocalDay(now);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextWeek = new Date(today);
  nextWeek.setDate(nextWeek.getDate() + 7);

  const anchorDay = startOfLocalDay(anchorDate);

  if (anchorDay < today) return 'overdue';
  if (anchorDay.getTime() === today.getTime()) return 'today';
  if (anchorDay.getTime() === tomorrow.getTime()) return 'tomorrow';
  if (anchorDay < nextWeek) return 'this-week';
  return 'later';
}

/**
 * Format the temporal anchor for display
 */
function formatTemporalAnchor(entry: TemporalEntry): string {
  if (!entry.temporalAnchor) return '';

  const date = entry.temporalAnchor;
  const now = new Date();
  const today = startOfLocalDay(now);
  const anchorDay = startOfLocalDay(date);
  const diffDays = Math.round((anchorDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  let timeStr = '';
  if (entry.type === 'event' && entry.eventMeta?.startDate) {
    const originalDate = parseLocalDateTime(entry.eventMeta.startDate);
    timeStr = formatLocalTime(originalDate);
  }

  if (diffDays < -1) return `${Math.abs(diffDays)}d overdue${timeStr ? ` - ${timeStr}` : ''}`;
  if (diffDays === -1) return `Yesterday${timeStr ? ` - ${timeStr}` : ''}`;
  if (diffDays === 0) return timeStr || 'Today';
  if (diffDays === 1) return timeStr || 'Tomorrow';
  if (diffDays < 7) {
    const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
    return timeStr ? `${dayName} ${timeStr}` : dayName;
  }

  return (
    date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) +
    (timeStr ? ` ${timeStr}` : '')
  );
}

/**
 * Focus ring style for keyboard navigation
 */
const FOCUS_RING_STYLE = `0 0 0 2px ${tempoDesign.colors.background}, 0 0 0 4px ${tempoDesign.colors.primary}`;

/**
 * Compact entry card for the temporal view
 */
const TemporalEntryCard: Component<{
  entry: TemporalEntry;
  onClick: () => void;
  isUrgent?: boolean;
  tabIndex?: number;
}> = (props) => {
  const typeColors = () => ENTRY_TYPE_COLORS[props.entry.type];

  const EntryIcon = () => {
    const iconProps = { size: 16, color: typeColors().icon, weight: 'duotone' as const };
    return (
      <Switch fallback={<Cube {...iconProps} />}>
        <Match when={props.entry.type === 'person'}>
          <User {...iconProps} />
        </Match>
        <Match when={props.entry.type === 'organization'}>
          <Buildings {...iconProps} />
        </Match>
        <Match when={props.entry.type === 'event'}>
          <CalendarBlank {...iconProps} />
        </Match>
        <Match when={props.entry.type === 'place'}>
          <MapPin {...iconProps} />
        </Match>
        <Match when={props.entry.type === 'thing'}>
          <Cube {...iconProps} />
        </Match>
      </Switch>
    );
  };

  const timeDisplay = () => formatTemporalAnchor(props.entry);

  // Handle keyboard activation
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      props.onClick();
    }
  };

  return (
    <button
      onClick={() => props.onClick()}
      onKeyDown={handleKeyDown}
      tabIndex={props.tabIndex ?? 0}
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: tempoDesign.spacing.md,
        padding: tempoDesign.spacing.md,
        background: `linear-gradient(135deg, ${typeColors().bg} 0%, ${tempoDesign.colors.card} 100%)`,
        border: `1px solid ${tempoDesign.colors.cardBorder}`,
        'border-left': `4px solid ${typeColors().border}`,
        'border-radius': tempoDesign.radius.lg,
        cursor: 'pointer',
        transition: `all ${tempoDesign.transitions.normal}`,
        width: '100%',
        'text-align': 'left',
        'min-height': '56px',
        position: 'relative',
        overflow: 'hidden',
        outline: 'none',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateX(4px) scale(1.01)';
        e.currentTarget.style.boxShadow = `0 4px 12px ${typeColors().border}30`;
        e.currentTarget.style.borderColor = typeColors().border;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateX(0) scale(1)';
        e.currentTarget.style.boxShadow = 'none';
        e.currentTarget.style.borderColor = tempoDesign.colors.cardBorder;
      }}
      onFocus={(e) => {
        e.currentTarget.style.boxShadow = FOCUS_RING_STYLE;
      }}
      onBlur={(e) => {
        e.currentTarget.style.boxShadow = 'none';
      }}
      aria-label={`${props.entry.name}${timeDisplay() ? `, ${timeDisplay()}` : ''}`}
    >
      {/* Type Icon with background */}
      <div
        style={{
          width: '36px',
          height: '36px',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          background: typeColors().bg,
          'border-radius': tempoDesign.radius.md,
          'flex-shrink': 0,
          border: `1px solid ${typeColors().border}40`,
        }}
      >
        <EntryIcon />
      </div>

      {/* Content */}
      <div
        style={{ flex: 1, 'min-width': 0, display: 'flex', 'flex-direction': 'column', gap: '2px' }}
      >
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '6px',
          }}
        >
          <span
            style={{
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.foreground,
              overflow: 'hidden',
              'text-overflow': 'ellipsis',
              'white-space': 'nowrap',
              'line-height': '1.3',
            }}
          >
            {props.entry.name}
          </span>
          {/* Event type badge - shows recurring indicator for events */}
          <Show when={props.entry.type === 'event'}>
            <EventTypeBadge entry={props.entry} size="sm" />
          </Show>
        </div>
        <Show when={timeDisplay()}>
          <div
            style={{
              'font-size': tempoDesign.typography.sizes.xs,
              color: props.isUrgent ? '#EF4444' : tempoDesign.colors.mutedForeground,
              'font-weight': props.isUrgent ? tempoDesign.typography.weights.medium : 'normal',
              display: 'flex',
              'align-items': 'center',
              gap: '4px',
            }}
          >
            <Clock size={10} />
            {timeDisplay()}
          </div>
        </Show>
      </div>

      {/* Arrow indicator */}
      <CaretRight
        size={16}
        color={tempoDesign.colors.mutedForeground}
        style={{ 'flex-shrink': 0, opacity: 0.5 }}
      />
    </button>
  );
};

/**
 * Enhanced bucket/swimlane component with gradient backgrounds and smooth animations
 */
const TemporalBucketLane: Component<{
  bucket: TemporalBucket;
  entries: TemporalEntry[];
  onEntryClick: (entryId: string) => void;
  defaultExpanded?: boolean;
}> = (props) => {
  const [isExpanded, setIsExpanded] = createSignal(props.defaultExpanded ?? true);
  const [isAnimating, setIsAnimating] = createSignal(false);
  const [contentHeight, setContentHeight] = createSignal(0);
  let contentRef: HTMLDivElement | undefined;

  const isEmpty = () => props.entries.length === 0;
  const isUrgent = () => props.bucket.id === 'overdue';

  // Measure content height for smooth animations
  createEffect(() => {
    // Re-measure when entries change
    const _ = props.entries.length;
    if (contentRef) {
      setContentHeight(contentRef.scrollHeight);
    }
  });

  // Update height after mount
  onMount(() => {
    if (contentRef) {
      setContentHeight(contentRef.scrollHeight);
    }
  });

  const toggleExpanded = () => {
    setIsAnimating(true);
    setIsExpanded(!isExpanded());
    // Clear animating flag after transition completes
    setTimeout(() => setIsAnimating(false), 300);
  };

  const hasContent = () => props.entries.length > 0 || (isEmpty() && isUrgent());

  return (
    <Show when={!isEmpty() || isUrgent()}>
      <div
        style={{
          background: isEmpty()
            ? 'transparent'
            : `linear-gradient(180deg, ${props.bucket.gradientFrom} 0%, ${props.bucket.gradientTo} 100%)`,
          'border-radius': tempoDesign.radius.xl,
          border: isEmpty()
            ? `1px dashed ${tempoDesign.colors.border}`
            : `1px solid ${props.bucket.color}20`,
          overflow: 'hidden',
          opacity: isEmpty() ? 0.5 : 1,
          transition: `all ${tempoDesign.transitions.normal}`,
          'margin-bottom': tempoDesign.spacing.xs,
        }}
      >
        {/* Header */}
        <button
          onClick={toggleExpanded}
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: tempoDesign.spacing.md,
            width: '100%',
            padding: `${tempoDesign.spacing.lg} ${tempoDesign.spacing.xl}`,
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            'text-align': 'left',
            outline: 'none',
            'border-radius': tempoDesign.radius.lg,
            transition: 'box-shadow 0.15s ease',
          }}
          aria-expanded={isExpanded()}
          aria-controls={`bucket-content-${props.bucket.id}`}
          aria-label={`${props.bucket.label} bucket, ${props.entries.length} entries${isExpanded() ? ', expanded' : ', collapsed'}`}
          onFocus={(e) => {
            e.currentTarget.style.boxShadow = FOCUS_RING_STYLE;
          }}
          onBlur={(e) => {
            e.currentTarget.style.boxShadow = 'none';
          }}
          onKeyDown={(e) => {
            // Handle keyboard navigation within the temporal view
            if (e.key === 'ArrowDown' && isExpanded() && props.entries.length > 0) {
              e.preventDefault();
              // Focus the first entry in the bucket
              const firstEntry = e.currentTarget.parentElement?.querySelector(
                '[role="listitem"] button, [id^="bucket-content"] button'
              ) as HTMLElement | null;
              firstEntry?.focus();
            }
          }}
        >
          {/* Expand/collapse with smooth rotation */}
          <div
            style={{
              transition: 'transform 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
              transform: isExpanded() ? 'rotate(90deg)' : 'rotate(0deg)',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
            }}
          >
            <CaretRight size={16} color={props.bucket.color} weight="bold" />
          </div>

          {/* Bucket icon with glow effect for urgent items */}
          <div
            style={{
              width: '32px',
              height: '32px',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              background: `${props.bucket.color}15`,
              'border-radius': tempoDesign.radius.md,
              'box-shadow': isUrgent() && !isEmpty() ? `0 0 12px ${props.bucket.color}40` : 'none',
              transition: 'box-shadow 0.25s ease',
            }}
          >
            <props.bucket.icon
              size={18}
              color={props.bucket.color}
              weight={isUrgent() ? 'fill' : 'duotone'}
            />
          </div>

          {/* Label and sublabel */}
          <div style={{ flex: 1 }}>
            <div
              style={{
                'font-size': tempoDesign.typography.sizes.md,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: isEmpty() ? tempoDesign.colors.mutedForeground : props.bucket.color,
                'line-height': '1.2',
              }}
            >
              {props.bucket.label}
            </div>
            <Show when={props.bucket.sublabel && !isEmpty()}>
              <div
                style={{
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                  'margin-top': '2px',
                }}
              >
                {props.bucket.sublabel}
              </div>
            </Show>
          </div>

          {/* Count badge - prominent for non-empty */}
          <div
            style={{
              padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
              background: isEmpty() ? tempoDesign.colors.secondary : props.bucket.color,
              'border-radius': tempoDesign.radius.full,
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.bold,
              color: isEmpty() ? tempoDesign.colors.mutedForeground : '#FFFFFF',
              'min-width': '32px',
              'text-align': 'center',
              'box-shadow': !isEmpty() ? `0 2px 8px ${props.bucket.color}40` : 'none',
              transition: 'all 0.25s ease',
            }}
          >
            {props.entries.length}
          </div>
        </button>

        {/* Animated content container */}
        <Show when={hasContent()}>
          <div
            id={`bucket-content-${props.bucket.id}`}
            ref={contentRef}
            style={{
              'max-height': isExpanded() ? `${Math.max(contentHeight(), 500)}px` : '0px',
              opacity: isExpanded() ? 1 : 0,
              overflow: 'hidden',
              transition: 'max-height 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.25s ease',
              'will-change': isAnimating() ? 'max-height, opacity' : 'auto',
            }}
          >
            {/* Entry grid */}
            <Show when={props.entries.length > 0}>
              <Grid
                role="list"
                aria-label={`${props.bucket.label} entries`}
                autoFill="280px"
                gap="sm"
                style={{
                  padding: `0 ${tempoDesign.spacing.lg} ${tempoDesign.spacing.lg}`,
                }}
              >
                <For each={props.entries}>
                  {(entry, index) => (
                    <div
                      role="listitem"
                      style={{
                        opacity: isExpanded() ? 1 : 0,
                        transform: isExpanded() ? 'translateY(0)' : 'translateY(-8px)',
                        transition: `opacity 0.2s ease ${index() * 0.03}s, transform 0.2s ease ${index() * 0.03}s`,
                      }}
                    >
                      <TemporalEntryCard
                        entry={entry}
                        onClick={() => props.onEntryClick(entry.id)}
                        isUrgent={isUrgent()}
                        tabIndex={isExpanded() ? 0 : -1}
                      />
                    </div>
                  )}
                </For>
              </Grid>
            </Show>

            {/* Empty state - only for overdue */}
            <Show when={isEmpty() && isUrgent()}>
              <div
                style={{
                  padding: `${tempoDesign.spacing.md} ${tempoDesign.spacing.xl} ${tempoDesign.spacing.lg}`,
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  color: '#10B981',
                  'font-size': tempoDesign.typography.sizes.sm,
                }}
              >
                <CheckCircle size={16} weight="fill" />
                <span>All caught up!</span>
              </div>
            </Show>
          </div>
        </Show>
      </div>
    </Show>
  );
};

/**
 * Main Temporal Organization View component
 */
export const TemporalOrganizationView: Component<TemporalOrganizationViewProps> = (props) => {
  const navigate = useNavigate();
  // Internal state only used when entries not provided by parent
  const [internalEntries, setInternalEntries] = createSignal<LedgerEntry[]>([]);
  const [internalIsLoading, setInternalIsLoading] = createSignal(true);
  let containerRef: HTMLDivElement | undefined;

  // Use entries from props if provided, otherwise use internal state
  const entries = () => props.entries ?? internalEntries();
  const isLoading = () => props.isLoading ?? internalIsLoading();

  /**
   * Handle keyboard navigation within the temporal view
   * - Arrow Up/Down to navigate between buckets
   * - Tab to navigate between interactive elements
   */
  const handleKeyDown = (e: KeyboardEvent) => {
    if (!containerRef) return;

    // Only handle arrow keys for bucket navigation when focus is on a bucket header
    const target = e.target as HTMLElement;
    const isBucketHeader = target.getAttribute('aria-expanded') !== null;

    if (isBucketHeader && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const bucketHeaders = Array.from(
        containerRef.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')
      );
      const currentIndex = bucketHeaders.indexOf(target as HTMLButtonElement);

      if (currentIndex === -1) return;

      let nextIndex: number;
      if (e.key === 'ArrowUp') {
        nextIndex = currentIndex > 0 ? currentIndex - 1 : bucketHeaders.length - 1;
      } else {
        nextIndex = currentIndex < bucketHeaders.length - 1 ? currentIndex + 1 : 0;
      }

      bucketHeaders[nextIndex]?.focus();
    }
  };

  // Only load entries internally if not provided by parent
  const loadEntries = async () => {
    // Skip loading if entries are provided by parent
    if (props.entries !== undefined) {
      setInternalIsLoading(false);
      return;
    }

    setInternalIsLoading(true);
    try {
      const allEntries = await LedgerService.getAllEntries();
      setInternalEntries(allEntries.filter((e) => e.status === 'active'));
    } catch (error) {
      log.error('Failed to load entries', error);
    } finally {
      setInternalIsLoading(false);
    }
  };

  createEffect(() => {
    // Only load if entries not provided by parent
    if (props.entries === undefined) {
      loadEntries();
    }
  });

  createEffect(() => {
    const trigger = props.refreshTrigger;
    // Only respond to refresh trigger if managing own data
    if (props.entries === undefined && trigger !== undefined && trigger > 0) {
      void loadEntries();
    }
  });

  // Filter to active entries only (parent may pass all entries including inactive)
  const activeEntries = createMemo(() => {
    return entries().filter((e) => e.status === 'active');
  });

  const temporalEntries = createMemo((): TemporalEntry[] => {
    return activeEntries().map((entry) => {
      const { date, source } = getTemporalAnchor(entry);
      return {
        ...entry,
        temporalAnchor: date,
        temporalSource: source,
        bucketId: getBucketId(date),
      };
    });
  });

  const entriesByBucket = createMemo(() => {
    const grouped: Record<string, TemporalEntry[]> = {};
    for (const bucket of TEMPORAL_BUCKETS) {
      grouped[bucket.id] = [];
    }
    for (const entry of temporalEntries()) {
      grouped[entry.bucketId].push(entry);
    }
    for (const bucketId of Object.keys(grouped)) {
      grouped[bucketId].sort((a, b) => {
        if (!a.temporalAnchor && !b.temporalAnchor) return a.name.localeCompare(b.name);
        if (!a.temporalAnchor) return 1;
        if (!b.temporalAnchor) return -1;
        return a.temporalAnchor.getTime() - b.temporalAnchor.getTime();
      });
    }
    return grouped;
  });

  const stats = createMemo(() => {
    const byBucket = entriesByBucket();
    const overdue = byBucket['overdue'].length;
    const today = byBucket['today'].length;
    const upcoming = byBucket['tomorrow'].length + byBucket['this-week'].length;
    const total = temporalEntries().length;
    const withDate = temporalEntries().filter((e) => e.temporalAnchor).length;
    const todayComplete = today === 0 && overdue === 0;

    return { overdue, today, upcoming, total, withDate, todayComplete };
  });

  const handleEntryClick = (entryId: string) => {
    if (props.onEntryClick) {
      props.onEntryClick(entryId);
    } else {
      navigate({ to: `/tempo/ledger/${entryId}` });
    }
  };

  return (
    <div
      ref={containerRef}
      onKeyDown={handleKeyDown}
      role="region"
      aria-label="Temporal organization view"
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: tempoDesign.spacing.xl,
      }}
    >
      {/* Overdue Warning - Only show when actionable */}
      <Show when={stats().overdue > 0}>
        <div
          style={{
            padding: tempoDesign.spacing.lg,
            background:
              'linear-gradient(135deg, rgba(239, 68, 68, 0.15) 0%, rgba(239, 68, 68, 0.05) 100%)',
            'border-radius': tempoDesign.radius.xl,
            border: '1px solid rgba(239, 68, 68, 0.3)',
            display: 'flex',
            'align-items': 'center',
            gap: tempoDesign.spacing.md,
            animation: 'pulse 2s infinite',
          }}
        >
          <div
            style={{
              width: '56px',
              height: '56px',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              background: 'rgba(239, 68, 68, 0.2)',
              'border-radius': tempoDesign.radius.lg,
              'flex-shrink': 0,
            }}
          >
            <Warning size={28} color="#EF4444" weight="fill" />
          </div>
          <div style={{ flex: 1 }}>
            <div
              style={{
                'font-size': tempoDesign.typography.sizes.md,
                'font-weight': '600',
                color: '#EF4444',
                'margin-bottom': '2px',
              }}
            >
              {stats().overdue} Overdue
            </div>
            <div
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              Needs attention
            </div>
          </div>
        </div>
      </Show>

      {/* Loading State */}
      <Show when={isLoading()}>
        <div
          style={{
            padding: tempoDesign.spacing['3xl'],
            'text-align': 'center',
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          <Hourglass
            size={32}
            weight="duotone"
            style={{ 'margin-bottom': tempoDesign.spacing.md }}
          />
          <div>Loading temporal view...</div>
        </div>
      </Show>

      {/* Temporal Buckets */}
      <Show when={!isLoading()}>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            gap: tempoDesign.spacing.lg,
            'margin-top': tempoDesign.spacing.md,
          }}
        >
          <For each={TEMPORAL_BUCKETS}>
            {(bucket) => (
              <TemporalBucketLane
                bucket={bucket}
                entries={entriesByBucket()[bucket.id]}
                onEntryClick={handleEntryClick}
                defaultExpanded={bucket.id !== 'no-date' && bucket.id !== 'later'}
              />
            )}
          </For>
        </div>
      </Show>

      {/* Empty State */}
      <Show when={!isLoading() && activeEntries().length === 0}>
        <div
          style={{
            padding: tempoDesign.spacing['4xl'],
            'text-align': 'center',
            background: `linear-gradient(180deg, ${tempoDesign.colors.card} 0%, ${tempoDesign.colors.secondary} 100%)`,
            'border-radius': tempoDesign.radius.xl,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
          }}
        >
          <Clock size={56} color={tempoDesign.colors.mutedForeground} weight="duotone" />
          <h3
            style={{
              margin: `${tempoDesign.spacing.lg} 0 ${tempoDesign.spacing.sm}`,
              'font-size': tempoDesign.typography.sizes.xl,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.foreground,
            }}
          >
            Your timeline is empty
          </h3>
          <p
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.mutedForeground,
              'max-width': '300px',
              'margin-left': 'auto',
              'margin-right': 'auto',
            }}
          >
            Create entries with check-in schedules or events to visualize your commitments over time
          </p>
        </div>
      </Show>
    </div>
  );
};

export default TemporalOrganizationView;
