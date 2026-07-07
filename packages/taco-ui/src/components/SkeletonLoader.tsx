/**
 * SkeletonLoader - Loading state placeholder components
 *
 * Provides various skeleton shapes for content loading states.
 * Uses CSS animations for shimmer effect.
 *
 * Usage:
 * ```tsx
 * import { Skeleton, SkeletonText, SkeletonCard } from '@shared/ui/components/SkeletonLoader';
 *
 * // Basic rectangle
 * <Skeleton width="100%" height="48px" />
 *
 * // Text lines
 * <SkeletonText lines={3} />
 *
 * // Card placeholder
 * <SkeletonCard />
 * ```
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, JSX, mergeProps, Show } from 'solid-js';
import { mobileTokens } from '../tokens/mobile-tokens';

// ==========================================================================
// TYPES
// ==========================================================================

export interface SkeletonProps {
  /** Width of the skeleton (CSS value) */
  width?: string;
  /** Height of the skeleton (CSS value) */
  height?: string;
  /** Border radius (CSS value or token key) */
  borderRadius?: string;
  /** Additional styles */
  style?: JSX.CSSProperties;
  /** Custom class name */
  class?: string;
}

export interface SkeletonTextProps {
  /** Number of text lines to show */
  lines?: number;
  /** Width of the last line (shorter for natural look) */
  lastLineWidth?: string;
  /** Gap between lines */
  gap?: string;
}

export interface SkeletonCardProps {
  /** Show header section */
  showHeader?: boolean;
  /** Show image placeholder */
  showImage?: boolean;
  /** Number of text lines */
  textLines?: number;
  /** Show action buttons */
  showActions?: boolean;
}

// ==========================================================================
// KEYFRAMES (injected once)
// ==========================================================================

const SKELETON_KEYFRAMES = `
@keyframes skeleton-shimmer {
  0% {
    background-position: -200px 0;
  }
  100% {
    background-position: calc(200px + 100%) 0;
  }
}
`;

// Inject keyframes on first import
if (typeof document !== 'undefined') {
  const styleId = 'skeleton-keyframes';
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = SKELETON_KEYFRAMES;
    document.head.appendChild(style);
  }
}

// ==========================================================================
// BASE SKELETON
// ==========================================================================

/**
 * Base skeleton component with shimmer animation.
 */
export const Skeleton: Component<SkeletonProps> = (props) => {
  return (
    <div
      class={props.class}
      aria-hidden="true"
      style={{
        width: props.width ?? '100%',
        height: props.height ?? '20px',
        'border-radius': props.borderRadius ?? mobileTokens.radii.sm,
        background: `linear-gradient(
          90deg,
          ${mobileTokens.surfaces.subtle} 0px,
          ${mobileTokens.surfaces.light} 40px,
          ${mobileTokens.surfaces.subtle} 80px
        )`,
        'background-size': '200px 100%',
        animation: 'skeleton-shimmer 1.5s ease-in-out infinite',
        ...props.style,
      }}
    />
  );
};

// ==========================================================================
// SKELETON VARIANTS
// ==========================================================================

/**
 * Circular skeleton (for avatars, icons).
 */
export const SkeletonCircle: Component<{ size?: string }> = (props) => {
  const merged = mergeProps({ size: '48px' }, props);
  return <Skeleton width={merged.size} height={merged.size} borderRadius="50%" />;
};

/**
 * Text skeleton with multiple lines.
 */
export const SkeletonText: Component<SkeletonTextProps> = (props) => {
  const merged = mergeProps(
    { lines: 3, gap: mobileTokens.spacing.sm, lastLineWidth: '60%' },
    props
  );

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: merged.gap,
      }}
    >
      <For each={Array.from({ length: merged.lines })}>
        {(_, index) => (
          <Skeleton
            height="14px"
            width={index() === merged.lines - 1 ? merged.lastLineWidth : '100%'}
          />
        )}
      </For>
    </div>
  );
};

/**
 * Card skeleton with configurable sections.
 */
