/**
 * EvaluationCard - S-Tier Compact Evaluation Summary Card
 *
 * Displays a job evaluation in a compact card format with:
 * - Fit score badge (circular gauge)
 * - Key matches/gaps highlights
 * - Recommendation badge
 * - Action buttons
 *
 * Design: Glassomorphic cards, phosphor-solid icons, apply-design tokens
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show } from 'solid-js';
import { CheckCircle, WarningCircle, XCircle, Target, TrendUp, Eye, X } from 'phosphor-solid';
import type { JobEvaluation } from '../../../../schemas/tenure';
import { FluidCard } from '../../ui/FluidCard';
import { Row, Column } from '@shared/ui'
import { applyDesign } from '../theme/apply-design';

interface EvaluationCardProps {
  evaluation: JobEvaluation;
  onClick?: () => void;
  onApply?: () => void;
  onDismiss?: () => void;
  compact?: boolean;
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
// FIT SCORE GAUGE COMPONENT
// ============================================================================

const FitScoreGauge: Component<{ score: number; size?: 'sm' | 'md' | 'lg' }> = (props) => {
  const sizeConfig = {
    sm: { width: 48, strokeWidth: 4, fontSize: applyDesign.typography.sizes.sm },
    md: { width: 64, strokeWidth: 5, fontSize: applyDesign.typography.sizes.lg },
    lg: { width: 80, strokeWidth: 6, fontSize: applyDesign.typography.sizes.xl },
  };

  const config = sizeConfig[props.size || 'md'];
  const radius = (config.width - config.strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (props.score / 100) * circumference;

  const getColor = () => {
    if (props.score >= 80) return applyDesign.colors.completed;
    if (props.score >= 60) return applyDesign.colors.primary;
    if (props.score >= 40) return applyDesign.colors.track;
    return applyDesign.colors.failed;
  };

  return (
    <div
      style={{
        position: 'relative',
        width: `${config.width}px`,
        height: `${config.width}px`,
      }}
    >
      <svg width={config.width} height={config.width} style={{ transform: 'rotate(-90deg)' }}>
        {/* Background circle */}
        <circle
          cx={config.width / 2}
          cy={config.width / 2}
          r={radius}
          fill="none"
          stroke={applyDesign.glass.background.medium}
          stroke-width={config.strokeWidth}
        />
        {/* Progress circle */}
        <circle
          cx={config.width / 2}
          cy={config.width / 2}
          r={radius}
          fill="none"
          stroke={getColor()}
          stroke-width={config.strokeWidth}
          stroke-dasharray={`${circumference}`}
          stroke-dashoffset={circumference - progress}
          stroke-linecap="round"
          style={{ transition: 'stroke-dashoffset 0.5s ease' }}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          'flex-direction': 'column',
          'align-items': 'center',
          'justify-content': 'center',
        }}
      >
        <span
          style={{
            'font-size': config.fontSize,
            'font-weight': applyDesign.typography.weights.bold,
            color: getColor(),
          }}
        >
          {props.score}
        </span>
      </div>
    </div>
  );
};

// ============================================================================
// RECOMMENDATION BADGE COMPONENT
// ============================================================================

