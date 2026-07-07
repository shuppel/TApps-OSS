/**
 * Composition Health Bar
 *
 * HERO COMPONENT - Displays composition health metrics at a glance:
 * - Progress ring (% entities through pipeline) - FOCAL POINT
 * - Momentum indicator (trending up/down/flat based on recent activity)
 * - Runway (days until target date, or "No deadline")
 *
 * Design: Dramatic gradient hero with glow effects and clear visual hierarchy
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createMemo } from 'solid-js';
import { TrendUp, TrendDown, Minus, Target, Timer, CheckCircle } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import type {
  TagMetadata,
  CompositionStage,
  EntryCompositionPosition,
} from '@shared/core';
import type { QueueTask } from '../../queue/types';
import type { LedgerEntry } from '@shared/core';

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Convert hex color to RGB object
 */
function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : null;
}

/**
 * Create rgba string from hex color
 */
function hexToRgba(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return `rgba(94, 106, 210, ${alpha})`; // fallback to primary
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

// =============================================================================
// TYPES
// =============================================================================

export interface CompositionHealthBarProps {
  metadata: TagMetadata;
  entries: LedgerEntry[];
  tasks: QueueTask[];
  stages: CompositionStage[];
  positions: Map<string, EntryCompositionPosition[]>;
  unpositioned: LedgerEntry[];
  /** Recent activity count for momentum calculation (e.g., tasks completed this week) */
  recentActivityCount?: number;
  /** Previous period activity count for comparison */
  previousActivityCount?: number;
}

// =============================================================================
// PROGRESS RING COMPONENT (HERO SIZE)
// =============================================================================

interface ProgressRingProps {
  percent: number;
  label: string;
  color: string;
  size?: 'normal' | 'hero';
}

const ProgressRing: Component<ProgressRingProps> = (props) => {
  const isHero = () => props.size === 'hero';
  const size = () => (isHero() ? 88 : 64);
  const strokeWidth = () => (isHero() ? 8 : 6);
  const radius = () => (size() - strokeWidth()) / 2;
  const circumference = () => 2 * Math.PI * radius();
  const offset = () => circumference() - (props.percent / 100) * circumference();

  return (
    <div
      style={{
        position: 'relative',
        width: `${size()}px`,
        height: `${size()}px`,
        // Tighter, more subtle glow for hero size
        filter: isHero() ? `drop-shadow(0 0 6px ${hexToRgba(props.color, 0.35)})` : 'none',
      }}
    >
      <svg width={size()} height={size()} style={{ transform: 'rotate(-90deg)' }}>
        {/* Background circle */}
        <circle
          cx={size() / 2}
          cy={size() / 2}
          r={radius()}
          fill="none"
          stroke={tempoDesign.colors.secondary}
          stroke-width={strokeWidth()}
          opacity="0.5"
        />
        {/* Progress circle with subtle glow */}
        <circle
          cx={size() / 2}
          cy={size() / 2}
          r={radius()}
          fill="none"
          stroke={props.color}
          stroke-width={strokeWidth()}
          stroke-linecap="round"
          stroke-dasharray={`${circumference()}`}
          stroke-dashoffset={offset()}
          style={{
            transition: `stroke-dashoffset ${tempoDesign.transitions.slow}`,
            filter: isHero() ? `drop-shadow(0 0 2px ${props.color})` : 'none',
          }}
        />
      </svg>
      {/* Center label */}
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          'font-size': isHero() ? tempoDesign.typography.sizes.lg : tempoDesign.typography.sizes.sm,
          'font-weight': tempoDesign.typography.weights.bold,
          color: tempoDesign.colors.foreground,
          'letter-spacing': '-0.02em',
        }}
      >
        {props.label}
      </div>
    </div>
  );
};

// =============================================================================
// METRIC CARD COMPONENT
// =============================================================================

interface MetricCardProps {
  icon: typeof Timer;
  label: string;
  value: string;
  color: string;
  variant?: 'default' | 'success' | 'warning' | 'danger';
}

