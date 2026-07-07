/**
 * CreditMeter - S-Tier Credit Balance and Usage Display
 *
 * Displays current credit balance, tier, and usage summary.
 * Shows upgrade prompt when credits are low.
 *
 * Design: Glassomorphic cards, phosphor-solid icons, apply-design tokens
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createMemo, type Component as ComponentType } from 'solid-js';
import { Coin, Sparkle, Lightning, Crown, Warning, ArrowUp } from 'phosphor-solid';
import { creditsStore } from '../stores/credits.store';
import { CreditTier } from '../../../../schemas/tenure';
import { FluidCard } from '../../ui/FluidCard';
import { Row, Column } from '@shared/ui'
import { applyDesign } from '../theme/apply-design';

interface CreditMeterProps {
  showDetails?: boolean;
  compact?: boolean;
  onUpgradeClick?: () => void;
  currentTheme: () => {
    colors: {
      primary: string;
      secondary: string;
      text: string;
      textMuted: string;
      textOnPrimary: string;
      background: string;
      surface: string;
      border: string;
      success: string;
      warning: string;
      error: string;
    };
    fonts: {
      body: string;
      heading: string;
    };
    gradients: {
      primary: string;
    };
  };
}

// ============================================================================
// TIER CONFIG
// ============================================================================

const tierConfig: Record<
  CreditTier,
  {
    label: string;
    color: string;
    icon: Component<{ size?: number; color?: string; weight?: string }>;
  }
> = {
  free: {
    label: 'Free',
    color: applyDesign.colors.textMuted,
    icon: Coin,
  },
  starter: {
    label: 'Starter',
    color: applyDesign.colors.secondary,
    icon: Sparkle,
  },
  pro: {
    label: 'Pro',
    color: applyDesign.colors.primary,
    icon: Lightning,
  },
  enterprise: {
    label: 'Enterprise',
    color: applyDesign.colors.completed,
    icon: Crown,
  },
};

// ============================================================================
// PROGRESS BAR COMPONENT
// ============================================================================

const ProgressBar: Component<{ percent: number; color: string; height?: number }> = (props) => (
  <div
    style={{
      width: '100%',
      height: `${props.height || 6}px`,
      background: applyDesign.glass.background.medium,
      'border-radius': applyDesign.radii.full,
      overflow: 'hidden',
    }}
  >
    <div
      style={{
        height: '100%',
        width: `${Math.min(100, Math.max(0, props.percent))}%`,
        background: props.color,
        'border-radius': applyDesign.radii.full,
        transition: 'width 0.3s ease, background 0.3s ease',
      }}
    />
  </div>
);

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const CreditMeter: Component<CreditMeterProps> = (props) => {
  // Memoized calculations
  const availableCredits = createMemo(() => creditsStore.getAvailableCredits());
  const balance = () => creditsStore.state.balance;
  const monthlyAllocation = () => balance().monthlyAllocation;
  const monthlyUsed = () => balance().monthlyUsed;
  const monthlyRemaining = () => monthlyAllocation() - monthlyUsed();
  const bonusCredits = () => balance().bonusCredits;
  const tier = () => balance().tier;
  const usageSummary = createMemo(() => creditsStore.getUsageSummary());

  // Progress percentage (0-100)
  const progressPercent = createMemo(() => {
    if (monthlyAllocation() === Infinity) return 100;
    const remaining = monthlyRemaining() + bonusCredits();
    return Math.round((remaining / (monthlyAllocation() + bonusCredits())) * 100);
  });

  // Warning state
  const isLow = createMemo(() => availableCredits() < 5 && tier() !== 'enterprise');
  const isCritical = createMemo(() => availableCredits() < 2 && tier() !== 'enterprise');

  // Progress bar color
  const progressColor = createMemo(() => {
    if (isCritical()) return applyDesign.colors.failed;
    if (isLow()) return applyDesign.colors.track;
    return applyDesign.colors.completed;
  });

  // Current tier config
  const currentTier = createMemo(() => tierConfig[tier()]);

  return (
    <FluidCard
      variant="default"
      style={{
        padding: props.compact ? applyDesign.spacing['3'] : applyDesign.spacing['4'],
      }}
    >
      <Column gap={props.compact ? 'sm' : 'md'}>
        {/* Header */}
        <Row justify="space-between" align="center">
          <Row gap="sm" align="center">
            <Coin size={props.compact ? 16 : 18} weight="duotone" color={applyDesign.colors.text} />
            <span
              style={{
                'font-size': props.compact
                  ? applyDesign.typography.sizes.sm
                  : applyDesign.typography.sizes.base,
                'font-weight': applyDesign.typography.weights.semibold,
                color: applyDesign.colors.text,
              }}
            >
              Credits
            </span>
            <Row
              gap="xs"
              align="center"
              style={{
                padding: `${applyDesign.spacing['1']} ${applyDesign.spacing['2']}`,
                background: `${currentTier().color}15`,
                'border-radius': applyDesign.radii.sm,
              }}
            >
              <Show when={tier() === 'free'}>
                <Coin size={12} weight="fill" color={currentTier().color} />
              </Show>
              <Show when={tier() === 'starter'}>
                <Sparkle size={12} weight="fill" color={currentTier().color} />
              </Show>
              <Show when={tier() === 'pro'}>
                <Lightning size={12} weight="fill" color={currentTier().color} />
              </Show>
              <Show when={tier() === 'enterprise'}>
                <Crown size={12} weight="fill" color={currentTier().color} />
              </Show>
              <span
                style={{
                  'font-size': applyDesign.typography.sizes.xs,
                  'font-weight': applyDesign.typography.weights.semibold,
                  color: currentTier().color,
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.5px',
                }}
              >
                {currentTier().label}
              </span>
            </Row>
          </Row>

          {/* Credit Count */}
          <span
            style={{
              'font-size': props.compact
                ? applyDesign.typography.sizes.lg
                : applyDesign.typography.sizes.xl,
              'font-weight': applyDesign.typography.weights.bold,
              color: isCritical()
                ? applyDesign.colors.failed
                : isLow()
                  ? applyDesign.colors.track
                  : applyDesign.colors.text,
            }}
          >
            {tier() === 'enterprise' ? '\u221E' : availableCredits()}
          </span>
        </Row>

        {/* Progress bar */}
        <Show when={tier() !== 'enterprise'}>
          <ProgressBar
            percent={progressPercent()}
            color={progressColor()}
            height={props.compact ? 4 : 6}
          />
        </Show>

        {/* Details */}
        <Show when={props.showDetails && tier() !== 'enterprise'}>
          <Column gap="sm">
            <Row justify="space-between">
              <span
                style={{
                  'font-size': applyDesign.typography.sizes.xs,
                  color: applyDesign.colors.textMuted,
                }}
              >
                Monthly:
              </span>
              <span
                style={{
                  'font-size': applyDesign.typography.sizes.xs,
                  color: applyDesign.colors.text,
                }}
              >
                {monthlyRemaining()} / {monthlyAllocation()}
              </span>
            </Row>
            <Show when={bonusCredits() > 0}>
              <Row justify="space-between">
                <span
                  style={{
                    'font-size': applyDesign.typography.sizes.xs,
                    color: applyDesign.colors.textMuted,
                  }}
                >
                  Bonus:
                </span>
                <span
                  style={{
                    'font-size': applyDesign.typography.sizes.xs,
                    color: applyDesign.colors.completed,
                  }}
                >
                  {bonusCredits()}
                </span>
              </Row>
            </Show>
            <Show when={!props.compact}>
              <div
                style={{
                  'border-top': applyDesign.glass.border.subtle,
                  'padding-top': applyDesign.spacing['2'],
                  'margin-top': applyDesign.spacing['1'],
                }}
              >
                <Row justify="space-between">
                  <span
                    style={{
                      'font-size': applyDesign.typography.sizes.xs,
                      color: applyDesign.colors.textMuted,
                    }}
                  >
                    Today:
                  </span>
                  <span
                    style={{
                      'font-size': applyDesign.typography.sizes.xs,
                      color: applyDesign.colors.text,
                    }}
                  >
                    {usageSummary().today} used
                  </span>
                </Row>
                <Row justify="space-between" style={{ 'margin-top': applyDesign.spacing['1'] }}>
                  <span
                    style={{
                      'font-size': applyDesign.typography.sizes.xs,
                      color: applyDesign.colors.textMuted,
                    }}
                  >
                    This week:
                  </span>
                  <span
                    style={{
                      'font-size': applyDesign.typography.sizes.xs,
                      color: applyDesign.colors.text,
                    }}
                  >
                    {usageSummary().thisWeek} used
                  </span>
                </Row>
              </div>
            </Show>
          </Column>
        </Show>

        {/* Warning/Upgrade prompt */}
        <Show when={isLow() && !props.compact}>
          <div
            style={{
              padding: applyDesign.spacing['3'],
              background: `${isCritical() ? applyDesign.colors.failed : applyDesign.colors.track}15`,
              border: `1px solid ${isCritical() ? applyDesign.colors.failed : applyDesign.colors.track}40`,
              'border-radius': applyDesign.radii.md,
            }}
          >
            <Column gap="sm">
              <Row gap="sm" align="center">
                <Warning
                  size={16}
                  weight="fill"
                  color={isCritical() ? applyDesign.colors.failed : applyDesign.colors.track}
                />
                <span
                  style={{
                    'font-size': applyDesign.typography.sizes.sm,
                    'font-weight': applyDesign.typography.weights.semibold,
                    color: isCritical() ? applyDesign.colors.failed : applyDesign.colors.track,
                  }}
                >
                  {isCritical() ? 'Credits critically low!' : 'Running low on credits'}
                </span>
              </Row>
              <Show when={props.onUpgradeClick}>
                <button
                  onClick={props.onUpgradeClick}
                  style={{
                    ...applyDesign.styles.button.base,
                    ...applyDesign.styles.button.primary,
                    width: '100%',
                    padding: `${applyDesign.spacing['2']} ${applyDesign.spacing['3']}`,
                    'font-size': applyDesign.typography.sizes.xs,
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.5px',
                  }}
                >
                  <ArrowUp size={14} weight="bold" style={{ 'margin-right': '6px' }} />
                  Upgrade Tier
                </button>
              </Show>
            </Column>
          </div>
        </Show>
      </Column>
    </FluidCard>
  );
};

