/**
 * ParseProgressBar - Animated linear progress indicator
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component } from 'solid-js';
import { calmTokens } from '@/theme/calm-tokens';
import type { ParseModalTheme } from './types';

interface ParseProgressBarProps {
  progress: number;
  theme: ParseModalTheme;
}

export const ParseProgressBar: Component<ParseProgressBarProps> = (props) => (
  <>
    <div
      style={{
        width: '100%',
        height: '6px',
        background: calmTokens.colors.border,
        'border-radius': '3px',
        overflow: 'hidden',
        'margin-bottom': '24px',
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          background: `linear-gradient(90deg, ${props.theme.colors.primary}, ${props.theme.colors.secondary})`,
          'border-radius': '3px',
          transform: `scaleX(${props.progress / 100})`,
          'transform-origin': 'left',
          transition: 'transform 0.3s ease',
          'box-shadow': `0 0 8px ${props.theme.colors.primary}40`,
        }}
      />
    </div>
    <p style={{ margin: 0, 'font-size': '13px', color: props.theme.colors.textMuted }}>
      {Math.round(props.progress)}% complete
    </p>
  </>
);
