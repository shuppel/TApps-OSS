/**
 * Spacer Component - Flexible Space Filler
 *
 * Flutter-inspired Spacer that fills available space in flex containers
 * or provides fixed-size spacing between elements.
 *
 * Usage:
 * ```tsx
 * // Flex spacer (fills remaining space)
 * <Row>
 *   <Logo />
 *   <Spacer />
 *   <NavItems />
 * </Row>
 *
 * // Fixed-size spacer (vertical, between sections)
 * <Column>
 *   <Section1 />
 *   <Spacer size="xl" />
 *   <Section2 />
 * </Column>
 *
 * // Horizontal fixed-size spacer
 * <Row wrap={false}>
 *   <Icon />
 *   <Spacer size="sm" axis="horizontal" />
 *   <Label />
 * </Row>
 * ```
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, splitProps } from 'solid-js';
import { resolveSpacing } from './Grid';
import type { SpacingValue } from './Grid';

// ============================================================================
// TYPES
// ============================================================================

export interface SpacerProps extends Omit<JSX.HTMLAttributes<HTMLDivElement>, 'style'> {
  /**
   * Fixed size (token key or CSS value).
   * When set, the spacer has a fixed dimension instead of flexing.
   * Renders as both width and height unless `axis` is specified.
   */
  size?: SpacingValue;
  /** Which axis the fixed size applies to (default: both) */
  axis?: 'horizontal' | 'vertical' | 'both';
  /**
   * Flex grow factor (default: 1).
   * Only applies when `size` is not set.
   * Set to 0 to prevent growing.
   */
  flex?: number;
  /** Additional inline styles */
  style?: JSX.CSSProperties;
}

// ============================================================================
// SPACER COMPONENT
// ============================================================================

/**
 * Spacer - Flexible or Fixed Space Element
 *
 * In a flex container without a `size` prop, Spacer grows to fill available space.
 * With a `size` prop, it renders as a fixed-dimension spacing element.
 */
export const Spacer: Component<SpacerProps> = (props) => {
  const [local, rest] = splitProps(props, ['size', 'axis', 'flex', 'style']);

  const resolvedSize = () => resolveSpacing(local.size);

  const getStyle = (): JSX.CSSProperties => {
    const size = resolvedSize();

    if (size) {
      // Fixed-size spacer
      const effectiveAxis = local.axis ?? 'both';
      return {
        'flex-shrink': 0,
        ...(effectiveAxis === 'horizontal' || effectiveAxis === 'both' ? { width: size } : {}),
        ...(effectiveAxis === 'vertical' || effectiveAxis === 'both' ? { height: size } : {}),
        ...local.style,
      };
    }

    // Flex spacer
    return {
      flex: `${local.flex ?? 1} 0 0px`,
      ...local.style,
    };
  };

  return <div style={getStyle()} aria-hidden="true" {...rest} />;
};

export default Spacer;