const RecommendationBadge: Component<{ recommendation: JobEvaluation['recommendation'] }> = (
  props
) => {
  const config = {
    strong_apply: {
      label: 'Strong Match',
      color: applyDesign.colors.completed,
      icon: <CheckCircle size={14} weight="fill" />,
    },
    apply: {
      label: 'Good Match',
      color: applyDesign.colors.primary,
      icon: <TrendUp size={14} weight="bold" />,
    },
    consider: {
      label: 'Consider',
      color: applyDesign.colors.track,
      icon: <Target size={14} weight="duotone" />,
    },
    skip: {
      label: 'Skip',
      color: applyDesign.colors.failed,
      icon: <XCircle size={14} weight="fill" />,
    },
  };

  const c = config[props.recommendation];

  return (
    <Row
      gap="xs"
      align="center"
      style={{
        padding: `${applyDesign.spacing['1']} ${applyDesign.spacing['3']}`,
        background: `${c.color}20`,
        border: `1px solid ${c.color}40`,
        'border-radius': applyDesign.radii.full,
        color: c.color,
        'font-size': applyDesign.typography.sizes.xs,
        'font-weight': applyDesign.typography.weights.semibold,
      }}
    >
      {c.icon}
      {c.label}
    </Row>
  );
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const EvaluationCard: Component<EvaluationCardProps> = (props) => {
  // Fit score color
  const fitScoreColor = () => {
    const score = props.evaluation.fitScore;
    if (score >= 80) return applyDesign.colors.completed;
    if (score >= 60) return applyDesign.colors.primary;
    if (score >= 40) return applyDesign.colors.track;
    return applyDesign.colors.failed;
  };

  return (
    <FluidCard
      variant="default"
      hoverable={!!props.onClick}
      onClick={props.onClick}
      accentColor={fitScoreColor()}
      class="apply-card"
    >
      <Column gap="md">
        {/* Header */}
        <Row gap="md" justify="space-between" align="start">
          <Column gap="xs" style={{ flex: 1 }}>
            <span
              style={{
                'font-size': props.compact
                  ? applyDesign.typography.sizes.base
                  : applyDesign.typography.sizes.lg,
                'font-weight': applyDesign.typography.weights.semibold,
                color: applyDesign.colors.text,
              }}
            >
              {props.evaluation.jobTitle}
            </span>
            <span
              style={{
                'font-size': applyDesign.typography.sizes.sm,
                color: applyDesign.colors.textMuted,
              }}
            >
              {props.evaluation.company}
            </span>
          </Column>

          {/* Fit Score Gauge */}
          <Column gap="xs" align="center">
            <FitScoreGauge score={props.evaluation.fitScore} size={props.compact ? 'sm' : 'md'} />
            <span
              style={{
                'font-size': applyDesign.typography.sizes.xs,
                color: applyDesign.colors.textMuted,
                'text-transform': 'uppercase',
                'letter-spacing': '0.5px',
              }}
            >
              Fit Score
            </span>
          </Column>
        </Row>

        {/* Recommendation Badge */}
        <RecommendationBadge recommendation={props.evaluation.recommendation} />

        {/* Key Highlights */}
        <Show when={!props.compact}>
          <Column gap="sm">
            {/* Strong Matches */}
            <Show when={props.evaluation.cvMatch.strongMatches.length > 0}>
              <Column gap="xs">
                <Row gap="xs" align="center">
                  <CheckCircle size={14} weight="fill" color={applyDesign.colors.completed} />
                  <span
                    style={{
                      'font-size': applyDesign.typography.sizes.xs,
                      'font-weight': applyDesign.typography.weights.semibold,
                      color: applyDesign.colors.completed,
                    }}
                  >
                    Strong Matches ({props.evaluation.cvMatch.strongMatches.length})
                  </span>
                </Row>
                <span
                  style={{
                    'font-size': applyDesign.typography.sizes.xs,
                    color: applyDesign.colors.textMuted,
                    'line-height': applyDesign.typography.lineHeights.relaxed,
                    'padding-left': '20px',
                  }}
                >
                  {props.evaluation.cvMatch.strongMatches
                    .slice(0, 2)
                    .map((m) => m.requirement)
                    .join(', ')}
                  <Show when={props.evaluation.cvMatch.strongMatches.length > 2}>
                    {' '}
                    +{props.evaluation.cvMatch.strongMatches.length - 2} more
                  </Show>
                </span>
              </Column>
            </Show>

            {/* Critical Gaps */}
            <Show
              when={
                props.evaluation.cvMatch.gaps.filter((g) => g.severity === 'critical').length > 0
              }
            >
              <Column gap="xs">
                <Row gap="xs" align="center">
                  <WarningCircle size={14} weight="fill" color={applyDesign.colors.failed} />
                  <span
                    style={{
                      'font-size': applyDesign.typography.sizes.xs,
                      'font-weight': applyDesign.typography.weights.semibold,
                      color: applyDesign.colors.failed,
                    }}
                  >
                    Critical Gaps (
                    {props.evaluation.cvMatch.gaps.filter((g) => g.severity === 'critical').length})
                  </span>
                </Row>
                <span
                  style={{
                    'font-size': applyDesign.typography.sizes.xs,
                    color: applyDesign.colors.textMuted,
                    'line-height': applyDesign.typography.lineHeights.relaxed,
                    'padding-left': '20px',
                  }}
                >
                  {props.evaluation.cvMatch.gaps
                    .filter((g) => g.severity === 'critical')
                    .slice(0, 2)
                    .map((g) => g.requirement)
                    .join(', ')}
                </span>
              </Column>
            </Show>

            {/* Level Info */}
            <Row gap="xs" align="center">
              <Target size={14} weight="duotone" color={applyDesign.colors.textMuted} />
              <span
                style={{
                  'font-size': applyDesign.typography.sizes.xs,
                  color: applyDesign.colors.textMuted,
                }}
              >
                Target Level:{' '}
                <strong style={{ color: applyDesign.colors.text }}>
                  {props.evaluation.levelStrategy.targetLevel}
                </strong>
              </span>
            </Row>
          </Column>
        </Show>

        {/* Action Buttons */}
        <Show when={props.onApply || props.onDismiss}>
          <Row
            gap="sm"
            style={{
              'padding-top': applyDesign.spacing['3'],
              'border-top': applyDesign.glass.border.subtle,
            }}
          >
            <Show when={props.onApply}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  props.onApply?.();
                }}
                style={{
                  ...applyDesign.styles.button.base,
                  ...applyDesign.styles.button.primary,
                  flex: 1,
                  padding: `${applyDesign.spacing['2']} ${applyDesign.spacing['4']}`,
                  'font-size': applyDesign.typography.sizes.sm,
                }}
              >
                <Eye size={14} weight="bold" style={{ 'margin-right': '6px' }} />
                View Details
              </button>
            </Show>
            <Show when={props.onDismiss}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  props.onDismiss?.();
                }}
                style={{
                  ...applyDesign.styles.button.base,
                  ...applyDesign.styles.button.secondary,
                  padding: `${applyDesign.spacing['2']} ${applyDesign.spacing['4']}`,
                  'font-size': applyDesign.typography.sizes.sm,
                }}
              >
                <X size={14} weight="bold" style={{ 'margin-right': '6px' }} />
                Dismiss
              </button>
            </Show>
          </Row>
        </Show>
      </Column>
    </FluidCard>
  );
};

