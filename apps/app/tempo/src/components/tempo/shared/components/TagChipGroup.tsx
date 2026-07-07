/**
 * TagChipGroup - Display a group of tag chips with overflow handling
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show, createSignal } from 'solid-js';
import { TagChip } from './TagChip';
import { tempoDesign } from '../../theme/tempo-design';

export interface TagChipGroupProps {
  tags: string[];
  onRemove?: (tag: string) => void;
  onClick?: (tag: string) => void;
  size?: 'sm' | 'md';
  maxVisible?: number;
  showIcon?: boolean;
}

export const TagChipGroup: Component<TagChipGroupProps> = (props) => {
  const maxVisible = () => props.maxVisible || 5;
  const visibleTags = () => props.tags.slice(0, maxVisible());
  const overflowCount = () => Math.max(0, props.tags.length - maxVisible());
  const [showAll, setShowAll] = createSignal(false);

  const displayTags = () => (showAll() ? props.tags : visibleTags());

  return (
    <div
      style={{
        display: 'flex',
        'flex-wrap': 'wrap',
        gap: tempoDesign.spacing.xs,
        'align-items': 'center',
      }}
    >
      <For each={displayTags()}>
        {(tag) => (
          <TagChip
            tag={tag}
            size={props.size}
            showIcon={props.showIcon}
            onRemove={props.onRemove ? () => props.onRemove!(tag) : undefined}
            onClick={props.onClick ? () => props.onClick!(tag) : undefined}
          />
        )}
      </For>
      <Show when={!showAll() && overflowCount() > 0}>
        <button
          onClick={() => setShowAll(true)}
          style={{
            padding: props.size === 'sm' ? '2px 6px' : '4px 8px',
            background: tempoDesign.colors.secondary,
            color: tempoDesign.colors.mutedForeground,
            'border-radius': tempoDesign.radius.full,
            'font-size':
              props.size === 'sm'
                ? tempoDesign.typography.sizes.xs
                : tempoDesign.typography.sizes.sm,
            border: 'none',
            cursor: 'pointer',
          }}
        >
          +{overflowCount()} more
        </button>
      </Show>
      <Show when={showAll() && props.tags.length > maxVisible()}>
        <button
          onClick={() => setShowAll(false)}
          style={{
            padding: props.size === 'sm' ? '2px 6px' : '4px 8px',
            background: 'transparent',
            color: tempoDesign.colors.mutedForeground,
            'font-size': tempoDesign.typography.sizes.xs,
            border: 'none',
            cursor: 'pointer',
          }}
        >
          show less
        </button>
      </Show>
    </div>
  );
};
