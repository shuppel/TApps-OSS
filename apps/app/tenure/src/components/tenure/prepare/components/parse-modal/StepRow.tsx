/**
 * StepRow - Individual step indicator for the parse progress modal
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For } from 'solid-js';
import { calmTokens } from '@/theme/calm-tokens';
import type { ParseModalTheme } from './types';

interface StepRowProps {
  label: string;
  description: string;
  stepNum: number;
  isComplete: boolean;
  isCurrent: boolean;
  showDots?: boolean;
  theme: ParseModalTheme;
}

export const StepRow: Component<StepRowProps> = (props) => {
  const bg = () =>
    props.isCurrent
      ? `${props.theme.colors.primary}10`
      : props.isComplete
        ? `${props.theme.colors.success}08`
        : calmTokens.colors.surfaceLight;

  const borderColor = () =>
    props.isCurrent
      ? `${props.theme.colors.primary}30`
      : props.isComplete
        ? `${props.theme.colors.success}20`
        : props.theme.colors.border;

  const iconBg = () =>
    props.isComplete
      ? props.theme.colors.success
      : props.isCurrent
        ? props.theme.colors.primary
        : calmTokens.colors.border;

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: '16px',
        padding: '12px 16px',
        'border-radius': '12px',
        background: bg(),
        border: `1px solid ${borderColor()}`,
        transition: 'all 0.3s ease',
        opacity: props.isComplete || props.isCurrent ? 1 : 0.5,
      }}
    >
      <div
        style={{
          width: '32px',
          height: '32px',
          'border-radius': '50%',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          'flex-shrink': 0,
          background: iconBg(),
          transition: 'all 0.3s ease',
        }}
      >
        <Show when={props.isComplete}>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="white"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </Show>
        <Show when={!props.isComplete}>
          <span
            style={{
              color: props.isCurrent ? 'white' : props.theme.colors.textMuted,
              'font-size': '13px',
              'font-weight': 700,
            }}
          >
            {props.stepNum}
          </span>
        </Show>
      </div>

      <div style={{ 'text-align': 'left', flex: 1 }}>
        <div
          style={{
            'font-size': '14px',
            'font-weight': 600,
            color: props.isComplete
              ? props.theme.colors.success
              : props.isCurrent
                ? props.theme.colors.text
                : props.theme.colors.textMuted,
          }}
        >
          {props.label}
        </div>
        <Show when={props.isCurrent}>
          <div
            style={{
              'font-size': '12px',
              color: props.theme.colors.textMuted,
              'margin-top': '2px',
            }}
          >
            {props.description}
          </div>
        </Show>
      </div>

      <Show when={props.showDots}>
        <div style={{ display: 'flex', gap: '3px' }}>
          <For each={[0, 1, 2]}>
            {(i) => (
              <div
                style={{
                  width: '6px',
                  height: '6px',
                  'border-radius': '50%',
                  background: props.theme.colors.primary,
                  animation: `bounce 1.4s ease-in-out ${i * 0.16}s infinite`,
                }}
              />
            )}
          </For>
        </div>
      </Show>
    </div>
  );
};
