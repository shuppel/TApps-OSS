/**
 * Ledger Entry Card
 *
 * Mobile-first card component for displaying ledger entries in a list.
 * Follows Tempo design system and WCAG AA accessibility guidelines.
 *
 * Mobile compact layout: two-row structure (name + status on row 1, badges on row 2).
 * Desktop compact layout: single wrapping row (original behaviour).
 * Card (non-compact) layout: unchanged for both platforms.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, Switch, Match, createSignal, onMount, onCleanup } from 'solid-js';
import { Portal } from 'solid-js/web';
import {
  User,
  MapPin,
  Buildings,
  CalendarBlank,
  Cube,
  Link as LinkIcon,
  ListBullets,
  Globe,
  Info,
  Clock,
  VideoCamera,
  Briefcase,
  Factory,
  Tag,
  X,
  Bell,
  Star,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { NeoCheckbox } from '../../ui/neo-checkbox';
import { EventTypeBadge } from '../../shared';
import { type LedgerEntry, LEDGER_STATUS_CONFIG } from '@shared/core';

export interface LedgerEntryCardProps {
  entry: LedgerEntry;
  taskCount?: number;
  linkCount?: number;
  onClick?: () => void;
  compact?: boolean; // for single-row list view
  /** Whether selection mode is active (shows checkboxes) */
  selectionMode?: boolean;
  /** Whether this entry is currently selected */
  isSelected?: boolean;
  /** Callback when selection is toggled */
  onToggleSelect?: () => void;
  /** Callback when favorite is toggled (star clicked) */
  onToggleFavorite?: () => void;
}

// ─── Design constants ─────────────────────────────────────────────────────────

const ENTRY_TYPE_COLORS = {
  person: {
    bg: tempoDesign.colors.entryTypes.personBg,
    border: tempoDesign.colors.entryTypes.person,
    icon: tempoDesign.colors.entryTypes.person,
  },
  organization: {
    bg: tempoDesign.colors.entryTypes.organizationBg,
    border: tempoDesign.colors.entryTypes.organization,
    icon: tempoDesign.colors.entryTypes.organization,
  },
  event: {
    bg: tempoDesign.colors.entryTypes.eventBg,
    border: tempoDesign.colors.entryTypes.event,
    icon: tempoDesign.colors.entryTypes.event,
  },
  place: {
    bg: tempoDesign.colors.entryTypes.placeBg,
    border: tempoDesign.colors.entryTypes.place,
    icon: tempoDesign.colors.entryTypes.place,
  },
  thing: {
    bg: tempoDesign.colors.entryTypes.thingBg,
    border: tempoDesign.colors.entryTypes.thing,
    icon: tempoDesign.colors.entryTypes.thing,
  },
} as const;

const PLACE_TYPE_LABELS: Record<string, string> = {
  office: 'Office',
  venue: 'Venue',
  home: 'Home',
  remote: 'Remote',
  other: 'Other',
};

const THING_CATEGORY_LABELS: Record<string, string> = {
  asset: 'Asset',
  concept: 'Concept',
  action: 'Action',
  tool: 'Tool',
  artifact: 'Artifact',
  document: 'Document',
  other: 'Other',
};

// ─── Reusable sub-components ──────────────────────────────────────────────────

const EntryIcon: Component<{ type: LedgerEntry['type']; size?: number }> = (props) => {
  const size = () => props.size || 24;
  const color = () => ENTRY_TYPE_COLORS[props.type].icon;

  return (
    <Switch fallback={<Cube size={size()} color={color()} weight="duotone" />}>
      <Match when={props.type === 'person'}>
        <User size={size()} color={color()} weight="duotone" />
      </Match>
      <Match when={props.type === 'organization'}>
        <Buildings size={size()} color={color()} weight="duotone" />
      </Match>
      <Match when={props.type === 'event'}>
        <CalendarBlank size={size()} color={color()} weight="duotone" />
      </Match>
      <Match when={props.type === 'place'}>
        <MapPin size={size()} color={color()} weight="duotone" />
      </Match>
      <Match when={props.type === 'thing'}>
        <Cube size={size()} color={color()} weight="duotone" />
      </Match>
    </Switch>
  );
};

/**
 * TypeMetadataRow — full card (non-compact) view: type-specific detail row
 * below the entry name. Used only in card mode.
 */
