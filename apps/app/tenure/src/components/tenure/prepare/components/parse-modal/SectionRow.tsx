/**
 * SectionRow - Individual AI section progress indicator for the parse modal
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show } from 'solid-js';
import { calmTokens } from '@/theme/calm-tokens';
import type { SectionProgress, ParseModalTheme } from './types';

interface SectionRowProps {
  section: SectionProgress;
  theme: ParseModalTheme;
}

export const SectionRow: Component<SectionRowProps> = (props) => {
  const isDone = () => props.section.status === 'complete';
  const isError = () => props.section.status === 'error';
  const isActive = () => props.section.status === 'parsing';

  const bg = () =>
    isActive() ? `${props.theme.colors.primary}10` : calmTokens.colors.surfaceLight;

  const border = () =>
    isDone()
      ? `${props.theme.colors.success}30`
      : isError()
        ? `${props.theme.colors.error}30`
        : isActive()
          ? `${props.theme.colors.primary}20`
          : props.theme.colors.border;

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: '10px',
        padding: '8px 12px',
        'border-radius': '8px',
        background: bg(),
        border: `1px solid ${border()}`,
        transition: 'all 0.3s ease',
      }}
    >
      <div
        style={{
          width: '20px',
          height: '20px',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
        }}
      >
        <Show when={isDone()}>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke={props.theme.colors.success}
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </Show>
        <Show when={isError()}>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke={props.theme.colors.error}
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </Show>
        <Show when={isActive()}>
          <div
            style={{
              width: '10px',
              height: '10px',
              'border-radius': '50%',
              background: props.theme.colors.primary,
              animation: 'pulse 1.5s ease-in-out infinite',
            }}
          />
        </Show>
        <Show when={props.section.status === 'pending'}>
          <div
            style={{
              width: '10px',
              height: '10px',
              'border-radius': '50%',
              background: props.theme.colors.border,
            }}
          />
        </Show>
      </div>

      <span
        style={{
          'font-size': '13px',
          color: isDone()
            ? props.theme.colors.success
            : isError()
              ? props.theme.colors.error
              : props.theme.colors.text,
          'font-weight': isActive() ? 600 : 400,
        }}
      >
        {props.section.label}
      </span>

      <div style={{ flex: 1 }} />

      <span
        style={{
          'font-size': '11px',
          color: props.theme.colors.textMuted,
          'text-transform': 'capitalize',
        }}
      >
        {props.section.status}
      </span>
    </div>
  );
};
