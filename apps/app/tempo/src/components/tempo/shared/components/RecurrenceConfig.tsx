/**
 * Recurrence Config
 *
 * Reusable component for configuring recurring event (cadence) settings.
 * Used in CreateEntryModal and EditEntryModal for Event type entries.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createMemo } from 'solid-js';
import { Repeat, Clock, Timer } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Grid } from '@shared/ui';
import { Select } from '../../ui/select';
import { NeoCheckbox } from '../../ui/neo-checkbox';
import type { RecurrenceFrequency } from '@shared/core';
import { parseLocalDateTime } from '../../lib/date-utils';

export interface RecurrenceValue {
  frequency: RecurrenceFrequency;
  interval?: number;
  daysOfWeek?: number[];
  dayOfMonth?: number;
  time?: string;
}

export interface RecurrenceConfigProps {
  /** Whether recurrence is enabled */
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;

  /** Current recurrence configuration */
  recurrence: RecurrenceValue | undefined;
  onRecurrenceChange: (recurrence: RecurrenceValue) => void;

  /** Duration in minutes */
  durationMinutes: number | undefined;
  onDurationChange: (minutes: number) => void;

  /** Start date for biweekly calculation (ISO string) */
  startDate?: string;
}

const FREQUENCY_OPTIONS: { value: RecurrenceFrequency; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Every 2 Weeks' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
];

const DAYS_OF_WEEK = [
  { value: 0, label: 'S', full: 'Sunday' },
  { value: 1, label: 'M', full: 'Monday' },
  { value: 2, label: 'T', full: 'Tuesday' },
  { value: 3, label: 'W', full: 'Wednesday' },
  { value: 4, label: 'T', full: 'Thursday' },
  { value: 5, label: 'F', full: 'Friday' },
  { value: 6, label: 'S', full: 'Saturday' },
];

const DURATION_PRESETS = [15, 30, 45, 60, 90, 120];

