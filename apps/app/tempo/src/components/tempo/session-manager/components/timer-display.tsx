/**
 * TimerDisplay Component
 *
 * Large countdown timer display with individual digit styling.
 * Shows MM:SS format with optional "Hurry!" badge when time is low.
 *
 * Single Responsibility: Render timer digits. No state, no logic.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Show } from 'solid-js';
import { tempoDesign } from '../../theme/tempo-design';

export interface TimerDisplayProps {
  /** Formatted time string in "MM:SS" format */
  time: string;
  /** Show red/danger styling when time is low */
  showRed?: boolean;
  /** Hide the "Hurry!" badge even when showRed is true */
  hideHurryBadge?: boolean;
}

export const TimerDisplay = (props: TimerDisplayProps) => {
  const minutes = () => props.time.split(':')[0] || '00';
  const seconds = () => props.time.split(':')[1] || '00';

  const digitStyle = {
    'font-size': tempoDesign.typography.sizes['4xl'],
    'line-height': '1',
  };

  const separatorStyle = {
    'font-size': tempoDesign.typography.sizes['3xl'],
    margin: '0 4px',
    'line-height': '1',
  };

  return (
    <div style={{ display: 'flex', 'align-items': 'center', 'justify-content': 'center' }}>
      <span
        style={{
          'font-family': tempoDesign.typography.fontFamily,
          'font-weight': 'bold',
          'letter-spacing': '-0.025em',
          position: 'relative',
          display: 'flex',
          'align-items': 'center',
          color: props.showRed ? tempoDesign.colors.destructive : tempoDesign.colors.primary,
        }}
      >
        <span style={digitStyle}>{minutes()[0]}</span>
        <span style={digitStyle}>{minutes()[1]}</span>
        <span style={separatorStyle}>:</span>
        <span style={digitStyle}>{seconds()[0]}</span>
        <span style={digitStyle}>{seconds()[1]}</span>
        <Show when={props.showRed && !props.hideHurryBadge}>
          <span
            style={{
              position: 'absolute',
              top: '-8px',
              right: '-24px',
              'font-size': tempoDesign.typography.sizes.xs,
              'font-weight': tempoDesign.typography.weights.medium,
              background: tempoDesign.colors.destructive,
              color: 'white',
              padding: '2px 6px',
              'border-radius': tempoDesign.radius.full,
              animation: 'bounce 1s infinite',
            }}
          >
            Hurry!
          </span>
        </Show>
      </span>
    </div>
  );
};
