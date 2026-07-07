/**
 * FluidCard - Liquid-styled card component with organic animations
 *
 * Mobile: Denser layout with minimal padding for max screen utilization
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, createSignal } from 'solid-js';
import { liquidTenure, pipelineAnimations } from '../theme/liquid-tenure';
import { calmTokens } from '@/theme/calm-tokens';
import { useMobile } from '../../lib/use-mobile';

interface FluidCardProps {
  children: JSX.Element;
  onClick?: () => void;
  style?: JSX.CSSProperties;
  class?: string;
  hoverable?: boolean;
  glowColor?: string;
  variant?: 'default' | 'elevated' | 'outlined' | 'stat' | 'ghost';
  accentColor?: string;
  /** Override default mobile densification */
  dense?: boolean;
}

export const FluidCard: Component<FluidCardProps> = (props) => {
  const [isHovered, setIsHovered] = createSignal(false);
  const isMobile = useMobile();

  const baseStyle = (): JSX.CSSProperties => {
    const variant = props.variant || 'default';
    const accentColor = props.glowColor || props.accentColor;
    const mobile = isMobile();

    const variants: Record<string, Record<string, string>> = {
      default: {
        background: liquidTenure.glass.background,
        border: mobile ? 'none' : liquidTenure.glass.border,
        'backdrop-filter': mobile ? 'none' : liquidTenure.glass.backdropFilter,
      },
      elevated: {
        background: calmTokens.colors.surface,
        border: mobile
          ? `1px solid ${calmTokens.colors.border}`
          : `1px solid ${calmTokens.colors.border}`,
        'box-shadow': mobile ? 'none' : liquidTenure.shadows.card,
      },
      outlined: {
        background: 'transparent',
        border: mobile
          ? `1px solid ${calmTokens.colors.border}80`
          : `1px solid ${calmTokens.colors.border}`,
      },
      stat: {
        background: mobile
          ? 'transparent'
          : `linear-gradient(135deg, ${calmTokens.colors.surface}, ${calmTokens.colors.surfaceElevated})`,
        border: `1px solid ${accentColor ? `${accentColor}25` : calmTokens.colors.borderSubtle}`,
        'backdrop-filter': mobile ? 'none' : 'blur(16px)',
        'box-shadow': mobile
          ? 'none'
          : `0 4px 20px rgba(0, 0, 0, 0.2), inset 0 1px 0 ${calmTokens.colors.surfaceElevated}`,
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
            transform: mobile ? 'translateY(-1px)' : 'translateY(-3px) scale(1.01)',
            'box-shadow': accentColor
              ? `0 12px 40px ${accentColor}25, 0 4px 12px rgba(0, 0, 0, 0.3)`
              : calmTokens.shadows.lg,
            'border-color': accentColor ? `${accentColor}40` : calmTokens.colors.borderStrong,
          }
        : {};

    // Mobile: denser padding, Desktop: normal spacing
    const defaultPadding = mobile
      ? props.dense !== false
        ? '12px'
        : '16px'
      : liquidTenure.spacing.lg;

    return {
      ...variants[variant],
      'border-radius': mobile ? '12px' : liquidTenure.radii.card,
      padding: defaultPadding,
      cursor: props.onClick ? 'pointer' : 'default',
      position: 'relative',
      overflow: 'hidden',
      ...hoverStyles,
      ...props.style,
    };
  };

  // Determine extra class for variant-specific styles
  const cardClass = () => {
    const classes = ['pipeline-card', props.class || ''];
    if (props.variant === 'stat') classes.push('stat-card');
    if (props.hoverable) classes.push('pipeline-card-hover');
    return classes.filter(Boolean).join(' ');
  };

  return (
    <div
      class={cardClass()}
      style={
        {
          ...baseStyle(),
          '--card-accent': props.glowColor || props.accentColor || calmTokens.colors.borderStrong,
        } as JSX.CSSProperties
      }
      onClick={props.onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {props.children}
    </div>
  );
};

export default FluidCard;
