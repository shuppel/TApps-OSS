/**
 * CTAButton - Marketing call-to-action button
 *
 * Four variants:
 *   - primary: Brand gradient with glow
 *   - secondary: Outlined with border
 *   - ghost: Transparent with hover fill
 *   - paper: Papermorphic with lifted shadow
 *
 * Three sizes: sm, md, lg
 * Optional pulse glow animation for primary variant.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, Show, createSignal } from 'solid-js';
import { mktTokens as t } from './tokens';
import { animations } from './animations';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'paper';
type ButtonSize = 'sm' | 'md' | 'lg';

interface CTAButtonProps {
  children: JSX.Element;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Enable pulse-glow animation (primary only) */
  glow?: boolean;
  onClick?: () => void;
  href?: string;
  /** Open link in new tab */
  external?: boolean;
  disabled?: boolean;
}

const SIZE_STYLES: Record<ButtonSize, { padding: string; fontSize: string }> = {
  sm: { padding: '10px 20px', fontSize: '13px' },
  md: { padding: '14px 28px', fontSize: '15px' },
  lg: { padding: '18px 36px', fontSize: '17px' },
};

export const CTAButton: Component<CTAButtonProps> = (props) => {
  const [isHovered, setIsHovered] = createSignal(false);

  const variant = () => props.variant ?? 'primary';
  const size = () => props.size ?? 'md';

  const getVariantStyles = (): Record<string, string> => {
    const v = variant();
    const hovered = isHovered();

    switch (v) {
      case 'primary':
        return {
          background: hovered
            ? `linear-gradient(135deg, ${t.colors.brand.primaryHover}, ${t.colors.brand.secondary})`
            : t.colors.gradients.heroSubtle,
          color: '#FFFFFF',
          border: 'none',
          'box-shadow': hovered ? t.shadows.glowStrong : t.shadows.glow,
        };
      case 'secondary':
        return {
          background: hovered ? t.colors.surfaceHover : 'transparent',
          color: t.colors.text,
          border: `1px solid ${hovered ? t.colors.borderLight : t.colors.border}`,
          'box-shadow': 'none',
        };
      case 'ghost':
        return {
          background: hovered ? t.colors.surfaceHover : 'transparent',
          color: hovered ? t.colors.text : t.colors.textMuted,
          border: 'none',
          'box-shadow': 'none',
        };
      case 'paper':
        return {
          background: hovered ? t.colors.paper.cream : t.colors.paper.white,
          color: t.colors.paper.ink,
          border: 'none',
          'box-shadow': hovered ? t.shadows.paper.lifted : t.shadows.paper.raised,
        };
      default:
        return {};
    }
  };

  const sizes = () => SIZE_STYLES[size()];
  const variantStyles = () => getVariantStyles();
  const glowAnimation = () =>
    props.glow && variant() === 'primary' ? animations.pulseGlow : undefined;

  const sharedStyles = (): JSX.CSSProperties => ({
    display: 'inline-flex',
    'align-items': 'center',
    'justify-content': 'center',
    gap: t.spacing.sm,
    padding: sizes().padding,
    'font-size': sizes().fontSize,
    'font-weight': '600',
    'border-radius': t.radius.md,
    cursor: props.disabled ? 'not-allowed' : 'pointer',
    transition: 'all 0.25s cubic-bezier(0.23, 1, 0.32, 1)',
    transform: isHovered() && !props.disabled ? 'translateY(-2px)' : 'none',
    'text-decoration': 'none',
    'font-family': t.fonts.heading,
    'letter-spacing': '0.01em',
    'white-space': 'nowrap',
    opacity: props.disabled ? '0.5' : '1',
    animation: glowAnimation(),
    ...variantStyles(),
  });

  const eventHandlers = {
    onMouseEnter: () => !props.disabled && setIsHovered(true),
    onMouseLeave: () => setIsHovered(false),
  };

  return (
    <Show
      when={props.href}
      fallback={
        <button
          onClick={props.onClick}
          disabled={props.disabled}
          style={sharedStyles()}
          {...eventHandlers}
        >
          {props.children}
        </button>
      }
    >
      <a
        href={props.href}
        target={props.external ? '_blank' : undefined}
        rel={props.external ? 'noopener noreferrer' : undefined}
        style={sharedStyles()}
        {...eventHandlers}
      >
        {props.children}
      </a>
    </Show>
  );
};
