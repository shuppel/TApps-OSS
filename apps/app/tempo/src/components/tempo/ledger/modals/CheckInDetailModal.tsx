/**
 * Check-In Detail Modal
 *
 * Read-only modal for viewing details of a past check-in.
 * Displays scheduled date, logged date, occurred status, criteria responses, and notes.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, Switch, Match } from 'solid-js';
import {
  X,
  CheckCircle,
  XCircle,
  Calendar,
  Clock,
  User,
  MapPin,
  Buildings,
  CalendarBlank,
  Cube,
  ArrowRight,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import {
  type CheckInLog,
  type CheckInCriterion,
  type LedgerEntryType,
  type CheckInOccurred,
} from '@shared/core';

export interface CheckInDetailModalProps {
  isOpen: boolean;
  checkIn: CheckInLog;
  entryName: string;
  entryType: LedgerEntryType;
  checkInTemplate?: CheckInCriterion[];
  onClose: () => void;
}

const ENTRY_TYPE_COLORS = {
  person: '#3B82F6',
  place: '#10B981',
  thing: '#F59E0B',
  organization: '#8B5CF6',
  event: '#EC4899',
} as const;

const ENTRY_TYPE_ICONS = {
  person: User,
  place: MapPin,
  thing: Cube,
  organization: Buildings,
  event: CalendarBlank,
} as const;

const OCCURRED_CONFIG: Record<CheckInOccurred, { label: string; color: string }> = {
  yes: { label: 'Yes', color: '#10B981' },
  skipped: { label: 'Skipped', color: '#EF4444' },
  moved: { label: 'Moved', color: '#F59E0B' },
};

export const CheckInDetailModal: Component<CheckInDetailModalProps> = (props) => {
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      props.onClose();
    }
  };

  const formatScheduledDate = () => {
    const dateStr = props.checkIn.scheduledFor;
    if (!dateStr) return 'Unknown';

    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatLoggedDate = () => {
    const dateStr = props.checkIn.loggedAt;
    if (!dateStr) return 'Unknown';

    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const formatMovedToDate = () => {
    const dateStr = props.checkIn.movedTo;
    if (!dateStr) return '';

    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const TypeIcon = () => {
    const Icon = ENTRY_TYPE_ICONS[props.entryType];
    return <Icon size={20} weight="duotone" color={ENTRY_TYPE_COLORS[props.entryType]} />;
  };

  const formatResponseValue = (value: string | number | boolean): string => {
    if (typeof value === 'boolean') {
      return value ? 'Yes' : 'No';
    }
    if (typeof value === 'number') {
      return String(value);
    }
    return value;
  };

  const renderResponse = (criterion: CheckInCriterion) => {
    const value = props.checkIn.responses[criterion.id];
    if (value === undefined) {
      return (
        <span style={{ color: tempoDesign.colors.mutedForeground, 'font-style': 'italic' }}>
          Not answered
        </span>
      );
    }

    const formattedValue = formatResponseValue(value);

    return (
      <Switch>
        <Match when={criterion.type === 'yes-no' && typeof value === 'boolean'}>
          <div
            style={{
              display: 'inline-flex',
              'align-items': 'center',
              gap: tempoDesign.spacing.sm,
              padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`,
              background: value ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
              border: `1px solid ${value ? '#10B981' : '#EF4444'}`,
              'border-radius': tempoDesign.radius.md,
              color: value ? '#10B981' : '#EF4444',
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.medium,
            }}
          >
            <Show when={value} fallback={<XCircle size={16} weight="fill" />}>
              <CheckCircle size={16} weight="fill" />
            </Show>
            {formattedValue}
          </div>
        </Match>
        <Match when={criterion.type === 'scale-1-5' && typeof value === 'number'}>
          <div style={{ display: 'flex', gap: tempoDesign.spacing.sm }}>
            <For each={[1, 2, 3, 4, 5]}>
              {(num) => (
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    background:
                      num === value
                        ? `${tempoDesign.colors.primary}20`
                        : tempoDesign.colors.secondary,
                    border: `2px solid ${num === value ? tempoDesign.colors.primary : 'transparent'}`,
                    'border-radius': tempoDesign.radius.md,
                    color:
                      num === value
                        ? tempoDesign.colors.primary
                        : tempoDesign.colors.mutedForeground,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.semibold,
                  }}
                >
                  {num}
                </div>
              )}
            </For>
          </div>
        </Match>
        <Match when={true}>
          <span
            style={{
              display: 'inline-block',
              padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`,
              background: tempoDesign.colors.secondary,
              'border-radius': tempoDesign.radius.md,
              color: tempoDesign.colors.foreground,
              'font-size': tempoDesign.typography.sizes.sm,
            }}
          >
            {formattedValue}
          </span>
        </Match>
      </Switch>
    );
  };

  return (
    <Show when={props.isOpen}>
      {/* Backdrop */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.6)',
          'backdrop-filter': 'blur(4px)',
          'z-index': 1000,
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          padding: tempoDesign.spacing.lg,
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) props.onClose();
        }}
        onKeyDown={handleKeyDown}
      >
        {/* Modal */}
        <div
          style={{
            width: '100%',
            'max-width': '480px',
            'max-height': '90vh',
            overflow: 'auto',
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.xl,
            'box-shadow': tempoDesign.shadows.lg,
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkin-detail-modal-title"
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              padding: tempoDesign.spacing.lg,
              'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
            }}
          >
            <div style={{ display: 'flex', 'align-items': 'center', gap: tempoDesign.spacing.md }}>
              <TypeIcon />
              <div>
                <h2
                  id="checkin-detail-modal-title"
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.lg,
                    'font-weight': tempoDesign.typography.weights.semibold,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  {props.entryName}
                </h2>
                <p
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  Check-In Details
                </p>
              </div>
            </div>
            <button
              onClick={() => props.onClose()}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                width: '36px',
                height: '36px',
                background: 'transparent',
                border: 'none',
                'border-radius': tempoDesign.radius.md,
                cursor: 'pointer',
                color: tempoDesign.colors.mutedForeground,
                transition: `all ${tempoDesign.transitions.fast}`,
              }}
              aria-label="Close"
            >
              <X size={20} />
            </button>
          </div>

          {/* Content */}
          <div
            style={{
              padding: tempoDesign.spacing.lg,
              display: 'flex',
              'flex-direction': 'column',
              gap: tempoDesign.spacing.xl,
            }}
          >
            {/* Dates Section */}
            <div
              style={{
                display: 'flex',
                'flex-direction': 'column',
                gap: tempoDesign.spacing.sm,
              }}
            >
              {/* Scheduled Date */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  padding: tempoDesign.spacing.md,
                  background: tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.md,
                }}
              >
                <Calendar size={18} color={tempoDesign.colors.mutedForeground} />
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.secondaryForeground,
                  }}
                >
                  Scheduled: {formatScheduledDate()}
                </span>
              </div>

              {/* Logged Date */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  padding: tempoDesign.spacing.md,
                  background: tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.md,
                }}
              >
                <Clock size={18} color={tempoDesign.colors.mutedForeground} />
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.secondaryForeground,
                  }}
                >
                  Logged: {formatLoggedDate()}
                </span>
              </div>
            </div>

            {/* Occurred Status */}
            <div>
              <label
                style={{
                  display: 'block',
                  'margin-bottom': tempoDesign.spacing.sm,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Did it occur?
              </label>
              <div
                style={{
                  display: 'inline-flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`,
                  background: `${OCCURRED_CONFIG[props.checkIn.occurred].color}15`,
                  border: `2px solid ${OCCURRED_CONFIG[props.checkIn.occurred].color}`,
                  'border-radius': tempoDesign.radius.md,
                  color: OCCURRED_CONFIG[props.checkIn.occurred].color,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                }}
              >
                {OCCURRED_CONFIG[props.checkIn.occurred].label}
              </div>
            </div>

            {/* Moved To Date */}
            <Show when={props.checkIn.occurred === 'moved' && props.checkIn.movedTo}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  padding: tempoDesign.spacing.md,
                  background: 'rgba(245, 158, 11, 0.1)',
                  border: '1px solid rgba(245, 158, 11, 0.3)',
                  'border-radius': tempoDesign.radius.md,
                }}
              >
                <ArrowRight size={18} color="#F59E0B" />
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: '#F59E0B',
                  }}
                >
                  Moved to: {formatMovedToDate()}
                </span>
              </div>
            </Show>

            {/* Criteria Responses */}
            <Show when={(props.checkInTemplate || []).length > 0}>
              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: tempoDesign.spacing.lg,
                }}
              >
                <For each={props.checkInTemplate || []}>
                  {(criterion) => (
                    <div
                      style={{
                        display: 'flex',
                        'flex-direction': 'column',
                        gap: tempoDesign.spacing.sm,
                      }}
                    >
                      <label
                        style={{
                          'font-size': tempoDesign.typography.sizes.sm,
                          'font-weight': tempoDesign.typography.weights.medium,
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        {criterion.question}
                      </label>
                      {renderResponse(criterion)}
                    </div>
                  )}
                </For>
              </div>
            </Show>

            {/* Notes */}
            <Show when={props.checkIn.notes}>
              <div>
                <label
                  style={{
                    display: 'block',
                    'margin-bottom': tempoDesign.spacing.sm,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.medium,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  Notes
                </label>
                <div
                  style={{
                    padding: tempoDesign.spacing.md,
                    background: tempoDesign.colors.secondary,
                    'border-radius': tempoDesign.radius.md,
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.secondaryForeground,
                    'line-height': tempoDesign.typography.lineHeights.relaxed,
                    'white-space': 'pre-wrap',
                  }}
                >
                  {props.checkIn.notes}
                </div>
              </div>
            </Show>
          </div>

          {/* Footer */}
          <div
            style={{
              display: 'flex',
              'justify-content': 'flex-end',
              padding: tempoDesign.spacing.lg,
              'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
            }}
          >
            <Button variant="default" onClick={props.onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
};
