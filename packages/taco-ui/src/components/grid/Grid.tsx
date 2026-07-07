/**
 * Grid System - Responsive CSS Grid Layout
 *
 * Flutter-inspired grid system with span-based columns.
 * Uses reactive breakpoint hooks for true responsive behavior.
 * Prevents overflow and integrates with mobile design tokens.
 *
 * Usage:
 * ```tsx
 * <Grid columns={12} columnsMd={6} columnsLg={4} gap="md">
 *   <Col span={12} spanMd={6} spanLg={4}>
 *     Mobile: full width, Tablet: half, Desktop: third
 *   </Col>
 * </Grid>
 * ```
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, splitProps } from 'solid-js';
import { mobileTokens } from '../../tokens/mobile-tokens';
import { useBreakpoint, resolveResponsiveValue } from './useBreakpoint';
import type { ResponsiveValue } from './useBreakpoint';

// ============================================================================
// TYPES
// ============================================================================

/** String-only keys from the spacing token scale (excludes nested objects) */
export type SpacingKey = {
  [K in keyof typeof mobileTokens.spacing]: (typeof mobileTokens.spacing)[K] extends string
    ? K
    : never;
}[keyof typeof mobileTokens.spacing];

export type SpacingValue = SpacingKey | string;

export interface GridProps extends Omit<JSX.HTMLAttributes<HTMLDivElement>, 'style'> {
  /** Number of columns on mobile / base (default: 12) */
  columns?: number;
  /** Columns on tablet (md breakpoint: >= 768px) */
  columnsMd?: number;
  /** Columns on desktop (lg breakpoint: >= 1024px) */
  columnsLg?: number;
  /** Columns on wide screens (xl breakpoint: >= 1280px) */
  columnsXl?: number;
  /** Gap between items (token key or CSS value) */
  gap?: SpacingValue;
  /** Row gap override (defaults to gap if not specified) */
  rowGap?: SpacingValue;
  /** Column gap override (defaults to gap if not specified) */
  columnGap?: SpacingValue;
  /** Responsive gap: different gap per breakpoint */
  responsiveGap?: ResponsiveValue<SpacingValue>;
  /** Minimum column width for auto-fit mode (e.g., "200px") */
  autoFit?: string;
  /** Minimum column width for auto-fill mode (e.g., "200px") */
  autoFill?: string;
  /**
   * Direct grid-template-columns override (escape hatch for complex cases).
   * When provided, this takes precedence over columns/autoFit/autoFill props.
   * Can be a static string or an accessor for reactive values.
   */
  templateColumns?: string | (() => string);
  /** Additional inline styles */
  style?: JSX.CSSProperties;
  /** Children elements (typically Col components) */
  children?: JSX.Element;
}

// ============================================================================
// UTILITIES
// ============================================================================

/** Flat spacing values (excludes nested objects like containerPadding) */
const FLAT_SPACING: Record<string, string> = {
  xs: mobileTokens.spacing.xs,
  sm: mobileTokens.spacing.sm,
  md: mobileTokens.spacing.md,
  lg: mobileTokens.spacing.lg,
  xl: mobileTokens.spacing.xl,
  '2xl': mobileTokens.spacing['2xl'],
  '3xl': mobileTokens.spacing['3xl'],
};

/**
 * Resolves spacing value from token key or direct CSS value.
 */
export function resolveSpacing(value?: SpacingValue): string | undefined {
  if (!value) return undefined;
  if (value in FLAT_SPACING) {
    return FLAT_SPACING[value];
  }
  return value;
}

// ============================================================================
// GRID COMPONENT
// ============================================================================

/**
 * Grid Container
 *
 * Creates a responsive CSS Grid layout with configurable columns and gaps.
 * Column count reactively changes at each breakpoint via useBreakpoint().
 * Prevents overflow by default with `minmax(0, 1fr)` column tracks.
 */
export const Grid: Component<GridProps> = (props) => {
  const [local, rest] = splitProps(props, [
    'columns',
    'columnsMd',
    'columnsLg',
    'columnsXl',
    'gap',
    'rowGap',
    'columnGap',
    'responsiveGap',
    'autoFit',
    'autoFill',
    'templateColumns',
    'style',
    'children',
  ]);

  const breakpoint = useBreakpoint();

  // Resolve the active column count based on current breakpoint
  const activeColumns = () => {
    const baseColumns = local.columns ?? 12;
    return (
      resolveResponsiveValue<number>(
        {
          base: baseColumns,
          md: local.columnsMd,
          lg: local.columnsLg,
          xl: local.columnsXl,
        },
        breakpoint()
      ) ?? baseColumns
    );
  };

  // Build grid-template-columns string
  const gridTemplateColumns = () => {
    // Direct templateColumns override takes highest precedence (escape hatch)
    if (local.templateColumns) {
      return typeof local.templateColumns === 'function'
        ? local.templateColumns()
        : local.templateColumns;
    }
    // Auto-fit/auto-fill modes take precedence over column count
    if (local.autoFit) {
      return `repeat(auto-fit, minmax(${local.autoFit}, 1fr))`;
    }
    if (local.autoFill) {
      return `repeat(auto-fill, minmax(${local.autoFill}, 1fr))`;
    }
    return `repeat(${activeColumns()}, minmax(0, 1fr))`;
  };

  // Resolve gap - supports responsive gap object or static value
  const resolvedGap = () => {
    if (local.responsiveGap) {
      const val = resolveResponsiveValue(local.responsiveGap, breakpoint());
      return resolveSpacing(val);
    }
    return resolveSpacing(local.gap);
  };

  const resolvedRowGap = () => resolveSpacing(local.rowGap) ?? resolvedGap();
  const resolvedColumnGap = () => resolveSpacing(local.columnGap) ?? resolvedGap();

  return (
    <div
      style={{
        display: 'grid',
        'grid-template-columns': gridTemplateColumns(),
        'row-gap': resolvedRowGap(),
        'column-gap': resolvedColumnGap(),
        // Overflow prevention
        'min-width': 0,
        width: '100%',
        'box-sizing': 'border-box',
        ...local.style,
      }}
      {...rest}
    >
      {local.children}
    </div>
  );
};

export default Grid;