const TypeMetadataRow: Component<{ entry: LedgerEntry }> = (props) => {
  const metaStyles = {
    display: 'flex',
    'align-items': 'center',
    gap: tempoDesign.spacing.sm,
    'margin-top': tempoDesign.spacing.xs,
    'font-size': '12px',
    color: tempoDesign.colors.mutedForeground,
    'flex-wrap': 'wrap' as const,
  };

  const iconSize = 14;
  const iconColor = tempoDesign.colors.mutedForeground;

  const formatEventDateTime = (startDate?: string) => {
    if (!startDate) return null;
    try {
      const date = new Date(startDate);
      return date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
    } catch {
      return null;
    }
  };

  const truncateAddress = (address: string, maxLength = 25) => {
    if (address.length <= maxLength) return address;
    return address.substring(0, maxLength) + '...';
  };

  return (
    <Switch>
      <Match when={props.entry.type === 'event' && props.entry.eventMeta}>
        <div style={metaStyles}>
          <Show when={props.entry.eventMeta?.startDate}>
            <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
              <Clock size={iconSize} color={iconColor} />
              <span>{formatEventDateTime(props.entry.eventMeta?.startDate)}</span>
            </span>
          </Show>
          <Show when={props.entry.eventMeta?.isVirtual}>
            <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
              <VideoCamera size={iconSize} color={iconColor} />
              <span>Virtual</span>
            </span>
          </Show>
          <Show when={!props.entry.eventMeta?.isVirtual && props.entry.eventMeta?.location}>
            <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
              <MapPin size={iconSize} color={iconColor} />
              <span>{props.entry.eventMeta?.location}</span>
            </span>
          </Show>
        </div>
      </Match>

      <Match when={props.entry.type === 'person' && props.entry.personMeta?.role}>
        <div style={metaStyles}>
          <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
            <Briefcase size={iconSize} color={iconColor} />
            <span>{props.entry.personMeta?.role}</span>
          </span>
        </div>
      </Match>

      <Match
        when={
          props.entry.type === 'organization' &&
          (props.entry.organizationMeta?.industry || props.entry.organizationMeta?.website)
        }
      >
        <div style={metaStyles}>
          <Show when={props.entry.organizationMeta?.industry}>
            <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
              <Factory size={iconSize} color={iconColor} />
              <span>{props.entry.organizationMeta?.industry}</span>
            </span>
          </Show>
          <Show when={props.entry.organizationMeta?.website}>
            <a
              href={props.entry.organizationMeta?.website}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '4px',
                color: tempoDesign.colors.primary,
                'text-decoration': 'none',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.textDecoration = 'underline';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.textDecoration = 'none';
              }}
              aria-label={`Visit ${props.entry.name} website`}
            >
              <Globe size={iconSize} color={tempoDesign.colors.primary} />
              <span>Website</span>
            </a>
          </Show>
        </div>
      </Match>

      <Match
        when={
          props.entry.type === 'place' &&
          (props.entry.placeMeta?.placeType || props.entry.placeMeta?.address)
        }
      >
        <div style={metaStyles}>
          <Show when={props.entry.placeMeta?.placeType}>
            <span
              style={{
                padding: `2px ${tempoDesign.spacing.xs}`,
                background: tempoDesign.colors.secondary,
                'border-radius': tempoDesign.radius.sm,
                'font-size': '11px',
              }}
            >
              {PLACE_TYPE_LABELS[props.entry.placeMeta?.placeType ?? 'other']}
            </span>
          </Show>
          <Show when={props.entry.placeMeta?.address}>
            <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
              <MapPin size={iconSize} color={iconColor} />
              <span>{truncateAddress(props.entry.placeMeta?.address ?? '')}</span>
            </span>
          </Show>
        </div>
      </Match>

      <Match when={props.entry.type === 'thing' && props.entry.thingMeta?.category}>
        <div style={metaStyles}>
          <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
            <Tag size={iconSize} color={iconColor} />
            <span>{THING_CATEGORY_LABELS[props.entry.thingMeta?.category ?? 'other']}</span>
          </span>
        </div>
      </Match>
    </Switch>
  );
};

/**
 * CompactTypeMetadata — compact list view: single-line, truncated type-specific
 * sub-label. Reused in both the desktop wrapping row and the mobile second row.
 */
