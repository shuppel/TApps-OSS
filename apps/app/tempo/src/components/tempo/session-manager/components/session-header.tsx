/**
 * SessionHeader Component - S-Tier Design
 *
 * Clean, informative header that doesn't compete with the session content.
 * Date is the anchor, metadata is secondary, action is clear.
 *
 * Design Philosophy:
 * - Date as primary identifier
 * - Duration info is glanceable, not prominent
 * - Status is ambient awareness
 * - Single clear action
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type { JSX } from 'solid-js';
import { Show, Switch, Match } from 'solid-js';
import { Button } from '../../ui/button';
import { FileText, CheckCircle, Clock, Circle } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { format } from 'date-fns';

export interface SessionHeaderProps {
  date: string;
  totalDuration: number;
  workDuration: number;
  breakDuration: number;
  isSessionComplete: boolean;
  hasActiveTimeBox: boolean;
  hasDebrief: boolean;
  onOpenDebrief: () => void;
  children?: JSX.Element;
}

/**
 * Format duration compactly
 */
const formatDuration = (minutes: number): string => {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
};

/**
 * Status Indicator - Minimal, clear
 */
const StatusIndicator = (props: { isComplete: boolean; isActive: boolean }) => {
  return (
    <Switch>
      <Match when={props.isComplete}>
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '6px',
            color: tempoDesign.colors.frog,
          }}
        >
          <CheckCircle size={14} weight="fill" />
          <span style={{ 'font-size': '12px', 'font-weight': '500' }}>Complete</span>
        </div>
      </Match>
      <Match when={props.isActive}>
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '6px',
            color: tempoDesign.colors.primary,
          }}
        >
          <Clock size={14} weight="fill" />
          <span style={{ 'font-size': '12px', 'font-weight': '500' }}>In Progress</span>
        </div>
      </Match>
      <Match when={true}>
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '6px',
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          <Circle size={14} weight="regular" />
          <span style={{ 'font-size': '12px', 'font-weight': '500' }}>Planned</span>
        </div>
      </Match>
    </Switch>
  );
};

/**
 * Duration Pill - Subtle, informative
 */
const DurationPill = (props: { label: string; value: string }) => (
  <div
    style={{
      display: 'flex',
      'align-items': 'center',
      gap: '4px',
      'font-size': '12px',
    }}
  >
    <span style={{ color: tempoDesign.colors.mutedForeground }}>{props.label}</span>
    <span
      style={{
        color: tempoDesign.colors.foreground,
        'font-family': tempoDesign.typography.monoFamily,
        'font-weight': '500',
      }}
    >
      {props.value}
    </span>
  </div>
);

export const SessionHeader = (props: SessionHeaderProps) => {
  return (
    <div
      style={{
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.border}`,
        'border-radius': '16px',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '20px 24px',
          display: 'flex',
          'align-items': 'flex-start',
          'justify-content': 'space-between',
          gap: '16px',
          'flex-wrap': 'wrap',
        }}
      >
        {/* Left: Date and metadata */}
        <div style={{ display: 'flex', 'flex-direction': 'column', gap: '10px' }}>
          {/* Date - Primary */}
          <h1
            style={{
              'font-size': '18px',
              'font-weight': '600',
              color: tempoDesign.colors.foreground,
              margin: 0,
              'line-height': '1.3',
            }}
          >
            {format(new Date(props.date), 'EEEE, MMMM d')}
          </h1>

          {/* Metadata row */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '16px',
              'flex-wrap': 'wrap',
            }}
          >
            <StatusIndicator
              isComplete={props.isSessionComplete}
              isActive={props.hasActiveTimeBox}
            />

            <div
              style={{
                width: '1px',
                height: '12px',
                background: tempoDesign.colors.border,
              }}
            />

            <DurationPill label="Total" value={formatDuration(props.totalDuration)} />

            <div
              style={{
                width: '1px',
                height: '12px',
                background: tempoDesign.colors.border,
              }}
            />

            <DurationPill label="Work" value={formatDuration(props.workDuration)} />

            <Show when={props.breakDuration > 0}>
              <div
                style={{
                  width: '1px',
                  height: '12px',
                  background: tempoDesign.colors.border,
                }}
              />
              <DurationPill label="Breaks" value={formatDuration(props.breakDuration)} />
            </Show>
          </div>
        </div>

        {/* Right: Debrief button */}
        <Button
          size="sm"
          onClick={props.onOpenDebrief}
          style={{
            background: props.hasDebrief ? 'transparent' : tempoDesign.colors.primary,
            color: props.hasDebrief ? tempoDesign.colors.foreground : '#fff',
            border: props.hasDebrief ? `1px solid ${tempoDesign.colors.border}` : 'none',
            'font-weight': '500',
            padding: '8px 14px',
            'border-radius': '8px',
            gap: '6px',
            'flex-shrink': 0,
          }}
        >
          <FileText size={14} />
          {props.hasDebrief ? 'View Debrief' : 'Debrief'}
        </Button>
      </div>

      {/* Children (Metrics) */}
      <Show when={props.children}>
        <div
          style={{
            padding: '0 24px 20px',
            'border-top': `1px solid ${tempoDesign.colors.border}40`,
            'margin-top': '-4px',
            'padding-top': '16px',
          }}
        >
          {props.children}
        </div>
      </Show>
    </div>
  );
};
