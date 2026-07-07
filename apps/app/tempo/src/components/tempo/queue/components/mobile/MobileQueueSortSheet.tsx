/**
 * MobileQueueSortSheet - Sort options bottom sheet
 *
 * Allows users to choose how tasks are sorted in the queue view.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show } from 'solid-js';
import { Sparkle, SortAscending, SortDescending, Lightning, Brain, Check } from 'phosphor-solid';
import { tempoDesign } from '../../../theme/tempo-design';
import { mobileTokens } from '@shared/ui';
import { haptics } from '@/lib/haptics';
import { MobileBottomSheet } from './MobileBottomSheet';
import type { QueueSortMode } from '../../types';
import { SORT_MODE_CONFIG } from '../../types';

interface MobileQueueSortSheetProps {
  /** Whether the sheet is open */
  isOpen: boolean;
  /** Callback when the sheet should close */
  onClose: () => void;
  /** Current sort mode */
  currentSort: QueueSortMode;
  /** Callback when sort mode changes */
  onSortChange: (sort: QueueSortMode) => void;
}

interface SortOption {
  mode: QueueSortMode;
  icon: typeof Sparkle;
}

const SORT_OPTIONS: SortOption[] = [
  { mode: 'smart', icon: Sparkle },
  { mode: 'newest', icon: SortDescending },
  { mode: 'oldest', icon: SortAscending },
  { mode: 'quick-wins', icon: Lightning },
  { mode: 'deep-work', icon: Brain },
];

export const MobileQueueSortSheet: Component<MobileQueueSortSheetProps> = (props) => {
  const handleSortSelect = (mode: QueueSortMode) => {
    haptics.selection();
    props.onSortChange(mode);
    props.onClose();
  };

  return (
    <MobileBottomSheet isOpen={props.isOpen} onClose={props.onClose} title="Sort By">
      <div
        style={{
          padding: mobileTokens.spacing.sm,
        }}
      >
        <For each={SORT_OPTIONS}>
          {(option) => {
            const config = SORT_MODE_CONFIG[option.mode];
            const isActive = () => props.currentSort === option.mode;
            const Icon = option.icon;

            return (
              <button
                type="button"
                onClick={() => handleSortSelect(option.mode)}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: mobileTokens.spacing.md,
                  width: '100%',
                  height: '56px',
                  padding: `0 ${mobileTokens.spacing.lg}`,
                  'border-radius': mobileTokens.radii.lg,
                  border: 'none',
                  background: isActive() ? `${tempoDesign.colors.primary}20` : 'transparent',
                  color: isActive() ? tempoDesign.colors.primary : tempoDesign.colors.foreground,
                  cursor: 'pointer',
                  '-webkit-tap-highlight-color': 'transparent',
                  'touch-action': 'manipulation',
                  transition: `all ${tempoDesign.transitions.fast}`,
                }}
              >
                <Icon size={22} weight={isActive() ? 'fill' : 'regular'} />

                <div
                  style={{
                    flex: 1,
                    'text-align': 'left',
                  }}
                >
                  <div
                    style={{
                      'font-size': tempoDesign.typography.sizes.base,
                      'font-weight': isActive()
                        ? tempoDesign.typography.weights.semibold
                        : tempoDesign.typography.weights.normal,
                    }}
                  >
                    {config.label}
                  </div>
                  <div
                    style={{
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: isActive()
                        ? `${tempoDesign.colors.primary}CC`
                        : tempoDesign.colors.mutedForeground,
                      'margin-top': '2px',
                    }}
                  >
                    {config.description}
                  </div>
                </div>

                {/* Checkmark for active option */}
                <Show when={isActive()}>
                  <Check size={20} weight="bold" color={tempoDesign.colors.primary} />
                </Show>
              </button>
            );
          }}
        </For>
      </div>
    </MobileBottomSheet>
  );
};

export default MobileQueueSortSheet;
