/**
 * PremiumTeaser - Organic premium feature preview card
 *
 * Shows when a user encounters a premium feature during natural use.
 * Presents the feature value proposition with "Unlock" and "Maybe Later" CTAs.
 * Integrates with the existing Paywall component for conversion.
 *
 * Never aggressive. Always shows what the feature does before asking.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal } from 'solid-js';
import { tempoDesign } from '../theme/tempo-design';

// =============================================================================
// TYPES
// =============================================================================

interface PremiumTeaserProps {
  /** Feature title */
  title: string;
  /** What the feature does */
  description: string;
  /** Why the user should care */
  valueProposition: string;
  /** CTA button label (default: "Unlock") */
  ctaLabel?: string;
  /** Secondary action label (default: "Maybe Later") */
  secondaryLabel?: string;
  /** Called when user clicks the primary CTA */
  onUnlock: () => void;
  /** Called when user dismisses */
  onDismiss: () => void;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function PremiumTeaser(props: PremiumTeaserProps) {
  const [isHovered, setIsHovered] = createSignal(false);

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        padding: tempoDesign.spacing.xl,
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.cardBorder}`,
        'border-radius': tempoDesign.radius.xl,
        position: 'relative',
        overflow: 'hidden',
        'font-family': tempoDesign.typography.fontFamily,
      }}
    >
      {/* Accent gradient top border */}
      <div
        style={{
          position: 'absolute',
          top: '0',
          left: '0',
          right: '0',
          height: '3px',
          background: `linear-gradient(90deg, ${tempoDesign.colors.primary}, #8B5CF6, ${tempoDesign.colors.primary})`,
        }}
      />

      {/* Premium badge */}
      <div
        style={{
          display: 'inline-flex',
          'align-items': 'center',
          gap: '6px',
          padding: '4px 10px',
          background: `rgba(94, 106, 210, 0.1)`,
          'border-radius': tempoDesign.radius.full,
          'margin-bottom': tempoDesign.spacing.lg,
          'align-self': 'flex-start',
        }}
      >
        <div
          style={{
            width: '6px',
            height: '6px',
            'border-radius': '50%',
            background: tempoDesign.colors.primary,
          }}
        />
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.xs,
            'font-weight': tempoDesign.typography.weights.medium,
            color: tempoDesign.colors.primary,
            'text-transform': 'uppercase',
            'letter-spacing': '0.05em',
          }}
        >
          Premium Feature
        </span>
      </div>

      {/* Title */}
      <h3
        style={{
          margin: '0',
          'font-size': tempoDesign.typography.sizes.xl,
          'font-weight': tempoDesign.typography.weights.semibold,
          color: tempoDesign.colors.foreground,
          'margin-bottom': tempoDesign.spacing.sm,
        }}
      >
        {props.title}
      </h3>

      {/* Description */}
      <p
        style={{
          margin: '0',
          'font-size': tempoDesign.typography.sizes.sm,
          color: tempoDesign.colors.mutedForeground,
          'line-height': tempoDesign.typography.lineHeights.relaxed,
          'margin-bottom': tempoDesign.spacing.md,
        }}
      >
        {props.description}
      </p>

      {/* Value proposition */}
      <div
        style={{
          padding: tempoDesign.spacing.md,
          background: `rgba(94, 106, 210, 0.05)`,
          'border-radius': tempoDesign.radius.md,
          'border-left': `3px solid ${tempoDesign.colors.primary}`,
          'margin-bottom': tempoDesign.spacing.xl,
        }}
      >
        <p
          style={{
            margin: '0',
            'font-size': tempoDesign.typography.sizes.sm,
            color: tempoDesign.colors.foreground,
            'font-style': 'italic',
            'line-height': tempoDesign.typography.lineHeights.relaxed,
          }}
        >
          {props.valueProposition}
        </p>
      </div>

      {/* Action buttons */}
      <div
        style={{
          display: 'flex',
          gap: tempoDesign.spacing.sm,
          'align-items': 'center',
        }}
      >
        <button
          onClick={() => props.onUnlock()}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          style={{
            display: 'inline-flex',
            'align-items': 'center',
            gap: '8px',
            padding: '10px 20px',
            background: isHovered() ? tempoDesign.colors.primaryHover : tempoDesign.colors.primary,
            color: tempoDesign.colors.primaryForeground,
            border: 'none',
            'border-radius': tempoDesign.radius.md,
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.medium,
            'font-family': tempoDesign.typography.fontFamily,
            cursor: 'pointer',
            transition: `all ${tempoDesign.transitions.normal}`,
          }}
        >
          {props.ctaLabel || 'Unlock'}
        </button>

        <button
          onClick={() => props.onDismiss()}
          style={{
            display: 'inline-flex',
            'align-items': 'center',
            padding: '10px 16px',
            background: 'transparent',
            color: tempoDesign.colors.mutedForeground,
            border: 'none',
            'border-radius': tempoDesign.radius.md,
            'font-size': tempoDesign.typography.sizes.sm,
            'font-family': tempoDesign.typography.fontFamily,
            cursor: 'pointer',
            transition: `color ${tempoDesign.transitions.fast}`,
          }}
        >
          {props.secondaryLabel || 'Maybe Later'}
        </button>
      </div>
    </div>
  );
}
