/**
 * Col (Column) Component - Grid Item with Responsive Span Support
 *
 * Flutter-inspired column component that reactively adjusts span, offset,
 * and order based on the current viewport breakpoint.
 *
 * Usage:
 * ```tsx
 * <Col span={12} spanMd={6} spanLg={4}>
 *   Mobile: full, Tablet: half, Desktop: third
 * </Col>
 * ```
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, splitProps } from 'solid-js';
import { useBreakpoint, resolveResponsiveValue } from './useBreakpoint';

// ============================================================================
// TYPES
// ============================================================================

export interface ColProps extends Omit<JSX.HTMLAttributes<HTMLDivElement>, 'style'> {
  /** Column span (1-12) on mobile / base */
  span?: number;
  /** Column span on tablet (md breakpoint: >= 768px) */
  spanMd?: number;
  /** Column span on desktop (lg breakpoint: >= 1024px) */
  spanLg?: number;
  /** Column span on wide screens (xl breakpoint: >= 1280px) */
  spanXl?: number;
  /** Column offset (skip N columns) on mobile / base */
  offset?: number;
  /** Column offset on tablet */
  offsetMd?: number;
  /** Column offset on desktop */
  offsetLg?: number;
  /** Column offset on wide screens */
  offsetXl?: number;
  /** Display order on mobile / base */
  order?: number;
  /** Display order on tablet */
  orderMd?: number;
  /** Display order on desktop */
  orderLg?: number;
  /** Display order on wide screens */
  orderXl?: number;
  /** Hide this column at certain breakpoints */
  hidden?: boolean;
  /** Hide on tablet */
  hiddenMd?: boolean;
  /** Hide on desktop */
  hiddenLg?: boolean;
  /** Hide on wide */
  hiddenXl?: boolean;
  /** Additional inline styles */
  style?: JSX.CSSProperties;
  /** Children elements */
  children?: JSX.Element;
}

// ============================================================================
// COL COMPONENT
// ============================================================================

/**
 * Col - Grid Column Item
 *
 * Responsive grid column with reactive span, offset, and order support.
 * Uses useBreakpoint() to apply correct values at each viewport width.
 * Prevents overflow by default with min-width: 0.
 */
export const Col: Component<ColProps> = (props) => {
  const [local, rest] = splitProps(props, [
    'span',
    'spanMd',
    'spanLg',
    'spanXl',
    'offset',
    'offsetMd',
    'offsetLg',
    'offsetXl',
    'order',
    'orderMd',
    'orderLg',
    'orderXl',
    'hidden',
    'hiddenMd',
    'hiddenLg',
    'hiddenXl',
    'style',
    'children',
  ]);

  const breakpoint = useBreakpoint();

  // Resolve active span based on current breakpoint
  const activeSpan = () => {
    const resolved = resolveResponsiveValue<number>(
      { base: local.span, md: local.spanMd, lg: local.spanLg, xl: local.spanXl },
      breakpoint()
    );
    return resolved;
  };

  // Resolve active offset
  const activeOffset = () => {
    if (
      local.offset === undefined &&
      local.offsetMd === undefined &&
      local.offsetLg === undefined &&
      local.offsetXl === undefined
    ) {
      return undefined;
    }
    return resolveResponsiveValue<number>(
      { base: local.offset, md: local.offsetMd, lg: local.offsetLg, xl: local.offsetXl },
      breakpoint()
    );
  };

  // Resolve active order
  const activeOrder = () => {
    if (
      local.order === undefined &&
      local.orderMd === undefined &&
      local.orderLg === undefined &&
      local.orderXl === undefined
    ) {
      return undefined;
    }
    return resolveResponsiveValue<number>(
      { base: local.order, md: local.orderMd, lg: local.orderLg, xl: local.orderXl },
      breakpoint()
    );
  };

  // Resolve hidden state
  const isHidden = () => {
    return (
      resolveResponsiveValue<boolean>(
        { base: local.hidden, md: local.hiddenMd, lg: local.hiddenLg, xl: local.hiddenXl },
        breakpoint()
      ) ?? false
    );
  };

  return (
    <div
      style={{
        // Grid column span
        ...(activeSpan() !== undefined && { 'grid-column': `span ${activeSpan()}` }),
        // Grid column start for offset
        ...(activeOffset() !== undefined && { 'grid-column-start': `${activeOffset()! + 1}` }),
        // Display order
        ...(activeOrder() !== undefined && { order: String(activeOrder()) }),
        // Hidden state
        ...(isHidden() && { display: 'none' }),
        // Overflow prevention
        'min-width': 0,
        'box-sizing': 'border-box',
        ...local.style,
      }}
      {...rest}
    >
      {local.children}
    </div>
  );
};

export default Col;