// =============================================================================
// COMPACT VARIANT (for headers/sidebars)
// =============================================================================

export const CompactCreditMeter: Component<Omit<CreditMeterProps, 'compact'>> = (props) => {
  return <CreditMeter {...props} compact={true} showDetails={false} />;
};

// =============================================================================
// TIER BADGE (standalone)
// =============================================================================

interface TierBadgeProps {
  tier: CreditTier;
  currentTheme: CreditMeterProps['currentTheme'];
}

export const TierBadge: Component<TierBadgeProps> = (props) => {
  const config = () => tierConfig[props.tier];

  return (
    <Row
      gap="xs"
      align="center"
      style={{
        padding: `${applyDesign.spacing['1']} ${applyDesign.spacing['3']}`,
        background: `${config().color}15`,
        'border-radius': applyDesign.radii.sm,
      }}
    >
      <Show when={props.tier === 'free'}>
        <Coin size={14} weight="fill" color={config().color} />
      </Show>
      <Show when={props.tier === 'starter'}>
        <Sparkle size={14} weight="fill" color={config().color} />
      </Show>
      <Show when={props.tier === 'pro'}>
        <Lightning size={14} weight="fill" color={config().color} />
      </Show>
      <Show when={props.tier === 'enterprise'}>
        <Crown size={14} weight="fill" color={config().color} />
      </Show>
      <span
        style={{
          'font-size': applyDesign.typography.sizes.xs,
          'font-weight': applyDesign.typography.weights.semibold,
          color: config().color,
          'text-transform': 'uppercase',
          'letter-spacing': '0.5px',
        }}
      >
        {config().label}
      </span>
    </Row>
  );
};
