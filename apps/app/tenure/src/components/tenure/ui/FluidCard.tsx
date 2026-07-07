/**
 * FluidCard - Liquid-styled card component with organic animations
 *
 * Shared Tenure UI component for all Tenure modules (Pipeline, Prepare, Prosper, Discover).
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, createSignal } from 'solid-js';
import { liquidTenure, pipelineAnimations } from '../pipeline/theme/liquid-tenure';

interface FluidCardProps {
  children: JSX.Element;
  onClick?: () => void;
  style?: JSX.CSSProperties;
  class?: string;
  hoverable?: boolean;
  glowColor?: string;
  variant?: 'default' | 'elevated' | 'outlined' | 'stat' | 'ghost';
  accentColor?: string;
}

export const FluidCard: Component<FluidCardProps> = (props) => {
  const [isHovered, setIsHovered] = createSignal(false);

  const baseStyle = (): JSX.CSSProperties => {
    const variant = props.variant || 'default';
    const accentColor = props.glowColor || props.accentColor;

    const variants: Record<string, Record<string, string>> = {
      default: {
        background: liquidTenure.glass.background,
        border: liquidTenure.glass.border,
        'backdrop-filter': liquidTenure.glass.backdropFilter,
      },
      elevated: {
        background: liquidTenure.colors.surface,
        border: `1px solid ${liquidTenure.colors.border}`,
        'box-shadow': liquidTenure.shadows.card,
      },
      outlined: {
        background: 'transparent',
        border: `1px solid ${liquidTenure.colors.border}`,
      },
      stat: {
        background: 'var(--calm-surface-elevated, rgba(0, 0, 0, 0.04))',
        border: `1px solid ${accentColor ? `${accentColor}40` : 'var(--calm-border, rgba(0, 0, 0, 0.1))'}`,
        'backdrop-filter': 'blur(16px)',
        'box-shadow': 'var(--calm-shadow-md, 0 4px 16px rgba(45, 42, 38, 0.08))',
      },
      ghost: {
        background: 'transparent',
        border: 'none',
        'box-shadow': 'none',
        'backdrop-filter': 'none',
      },
    };

    const hoverStyles =
      isHovered() && props.hoverable
        ? {
            transform: 'translateY(-3px) scale(1.01)',
            'box-shadow': accentColor
              ? `0 12px 40px ${accentColor}30, var(--calm-shadow-lg, 0 8px 32px rgba(45, 42, 38, 0.1))`
              : 'var(--calm-shadow-lg, 0 8px 32px rgba(45, 42, 38, 0.1))',
            'border-color': accentColor
              ? `${accentColor}50`
              : 'var(--calm-border-strong, rgba(0, 0, 0, 0.15))',
          }
        : {};

    return {
      ...variants[variant],
      'border-radius': liquidTenure.radii.card,
      padding: liquidTenure.spacing.lg,
      cursor: props.onClick ? 'pointer' : 'default',
      position: 'relative',
      overflow: 'hidden',
      ...hoverStyles,
      ...props.style,
    };
  };

  // Determine extra class for variant-specific styles
  const cardClass = () => {
    const classes = ['tenure-card', props.class || ''];
    if (props.variant === 'stat') classes.push('stat-card');
    if (props.hoverable) classes.push('tenure-card-hover');
    return classes.filter(Boolean).join(' ');
  };

  return (
    <div
      class={cardClass()}
      style={
        {
          ...baseStyle(),
          '--card-accent': props.glowColor || props.accentColor || 'var(--calm-primary, #8B5CF6)',
        } as JSX.CSSProperties
      }
      onClick={() => props.onClick?.()}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {props.children}
    </div>
  );
};

export default FluidCard;
