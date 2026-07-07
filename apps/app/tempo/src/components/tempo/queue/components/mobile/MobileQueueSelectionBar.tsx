/**
 * MobileQueueSelectionBar - Floating selection action bar
 *
 * A pill-shaped floating action bar that appears when tasks are selected,
 * providing batch operations like scheduling and discarding.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show } from 'solid-js';
import { Portal } from 'solid-js/web';
import { CheckSquare, Calendar, CalendarBlank, Trash, X } from 'phosphor-solid';
import { tempoDesign } from '../../../theme/tempo-design';
import { mobileTokens } from '@shared/ui';
import { haptics } from '@/lib/haptics';

interface MobileQueueSelectionBarProps {
  /** Number of selected tasks */
  selectionCount: number;
  /** Total number of tasks in the queue */
  totalCount: number;
  /** Callback to select all tasks */
  onSelectAll: () => void;
  /** Callback to schedule selected tasks for today */
  onScheduleToday: () => void;
  /** Callback to schedule selected tasks for tomorrow */
  onScheduleTomorrow: () => void;
  /** Callback to discard selected tasks */
  onDiscard: () => void;
  /** Callback to cancel selection mode */
  onCancel: () => void;
}

export const MobileQueueSelectionBar: Component<MobileQueueSelectionBarProps> = (props) => {
  const handleSelectAll = () => {
    haptics.light();
    props.onSelectAll();
  };

  const handleScheduleToday = () => {
    haptics.medium();
    props.onScheduleToday();
  };

  const handleScheduleTomorrow = () => {
    haptics.medium();
    props.onScheduleTomorrow();
  };

  const handleDiscard = () => {
    haptics.medium();
    props.onDiscard();
  };

  const handleCancel = () => {
    haptics.light();
    props.onCancel();
  };

  const isAllSelected = () => props.selectionCount === props.totalCount && props.totalCount > 0;

  return (
    <Show when={props.selectionCount > 0}>
      <Portal>
        <div
          style={{
            position: 'fixed',
            bottom: `calc(${mobileTokens.spacing.lg} + ${mobileTokens.safeArea.bottomNavOffset})`,
            left: '50%',
            transform: 'translateX(-50%)',
            'z-index': mobileTokens.zIndex.sticky,
            display: 'flex',
            'align-items': 'center',
            gap: mobileTokens.spacing.xs,
            padding: `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`,
            background: mobileTokens.glass.presets.header.background,
            'backdrop-filter': mobileTokens.glass.presets.header.backdropFilter,
            '-webkit-backdrop-filter': mobileTokens.glass.presets.header.backdropFilter,
            'border-radius': mobileTokens.radii.pill,
            border: mobileTokens.glass.presets.header.border,
            'box-shadow': mobileTokens.glass.shadow.elevated,
          }}
        >
          {/* Selection count text */}
          <span
            style={{
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.medium,
              color: tempoDesign.colors.foreground,
              'white-space': 'nowrap',
              'padding-right': mobileTokens.spacing.sm,
              'border-right': `1px solid ${mobileTokens.glass.border.light}`,
            }}
          >
            {props.selectionCount} selected
          </span>

          {/* Select All button */}
          <button
            type="button"
            onClick={handleSelectAll}
            disabled={isAllSelected()}
            title="Select All"
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              width: mobileTokens.touchTargets.minimum,
              height: mobileTokens.touchTargets.minimum,
              'border-radius': mobileTokens.radii.md,
              border: 'none',
              background: 'transparent',
              color: isAllSelected()
                ? tempoDesign.colors.mutedForeground
                : tempoDesign.colors.foreground,
              cursor: isAllSelected() ? 'not-allowed' : 'pointer',
              opacity: isAllSelected() ? 0.5 : 1,
              '-webkit-tap-highlight-color': 'transparent',
              'touch-action': 'manipulation',
              transition: `all ${tempoDesign.transitions.fast}`,
            }}
            aria-label="Select all tasks"
          >
            <CheckSquare size={22} weight={isAllSelected() ? 'fill' : 'regular'} />
          </button>

          {/* Schedule Today button */}
          <button
            type="button"
            onClick={handleScheduleToday}
            title="Schedule Today"
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              width: mobileTokens.touchTargets.minimum,
              height: mobileTokens.touchTargets.minimum,
              'border-radius': mobileTokens.radii.md,
              border: 'none',
              background: 'transparent',
              color: tempoDesign.colors.primary,
              cursor: 'pointer',
              '-webkit-tap-highlight-color': 'transparent',
              'touch-action': 'manipulation',
              transition: `all ${tempoDesign.transitions.fast}`,
            }}
            aria-label="Schedule selected tasks for today"
          >
            <Calendar size={22} weight="fill" />
          </button>

          {/* Schedule Tomorrow button */}
          <button
            type="button"
            onClick={handleScheduleTomorrow}
            title="Schedule Tomorrow"
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              width: mobileTokens.touchTargets.minimum,
              height: mobileTokens.touchTargets.minimum,
              'border-radius': mobileTokens.radii.md,
              border: 'none',
              background: 'transparent',
              color: tempoDesign.colors.foreground,
              cursor: 'pointer',
              '-webkit-tap-highlight-color': 'transparent',
              'touch-action': 'manipulation',
              transition: `all ${tempoDesign.transitions.fast}`,
            }}
            aria-label="Schedule selected tasks for tomorrow"
          >
            <CalendarBlank size={22} />
          </button>

          {/* Discard button */}
          <button
            type="button"
            onClick={handleDiscard}
            title="Discard"
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              width: mobileTokens.touchTargets.minimum,
              height: mobileTokens.touchTargets.minimum,
              'border-radius': mobileTokens.radii.md,
              border: 'none',
              background: 'transparent',
              color: tempoDesign.colors.destructive,
              cursor: 'pointer',
              '-webkit-tap-highlight-color': 'transparent',
              'touch-action': 'manipulation',
              transition: `all ${tempoDesign.transitions.fast}`,
            }}
            aria-label="Discard selected tasks"
          >
            <Trash size={22} />
          </button>

          {/* Cancel button */}
          <button
            type="button"
            onClick={handleCancel}
            title="Cancel Selection"
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              width: mobileTokens.touchTargets.minimum,
              height: mobileTokens.touchTargets.minimum,
              'border-radius': mobileTokens.radii.md,
              border: 'none',
              background: 'transparent',
              color: tempoDesign.colors.mutedForeground,
              cursor: 'pointer',
              '-webkit-tap-highlight-color': 'transparent',
              'touch-action': 'manipulation',
              transition: `all ${tempoDesign.transitions.fast}`,
            }}
            aria-label="Cancel selection"
          >
            <X size={22} />
          </button>
        </div>
      </Portal>
    </Show>
  );
};

export default MobileQueueSelectionBar;
