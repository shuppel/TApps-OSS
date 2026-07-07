/**
 * MentionChipGroup - Display a group of mention chips (for @mentions)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For } from 'solid-js';
import { At } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';

export interface MentionChipGroupProps {
  mentions: Array<{ entryId: string; entryName: string }>;
  size?: 'sm' | 'md';
}

export const MentionChipGroup: Component<MentionChipGroupProps> = (props) => {
  const chipPadding = () => (props.size === 'sm' ? '4px 8px' : '6px 10px');
  const fontSize = () =>
    props.size === 'sm' ? tempoDesign.typography.sizes.xs : tempoDesign.typography.sizes.sm;

  return (
    <div
      style={{
        display: 'flex',
        'flex-wrap': 'wrap',
        gap: tempoDesign.spacing.xs,
        'align-items': 'center',
      }}
    >
      <For each={props.mentions}>
        {(mention) => (
          <div
            style={{
              display: 'inline-flex',
              'align-items': 'center',
              gap: '4px',
              padding: chipPadding(),
              background: `${tempoDesign.colors.primary}15`,
              border: `1px solid ${tempoDesign.colors.primary}40`,
              'border-radius': tempoDesign.radius.full,
              'font-size': fontSize(),
              'font-weight': tempoDesign.typography.weights.medium,
              color: tempoDesign.colors.primary,
            }}
          >
            <At size={props.size === 'sm' ? 12 : 14} weight="bold" />
            <span>{mention.entryName}</span>
          </div>
        )}
      </For>
    </div>
  );
};
