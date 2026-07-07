/**
 * TACo Grid System - Reusable Layout Library
 *
 * Flutter-inspired responsive grid and layout system for all TACo apps.
 * Provides CSS Grid, Flexbox primitives, responsive breakpoint hooks,
 * and fluid typography — all integrated with mobile design tokens.
 *
 * Usage:
 * ```tsx
 * import {
 *   Grid, Col, Container,
 *   Row, Column, Stack, Spacer,
 *   ResponsiveText, TruncatedText, FluidText,
 *   useBreakpoint, useResponsive, useIsMobile,
 * } from '@shared/ui/components/grid';
 * ```
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// ============================================================================
// CSS GRID COMPONENTS
// ============================================================================

export { Grid, resolveSpacing } from './Grid';
export type { GridProps, SpacingKey, SpacingValue } from './Grid';

export { Col } from './Col';
export type { ColProps } from './Col';

export { Container } from './Container';
export type { ContainerProps, ContainerMaxWidth } from './Container';

// ============================================================================
// FLEX LAYOUT PRIMITIVES (Flutter-inspired)
// ============================================================================

export { Row } from './Row';
export type { RowProps, FlexAlign, FlexJustify } from './Row';

export { Column } from './Column';
export type { ColumnProps } from './Column';

export { Stack, Positioned } from './Stack';
export type { StackProps, PositionedProps, StackAlignment } from './Stack';

export { Spacer } from './Spacer';
export type { SpacerProps } from './Spacer';

// ============================================================================
// TYPOGRAPHY
// ============================================================================

export { ResponsiveText, TruncatedText, FluidText } from './ResponsiveText';
export type {
  ResponsiveTextProps,
  FontSizeKey,
  FontWeightKey,
  LineHeightKey,
} from './ResponsiveText';

// ============================================================================
// HOOKS & UTILITIES
// ============================================================================

export {
  // Core hooks
  useBreakpoint,
  useMatchBreakpoint,
  useMinBreakpoint,
  useResponsive,
  // Shorthand hooks
  useIsMobile,
  useIsTablet,
  useIsDesktop,
  useIsWide,
  useIsMobileOrTablet,
  // Pure utility functions (for testing / non-reactive use)
  getBreakpointForWidth,
  resolveResponsiveValue,
  isWidthAtLeast,
  isWidthInRange,
  // Constants
  BREAKPOINTS,
  // Legacy alias
  useMediaQuery,
} from './useBreakpoint';

export type { Breakpoint, ResponsiveValue } from './useBreakpoint';
