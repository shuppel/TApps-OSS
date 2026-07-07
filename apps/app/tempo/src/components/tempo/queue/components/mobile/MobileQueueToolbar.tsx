/**
 * MobileQueueToolbar - Toolbar for mobile queue view
 *
 * Provides sort, filter, and session planning actions in a compact
 * mobile-optimized toolbar layout.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show } from 'solid-js';
import { ArrowsDownUp, Funnel, CalendarBlank } from 'phosphor-solid';
import { tempoDesign } from '../../../theme/tempo-design';
import { mobileTokens } from '@shared/ui';
import { haptics } from '@/lib/haptics';
import type { QueueSortMode } from '../../types';

interface MobileQueueToolbarProps {
  /** Queue statistics */
  stats: {
    /** Total number of tasks */
    total: number;
    /** Total duration in minutes */
    totalDuration: number;
    /** Number of active filters */
    filterCount: number;
  };
  /** Current sort mode */
  sortMode: QueueSortMode;
  /** Callback when sort button is clicked */
  onSortClick: () => void;
  /** Callback when filter button is clicked */
  onFilterClick: () => void;
  /** Callback when plan button is clicked */
  onPlanClick: () => void;
  /** Whether the toolbar actions are disabled */
  disabled?: boolean;
}

/**
 * Format minutes into human-readable duration
 */
function formatTotalDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

export const MobileQueueToolbar: Component<MobileQueueToolbarProps> = (props) => {
  const handleSortClick = () => {
    if (props.disabled) return;
    haptics.light();
    props.onSortClick();
  };

  const handleFilterClick = () => {
    if (props.disabled) return;
    haptics.light();
    props.onFilterClick();
  };

  const handlePlanClick = () => {
    if (props.disabled) return;
    haptics.light();
    props.onPlanClick();
  };

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: mobileTokens.spacing.sm,
        padding: `${mobileTokens.spacing.sm} ${mobileTokens.spacing.lg}`,
        background: tempoDesign.colors.card,
        'border-bottom': `1px solid ${tempoDesign.colors.border}`,
      }}
    >
      {/* Stats - left side */}
      <div
        style={{
          flex: 1,
          'font-size': tempoDesign.typography.sizes.sm,
          color: tempoDesign.colors.mutedForeground,
          'white-space': 'nowrap',
          overflow: 'hidden',
          'text-overflow': 'ellipsis',
        }}
      >
        {props.stats.total} tasks · {formatTotalDuration(props.stats.totalDuration)} total
      </div>

      {/* Sort button */}
      <button
        type="button"
        onClick={handleSortClick}
        disabled={props.disabled}
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          width: mobileTokens.touchTargets.minimum,
          height: mobileTokens.touchTargets.minimum,
          'border-radius': mobileTokens.radii.md,
          border: `1px solid ${tempoDesign.colors.border}`,
          background: 'transparent',
          color: tempoDesign.colors.foreground,
          cursor: props.disabled ? 'not-allowed' : 'pointer',
          opacity: props.disabled ? 0.5 : 1,
          '-webkit-tap-highlight-color': 'transparent',
          'touch-action': 'manipulation',
          transition: `all ${tempoDesign.transitions.fast}`,
        }}
        aria-label="Sort tasks"
      >
        <ArrowsDownUp size={20} />
      </button>

      {/* Filter button */}
      <button
        type="button"
        onClick={handleFilterClick}
        disabled={props.disabled}
        style={{
          position: 'relative',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          width: mobileTokens.touchTargets.minimum,
          height: mobileTokens.touchTargets.minimum,
          'border-radius': mobileTokens.radii.md,
          border: `1px solid ${props.stats.filterCount > 0 ? tempoDesign.colors.primary : tempoDesign.colors.border}`,
          background:
            props.stats.filterCount > 0 ? `${tempoDesign.colors.primary}15` : 'transparent',
          color:
            props.stats.filterCount > 0
              ? tempoDesign.colors.primary
              : tempoDesign.colors.foreground,
          cursor: props.disabled ? 'not-allowed' : 'pointer',
          opacity: props.disabled ? 0.5 : 1,
          '-webkit-tap-highlight-color': 'transparent',
          'touch-action': 'manipulation',
          transition: `all ${tempoDesign.transitions.fast}`,
        }}
        aria-label={`Filter tasks${props.stats.filterCount > 0 ? ` (${props.stats.filterCount} active)` : ''}`}
      >
        <Funnel size={20} weight={props.stats.filterCount > 0 ? 'fill' : 'regular'} />

        {/* Badge for active filter count */}
        <Show when={props.stats.filterCount > 0}>
          <span
            style={{
              position: 'absolute',
              top: '2px',
              right: '2px',
              'min-width': '16px',
              height: '16px',
              'border-radius': mobileTokens.radii.pill,
              background: tempoDesign.colors.primary,
              color: tempoDesign.colors.primaryForeground,
              'font-size': '10px',
              'font-weight': tempoDesign.typography.weights.semibold,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              padding: '0 4px',
            }}
          >
            {props.stats.filterCount}
          </span>
        </Show>
      </button>

      {/* Plan button */}
      <button
        type="button"
        onClick={handlePlanClick}
        disabled={props.disabled}
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          gap: mobileTokens.spacing.xs,
          height: mobileTokens.touchTargets.minimum,
          padding: `0 ${mobileTokens.spacing.md}`,
          'border-radius': mobileTokens.radii.md,
          border: `1px solid ${tempoDesign.colors.primary}`,
          background: 'transparent',
          color: tempoDesign.colors.primary,
          'font-size': tempoDesign.typography.sizes.sm,
          'font-weight': tempoDesign.typography.weights.medium,
          cursor: props.disabled ? 'not-allowed' : 'pointer',
          opacity: props.disabled ? 0.5 : 1,
          '-webkit-tap-highlight-color': 'transparent',
          'touch-action': 'manipulation',
          transition: `all ${tempoDesign.transitions.fast}`,
        }}
        aria-label="Plan session"
      >
        <CalendarBlank size={18} />
        <span>Plan</span>
      </button>
    </div>
  );
};

export default MobileQueueToolbar;
