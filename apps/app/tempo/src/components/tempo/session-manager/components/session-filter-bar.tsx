/**
 * SessionFilterBar Component - S-Tier Design
 *
 * Clean pill-style filter tabs with subtle active states.
 * Status colors for context, not decoration.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show } from 'solid-js';
import { tempoDesign } from '../../theme/tempo-design';
import type { SessionStatus } from '../../lib/types';

interface SessionFilterBarProps {
  activeFilter: SessionStatus | 'all';
  onFilterChange: (filter: SessionStatus | 'all') => void;
  sessionCounts?: {
    all: number;
    planned: number;
    'in-progress': number;
    completed: number;
    incomplete: number;
    archived: number;
  };
}

interface FilterOption {
  value: SessionStatus | 'all';
  label: string;
  color: string;
}

const FILTER_OPTIONS: FilterOption[] = [
  { value: 'all', label: 'All', color: tempoDesign.colors.foreground },
  { value: 'planned', label: 'Planned', color: tempoDesign.colors.amber[600] },
  { value: 'in-progress', label: 'Active', color: tempoDesign.colors.primary },
  { value: 'incomplete', label: 'Incomplete', color: '#EF4444' },
  { value: 'completed', label: 'Done', color: tempoDesign.colors.frog },
  { value: 'archived', label: 'Archived', color: tempoDesign.colors.mutedForeground },
];

export const SessionFilterBar: Component<SessionFilterBarProps> = (props) => {
  const getCount = (filter: SessionStatus | 'all'): number => {
    if (!props.sessionCounts) return 0;
    return props.sessionCounts[filter];
  };

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: '4px',
        padding: '4px',
        background: tempoDesign.colors.secondary,
        'border-radius': '12px',
        'overflow-x': 'auto',
        'scrollbar-width': 'none',
      }}
    >
      <For each={FILTER_OPTIONS}>
        {(option) => {
          const isActive = () => props.activeFilter === option.value;
          const count = () => getCount(option.value);

          return (
            <button
              type="button"
              onClick={() => props.onFilterChange(option.value)}
              style={{
                'flex-shrink': 0,
                display: 'flex',
                'align-items': 'center',
                gap: '6px',
                padding: '8px 14px',
                'border-radius': '8px',
                'font-size': '13px',
                'font-weight': isActive() ? '600' : '500',
                background: isActive() ? tempoDesign.colors.card : 'transparent',
                color: isActive() ? option.color : tempoDesign.colors.mutedForeground,
                border: 'none',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                'box-shadow': isActive() ? '0 1px 3px rgba(0, 0, 0, 0.2)' : 'none',
              }}
            >
              <span>{option.label}</span>
              <Show when={count() > 0}>
                <span
                  style={{
                    'font-size': '12px',
                    'font-weight': '600',
                    'font-family': tempoDesign.typography.monoFamily,
                    color: isActive() ? option.color : tempoDesign.colors.mutedForeground,
                    opacity: isActive() ? 1 : 0.7,
                  }}
                >
                  {count()}
                </span>
              </Show>
            </button>
          );
        }}
      </For>
    </div>
  );
};
