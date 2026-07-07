/**
 * Container Component - Responsive Max-Width Wrapper
 *
 * Responsive container with max-width constraints, safe area support,
 * and breakpoint-aware gutter switching.
 *
 * Usage:
 * ```tsx
 * <Container maxWidth="lg" gutter="md">
 *   Content stays within comfortable reading width
 * </Container>
 * ```
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, splitProps } from 'solid-js';
import { mobileTokens } from '../../tokens/mobile-tokens';
import { useBreakpoint } from './useBreakpoint';
import { resolveSpacing } from './Grid';
import type { SpacingValue } from './Grid';

// ============================================================================
// TYPES
// ============================================================================

export type ContainerMaxWidth = 'sm' | 'md' | 'lg' | 'xl' | 'full' | number | string;

export interface ContainerProps extends Omit<JSX.HTMLAttributes<HTMLDivElement>, 'style'> {
  /** Maximum width constraint (default: 'lg' = 1024px) */
  maxWidth?: ContainerMaxWidth;
  /** Horizontal gutter/padding (token key or CSS value, applied at all breakpoints) */
  gutter?: SpacingValue;
  /** Gutter for mobile breakpoint (overrides gutter on mobile) */
  gutterMobile?: SpacingValue;
  /** Gutter for desktop breakpoint (overrides gutter on desktop) */
  gutterDesktop?: SpacingValue;
  /** Whether to center the container (default: true) */
  centered?: boolean;
  /** Whether to use safe area inset padding (for notch devices) */
  safeArea?: boolean;
  /** Additional inline styles */
  style?: JSX.CSSProperties;
  /** Children elements */
  children?: JSX.Element;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const MAX_WIDTH_PRESETS: Record<string, string> = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  full: '100%',
};

// ============================================================================
// UTILITIES
// ============================================================================

function resolveMaxWidth(value?: ContainerMaxWidth): string {
  if (!value) return MAX_WIDTH_PRESETS.lg;
  if (typeof value === 'string' && value in MAX_WIDTH_PRESETS) {
    return MAX_WIDTH_PRESETS[value];
  }
  if (typeof value === 'number') {
    return `${value}px`;
  }
  return value;
}

// ============================================================================
// CONTAINER COMPONENT
// ============================================================================

/**
 * Container - Responsive Max-Width Wrapper
 *
 * Constrains content width, centers horizontally, and provides
 * breakpoint-aware gutters. Prevents horizontal overflow.
 */
export const Container: Component<ContainerProps> = (props) => {
  const [local, rest] = splitProps(props, [
    'maxWidth',
    'gutter',
    'gutterMobile',
    'gutterDesktop',
    'centered',
    'safeArea',
    'style',
    'children',
  ]);

  const breakpoint = useBreakpoint();

  const maxWidth = () => resolveMaxWidth(local.maxWidth);
  const centered = () => local.centered !== false;

  // Resolve gutter values with fallbacks to design tokens
  const mobileGutter = () =>
    resolveSpacing(local.gutterMobile ?? local.gutter) ??
    mobileTokens.spacing.containerPadding.mobile;
  const desktopGutter = () =>
    resolveSpacing(local.gutterDesktop ?? local.gutter) ??
    mobileTokens.spacing.containerPadding.desktop;

  // Reactively select the correct gutter based on viewport
  const activeGutter = () => {
    const bp = breakpoint();
    // Desktop gutters at lg+ breakpoints
    if (bp === 'lg' || bp === 'xl') {
      return desktopGutter();
    }
    return mobileGutter();
  };

  // Build padding with optional safe area support
  const getPadding = (): JSX.CSSProperties => {
    const gutter = activeGutter();
    if (local.safeArea) {
      return {
        'padding-left': `max(${gutter}, env(safe-area-inset-left, 0px))`,
        'padding-right': `max(${gutter}, env(safe-area-inset-right, 0px))`,
      };
    }
    return {
      'padding-left': gutter,
      'padding-right': gutter,
    };
  };

  return (
    <div
      style={{
        'max-width': maxWidth(),
        width: '100%',
        'box-sizing': 'border-box',
        ...getPadding(),
        ...(centered() && {
          'margin-left': 'auto',
          'margin-right': 'auto',
        }),
        'overflow-x': 'hidden',
        ...local.style,
      }}
      {...rest}
    >
      {local.children}
    </div>
  );
};

export default Container;