export const RecurrenceConfig: Component<RecurrenceConfigProps> = (props) => {
  // Compute whether day of week selector should show
  const showDayOfWeek = createMemo(() => {
    const freq = props.recurrence?.frequency;
    return freq === 'weekly' || freq === 'biweekly';
  });

  // Compute whether day of month selector should show
  const showDayOfMonth = createMemo(() => {
    const freq = props.recurrence?.frequency;
    return freq === 'monthly' || freq === 'quarterly';
  });

  // Get effective time - use recurrence.time if set, otherwise extract from startDate
  const effectiveTime = createMemo(() => {
    if (props.recurrence?.time) {
      return props.recurrence.time;
    }
    if (props.startDate) {
      const startDateTime = parseLocalDateTime(props.startDate);
      if (!isNaN(startDateTime.getTime())) {
        const hours = String(startDateTime.getHours()).padStart(2, '0');
        const minutes = String(startDateTime.getMinutes()).padStart(2, '0');
        return `${hours}:${minutes}`;
      }
    }
    return '09:00';
  });

  const handleFrequencyChange = (frequency: RecurrenceFrequency) => {
    const current = props.recurrence || { frequency: 'weekly' };
    props.onRecurrenceChange({
      ...current,
      frequency,
      // Reset day selections when frequency changes
      daysOfWeek:
        frequency === 'weekly' || frequency === 'biweekly' ? current.daysOfWeek : undefined,
      dayOfMonth:
        frequency === 'monthly' || frequency === 'quarterly' ? current.dayOfMonth : undefined,
    });
  };

  const handleDayOfWeekToggle = (day: number) => {
    const current = props.recurrence || { frequency: 'weekly' };
    const currentDays = current.daysOfWeek || [];

    // Toggle the day in the array
    const newDays = currentDays.includes(day)
      ? currentDays.filter((d) => d !== day)
      : [...currentDays, day].sort((a, b) => a - b);

    // Ensure at least one day is selected
    if (newDays.length === 0) return;

    props.onRecurrenceChange({
      ...current,
      daysOfWeek: newDays,
    });
  };

  const handleDayOfMonthChange = (day: number) => {
    const current = props.recurrence || { frequency: 'monthly' };
    props.onRecurrenceChange({
      ...current,
      dayOfMonth: day,
    });
  };

  const handleTimeChange = (time: string) => {
    const current = props.recurrence || { frequency: 'weekly' };
    props.onRecurrenceChange({
      ...current,
      time,
    });
  };

  const inputStyle = {
    width: '100%',
    padding: tempoDesign.spacing.sm,
    background: tempoDesign.colors.background,
    border: `1px solid ${tempoDesign.colors.input}`,
    'border-radius': tempoDesign.radius.md,
    'font-size': tempoDesign.typography.sizes.sm,
    'font-family': tempoDesign.typography.fontFamily,
    color: tempoDesign.colors.foreground,
    outline: 'none',
  };

  const labelStyle = {
    display: 'block',
    'margin-bottom': tempoDesign.spacing.xs,
    'font-size': tempoDesign.typography.sizes.xs,
    'font-weight': tempoDesign.typography.weights.medium,
    color: tempoDesign.colors.mutedForeground,
  };

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: tempoDesign.spacing.md,
        padding: tempoDesign.spacing.md,
        background: tempoDesign.colors.secondary,
        'border-radius': tempoDesign.radius.lg,
        border: props.enabled
          ? `1px solid ${tempoDesign.colors.primary}40`
          : '1px solid transparent',
      }}
    >
      {/* Toggle Header */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: tempoDesign.spacing.sm,
          cursor: 'pointer',
        }}
        onClick={() => {
          const newEnabled = !props.enabled;
          props.onEnabledChange(newEnabled);
          // Initialize with defaults when enabling
          if (newEnabled && !props.recurrence) {
            // Extract time from startDate if available, otherwise default to 09:00
            let defaultTime = '09:00';
            if (props.startDate) {
              const startDateTime = parseLocalDateTime(props.startDate);
              if (!isNaN(startDateTime.getTime())) {
                const hours = String(startDateTime.getHours()).padStart(2, '0');
                const minutes = String(startDateTime.getMinutes()).padStart(2, '0');
                defaultTime = `${hours}:${minutes}`;
              }
            }
            props.onRecurrenceChange({
              frequency: 'weekly',
              daysOfWeek: [new Date().getDay()],
              time: defaultTime,
            });
          }
        }}
      >
        <NeoCheckbox
          checked={props.enabled}
          onChange={(checked) => {
            props.onEnabledChange(checked);
            // Initialize with defaults when enabling
            if (checked && !props.recurrence) {
              let defaultTime = '09:00';
              if (props.startDate) {
                const startDateTime = parseLocalDateTime(props.startDate);
                if (!isNaN(startDateTime.getTime())) {
                  const hours = String(startDateTime.getHours()).padStart(2, '0');
                  const minutes = String(startDateTime.getMinutes()).padStart(2, '0');
                  defaultTime = `${hours}:${minutes}`;
                }
              }
              props.onRecurrenceChange({
                frequency: 'weekly',
                daysOfWeek: [new Date().getDay()],
                time: defaultTime,
              });
            }
          }}
          size="sm"
          aria-label="Enable recurring"
        />
        <Repeat
          size={16}
          weight={props.enabled ? 'duotone' : 'regular'}
          color={props.enabled ? tempoDesign.colors.primary : tempoDesign.colors.mutedForeground}
        />
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.medium,
            color: props.enabled
              ? tempoDesign.colors.foreground
              : tempoDesign.colors.mutedForeground,
          }}
        >
          Make this recurring (Cadence)
        </span>
      </div>

      {/* Configuration Fields - Only shown when enabled */}
      <Show when={props.enabled}>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            gap: tempoDesign.spacing.md,
            'padding-top': tempoDesign.spacing.sm,
            'border-top': `1px solid ${tempoDesign.colors.border}`,
          }}
        >
          {/* Frequency Selector */}
          <div>
            <label style={labelStyle}>Frequency</label>
            <Select
              value={props.recurrence?.frequency || 'weekly'}
              onChange={(value) => handleFrequencyChange(value as RecurrenceFrequency)}
              options={FREQUENCY_OPTIONS}
              aria-label="Recurrence frequency"
            />
          </div>

          {/* Day of Week Selector (for weekly/biweekly) */}
          <Show when={showDayOfWeek()}>
            <div>
              <label style={labelStyle}>Days of Week (select one or more)</label>
              <div
                style={{
                  display: 'flex',
                  gap: tempoDesign.spacing.xs,
                }}
              >
                <For each={DAYS_OF_WEEK}>
                  {(day) => {
                    const isSelected = () =>
                      props.recurrence?.daysOfWeek?.includes(day.value) ?? false;
                    return (
                      <button
                        type="button"
                        onClick={() => handleDayOfWeekToggle(day.value)}
                        title={day.full}
                        style={{
                          width: '36px',
                          height: '36px',
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'center',
                          background: isSelected()
                            ? tempoDesign.colors.primary
                            : tempoDesign.colors.background,
                          color: isSelected()
                            ? tempoDesign.colors.primaryForeground
                            : tempoDesign.colors.foreground,
                          border: `1px solid ${isSelected() ? tempoDesign.colors.primary : tempoDesign.colors.input}`,
                          'border-radius': tempoDesign.radius.md,
                          'font-size': tempoDesign.typography.sizes.sm,
                          'font-weight': isSelected()
                            ? tempoDesign.typography.weights.semibold
                            : tempoDesign.typography.weights.normal,
                          cursor: 'pointer',
                          transition: `all ${tempoDesign.transitions.fast}`,
                        }}
                      >
                        {day.label}
                      </button>
                    );
                  }}
                </For>
              </div>
            </div>
          </Show>

          {/* Day of Month Selector (for monthly/quarterly) */}
          <Show when={showDayOfMonth()}>
            <div>
              <label style={labelStyle}>Day of Month</label>
              <Select
                value={String(props.recurrence?.dayOfMonth || 1)}
                onChange={(value) => handleDayOfMonthChange(parseInt(value, 10))}
                options={Array.from({ length: 31 }, (_, i) => ({
                  value: String(i + 1),
                  label: `${i + 1}${i + 1 === 1 ? 'st' : i + 1 === 2 ? 'nd' : i + 1 === 3 ? 'rd' : 'th'}`,
                }))}
                aria-label="Day of month"
              />
            </div>
          </Show>

          {/* Time and Duration Row */}
          <Grid columns={2} gap="md">
            {/* Time Picker */}
            <div>
              <label style={labelStyle}>
                <span
                  style={{
                    display: 'inline-flex',
                    'align-items': 'center',
                    gap: '4px',
                  }}
                >
                  <Clock size={12} style={{ position: 'relative', top: '-1px' }} />
                  <span>Time</span>
                </span>
              </label>
              <input
                type="time"
                value={effectiveTime()}
                onChange={(e) => handleTimeChange(e.currentTarget.value)}
                style={inputStyle}
              />
            </div>

            {/* Duration */}
            <div>
              <label style={labelStyle}>
                <span
                  style={{
                    display: 'inline-flex',
                    'align-items': 'center',
                    gap: '4px',
                  }}
                >
                  <Timer size={12} style={{ position: 'relative', top: '-1px' }} />
                  <span>Duration</span>
                </span>
              </label>
              <Select
                value={String(props.durationMinutes || 30)}
                onChange={(value) => props.onDurationChange(parseInt(value, 10))}
                options={[
                  ...DURATION_PRESETS.map((mins) => ({
                    value: String(mins),
                    label:
                      mins < 60
                        ? `${mins} min`
                        : `${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}m` : ''}`,
                  })),
                  // Add custom option if current value isn't a preset
                  ...(props.durationMinutes && !DURATION_PRESETS.includes(props.durationMinutes)
                    ? [
                        {
                          value: String(props.durationMinutes),
                          label: `${props.durationMinutes} min (custom)`,
                        },
                      ]
                    : []),
                ]}
                aria-label="Duration"
              />
            </div>
          </Grid>

          {/* Summary */}
          <div
            style={{
              'font-size': tempoDesign.typography.sizes.xs,
              color: tempoDesign.colors.mutedForeground,
              'font-style': 'italic',
            }}
          >
            {(() => {
              const freq = props.recurrence?.frequency;
              const daysOfWeek = props.recurrence?.daysOfWeek;
              const dom = props.recurrence?.dayOfMonth;
              const time = effectiveTime();
              const duration = props.durationMinutes || 30;

              // Format multiple days of week
              const dayNames = daysOfWeek?.map((dow) => DAYS_OF_WEEK[dow].full) || [];
              const formattedDays =
                dayNames.length === 0
                  ? ''
                  : dayNames.length === 1
                    ? dayNames[0]
                    : dayNames.length === 7
                      ? 'day'
                      : dayNames.slice(0, -1).join(', ') + ' and ' + dayNames[dayNames.length - 1];

              const ordinal = dom
                ? `${dom}${dom === 1 ? 'st' : dom === 2 ? 'nd' : dom === 3 ? 'rd' : 'th'}`
                : '';

              switch (freq) {
                case 'daily':
                  return `Every day at ${time} (${duration} min)`;
                case 'weekly':
                  return `Every ${formattedDays} at ${time} (${duration} min)`;
                case 'biweekly':
                  return `Every other ${formattedDays} at ${time} (${duration} min)`;
                case 'monthly':
                  return `Every ${ordinal} of the month at ${time} (${duration} min)`;
                case 'quarterly':
                  return `Every quarter on the ${ordinal} at ${time} (${duration} min)`;
                default:
                  return '';
              }
            })()}
          </div>
        </div>
      </Show>
    </div>
  );
};
