/**
 * MobileQueueFilterSheet - Filter & Group options bottom sheet
 *
 * Allows users to filter tasks by tags and group them by different criteria.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createMemo } from 'solid-js';
import { X } from 'phosphor-solid';
import { tempoDesign } from '../../../theme/tempo-design';
import { mobileTokens } from '@shared/ui';
import { haptics } from '@/lib/haptics';
import { MobileBottomSheet } from './MobileBottomSheet';
import { NeoCheckbox } from '../../../ui/neo-checkbox';

/** Group by options for the queue */
export type QueueGroupBy = 'smart' | 'priority' | 'tags';

interface MobileQueueFilterSheetProps {
  /** Whether the sheet is open */
  isOpen: boolean;
  /** Callback when the sheet should close */
  onClose: () => void;
  /** Current group by mode */
  groupBy: QueueGroupBy;
  /** Callback when group by changes */
  onGroupByChange: (groupBy: QueueGroupBy) => void;
  /** All available tags in the queue */
  allTags: string[];
  /** Currently selected tag filters */
  selectedTags: string[];
  /** Callback when a tag is toggled */
  onTagToggle: (tag: string) => void;
  /** Callback to clear all filters */
  onClearFilters: () => void;
}

const GROUP_OPTIONS: { value: QueueGroupBy; label: string }[] = [
  { value: 'smart', label: 'Smart' },
  { value: 'priority', label: 'Priority' },
  { value: 'tags', label: 'Tags' },
];

export const MobileQueueFilterSheet: Component<MobileQueueFilterSheetProps> = (props) => {
  const hasActiveFilters = createMemo(() => props.selectedTags.length > 0);

  const handleGroupByChange = (value: QueueGroupBy) => {
    haptics.selection();
    props.onGroupByChange(value);
  };

  const handleTagToggle = (tag: string) => {
    haptics.selection();
    props.onTagToggle(tag);
  };

  const handleClearFilters = () => {
    haptics.medium();
    props.onClearFilters();
  };

  return (
    <MobileBottomSheet isOpen={props.isOpen} onClose={props.onClose} title="Filter & Group">
      <div
        style={{
          padding: mobileTokens.spacing.lg,
          display: 'flex',
          'flex-direction': 'column',
          gap: mobileTokens.spacing.xl,
        }}
      >
        {/* Section 1: Group By */}
        <div>
          <h3
            style={{
              margin: `0 0 ${mobileTokens.spacing.md} 0`,
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.mutedForeground,
              'text-transform': 'uppercase',
              'letter-spacing': '0.05em',
            }}
          >
            Group By
          </h3>

          {/* Segmented control */}
          <div
            style={{
              display: 'flex',
              gap: '2px',
              padding: '3px',
              background: tempoDesign.colors.muted,
              'border-radius': mobileTokens.radii.lg,
            }}
          >
            <For each={GROUP_OPTIONS}>
              {(option) => {
                const isActive = () => props.groupBy === option.value;

                return (
                  <button
                    type="button"
                    onClick={() => handleGroupByChange(option.value)}
                    style={{
                      flex: 1,
                      padding: `${mobileTokens.spacing.md} ${mobileTokens.spacing.sm}`,
                      'border-radius': mobileTokens.radii.md,
                      border: 'none',
                      background: isActive() ? tempoDesign.colors.card : 'transparent',
                      color: isActive()
                        ? tempoDesign.colors.foreground
                        : tempoDesign.colors.mutedForeground,
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-weight': isActive()
                        ? tempoDesign.typography.weights.semibold
                        : tempoDesign.typography.weights.normal,
                      cursor: 'pointer',
                      '-webkit-tap-highlight-color': 'transparent',
                      'touch-action': 'manipulation',
                      transition: `all ${tempoDesign.transitions.fast}`,
                      'box-shadow': isActive() ? tempoDesign.shadows.sm : 'none',
                    }}
                  >
                    {option.label}
                  </button>
                );
              }}
            </For>
          </div>
        </div>

        {/* Section 2: Filter by Tags */}
        <Show when={props.allTags.length > 0}>
          <div>
            <h3
              style={{
                margin: `0 0 ${mobileTokens.spacing.md} 0`,
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.mutedForeground,
                'text-transform': 'uppercase',
                'letter-spacing': '0.05em',
              }}
            >
              Filter by Tags
            </h3>

            <div
              style={{
                'max-height': '240px',
                overflow: 'auto',
                '-webkit-overflow-scrolling': 'touch',
                'border-radius': mobileTokens.radii.lg,
                border: `1px solid ${tempoDesign.colors.border}`,
              }}
            >
              <For each={props.allTags}>
                {(tag) => {
                  const isSelected = () => props.selectedTags.includes(tag);

                  return (
                    <button
                      type="button"
                      onClick={() => handleTagToggle(tag)}
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'space-between',
                        width: '100%',
                        padding: `${mobileTokens.spacing.md} ${mobileTokens.spacing.lg}`,
                        border: 'none',
                        'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                        background: isSelected()
                          ? `${tempoDesign.colors.primary}10`
                          : 'transparent',
                        color: tempoDesign.colors.foreground,
                        'font-size': tempoDesign.typography.sizes.sm,
                        cursor: 'pointer',
                        '-webkit-tap-highlight-color': 'transparent',
                        'touch-action': 'manipulation',
                        transition: `all ${tempoDesign.transitions.fast}`,
                      }}
                    >
                      <span
                        style={{
                          color: isSelected()
                            ? tempoDesign.colors.primary
                            : tempoDesign.colors.foreground,
                        }}
                      >
                        #{tag}
                      </span>
                      <NeoCheckbox
                        checked={isSelected()}
                        onChange={() => handleTagToggle(tag)}
                        size="sm"
                      />
                    </button>
                  );
                }}
              </For>
            </div>
          </div>
        </Show>

        {/* No tags message */}
        <Show when={props.allTags.length === 0}>
          <div
            style={{
              padding: mobileTokens.spacing.xl,
              'text-align': 'center',
              color: tempoDesign.colors.mutedForeground,
              'font-size': tempoDesign.typography.sizes.sm,
            }}
          >
            No tags found in your tasks
          </div>
        </Show>

        {/* Clear filters button */}
        <Show when={hasActiveFilters()}>
          <button
            type="button"
            onClick={handleClearFilters}
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              gap: mobileTokens.spacing.sm,
              width: '100%',
              height: mobileTokens.touchTargets.minimum,
              'border-radius': mobileTokens.radii.lg,
              border: `1px solid ${tempoDesign.colors.destructive}`,
              background: 'transparent',
              color: tempoDesign.colors.destructive,
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.medium,
              cursor: 'pointer',
              '-webkit-tap-highlight-color': 'transparent',
              'touch-action': 'manipulation',
              transition: `all ${tempoDesign.transitions.fast}`,
            }}
          >
            <X size={18} />
            Clear Filters ({props.selectedTags.length} active)
          </button>
        </Show>
      </div>
    </MobileBottomSheet>
  );
};

export default MobileQueueFilterSheet;