const CompactTypeMetadata: Component<{ entry: LedgerEntry }> = (props) => {
  const base: Record<string, string | number> = {
    display: 'flex',
    'align-items': 'center',
    gap: '3px',
    'font-size': '11px',
    color: tempoDesign.colors.mutedForeground,
    'white-space': 'nowrap',
    overflow: 'hidden',
    'text-overflow': 'ellipsis',
    'max-width': '140px',
  };

  return (
    <Switch>
      <Match when={props.entry.type === 'person' && props.entry.personMeta?.role}>
        <span style={base}>
          <Briefcase size={10} />
          {props.entry.personMeta?.role}
        </span>
      </Match>

      <Match when={props.entry.type === 'organization' && props.entry.organizationMeta?.industry}>
        <span style={base}>
          <Factory size={10} />
          {props.entry.organizationMeta?.industry}
        </span>
      </Match>

      <Match when={props.entry.type === 'event' && props.entry.eventMeta?.startDate}>
        <span style={base}>
          <Clock size={10} />
          {(() => {
            const startDate = props.entry.eventMeta?.startDate;
            if (!startDate) return null;
            try {
              return new Date(startDate).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              });
            } catch {
              return null;
            }
          })()}
        </span>
      </Match>

      <Match
        when={
          props.entry.type === 'place' &&
          (props.entry.placeMeta?.placeType || props.entry.placeMeta?.address)
        }
      >
        <span style={base}>
          <MapPin size={10} />
          {props.entry.placeMeta?.placeType
            ? PLACE_TYPE_LABELS[props.entry.placeMeta.placeType]
            : props.entry.placeMeta?.address?.substring(0, 18)}
        </span>
      </Match>

      <Match when={props.entry.type === 'thing' && props.entry.thingMeta?.category}>
        <span style={base}>
          <Tag size={10} />
          {THING_CATEGORY_LABELS[props.entry.thingMeta?.category ?? 'other']}
        </span>
      </Match>
    </Switch>
  );
};

/**
 * CompactBadges — pill badges shown in compact list mode.
 *
 * `scrollable=true`  → horizontal scroll strip (mobile row 2); status badge
 *                      is intentionally omitted here because it lives in row 1.
 * `scrollable=false` → wrapping row (desktop); status badge is included.
 */
const CompactBadges: Component<{
  entry: LedgerEntry;
  taskCount?: number;
  linkCount?: number;
  checkIn: { text: string; isOverdue: boolean } | null;
  needsFollowUp: boolean;
  scrollable?: boolean;
}> = (props) => {
  const containerStyle = (): Record<string, string | number> =>
    props.scrollable
      ? {
          display: 'flex',
          'align-items': 'center',
          gap: '6px',
          'overflow-x': 'auto',
          '-webkit-overflow-scrolling': 'touch',
          'scrollbar-width': 'none',
        }
      : {
          display: 'flex',
          'align-items': 'center',
          gap: '6px',
          'flex-wrap': 'wrap',
          'justify-content': 'flex-end',
        };

  const pillStyle = (
    color: string,
    bg: string,
    extra?: Record<string, string | number>
  ): Record<string, string | number> => ({
    display: 'flex',
    'align-items': 'center',
    gap: '3px',
    padding: '2px 6px',
    background: bg,
    'border-radius': tempoDesign.radius.full,
    'font-size': '11px',
    color,
    'flex-shrink': 0,
    ...extra,
  });

  return (
    <div style={containerStyle()}>
      {/* Task count */}
      <Show when={props.taskCount && props.taskCount > 0}>
        <span
          style={pillStyle(tempoDesign.colors.secondaryForeground, tempoDesign.colors.secondary)}
        >
          <ListBullets size={10} />
          {props.taskCount}
        </span>
      </Show>

      {/* Internal link count */}
      <Show when={props.linkCount && props.linkCount > 0}>
        <span
          style={pillStyle(tempoDesign.colors.secondaryForeground, tempoDesign.colors.secondary)}
        >
          <LinkIcon size={10} />
          {props.linkCount}
        </span>
      </Show>

      {/* External URL count */}
      <Show when={props.entry.links && props.entry.links.length > 0}>
        <span
          style={pillStyle(tempoDesign.colors.secondaryForeground, tempoDesign.colors.secondary)}
        >
          <Globe size={10} />
          {props.entry.links!.length}
        </span>
      </Show>

      {/* Event type badge */}
      <Show when={props.entry.type === 'event'}>
        <EventTypeBadge entry={props.entry} size="sm" showLabel />
      </Show>

      {/* No follow-up warning */}
      <Show when={props.needsFollowUp}>
        <span
          style={pillStyle(tempoDesign.colors.warning, tempoDesign.colors.warningBg, {
            'font-weight': '500',
          })}
          title="Set up a recurring check-in to stay connected"
        >
          <Bell size={10} weight="fill" />
          No follow-up
        </span>
      </Show>

      {/* Check-in indicator */}
      <Show when={props.checkIn}>
        {(checkIn) => (
          <span
            style={pillStyle(
              checkIn().isOverdue
                ? tempoDesign.colors.destructive
                : tempoDesign.colors.secondaryForeground,
              checkIn().isOverdue
                ? `${tempoDesign.colors.destructive}25`
                : tempoDesign.colors.secondary
            )}
          >
            <Clock size={10} />
            {checkIn().text}
          </span>
        )}
      </Show>

      {/* Status badge — only in desktop (non-scrollable) mode; mobile row 1 carries it */}
      <Show when={!props.scrollable}>
        <span
          style={{
            padding: '2px 6px',
            background: LEDGER_STATUS_CONFIG[props.entry.status].bgColor,
            'border-radius': tempoDesign.radius.full,
            'font-size': '11px',
            'font-weight': '500',
            color: LEDGER_STATUS_CONFIG[props.entry.status].color,
            'white-space': 'nowrap',
            'flex-shrink': 0,
          }}
        >
          {LEDGER_STATUS_CONFIG[props.entry.status].label}
        </span>
      </Show>
    </div>
  );
};

