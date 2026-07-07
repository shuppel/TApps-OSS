/**
 * Responsive Breakpoint Hooks
 *
 * Single source of truth for viewport-reactive breakpoint detection.
 * Integrates with mobile design tokens for consistent behavior across all TACo apps.
 *
 * Usage:
 * ```tsx
 * const breakpoint = useBreakpoint();
 * const isMd = useMatchBreakpoint('md');
 * const columns = useResponsive({ base: 1, md: 2, lg: 3 });
 * ```
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, createEffect, onCleanup, Accessor } from 'solid-js';
import { mobileTokens } from '../../tokens/mobile-tokens';

// ============================================================================
// TYPES
// ============================================================================

export type Breakpoint = 'base' | 'md' | 'lg' | 'xl';

export interface ResponsiveValue<T> {
  base?: T;
  md?: T;
  lg?: T;
  xl?: T;
}

// ============================================================================
// BREAKPOINT THRESHOLDS
// ============================================================================

/**
 * Breakpoint pixel values from mobile tokens.
 * Exported so consumers can reference raw values if needed.
 */
export const BREAKPOINTS = {
  md: mobileTokens.breakpoints.mobile, // 768
  lg: mobileTokens.breakpoints.tablet, // 1024
  xl: mobileTokens.breakpoints.desktop, // 1280
} as const;

// ============================================================================
// PURE FUNCTIONS (testable, no DOM dependency at call site)
// ============================================================================

/**
 * Get current breakpoint based on a width value.
 * Pure function — pass window.innerWidth or any test value.
 */
export function getBreakpointForWidth(width: number): Breakpoint {
  if (width >= BREAKPOINTS.xl) return 'xl';
  if (width >= BREAKPOINTS.lg) return 'lg';
  if (width >= BREAKPOINTS.md) return 'md';
  return 'base';
}

/**
 * Resolve a ResponsiveValue map to the concrete value for a given breakpoint.
 * Cascades downward: xl → lg → md → base.
 */
export function resolveResponsiveValue<T>(
  values: ResponsiveValue<T>,
  breakpoint: Breakpoint
): T | undefined {
  switch (breakpoint) {
    case 'xl':
      return values.xl ?? values.lg ?? values.md ?? values.base;
    case 'lg':
      return values.lg ?? values.md ?? values.base;
    case 'md':
      return values.md ?? values.base;
    case 'base':
    default:
      return values.base;
  }
}

/**
 * Check if a width is at least the given breakpoint threshold.
 */
export function isWidthAtLeast(width: number, breakpoint: Breakpoint): boolean {
  switch (breakpoint) {
    case 'base':
      return true;
    case 'md':
      return width >= BREAKPOINTS.md;
    case 'lg':
      return width >= BREAKPOINTS.lg;
    case 'xl':
      return width >= BREAKPOINTS.xl;
    default:
      return false;
  }
}

/**
 * Check if a width matches exactly the given breakpoint range.
 */
export function isWidthInRange(width: number, breakpoint: Breakpoint): boolean {
  switch (breakpoint) {
    case 'base':
      return width < BREAKPOINTS.md;
    case 'md':
      return width >= BREAKPOINTS.md && width < BREAKPOINTS.lg;
    case 'lg':
      return width >= BREAKPOINTS.lg && width < BREAKPOINTS.xl;
    case 'xl':
      return width >= BREAKPOINTS.xl;
    default:
      return false;
  }
}

// ============================================================================
// REACTIVE HOOKS (SolidJS)
// ============================================================================

/**
 * Returns current breakpoint as a reactive signal.
 * Updates on window resize and orientation change.
 *
 * @example
 * ```tsx
 * const breakpoint = useBreakpoint();
 * return <div>Current: {breakpoint()}</div>;
 * ```
 */
export function useBreakpoint(): Accessor<Breakpoint> {
  const getWidth = () => (typeof window !== 'undefined' ? window.innerWidth : 0);
  const [breakpoint, setBreakpoint] = createSignal<Breakpoint>(getBreakpointForWidth(getWidth()));

  createEffect(() => {
    const handleResize = () => {
      setBreakpoint(getBreakpointForWidth(window.innerWidth));
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    onCleanup(() => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    });
  });

  return breakpoint;
}

/**
 * Returns whether viewport matches a specific breakpoint range.
 *
 * @example
 * ```tsx
 * const isMobile = useMatchBreakpoint('base');
 * const isTablet = useMatchBreakpoint('md');
 * ```
 */
export function useMatchBreakpoint(breakpoint: Breakpoint): Accessor<boolean> {
  const getWidth = () => (typeof window !== 'undefined' ? window.innerWidth : 0);
  const [matches, setMatches] = createSignal(isWidthInRange(getWidth(), breakpoint));

  createEffect(() => {
    const handleResize = () => {
      setMatches(isWidthInRange(window.innerWidth, breakpoint));
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    onCleanup(() => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    });
  });

  return matches;
}

/**
 * Returns whether viewport is at least the given breakpoint.
 *
 * @example
 * ```tsx
 * const isTabletOrLarger = useMinBreakpoint('md');
 * ```
 */
export function useMinBreakpoint(breakpoint: Breakpoint): Accessor<boolean> {
  const getWidth = () => (typeof window !== 'undefined' ? window.innerWidth : 0);
  const [matches, setMatches] = createSignal(isWidthAtLeast(getWidth(), breakpoint));

  createEffect(() => {
    const handleResize = () => {
      setMatches(isWidthAtLeast(window.innerWidth, breakpoint));
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    onCleanup(() => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    });
  });

  return matches;
}

/**
 * Returns responsive value based on current breakpoint.
 * Cascades from current breakpoint down to base.
 *
 * @example
 * ```tsx
 * const columns = useResponsive({ base: 1, md: 2, lg: 3, xl: 4 });
 * return <Grid columns={columns()}>{...}</Grid>;
 * ```
 */
export function useResponsive<T>(values: ResponsiveValue<T>): Accessor<T | undefined> {
  const breakpoint = useBreakpoint();
  return () => resolveResponsiveValue(values, breakpoint());
}

/**
 * Returns true if viewport is below the md breakpoint (< 768px).
 * Equivalent to `useMobile()` from use-mobile.ts but without touch detection.
 */
export function useIsMobile(): Accessor<boolean> {
  return useMatchBreakpoint('base');
}

/**
 * Returns true if viewport is in the md range (768px–1023px).
 */
export function useIsTablet(): Accessor<boolean> {
  return useMatchBreakpoint('md');
}

/**
 * Returns true if viewport is in the lg range (1024px–1279px).
 */
export function useIsDesktop(): Accessor<boolean> {
  return useMatchBreakpoint('lg');
}

/**
 * Returns true if viewport is xl or wider (≥ 1280px).
 */
export function useIsWide(): Accessor<boolean> {
  return useMatchBreakpoint('xl');
}

/**
 * Returns true if viewport is below the lg breakpoint (< 1024px).
 * Covers both mobile and tablet ranges.
 */
export function useIsMobileOrTablet(): Accessor<boolean> {
  const getWidth = () => (typeof window !== 'undefined' ? window.innerWidth : 0);
  const [isMobileOrTablet, setIsMobileOrTablet] = createSignal(getWidth() < BREAKPOINTS.lg);

  createEffect(() => {
    const handleResize = () => {
      setIsMobileOrTablet(window.innerWidth < BREAKPOINTS.lg);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    onCleanup(() => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    });
  });

  return isMobileOrTablet;
}

// Legacy aliases for backward compatibility with the old grid module
export const useMediaQuery = useMatchBreakpoint;
