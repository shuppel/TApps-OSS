/**
 * Stack Component - Absolute Positioned Layer System
 *
 * Flutter-inspired Stack that layers children on top of each other using
 * absolute positioning. Useful for overlays, badges, floating elements.
 *
 * Usage:
 * ```tsx
 * <Stack>
 *   <img src="photo.jpg" />
 *   <Stack.Positioned top="8px" right="8px">
 *     <Badge count={3} />
 *   </Stack.Positioned>
 * </Stack>
 *
 * <Stack align="center">
 *   <BackgroundImage />
 *   <OverlayText />
 * </Stack>
 * ```
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, splitProps } from 'solid-js';

// ============================================================================
// TYPES
// ============================================================================

export type StackAlignment =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'center-left'
  | 'center'
  | 'center-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export interface StackProps extends Omit<JSX.HTMLAttributes<HTMLDivElement>, 'style'> {
  /** Default alignment for all children (default: 'top-left') */
  align?: StackAlignment;
  /** Clip overflowing children (default: true) */
  clip?: boolean;
  /** Explicit width */
  width?: string;
  /** Explicit height */
  height?: string;
  /** Additional inline styles */
  style?: JSX.CSSProperties;
  /** Children elements */
  children?: JSX.Element;
}

export interface PositionedProps extends Omit<JSX.HTMLAttributes<HTMLDivElement>, 'style'> {
  /** Distance from top edge */
  top?: string;
  /** Distance from right edge */
  right?: string;
  /** Distance from bottom edge */
  bottom?: string;
  /** Distance from left edge */
  left?: string;
  /** Fill the entire stack area */
  fill?: boolean;
  /** Z-index layer */
  zIndex?: number;
  /** Additional inline styles */
  style?: JSX.CSSProperties;
  /** Children elements */
  children?: JSX.Element;
}

// ============================================================================
// UTILITIES
// ============================================================================

function getAlignmentStyles(alignment: StackAlignment): JSX.CSSProperties {
  const vertical = alignment.startsWith('top')
    ? 'flex-start'
    : alignment.startsWith('bottom')
      ? 'flex-end'
      : 'center';
  const horizontal = alignment.endsWith('left')
    ? 'flex-start'
    : alignment.endsWith('right')
      ? 'flex-end'
      : 'center';

  return {
    'align-items': vertical,
    'justify-content': horizontal,
  };
}

// ============================================================================
// POSITIONED COMPONENT
// ============================================================================

/**
 * Positioned - Absolutely positioned child within a Stack.
 *
 * Specify top/right/bottom/left offsets, or use `fill` to stretch to all edges.
 */
export const Positioned: Component<PositionedProps> = (props) => {
  const [local, rest] = splitProps(props, [
    'top',
    'right',
    'bottom',
    'left',
    'fill',
    'zIndex',
    'style',
    'children',
  ]);

  return (
    <div
      style={{
        position: 'absolute',
        ...(local.fill
          ? { top: '0', right: '0', bottom: '0', left: '0' }
          : {
              ...(local.top !== undefined && { top: local.top }),
              ...(local.right !== undefined && { right: local.right }),
              ...(local.bottom !== undefined && { bottom: local.bottom }),
              ...(local.left !== undefined && { left: local.left }),
            }),
        ...(local.zIndex !== undefined && { 'z-index': local.zIndex }),
        ...local.style,
      }}
      {...rest}
    >
      {local.children}
    </div>
  );
};

// ============================================================================
// STACK COMPONENT
// ============================================================================

/**
 * Stack - Layered Layout Container
 *
 * Creates a relative-positioned container where children can be layered
 * using the Positioned sub-component. Non-positioned children are laid
 * out normally (in document flow) and determine the Stack's natural size.
 */
export const Stack: Component<StackProps> & { Positioned: typeof Positioned } = (props) => {
  const [local, rest] = splitProps(props, [
    'align',
    'clip',
    'width',
    'height',
    'style',
    'children',
  ]);

  const shouldClip = () => local.clip !== false;
  const alignment = () => getAlignmentStyles(local.align ?? 'top-left');

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        ...alignment(),
        ...(local.width && { width: local.width }),
        ...(local.height && { height: local.height }),
        overflow: shouldClip() ? 'hidden' : 'visible',
        'box-sizing': 'border-box',
        ...local.style,
      }}
      {...rest}
    >
      {local.children}
    </div>
  );
};

// Attach Positioned as a static property for convenient usage: <Stack.Positioned>
Stack.Positioned = Positioned;

export default Stack;
