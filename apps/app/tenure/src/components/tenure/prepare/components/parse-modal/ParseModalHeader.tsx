/**
 * ParseModalHeader - Icon, title, and subtitle for the parse progress modal
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show } from 'solid-js';
import type { ParseStep, ParseModalTheme } from './types';

interface ParseModalHeaderProps {
  step: ParseStep;
  statusMessage: string;
  errorMessage?: string;
  theme: ParseModalTheme;
}

export const ParseModalHeader: Component<ParseModalHeaderProps> = (props) => {
  const bg = () =>
    props.step === 'complete'
      ? `${props.theme.colors.success}20`
      : props.step === 'error'
        ? `${props.theme.colors.error}20`
        : `${props.theme.colors.primary}15`;

  return (
    <div style={{ 'margin-bottom': '32px' }}>
      <Show when={props.step === 'complete' || props.step === 'error'}>
        <div
          style={{
            width: '64px',
            height: '64px',
            'border-radius': '50%',
            background: bg(),
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            margin: '0 auto 16px',
            animation: 'scaleIn 0.4s ease-out',
          }}
        >
          <Show when={props.step === 'complete'}>
            <svg
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              stroke={props.theme.colors.success}
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </Show>
          <Show when={props.step === 'error'}>
            <svg
              width="32"
              height="32"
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
        </div>
      </Show>

      <Show when={props.step !== 'complete' && props.step !== 'error'}>
        <div
          style={{
            width: '64px',
            height: '64px',
            'border-radius': '50%',
            background: `${props.theme.colors.primary}15`,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            margin: '0 auto 16px',
          }}
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke={props.theme.colors.primary}
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            style={{ animation: 'spin 1.5s linear infinite' }}
          >
            <path d="M21 12a9 9 0 1 1-6.219-8.56" />
          </svg>
        </div>
      </Show>

      <h2
        style={{
          margin: 0,
          'font-size': '22px',
          'font-weight': 700,
          color: props.theme.colors.text,
          'font-family': props.theme.fonts.heading,
        }}
      >
        <Show when={props.step === 'complete'}>Resume Parsed!</Show>
        <Show when={props.step === 'error'}>Parsing Failed</Show>
        <Show when={props.step !== 'complete' && props.step !== 'error'}>Parsing Your Resume</Show>
      </h2>
      <p
        style={{
          margin: '8px 0 0',
          'font-size': '14px',
          color: props.theme.colors.textMuted,
          'font-family': props.theme.fonts.body,
        }}
      >
        {props.step === 'error'
          ? props.errorMessage || 'Something went wrong'
          : props.statusMessage}
      </p>
    </div>
  );
};