// =============================================================================
// MINI EVALUATION BADGE (for inline display)
// =============================================================================

interface EvaluationBadgeProps {
  fitScore: number;
  recommendation: JobEvaluation['recommendation'];
  compact?: boolean;
  currentTheme: EvaluationCardProps['currentTheme'];
}

export const EvaluationBadge: Component<EvaluationBadgeProps> = (props) => {
  const color = () => {
    if (props.fitScore >= 80) return applyDesign.colors.completed;
    if (props.fitScore >= 60) return applyDesign.colors.primary;
    if (props.fitScore >= 40) return applyDesign.colors.track;
    return applyDesign.colors.failed;
  };

  return (
    <Row
      gap="xs"
      align="center"
      style={{
        padding: props.compact
          ? `${applyDesign.spacing['1']} ${applyDesign.spacing['2']}`
          : `${applyDesign.spacing['1']} ${applyDesign.spacing['3']}`,
        background: `${color()}20`,
        border: `1px solid ${color()}40`,
        'border-radius': applyDesign.radii.full,
      }}
    >
      <span
        style={{
          'font-size': props.compact
            ? applyDesign.typography.sizes.xs
            : applyDesign.typography.sizes.sm,
          'font-weight': applyDesign.typography.weights.bold,
          color: color(),
        }}
      >
        {props.fitScore}
      </span>
      <Show when={!props.compact}>
        <span
          style={{
            'font-size': applyDesign.typography.sizes.xs,
            color: color(),
            opacity: '0.8',
          }}
        >
          fit
        </span>
      </Show>
    </Row>
  );
};
