/**
 * ContextualHint - Inline hint card for enhanced empty states
 *
 * Replaces or augments existing empty state content with onboarding-aware
 * guidance. Styled with tempoDesign, shows icon + title + description +
 * optional CTA. Auto-dismisses when the related action is performed.
 *
 * Less intrusive than SpotlightOverlay — lives inline within the view.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Show, JSX } from 'solid-js';
import { tempoDesign } from '../theme/tempo-design';

// =============================================================================
// TYPES
// =============================================================================

interface ContextualHintProps {
  /** Title of the hint */
  title: string;
  /** Description text */
  description: string;
  /** Optional icon component (pass as JSX) */
  icon?: () => JSX.Element;
  /** Optional CTA button label */
  ctaLabel?: string;
  /** CTA click handler */
  onCtaClick?: () => void;
  /** Optional dismiss button (shows "Got it" by default if provided) */
  onDismiss?: () => void;
  /** Whether to show a subtle "Skip All Tips" link */
  showSkipAll?: boolean;
  /** Skip all handler */
  onSkipAll?: () => void;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function ContextualHint(props: ContextualHintProps) {
  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        'align-items': 'center',
        'text-align': 'center',
        padding: '48px 24px',
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.cardBorder}`,
        'border-radius': tempoDesign.radius.xl,
        position: 'relative',
        overflow: 'hidden',
        'font-family': tempoDesign.typography.fontFamily,
      }}
    >
      {/* Subtle accent line at top */}
      <div
        style={{
          position: 'absolute',
          top: '0',
          left: '0',
          right: '0',
          height: '2px',
          background: `linear-gradient(90deg, transparent, ${tempoDesign.colors.primary}, transparent)`,
          opacity: '0.5',
        }}
      />

      {/* Icon */}
      <Show when={props.icon}>
        {(iconFn) => (
          <div
            style={{
              width: '56px',
              height: '56px',
              'border-radius': tempoDesign.radius.lg,
              background: `rgba(94, 106, 210, 0.1)`,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              'margin-bottom': tempoDesign.spacing.lg,
            }}
          >
            {iconFn()()}
          </div>
        )}
      </Show>

      {/* Title */}
      <h3
        style={{
          margin: '0',
          'font-size': tempoDesign.typography.sizes.lg,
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
          'max-width': '420px',
          'margin-bottom': tempoDesign.spacing.xl,
        }}
      >
        {props.description}
      </p>

      {/* CTA Button */}
      <Show when={props.ctaLabel && props.onCtaClick}>
        <button
          onClick={() => props.onCtaClick?.()}
          style={{
            display: 'inline-flex',
            'align-items': 'center',
            gap: tempoDesign.spacing.sm,
            padding: '10px 20px',
            background: tempoDesign.colors.primary,
            color: tempoDesign.colors.primaryForeground,
            border: 'none',
            'border-radius': tempoDesign.radius.md,
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.medium,
            'font-family': tempoDesign.typography.fontFamily,
            cursor: 'pointer',
            transition: `all ${tempoDesign.transitions.normal}`,
            'margin-bottom': tempoDesign.spacing.md,
          }}
        >
          {props.ctaLabel}
        </button>
      </Show>

      {/* Dismiss / Skip All links */}
      <div
        style={{
          display: 'flex',
          gap: tempoDesign.spacing.lg,
          'align-items': 'center',
        }}
      >
        <Show when={props.onDismiss}>
          <button
            onClick={() => props.onDismiss?.()}
            style={{
              background: 'none',
              border: 'none',
              color: tempoDesign.colors.mutedForeground,
              'font-size': tempoDesign.typography.sizes.xs,
              cursor: 'pointer',
              'font-family': tempoDesign.typography.fontFamily,
              padding: '4px 8px',
              'border-radius': tempoDesign.radius.sm,
              transition: `color ${tempoDesign.transitions.fast}`,
            }}
          >
            Got it
          </button>
        </Show>

        <Show when={props.showSkipAll && props.onSkipAll}>
          <button
            onClick={() => props.onSkipAll?.()}
            style={{
              background: 'none',
              border: 'none',
              color: tempoDesign.colors.mutedForeground,
              'font-size': tempoDesign.typography.sizes.xs,
              cursor: 'pointer',
              'font-family': tempoDesign.typography.fontFamily,
              padding: '4px 8px',
              opacity: '0.7',
            }}
          >
            Skip All Tips
          </button>
        </Show>
      </div>
    </div>
  );
}
