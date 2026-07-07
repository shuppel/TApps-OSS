/**
 * ModalActions - Complete / Retry / Cancel buttons for parse modal
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show } from 'solid-js';
import type { ParseStep, ParseModalTheme } from './types';

interface ModalActionsProps {
  step: ParseStep;
  onClose: () => void;
  onRetry?: () => void;
  theme: ParseModalTheme;
}

export const ModalActions: Component<ModalActionsProps> = (props) => {
  const btnStyle = (variant: 'primary' | 'secondary') =>
    variant === 'primary'
      ? {
          padding: '12px 32px',
          background: props.theme.colors.primary,
          border: 'none',
          'border-radius': '10px',
          color: props.theme.colors.textOnPrimary,
          'font-size': '15px',
          'font-weight': 600,
          cursor: 'pointer' as const,
          transition: 'all 0.2s ease',
        }
      : {
          padding: '12px 32px',
          background: 'transparent',
          border: `1px solid ${props.theme.colors.border}`,
          'border-radius': '10px',
          color: props.theme.colors.textMuted,
          'font-size': '15px',
          'font-weight': 600,
          cursor: 'pointer' as const,
          transition: 'all 0.2s ease',
        };

  return (
    <div style={{ display: 'flex', gap: '12px', 'justify-content': 'center' }}>
      <Show when={props.step === 'complete'}>
        <button onClick={() => props.onClose()} style={btnStyle('primary')}>
          View My Resume
        </button>
      </Show>

      <Show when={props.step === 'error'}>
        <button onClick={() => props.onRetry?.()} style={btnStyle('primary')}>
          Try Again
        </button>
        <button onClick={() => props.onClose()} style={btnStyle('secondary')}>
          Cancel
        </button>
      </Show>
    </div>
  );
};