// ─── Tooltip & modal helpers ──────────────────────────────────────────────────

const DescriptionTooltip: Component<{
  show: boolean;
  text: string;
  position: { x: number; y: number };
}> = (props) => {
  const truncatedText = () =>
    props.text.length <= 200 ? props.text : props.text.substring(0, 200) + '...';

  return (
    <Show when={props.show}>
      <Portal>
        <div
          role="tooltip"
          style={{
            position: 'fixed',
            top: `${props.position.y}px`,
            left: `${props.position.x}px`,
            'max-width': '320px',
            padding: tempoDesign.spacing.md,
            background: '#1F1F2E',
            color: '#E5E5E5',
            'border-radius': tempoDesign.radius.md,
            'font-size': tempoDesign.typography.sizes.sm,
            'line-height': tempoDesign.typography.lineHeights.normal,
            'box-shadow': '0 8px 32px rgba(0, 0, 0, 0.5)',
            'z-index': 10000,
            'pointer-events': 'none',
          }}
        >
          {truncatedText()}
        </div>
      </Portal>
    </Show>
  );
};

const DescriptionModal: Component<{
  show: boolean;
  text: string;
  name: string;
  onClose: () => void;
}> = (props) => (
  <Show when={props.show}>
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="desc-modal-title"
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'center',
        background: 'rgba(0, 0, 0, 0.7)',
        'z-index': 1000,
        padding: tempoDesign.spacing.lg,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onClose();
      }}
    >
      <div
        style={{
          background: tempoDesign.colors.card,
          'border-radius': tempoDesign.radius.lg,
          'max-width': '400px',
          width: '100%',
          'max-height': '80vh',
          overflow: 'auto',
          'box-shadow': tempoDesign.shadows.lg,
        }}
      >
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'space-between',
            padding: tempoDesign.spacing.lg,
            'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
          }}
        >
          <h2
            id="desc-modal-title"
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes.lg,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.foreground,
            }}
          >
            {props.name}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => props.onClose()}
            aria-label="Close description"
            style={{ width: '32px', height: '32px' }}
          >
            <X size={20} />
          </Button>
        </div>
        <div
          style={{
            padding: tempoDesign.spacing.lg,
            'font-size': tempoDesign.typography.sizes.sm,
            'line-height': tempoDesign.typography.lineHeights.relaxed,
            color: tempoDesign.colors.foreground,
            'white-space': 'pre-wrap',
          }}
        >
          {props.text}
        </div>
      </div>
    </div>
  </Show>
);

// ─── Main export ──────────────────────────────────────────────────────────────

