/**
 * Tempo Accordion Component
 *
 * Expandable/collapsible container for grouping related content.
 * Styled for Tempo's dark mode theme with smooth animations.
 *
 * Features:
 * - Animated expand/collapse with chevron rotation
 * - Customizable accent color
 * - Optional count badge
 * - Keyboard accessible
 * - Smooth slide animation
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, JSX, Show, mergeProps } from 'solid-js';
import { CaretRight } from 'phosphor-solid';
import { tempoDesign } from '../theme/tempo-design';

// ============================================================================
// TYPES
// ============================================================================

export interface AccordionProps {
  /** Title displayed in the header */
  title: string;
  /** Content to show when expanded */
  children: JSX.Element;
  /** Whether accordion starts expanded */
  defaultExpanded?: boolean;
  /** Optional count badge displayed on the right */
  count?: number;
  /** Custom accent color (defaults to primary) */
  accentColor?: string;
  /** Optional icon to display before title */
  icon?: JSX.Element;
  /** Subtitle text below title */
  subtitle?: string;
  /** Callback when expanded state changes */
  onToggle?: (isExpanded: boolean) => void;
  /** Control expanded state externally */
  expanded?: boolean;
}

// ============================================================================
// COMPONENT
// ============================================================================

export const Accordion: Component<AccordionProps> = (rawProps) => {
  const props = mergeProps({ defaultExpanded: false }, rawProps);

  // Internal state (used when not controlled)
  const [internalExpanded, setInternalExpanded] = createSignal(props.defaultExpanded);

  // Determine if controlled or uncontrolled
  const isExpanded = () => (props.expanded !== undefined ? props.expanded : internalExpanded());

  const accentColor = () => props.accentColor || tempoDesign.colors.primary;

  const handleToggle = () => {
    const newState = !isExpanded();

    // Update internal state if uncontrolled
    if (props.expanded === undefined) {
      setInternalExpanded(newState);
    }

    // Notify parent
    props.onToggle?.(newState);
  };

  return (
    <div
      style={{
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.border}`,
        'border-radius': tempoDesign.radius.lg,
        overflow: 'hidden',
        transition: `all ${tempoDesign.transitions.normal}`,
        'box-shadow': isExpanded()
          ? `0 4px 20px rgba(0, 0, 0, 0.2), 0 0 0 1px ${accentColor()}20`
          : tempoDesign.shadows.sm,
      }}
    >
      {/* Accordion Header */}
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isExpanded()}
        style={{
          width: '100%',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          gap: tempoDesign.spacing.md,
          padding: `${tempoDesign.spacing.lg} ${tempoDesign.spacing.xl}`,
          background: isExpanded()
            ? `linear-gradient(135deg, ${accentColor()}12, ${accentColor()}06)`
            : 'transparent',
          border: 'none',
          'border-bottom': isExpanded() ? `1px solid ${tempoDesign.colors.border}` : 'none',
          cursor: 'pointer',
          transition: `all ${tempoDesign.transitions.fast}`,
          'font-family': tempoDesign.typography.fontFamily,
        }}
        onMouseEnter={(e) => {
          if (!isExpanded()) {
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
          }
        }}
        onMouseLeave={(e) => {
          if (!isExpanded()) {
            e.currentTarget.style.background = 'transparent';
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleToggle();
          }
        }}
      >
        {/* Left: Chevron + Icon + Title */}
        <div style={{ display: 'flex', 'align-items': 'center', gap: tempoDesign.spacing.md }}>
          {/* Chevron Icon */}
          <CaretRight
            size={16}
            weight="bold"
            color={accentColor()}
            style={{
              transform: isExpanded() ? 'rotate(90deg)' : 'rotate(0deg)',
              transition: `transform ${tempoDesign.transitions.fast}`,
              'flex-shrink': '0',
            }}
          />

          {/* Optional custom icon */}
          <Show when={props.icon}>
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                color: accentColor(),
              }}
            >
              {props.icon}
            </div>
          </Show>

          {/* Title and subtitle */}
          <div style={{ 'text-align': 'left' }}>
            <span
              style={{
                'font-size': tempoDesign.typography.sizes.md,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.foreground,
                display: 'block',
              }}
            >
              {props.title}
            </span>
            <Show when={props.subtitle}>
              <span
                style={{
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                  display: 'block',
                  'margin-top': '2px',
                }}
              >
                {props.subtitle}
              </span>
            </Show>
          </div>
        </div>

        {/* Right: Count Badge (optional) */}
        <Show when={props.count !== undefined}>
          <div
            style={{
              padding: '4px 12px',
              background: `${accentColor()}20`,
              border: `1px solid ${accentColor()}35`,
              'border-radius': tempoDesign.radius.full,
              'font-size': tempoDesign.typography.sizes.xs,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: accentColor(),
              'min-width': '32px',
              'text-align': 'center',
            }}
          >
            {props.count}
          </div>
        </Show>
      </button>

      {/* Accordion Content */}
      <Show when={isExpanded()}>
        <div
          style={{
            padding: tempoDesign.spacing.lg,
            animation: 'tempo-accordion-slide-down 0.25s ease-out',
          }}
        >
          {props.children}
        </div>
      </Show>

      {/* Inject keyframe animation */}
      <style>{`
        @keyframes tempo-accordion-slide-down {
          from {
            opacity: 0;
            transform: translateY(-8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
};

export default Accordion;