export const SkeletonCard: Component<SkeletonCardProps> = (props) => {
  const merged = mergeProps(
    { showHeader: true, showImage: false, textLines: 3, showActions: true },
    props
  );

  return (
    <div
      style={{
        background: mobileTokens.surfaces.subtle,
        'border-radius': mobileTokens.radii.lg,
        border: `1px solid ${mobileTokens.borders.light}`,
        padding: mobileTokens.spacing.cardPadding.mobile,
        display: 'flex',
        'flex-direction': 'column',
        gap: mobileTokens.spacing.lg,
      }}
    >
      {/* Header section */}
      <Show when={merged.showHeader}>
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: mobileTokens.spacing.md,
          }}
        >
          <SkeletonCircle size="40px" />
          <div style={{ flex: '1', display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
            <Skeleton height="16px" width="60%" />
            <Skeleton height="12px" width="40%" />
          </div>
        </div>
      </Show>

      {/* Image section */}
      <Show when={merged.showImage}>
        <Skeleton height="200px" borderRadius={mobileTokens.radii.md} />
      </Show>

      {/* Text content */}
      <SkeletonText lines={merged.textLines} />

      {/* Action buttons */}
      <Show when={merged.showActions}>
        <div
          style={{
            display: 'flex',
            gap: mobileTokens.spacing.md,
            'margin-top': mobileTokens.spacing.sm,
          }}
        >
          <Skeleton height="36px" width="80px" borderRadius={mobileTokens.radii.md} />
          <Skeleton height="36px" width="80px" borderRadius={mobileTokens.radii.md} />
        </div>
      </Show>
    </div>
  );
};

/**
 * List item skeleton.
 */
export const SkeletonListItem: Component<{ showAvatar?: boolean }> = (props) => {
  const merged = mergeProps({ showAvatar: true }, props);

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: mobileTokens.spacing.md,
        padding: `${mobileTokens.spacing.md} 0`,
      }}
    >
      <Show when={merged.showAvatar}>
        <SkeletonCircle size="40px" />
      </Show>
      <div style={{ flex: '1', display: 'flex', 'flex-direction': 'column', gap: '6px' }}>
        <Skeleton height="14px" width="70%" />
        <Skeleton height="12px" width="50%" />
      </div>
      <Skeleton height="24px" width="60px" borderRadius={mobileTokens.radii.sm} />
    </div>
  );
};

/**
 * Stats grid skeleton.
 */
export const SkeletonStats: Component<{ count?: number }> = (props) => {
  const merged = mergeProps({ count: 4 }, props);

  return (
    <div
      style={{
        display: 'grid',
        'grid-template-columns': 'repeat(auto-fit, minmax(140px, 1fr))',
        gap: mobileTokens.spacing.lg,
      }}
    >
      <For each={Array.from({ length: merged.count })}>
        {() => (
          <div
            style={{
              background: mobileTokens.surfaces.subtle,
              'border-radius': mobileTokens.radii.lg,
              padding: mobileTokens.spacing.lg,
              'text-align': 'center',
            }}
          >
            <Skeleton height="32px" width="60px" style={{ margin: '0 auto 8px' }} />
            <Skeleton height="12px" width="80%" style={{ margin: '0 auto' }} />
          </div>
        )}
      </For>
    </div>
  );
};

// ==========================================================================
// SCREEN-LEVEL SKELETONS
// ==========================================================================

/**
 * Dashboard skeleton for full page loading.
 */
export const SkeletonDashboard: Component = () => {
  return (
    <div
      style={{
        padding: mobileTokens.spacing.containerPadding.mobile,
        display: 'flex',
        'flex-direction': 'column',
        gap: mobileTokens.spacing.sectionGap.mobile,
      }}
    >
      {/* Page header */}
      <div>
        <Skeleton height="32px" width="200px" style={{ 'margin-bottom': '8px' }} />
        <Skeleton height="16px" width="300px" />
      </div>

      {/* Stats grid */}
      <SkeletonStats count={4} />

      {/* Content cards */}
      <SkeletonCard showHeader showImage={false} textLines={4} showActions />
      <SkeletonCard showHeader={false} showImage={false} textLines={3} showActions={false} />
    </div>
  );
};

/**
 * List skeleton for list views.
 */
export const SkeletonList: Component<{ itemCount?: number }> = (props) => {
  const merged = mergeProps({ itemCount: 5 }, props);

  return (
    <div
      style={{
        padding: mobileTokens.spacing.containerPadding.mobile,
      }}
    >
      <For each={Array.from({ length: merged.itemCount })}>{() => <SkeletonListItem />}</For>
    </div>
  );
};

export default Skeleton;