export const LedgerEntryCard: Component<LedgerEntryCardProps> = (props) => {
  const [isHovered, setIsHovered] = createSignal(false);
  const [showDescModal, setShowDescModal] = createSignal(false);
  const [isMobile, setIsMobile] = createSignal(false);
  const [tooltipPos, setTooltipPos] = createSignal({ x: 0, y: 0 });

  onMount(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    setIsMobile(mq.matches);
    const handleChange = (e: { matches: boolean }) => setIsMobile(e.matches);
    mq.addEventListener('change', handleChange);
    onCleanup(() => mq.removeEventListener('change', handleChange));
  });

  const typeColors = () => ENTRY_TYPE_COLORS[props.entry.type];
  const statusConfig = () => LEDGER_STATUS_CONFIG[props.entry.status];
  const isArchived = () => props.entry.status === 'archived';
  const borderTipColor = () => (isArchived() ? tempoDesign.colors.border : typeColors().border);
  const borderTipShadow = () => `inset 4px 0 0 ${borderTipColor()}`;

  const formatNextCheckIn = (): { text: string; isOverdue: boolean } | null => {
    if (!props.entry.nextCheckIn) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const checkInDate = new Date(props.entry.nextCheckIn);
    checkInDate.setHours(0, 0, 0, 0);

    const diffDays = Math.ceil((checkInDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return { text: `${Math.abs(diffDays)}d overdue`, isOverdue: true };
    if (diffDays === 0) return { text: 'Today', isOverdue: false };
    if (diffDays === 1) return { text: 'Tomorrow', isOverdue: false };
    if (diffDays < 7) return { text: `In ${diffDays} days`, isOverdue: false };
    return {
      text: checkInDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      isOverdue: false,
    };
  };

  const needsFollowUpSetup = () => {
    const relationshipTypes = ['person', 'organization', 'place'];
    if (!relationshipTypes.includes(props.entry.type)) return false;
    if (props.entry.status !== 'active') return false;
    if (props.entry.followUpDisabled) return false;
    return !props.entry.recurrence;
  };

  const handleInfoClick = (e: globalThis.Event) => {
    e.stopPropagation();
    e.preventDefault();
    if (isMobile()) setShowDescModal(true);
  };

  const handleInfoMouseEnter = (e: globalThis.MouseEvent) => {
    if (!isMobile()) {
      const rect = (e.currentTarget as globalThis.HTMLElement).getBoundingClientRect();
      setTooltipPos({ x: Math.min(rect.left, window.innerWidth - 340), y: rect.bottom + 8 });
      setIsHovered(true);
    }
  };

  const handleInfoMouseLeave = () => {
    if (!isMobile()) setIsHovered(false);
  };

  const handleCardClick = () => {
    if (props.selectionMode) props.onToggleSelect?.();
    else props.onClick?.();
  };

  const handleCheckboxClick = (e: globalThis.Event) => {
    e.stopPropagation();
    props.onToggleSelect?.();
  };

  const handleFavoriteClick = (e: globalThis.Event) => {
    e.stopPropagation();
    e.preventDefault();
    props.onToggleFavorite?.();
  };

  // ── Shared inline helpers (avoid prop-drilling duplication) ────────────────

  /** Renders the favourite-star toggle. Size and padding vary by context. */
  const FavStar = (iconSize: number, padding: string) => (
    <span
      onClick={handleFavoriteClick}
      role="button"
      tabIndex={0}
      aria-label={props.entry.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') handleFavoriteClick(e);
      }}
      style={{
        display: 'inline-flex',
        'align-items': 'center',
        'justify-content': 'center',
        cursor: 'pointer',
        'flex-shrink': 0,
        color: props.entry.isFavorite ? '#F59E0B' : tempoDesign.colors.border,
        transition: `all ${tempoDesign.transitions.fast}`,
        padding,
        'border-radius': tempoDesign.radius.sm,
      }}
      onMouseEnter={(e) => {
        if (!props.entry.isFavorite) e.currentTarget.style.color = '#F59E0B80';
      }}
      onMouseLeave={(e) => {
        if (!props.entry.isFavorite) e.currentTarget.style.color = tempoDesign.colors.border;
      }}
    >
      <Star size={iconSize} weight={props.entry.isFavorite ? 'fill' : 'regular'} />
    </span>
  );

  /** Renders the description-info icon (tooltip on desktop, modal on mobile). */
  const InfoIcon = (iconSize: number, padding: string) => (
    <Show when={props.entry.description}>
      <span
        onClick={handleInfoClick}
        onMouseEnter={handleInfoMouseEnter}
        onMouseLeave={handleInfoMouseLeave}
        role="button"
        tabIndex={0}
        aria-label="View description"
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.stopPropagation();
            e.preventDefault();
            setShowDescModal(true);
          }
        }}
        style={{
          display: 'inline-flex',
          'align-items': 'center',
          'justify-content': 'center',
          cursor: 'pointer',
          'flex-shrink': 0,
          color: tempoDesign.colors.mutedForeground,
          transition: `color ${tempoDesign.transitions.fast}`,
          padding,
          'border-radius': tempoDesign.radius.sm,
        }}
      >
        <Info size={iconSize} weight="regular" />
      </span>
    </Show>
  );

  // ── Shared icon box (used in all compact rows) ─────────────────────────────

  const IconBox = (size: number, boxSize: string, radius: string) => (
    <div
      style={{
        width: boxSize,
        height: boxSize,
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'center',
        background: typeColors().bg,
        'border-radius': radius,
        'flex-shrink': 0,
      }}
    >
      <EntryIcon type={props.entry.type} size={size} />
    </div>
  );

  // ── Shared selection checkbox ──────────────────────────────────────────────

  const SelectionCheckbox = (size: 'sm' | 'md', extraStyle?: Record<string, string>) => (
    <Show when={props.selectionMode}>
      <div
        style={{ display: 'flex', 'align-items': 'center', 'flex-shrink': 0, ...extraStyle }}
        onClick={handleCheckboxClick}
      >
        <NeoCheckbox
          checked={props.isSelected ?? false}
          onChange={() => {}}
          size={size}
          variant="primary"
          aria-label={`Select ${props.entry.name}`}
        />
      </div>
    </Show>
  );

  return (
    <>
      <button
        onClick={handleCardClick}
        style={{
          display: 'block',
          width: '100%',
          padding: props.compact
            ? `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`
            : tempoDesign.spacing.lg,
          'padding-left': props.compact
            ? `calc(${tempoDesign.spacing.md} + 4px)`
            : `calc(${tempoDesign.spacing.lg} + 4px)`,
          background: props.isSelected
            ? `${tempoDesign.colors.primary}10`
            : tempoDesign.colors.card,
          border: `1px solid ${props.isSelected ? tempoDesign.colors.primary : tempoDesign.colors.cardBorder}`,
          'border-radius': props.compact ? tempoDesign.radius.md : tempoDesign.radius.lg,
          'text-align': 'left',
          cursor: 'pointer',
          transition: `all ${tempoDesign.transitions.normal}`,
          // 48 px min-height satisfies WCAG AA touch target on mobile
          'min-height': '48px',
          position: 'relative',
          overflow: 'hidden',
          'box-shadow': borderTipShadow(),
          opacity: isArchived() ? 0.6 : 1,
          filter: isArchived() ? 'grayscale(50%)' : 'none',
        }}
        onMouseEnter={(e) => {
          if (!props.isSelected) e.currentTarget.style.borderColor = borderTipColor();
          e.currentTarget.style.transform = 'translateY(-1px)';
          e.currentTarget.style.boxShadow = `${borderTipShadow()}, ${tempoDesign.shadows.md}`;
        }}
        onMouseLeave={(e) => {
          if (!props.isSelected) e.currentTarget.style.borderColor = tempoDesign.colors.cardBorder;
          e.currentTarget.style.transform = 'translateY(0)';
          e.currentTarget.style.boxShadow = borderTipShadow();
        }}
      >
        <Show
          when={props.compact}
          fallback={
            // ════════════════════════════════════════════════════════════════
            // CARD MODE  (non-compact — both mobile and desktop)
            // ════════════════════════════════════════════════════════════════
            <>
              {/* Header row */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'flex-start',
                  gap: tempoDesign.spacing.md,
                  'margin-bottom': tempoDesign.spacing.sm,
                }}
              >
                {SelectionCheckbox('md', { 'padding-top': '8px' })}

                {IconBox(22, '40px', tempoDesign.radius.md)}

                <div style={{ flex: 1, 'min-width': 0 }}>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.xs,
                    }}
                  >
                    <h3
                      style={{
                        margin: 0,
                        'font-size': tempoDesign.typography.sizes.md,
                        'font-weight': tempoDesign.typography.weights.semibold,
                        color: tempoDesign.colors.foreground,
                        'line-height': tempoDesign.typography.lineHeights.tight,
                        overflow: 'hidden',
                        'text-overflow': 'ellipsis',
                        'white-space': 'nowrap',
                      }}
                    >
                      {props.entry.name}
                    </h3>
                    {FavStar(16, '2px')}
                    {InfoIcon(16, '2px')}
                  </div>
                  <TypeMetadataRow entry={props.entry} />
                </div>

                <div
                  style={{
                    padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
                    background: statusConfig().bgColor,
                    'border-radius': tempoDesign.radius.full,
                    'font-size': tempoDesign.typography.sizes.xs,
                    'font-weight': tempoDesign.typography.weights.medium,
                    color: statusConfig().color,
                    'white-space': 'nowrap',
                    'flex-shrink': 0,
                  }}
                >
                  {statusConfig().label}
                </div>
              </div>

              {/* Meta pills row */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  'margin-top': tempoDesign.spacing.md,
                  'flex-wrap': 'wrap',
                }}
              >
                <Show when={props.taskCount && props.taskCount > 0}>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.xs,
                      padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
                      background: tempoDesign.colors.secondary,
                      'border-radius': tempoDesign.radius.full,
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.secondaryForeground,
                    }}
                  >
                    <ListBullets size={12} />
                    <span>
                      {props.taskCount} task{props.taskCount !== 1 ? 's' : ''}
                    </span>
                  </div>
                </Show>

                <Show when={props.linkCount && props.linkCount > 0}>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.xs,
                      padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
                      background: tempoDesign.colors.secondary,
                      'border-radius': tempoDesign.radius.full,
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.secondaryForeground,
                    }}
                  >
                    <LinkIcon size={12} />
                    <span>
                      {props.linkCount} link{props.linkCount !== 1 ? 's' : ''}
                    </span>
                  </div>
                </Show>

                <Show when={props.entry.type === 'event'}>
                  <EventTypeBadge entry={props.entry} size="md" showLabel />
                </Show>

                <Show when={props.entry.links && props.entry.links.length > 0}>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.xs,
                      padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
                      background: tempoDesign.colors.secondary,
                      'border-radius': tempoDesign.radius.full,
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.secondaryForeground,
                    }}
                  >
                    <Globe size={12} />
                    <span>
                      {props.entry.links!.length} link
                      {props.entry.links!.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                </Show>

                <Show when={needsFollowUpSetup()}>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.xs,
                      padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
                      background: tempoDesign.colors.warningBg,
                      'border-radius': tempoDesign.radius.full,
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.warning,
                      'font-weight': tempoDesign.typography.weights.medium,
                    }}
                    title="Set up a recurring check-in to stay connected"
                  >
                    <Bell size={12} weight="fill" />
                    <span>No follow-up</span>
                  </div>
                </Show>
              </div>

              {/* Next check-in progress bar */}
              <Show when={formatNextCheckIn()}>
                {(checkIn) => (
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'space-between',
                      'margin-top': tempoDesign.spacing.md,
                      'padding-top': tempoDesign.spacing.md,
                      'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
                    }}
                  >
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: checkIn().isOverdue
                          ? tempoDesign.colors.destructive
                          : tempoDesign.colors.mutedForeground,
                        'font-weight': checkIn().isOverdue
                          ? tempoDesign.typography.weights.medium
                          : tempoDesign.typography.weights.normal,
                      }}
                    >
                      {checkIn().isOverdue ? 'Overdue' : 'Next check-in'}: {checkIn().text}
                    </span>
                    <div
                      style={{
                        width: '60px',
                        height: '4px',
                        background: tempoDesign.colors.secondary,
                        'border-radius': tempoDesign.radius.full,
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: checkIn().isOverdue ? '100%' : '30%',
                          height: '100%',
                          background: checkIn().isOverdue
                            ? tempoDesign.colors.destructive
                            : typeColors().border,
                          'border-radius': tempoDesign.radius.full,
                          transition: `width ${tempoDesign.transitions.normal}`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </Show>

              <Show when={props.entry.description}>
                <DescriptionTooltip
                  show={isHovered()}
                  text={props.entry.description!}
                  position={tooltipPos()}
                />
              </Show>
            </>
          }
        >
          {/*
           * ════════════════════════════════════════════════════════════════
           * COMPACT LIST MODE
           *
           * MOBILE  (two rows, no flex-wrap, no overlap):
           *   Row 1: [checkbox?] [icon] [name ★ ⓘ ·flex·] [status]
           *   Row 2: (indented)  [type-metadata] [badges — h-scroll]
           *
           * DESKTOP (original single wrapping row):
           *   [checkbox?] [icon] [name ★ ⓘ] [metadata] ···· [badges]
           * ════════════════════════════════════════════════════════════════
           */}
          <Show
            when={isMobile()}
            fallback={
              // ── DESKTOP compact ────────────────────────────────────────
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  'flex-wrap': 'wrap',
                }}
              >
                {SelectionCheckbox('sm')}
                {IconBox(14, '28px', tempoDesign.radius.sm)}

                {/* Name + star + info */}
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '4px',
                    'min-width': '80px',
                    'max-width': '220px',
                    'flex-shrink': 1,
                  }}
                >
                  <h3
                    style={{
                      margin: 0,
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-weight': tempoDesign.typography.weights.medium,
                      color: tempoDesign.colors.foreground,
                      overflow: 'hidden',
                      'text-overflow': 'ellipsis',
                      'white-space': 'nowrap',
                    }}
                  >
                    {props.entry.name}
                  </h3>
                  {FavStar(12, '1px')}
                  {InfoIcon(12, '1px')}
                </div>

                {/* Type metadata */}
                <CompactTypeMetadata entry={props.entry} />

                {/* Spacer */}
                <div style={{ flex: 1, 'min-width': tempoDesign.spacing.sm }} />

                {/* Badges (desktop — wraps, includes status pill) */}
                <CompactBadges
                  entry={props.entry}
                  taskCount={props.taskCount}
                  linkCount={props.linkCount}
                  checkIn={formatNextCheckIn()}
                  needsFollowUp={needsFollowUpSetup()}
                  scrollable={false}
                />

                <DescriptionTooltip
                  show={isHovered()}
                  text={props.entry.description ?? ''}
                  position={tooltipPos()}
                />
              </div>
            }
          >
            {/* ── MOBILE compact — two explicit rows ─────────────────── */}
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '5px' }}>
              {/* ── Row 1: identity + status ─────────────────────────── */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  'flex-wrap': 'nowrap',
                  overflow: 'hidden',
                }}
              >
                {SelectionCheckbox('sm')}
                {IconBox(14, '28px', tempoDesign.radius.sm)}

                {/* Name + star + info — flex:1 + min-width:0 to allow proper
                    ellipsis truncation inside a flex child */}
                <div
                  style={{
                    flex: 1,
                    'min-width': 0,
                    display: 'flex',
                    'align-items': 'center',
                    gap: '4px',
                    overflow: 'hidden',
                  }}
                >
                  <h3
                    style={{
                      margin: 0,
                      flex: 1,
                      'min-width': 0,
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-weight': tempoDesign.typography.weights.medium,
                      color: tempoDesign.colors.foreground,
                      overflow: 'hidden',
                      'text-overflow': 'ellipsis',
                      'white-space': 'nowrap',
                    }}
                  >
                    {props.entry.name}
                  </h3>
                  {FavStar(12, '1px')}
                  {InfoIcon(12, '1px')}
                </div>

                {/* Status badge — never truncated, always on right */}
                <span
                  style={{
                    padding: '2px 8px',
                    background: statusConfig().bgColor,
                    'border-radius': tempoDesign.radius.full,
                    'font-size': '11px',
                    'font-weight': '500',
                    color: statusConfig().color,
                    'white-space': 'nowrap',
                    'flex-shrink': 0,
                  }}
                >
                  {statusConfig().label}
                </span>
              </div>

              {/* ── Row 2: type metadata + scrollable badge strip ──────── */}
              {/*   Omitted entirely when there is nothing to show.          */}
              <Show
                when={
                  (props.entry.type === 'person' && !!props.entry.personMeta?.role) ||
                  (props.entry.type === 'organization' &&
                    !!props.entry.organizationMeta?.industry) ||
                  (props.entry.type === 'event' && !!props.entry.eventMeta?.startDate) ||
                  (props.entry.type === 'place' &&
                    !!(props.entry.placeMeta?.placeType || props.entry.placeMeta?.address)) ||
                  (props.entry.type === 'thing' && !!props.entry.thingMeta?.category) ||
                  (props.taskCount ?? 0) > 0 ||
                  (props.linkCount ?? 0) > 0 ||
                  (props.entry.links?.length ?? 0) > 0 ||
                  props.entry.type === 'event' ||
                  needsFollowUpSetup() ||
                  !!formatNextCheckIn()
                }
              >
                {/* Indent to align under the name text:
                    icon-box width (28px) + gap (spacing.sm) */}
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '6px',
                    'padding-left': `calc(28px + ${tempoDesign.spacing.sm})`,
                    overflow: 'hidden',
                  }}
                >
                  {/* Type metadata — fixed, no scroll */}
                  <div
                    style={{
                      'flex-shrink': 0,
                      'max-width': '40%',
                      overflow: 'hidden',
                    }}
                  >
                    <CompactTypeMetadata entry={props.entry} />
                  </div>

                  {/* Badge strip — fills remaining space, scrolls horizontally */}
                  <div style={{ flex: 1, 'min-width': 0 }}>
                    <CompactBadges
                      entry={props.entry}
                      taskCount={props.taskCount}
                      linkCount={props.linkCount}
                      checkIn={formatNextCheckIn()}
                      needsFollowUp={needsFollowUpSetup()}
                      scrollable={true}
                    />
                  </div>
                </div>
              </Show>
            </div>
          </Show>
        </Show>
      </button>

      {/* Description modal (mobile tap on ⓘ) */}
      <Show when={props.entry.description}>
        <DescriptionModal
          show={showDescModal()}
          text={props.entry.description!}
          name={props.entry.name}
          onClose={() => setShowDescModal(false)}
        />
      </Show>
    </>
  );
};