const MetricCard: Component<MetricCardProps> = (props) => {
  const getVariantStyles = () => {
    switch (props.variant) {
      case 'success':
        return {
          iconBg: hexToRgba(tempoDesign.colors.frog, 0.15),
          border: hexToRgba(tempoDesign.colors.frog, 0.2),
        };
      case 'warning':
        return {
          iconBg: hexToRgba(tempoDesign.colors.warning, 0.15),
          border: hexToRgba(tempoDesign.colors.warning, 0.2),
        };
      case 'danger':
        return {
          iconBg: hexToRgba(tempoDesign.colors.destructive, 0.15),
          border: hexToRgba(tempoDesign.colors.destructive, 0.2),
        };
      default:
        return {
          iconBg: hexToRgba(props.color, 0.1),
          border: 'transparent',
        };
    }
  };

  const styles = () => getVariantStyles();

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: tempoDesign.spacing.md,
        padding: tempoDesign.spacing.md,
        background: 'rgba(255, 255, 255, 0.03)',
        'border-radius': tempoDesign.radius.md,
        border: `1px solid ${styles().border}`,
        'min-width': '120px',
        transition: `all ${tempoDesign.transitions.fast}`,
      }}
    >
      <div
        style={{
          width: '36px',
          height: '36px',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          background: styles().iconBg,
          'border-radius': tempoDesign.radius.sm,
          'flex-shrink': 0,
        }}
      >
        <props.icon size={18} color={props.color} weight="bold" />
      </div>
      <div style={{ 'min-width': 0 }}>
        <div
          style={{
            'font-size': '10px',
            color: tempoDesign.colors.mutedForeground,
            'text-transform': 'uppercase',
            'letter-spacing': '0.08em',
            'font-weight': tempoDesign.typography.weights.medium,
            'margin-bottom': '2px',
          }}
        >
          {props.label}
        </div>
        <div
          style={{
            'font-size': tempoDesign.typography.sizes.sm,
            color: props.color,
            'font-weight': tempoDesign.typography.weights.semibold,
            'white-space': 'nowrap',
            overflow: 'hidden',
            'text-overflow': 'ellipsis',
          }}
        >
          {props.value}
        </div>
      </div>
    </div>
  );
};

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export const CompositionHealthBar: Component<CompositionHealthBarProps> = (props) => {
  const metrics = createMemo(() => {
    const totalEntries = props.entries.length;
    const unpositionedCount = props.unpositioned.length;
    const positionedCount = totalEntries - unpositionedCount;

    let progressPercent = 0;
    let progressLabel = '0%';

    if (totalEntries > 0 && props.stages.length > 0) {
      const stageCount = props.stages.length;
      let weightedProgress = 0;

      for (let i = 0; i < props.stages.length; i++) {
        const stage = props.stages[i];
        const stagePositions = props.positions.get(stage.id) || [];
        const entriesInStage = stagePositions.length;
        const stageWeight = (i + 1) / stageCount;
        weightedProgress += entriesInStage * stageWeight;
      }

      progressPercent = Math.round((weightedProgress / totalEntries) * 100);
      progressLabel = `${progressPercent}%`;
    } else if (totalEntries > 0) {
      progressPercent = Math.round((positionedCount / totalEntries) * 100);
      progressLabel = `${positionedCount}/${totalEntries}`;
    }

    const recentActivity = props.recentActivityCount ?? 0;
    const previousActivity = props.previousActivityCount ?? 0;
    let momentum: 'up' | 'down' | 'flat' = 'flat';
    const momentumDelta = recentActivity - previousActivity;

    if (momentumDelta > 0) {
      momentum = 'up';
    } else if (momentumDelta < 0) {
      momentum = 'down';
    }

    let runwayDays: number | null = null;
    let runwayLabel = 'No deadline';

    if (props.metadata.endDate) {
      const endDate = new Date(props.metadata.endDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      endDate.setHours(0, 0, 0, 0);

      const diffMs = endDate.getTime() - today.getTime();
      runwayDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

      if (runwayDays < 0) {
        runwayLabel = `${Math.abs(runwayDays)}d overdue`;
      } else if (runwayDays === 0) {
        runwayLabel = 'Due today';
      } else if (runwayDays === 1) {
        runwayLabel = '1 day left';
      } else {
        runwayLabel = `${runwayDays} days left`;
      }
    }

    return {
      progressPercent,
      progressLabel,
      momentum,
      momentumDelta,
      runwayDays,
      runwayLabel,
    };
  });
  const tagColor = () => props.metadata.color || tempoDesign.colors.primary;

  const getMomentumColor = () => {
    switch (metrics().momentum) {
      case 'up':
        return tempoDesign.colors.frog;
      case 'down':
        return tempoDesign.colors.destructive;
      default:
        return tempoDesign.colors.mutedForeground;
    }
  };

  const getMomentumIcon = () => {
    switch (metrics().momentum) {
      case 'up':
        return TrendUp;
      case 'down':
        return TrendDown;
      default:
        return Minus;
    }
  };

  const getMomentumVariant = (): MetricCardProps['variant'] => {
    switch (metrics().momentum) {
      case 'up':
        return 'success';
      case 'down':
        return 'danger';
      default:
        return 'default';
    }
  };

  const getMomentumLabel = () => {
    if (metrics().momentumDelta === 0) return 'Steady';
    const sign = metrics().momentumDelta > 0 ? '+' : '';
    return `${sign}${metrics().momentumDelta} this week`;
  };

  const getRunwayColor = () => {
    const days = metrics().runwayDays;
    if (days === null) return tempoDesign.colors.mutedForeground;
    if (days < 0) return tempoDesign.colors.destructive;
    if (days <= 7) return tempoDesign.colors.warning;
    return tempoDesign.colors.frog;
  };

  const getRunwayVariant = (): MetricCardProps['variant'] => {
    const days = metrics().runwayDays;
    if (days === null) return 'default';
    if (days < 0) return 'danger';
    if (days <= 7) return 'warning';
    return 'success';
  };

  // Goal card style gradient - subtle and clean
  const heroGradient = () => {
    const color = tagColor();
    // Matches Goal card: linear-gradient(135deg, ${color}15, ${color}05)
    return `linear-gradient(135deg, ${hexToRgba(color, 0.09)}, ${hexToRgba(color, 0.03)})`;
  };

  return (
    <div
      style={{
        position: 'relative',
        padding: tempoDesign.spacing.lg,
        background: heroGradient(),
        // Matches Goal card: border ${color}30
        border: `1px solid ${hexToRgba(tagColor(), 0.19)}`,
        'border-radius': tempoDesign.radius.lg,
        overflow: 'hidden',
      }}
    >
      {/* Main content layout */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: tempoDesign.spacing['2xl'],
          'flex-wrap': 'wrap',
        }}
      >
        {/* HERO: Progress Ring (Left, Focal Point) */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: tempoDesign.spacing.lg,
            'flex-shrink': 0,
          }}
        >
          <ProgressRing
            percent={metrics().progressPercent}
            label={metrics().progressLabel}
            color={tagColor()}
            size="hero"
          />
          <div>
            <div
              style={{
                'font-size': tempoDesign.typography.sizes.xl,
                'font-weight': tempoDesign.typography.weights.bold,
                color: tempoDesign.colors.foreground,
                'margin-bottom': '4px',
                'letter-spacing': '-0.02em',
              }}
            >
              Progress
            </div>
            <div
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              {props.entries.length - props.unpositioned.length} of {props.entries.length} staged
            </div>
          </div>
        </div>

        {/* Vertical divider */}
        <div
          style={{
            width: '1px',
            height: '60px',
            background: `linear-gradient(180deg, transparent 0%, ${tempoDesign.colors.cardBorder} 50%, transparent 100%)`,
            'flex-shrink': 0,
          }}
        />

        {/* Secondary Metrics Grid */}
        <div
          style={{
            display: 'flex',
            gap: tempoDesign.spacing.md,
            'flex-wrap': 'wrap',
            flex: 1,
          }}
        >
          {/* Momentum */}
          <MetricCard
            icon={getMomentumIcon()}
            label="Momentum"
            value={getMomentumLabel()}
            color={getMomentumColor()}
            variant={getMomentumVariant()}
          />

          {/* Runway */}
          <MetricCard
            icon={props.metadata.endDate ? Target : Timer}
            label="Runway"
            value={metrics().runwayLabel}
            color={getRunwayColor()}
            variant={getRunwayVariant()}
          />

          {/* Tasks (if any) */}
          <Show when={props.tasks.length > 0}>
            <MetricCard
              icon={CheckCircle}
              label="Tasks"
              value={`${props.tasks.filter((t) => t.status === 'completed').length}/${props.tasks.length} done`}
              color={
                props.tasks.filter((t) => t.status === 'completed').length === props.tasks.length
                  ? tempoDesign.colors.frog
                  : tempoDesign.colors.foreground
              }
              variant={
                props.tasks.filter((t) => t.status === 'completed').length === props.tasks.length
                  ? 'success'
                  : 'default'
              }
            />
          </Show>
        </div>
      </div>
    </div>
  );
};

export default CompositionHealthBar;
