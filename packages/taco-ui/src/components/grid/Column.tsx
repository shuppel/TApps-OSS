/**
 * Column Component - Vertical Flex Layout
 *
 * Flutter-inspired Column that lays children out vertically with gap,
 * alignment, and overflow prevention.
 *
 * Usage:
 * ```tsx
 * <Column gap="md" align="center">
 *   <h2>Title</h2>
 *   <p>Description</p>
 *   <Button>Action</Button>
 * </Column>
 *
 * <Column gap="lg" justify="space-between" style={{ height: '100%' }}>
 *   <Header />
 *   <Content />
 *   <Footer />
 * </Column>
 * ```
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, splitProps } from 'solid-js';
import { Dynamic } from 'solid-js/web';
import { resolveSpacing } from './Grid';
import type { SpacingValue } from './Grid';
import type { FlexAlign, FlexJustify } from './Row';

// ============================================================================
// TYPES
// ============================================================================

export interface ColumnProps extends Omit<JSX.HTMLAttributes<HTMLDivElement>, 'style'> {
  /** Gap between children (token key or CSS value) */
  gap?: SpacingValue;
  /** Cross-axis alignment (horizontal) (default: 'stretch') */
  align?: FlexAlign;
  /** Main-axis alignment (vertical) (default: 'start') */
  justify?: FlexJustify;
  /** Reverse direction (bottom-to-top) */
  reverse?: boolean;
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
// COLUMN COMPONENT
// ============================================================================

/**
 * Column - Vertical Flex Layout
 *
 * Lays children out vertically with configurable gap, alignment, and spacing.
 * Full width by default to prevent horizontal overflow.
 */
export const Column: Component<ColumnProps> = (props) => {
  const [local, rest] = splitProps(props, [
    'gap',
    'align',
    'justify',
    'reverse',
    'inline',
    'as',
    'style',
    'children',
  ]);

  const element = () => local.as || 'div';

  return (
    <Dynamic
      component={element()}
      style={{
        display: local.inline ? 'inline-flex' : 'flex',
        'flex-direction': local.reverse ? 'column-reverse' : 'column',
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

export default Column;
