/**
 * ResultSummaryGrid - Four-card summary of parsed resume data
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For } from 'solid-js';
import { calmTokens } from '@/theme/calm-tokens';
import type { ParseResultSummary, ParseModalTheme } from './types';

interface ResultSummaryGridProps {
  summary: ParseResultSummary;
  theme: ParseModalTheme;
}

const CARDS = [
  { key: 'experienceCount', label: 'Experiences', icon: '💼' },
  { key: 'skillsCount', label: 'Skills', icon: '🛠️' },
  { key: 'educationCount', label: 'Education', icon: '🎓' },
  { key: 'certificationsCount', label: 'Certs', icon: '📜' },
] as const;

export const ResultSummaryGrid: Component<ResultSummaryGridProps> = (props) => (
  <div
    style={{
      display: 'grid',
      'grid-template-columns': 'repeat(4, 1fr)',
      gap: '12px',
      'margin-bottom': '28px',
    }}
  >
    <For each={CARDS}>
      {(c) => (
        <div
          style={{
            padding: '16px 12px',
            background: calmTokens.colors.surfaceLight,
            'border-radius': '12px',
            border: `1px solid ${props.theme.colors.border}`,
          }}
        >
          <div style={{ 'font-size': '24px', 'margin-bottom': '4px' }}>{c.icon}</div>
          <div
            style={{ 'font-size': '24px', 'font-weight': 700, color: props.theme.colors.primary }}
          >
            {props.summary[c.key]}
          </div>
          <div
            style={{
              'font-size': '12px',
              color: props.theme.colors.textMuted,
              'margin-top': '2px',
            }}
          >
            {c.label}
          </div>
        </div>
      )}
    </For>
  </div>
);
