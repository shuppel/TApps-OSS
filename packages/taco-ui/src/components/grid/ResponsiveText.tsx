/**
 * Responsive Text Components
 *
 * Fluid typography with CSS clamp(), line clamping, and responsive sizing.
 * Prevents text scrunching on narrow phones.
 *
 * Usage:
 * ```tsx
 * <ResponsiveText size="base" weight="medium" clamp>
 *   This text scales smoothly across breakpoints
 * </ResponsiveText>
 *
 * <TruncatedText size="sm">Single line with ellipsis</TruncatedText>
 * <FluidText size="lg">Smooth viewport scaling</FluidText>
 * ```
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, splitProps } from 'solid-js';
import { Dynamic } from 'solid-js/web';
import { mobileTokens } from '../../tokens/mobile-tokens';
import { useBreakpoint, resolveResponsiveValue } from './useBreakpoint';

// ============================================================================
// TYPES
// ============================================================================

export type FontSizeKey = 'xs' | 'sm' | 'base' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl';
export type FontWeightKey = keyof typeof mobileTokens.fontWeight;
export type LineHeightKey = keyof typeof mobileTokens.lineHeight;

export interface ResponsiveTextProps extends Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'style'> {
  /** Font size (token key) on mobile / base */
  size?: FontSizeKey;
  /** Font size on tablet (md breakpoint) */
  sizeMd?: FontSizeKey;
  /** Font size on desktop (lg breakpoint) */
  sizeLg?: FontSizeKey;
  /** Font size on wide (xl breakpoint) */
  sizeXl?: FontSizeKey;
  /** Font weight */
  weight?: FontWeightKey;
  /** Line height */
  lineHeight?: LineHeightKey;
  /** Use CSS clamp() for fluid scaling between min/max */
  clamp?: boolean;
  /** Minimum scale factor for clamp (default: 0.875 = 87.5%) */
  minScale?: number;
  /** Maximum scale factor for clamp (default: 1 = 100%) */
  maxScale?: number;
  /** Truncate with ellipsis after N lines */
  lines?: number;
  /** HTML element to render (default: span) */
  as?: keyof JSX.IntrinsicElements;
  /** Additional inline styles */
  style?: JSX.CSSProperties;
  /** Children elements */
  children?: JSX.Element;
}

// ============================================================================
// UTILITIES
// ============================================================================

/**
 * Creates a CSS clamp() function for fluid typography.
 * Formula: clamp(min, preferred, max)
 */
function createClampedSize(
  baseSize: string,
  minScale: number = 0.875,
  maxScale: number = 1
): string {
  const sizeValue = parseFloat(baseSize);
  if (isNaN(sizeValue)) return baseSize;

  const min = Math.round(sizeValue * minScale);
  const max = Math.round(sizeValue * maxScale);
  const preferred = `${sizeValue / 16}rem + 0.5vw`;

  return `clamp(${min}px, ${preferred}, ${max}px)`;
}

function resolveFontSize(key?: FontSizeKey): string {
  if (!key) return mobileTokens.fontSize.base;
  return mobileTokens.fontSize[key];
}

// ============================================================================
// RESPONSIVE TEXT COMPONENT
// ============================================================================

/**
 * ResponsiveText - Text with reactive font sizing and optional fluid scaling.
 *
 * Supports per-breakpoint font sizes (sizeMd, sizeLg, sizeXl) and CSS clamp()
 * for smooth intermediate scaling.
 */
export const ResponsiveText: Component<ResponsiveTextProps> = (props) => {
  const [local, rest] = splitProps(props, [
    'size',
    'sizeMd',
    'sizeLg',
    'sizeXl',
    'weight',
    'lineHeight',
    'clamp',
    'minScale',
    'maxScale',
    'lines',
    'as',
    'style',
    'children',
  ]);

  const breakpoint = useBreakpoint();

  // Resolve the active font size key based on breakpoint
  const activeSizeKey = (): FontSizeKey => {
    return (
      resolveResponsiveValue<FontSizeKey>(
        { base: local.size, md: local.sizeMd, lg: local.sizeLg, xl: local.sizeXl },
        breakpoint()
      ) ?? 'base'
    );
  };

  const fontSize = () => {
    const resolved = resolveFontSize(activeSizeKey());
    return local.clamp ? createClampedSize(resolved, local.minScale, local.maxScale) : resolved;
  };

  // Build text truncation styles
  const getTruncationStyles = (): JSX.CSSProperties => {
    if (!local.lines) return {};
    return {
      display: '-webkit-box',
      '-webkit-box-orient': 'vertical',
      '-webkit-line-clamp': local.lines,
      overflow: 'hidden',
      'text-overflow': 'ellipsis',
      'word-break': 'break-word',
    };
  };

  const element = () => local.as || 'span';

  return (
    <Dynamic
      component={element()}
      style={{
        'font-size': fontSize(),
        'font-weight': local.weight ? mobileTokens.fontWeight[local.weight] : undefined,
        'line-height': local.lineHeight ? mobileTokens.lineHeight[local.lineHeight] : undefined,
        ...getTruncationStyles(),
        ...local.style,
      }}
      {...rest}
    >
      {local.children}
    </Dynamic>
  );
};

/**
 * TruncatedText - Single-line truncation with ellipsis.
 */
export const TruncatedText: Component<ResponsiveTextProps> = (props) => {
  return <ResponsiveText lines={1} {...props} />;
};

/**
 * FluidText - Clamped text that scales fluidly with viewport.
 */
export const FluidText: Component<ResponsiveTextProps> = (props) => {
  return <ResponsiveText clamp {...props} />;
};

export default ResponsiveText;
