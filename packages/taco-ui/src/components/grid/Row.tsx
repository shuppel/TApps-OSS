/**
 * Row Component - Horizontal Flex Layout
 *
 * Flutter-inspired Row that lays children out horizontally with gap, alignment,
 * and wrapping support. Prevents overflow by default with flex-wrap and min-width: 0.
 *
 * Usage:
 * ```tsx
 * <Row gap="md" align="center" justify="space-between">
 *   <div>Left</div>
 *   <div>Right</div>
 * </Row>
 *
 * <Row gap="sm" wrap={false}>  {/* No wrapping, scrolls instead *\/}
 *   {items.map(item => <Card />)}
 * </Row>
 * ```
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, splitProps } from 'solid-js';
import { Dynamic } from 'solid-js/web';
import { resolveSpacing } from './Grid';
import type { SpacingValue } from './Grid';

// ============================================================================
// TYPES
// ============================================================================

export type FlexAlign = 'start' | 'center' | 'end' | 'stretch' | 'baseline';
export type FlexJustify =
  | 'start'
  | 'center'
  | 'end'
  | 'space-between'
  | 'space-around'
  | 'space-evenly';

export interface RowProps extends Omit<JSX.HTMLAttributes<HTMLDivElement>, 'style'> {
  /** Gap between children (token key or CSS value) */
  gap?: SpacingValue;
  /** Cross-axis alignment (default: 'stretch') */
  align?: FlexAlign;
  /** Main-axis alignment (default: 'start') */
  justify?: FlexJustify;
  /** Whether to wrap children (default: true — prevents overflow) */
  wrap?: boolean;
  /** Reverse direction (right-to-left) */
  reverse?: boolean;
  /** Make all children equal width (flex: 1) via CSS gap trick */
  equalWidth?: boolean;
  /** Inline flex instead of block flex */
  inline?: boolean;
  /** HTML element to render (default: 'div') */
  as?: keyof JSX.IntrinsicElements;
  /** Additional inline styles */
  style?: JSX.CSSProperties;
  /** Children elements */
  children?: JSX.Element;
}

// ============================================================================
// UTILITIES
// ============================================================================

const ALIGN_MAP: Record<FlexAlign, string> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  stretch: 'stretch',
  baseline: 'baseline',
};

const JUSTIFY_MAP: Record<FlexJustify, string> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  'space-between': 'space-between',
  'space-around': 'space-around',
  'space-evenly': 'space-evenly',
};

// ============================================================================
// ROW COMPONENT
// ============================================================================

/**
 * Row - Horizontal Flex Layout
 *
 * Lays children out in a horizontal row with configurable gap,
 * alignment, and wrapping. Wraps by default to prevent horizontal overflow.
 */
export const Row: Component<RowProps> = (props) => {
  const [local, rest] = splitProps(props, [
    'gap',
    'align',
    'justify',
    'wrap',
    'reverse',
    'equalWidth',
    'inline',
    'as',
    'style',
    'children',
  ]);

  const shouldWrap = () => local.wrap !== false;
  const element = () => local.as || 'div';

  return (
    <Dynamic
      component={element()}
      style={{
        display: local.inline ? 'inline-flex' : 'flex',
        'flex-direction': local.reverse ? 'row-reverse' : 'row',
        'flex-wrap': shouldWrap() ? 'wrap' : 'nowrap',
        gap: resolveSpacing(local.gap),
        'align-items': ALIGN_MAP[local.align ?? 'stretch'],
        'justify-content': JUSTIFY_MAP[local.justify ?? 'start'],
        // Overflow prevention
        'min-width': 0,
        width: '100%',
        'box-sizing': 'border-box',
        ...local.style,
      }}
      {...rest}
    >
      {local.children}
    </Dynamic>
  );
};

export default Row;
