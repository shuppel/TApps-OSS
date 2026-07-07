/**
 * ParallaxCard - Scroll-reactive depth cards with mouse-tracking transforms
 *
 * Features:
 *   - Mouse-proximity glow effect that follows cursor
 *   - 3D perspective transforms on hover
 *   - IntersectionObserver for scroll-triggered fade-in
 *   - Three depth levels: shallow, medium, deep
 *   - Responsive grid layout companion component
 *   - Float animation via CSS keyframes
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, createSignal, onMount, onCleanup, Show } from 'solid-js';
import { mktTokens as t } from './tokens';
import { animations, staggered } from './animations';

// =============================================================================
// ParallaxCard
// =============================================================================

interface ParallaxCardProps {
  /** Card headline */
  title: string;
  /** Card body text */
  description: string;
  /** Optional icon element (e.g. Phosphor icon) */
  icon?: JSX.Element;
  /** Accent color override (defaults to brand primary) */
  accentColor?: string;
  /** Parallax depth intensity */
  depth?: 'shallow' | 'medium' | 'deep';
  /** Stagger index for cascading reveal animations */
  index?: number;
  /** Enable floating animation */
  float?: boolean;
  /** Slot for additional content below description */
  children?: JSX.Element;
}

const DEPTH_MULTIPLIERS = {
  shallow: 0.015,
  medium: 0.03,
  deep: 0.05,
} as const;

export const ParallaxCard: Component<ParallaxCardProps> = (props) => {
  let cardRef: HTMLDivElement | undefined;
  const [transform, setTransform] = createSignal({ x: 0, y: 0, scale: 1 });
  const [isVisible, setIsVisible] = createSignal(false);
  const [isHovered, setIsHovered] = createSignal(false);
  const [glowPos, setGlowPos] = createSignal({ x: 50, y: 50 });

  const depth = () => DEPTH_MULTIPLIERS[props.depth ?? 'medium'];
  const accent = () => props.accentColor ?? t.colors.brand.primary;

  onMount(() => {
    if (!cardRef) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(cardRef);

    const handleMouseMove = (e: MouseEvent) => {
      if (!cardRef || !isHovered()) return;

      const rect = cardRef.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const relX = ((e.clientX - rect.left) / rect.width) * 100;
      const relY = ((e.clientY - rect.top) / rect.height) * 100;

      setGlowPos({ x: relX, y: relY });
      setTransform({
        x: (e.clientX - centerX) * depth(),
        y: (e.clientY - centerY) * depth(),
        scale: 1.02,
      });
    };

    const handleMouseLeave = () => {
      setIsHovered(false);
      setTransform({ x: 0, y: 0, scale: 1 });
    };

    cardRef.addEventListener('mouseenter', () => setIsHovered(true));
    cardRef.addEventListener('mouseleave', handleMouseLeave);
    document.addEventListener('mousemove', handleMouseMove);

    onCleanup(() => {
      observer.disconnect();
      document.removeEventListener('mousemove', handleMouseMove);
    });
  });

  const baseAnimation = () => {
    if (!isVisible()) return 'none';
    const reveal = staggered(animations.fadeInUp, props.index ?? 0, 120);
    if (props.float) return `${reveal}, ${animations.float}`;
    return reveal;
  };

  return (
    <div
      ref={cardRef}
      style={{
        position: 'relative',
        padding: t.spacing.xl,
        background: t.colors.surface,
        border: `1px solid ${isHovered() ? t.colors.borderLight : t.colors.border}`,
        'border-radius': t.radius.lg,
        overflow: 'hidden',
        opacity: isVisible() ? undefined : '0',
        transform: `
          perspective(1000px)
          rotateX(${-transform().y * 0.5}deg)
          rotateY(${transform().x * 0.5}deg)
          translateX(${transform().x}px)
          translateY(${transform().y}px)
          scale(${transform().scale})
        `,
        transition: 'transform 0.3s cubic-bezier(0.23, 1, 0.32, 1), border-color 0.3s ease',
        animation: baseAnimation(),
        cursor: 'default',
        'will-change': 'transform',
      }}
    >
      {/* Cursor-following glow */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(circle at ${glowPos().x}% ${glowPos().y}%, ${accent()}20, transparent 50%)`,
          'pointer-events': 'none',
          opacity: isHovered() ? '1' : '0',
          transition: 'opacity 0.3s ease',
        }}
      />

      {/* Top accent line */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: t.spacing.lg,
          right: t.spacing.lg,
          height: '2px',
          background: `linear-gradient(90deg, transparent, ${accent()}, transparent)`,
          opacity: isHovered() ? '1' : '0.5',
          transition: 'opacity 0.3s ease',
        }}
      />

      {/* Content */}
      <div style={{ position: 'relative', 'z-index': 1 }}>
        <Show when={props.icon}>
          <div
            style={{
              width: '48px',
              height: '48px',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              background: `${accent()}12`,
              'border-radius': t.radius.md,
              'margin-bottom': t.spacing.lg,
              color: accent(),
              transition: 'background 0.3s ease',
            }}
          >
            {props.icon}
          </div>
        </Show>

        <h3
          style={{
            margin: `0 0 ${t.spacing.sm} 0`,
            'font-size': '20px',
            'font-weight': '600',
            color: t.colors.text,
            'letter-spacing': '-0.02em',
            'font-family': t.fonts.heading,
          }}
        >
          {props.title}
        </h3>

        <p
          style={{
            margin: 0,
            'font-size': '15px',
            color: t.colors.textMuted,
            'line-height': '1.65',
            'font-family': t.fonts.body,
          }}
        >
          {props.description}
        </p>

        {props.children}
      </div>
    </div>
  );
};

// =============================================================================
// ParallaxGrid - Responsive grid container for ParallaxCards
// =============================================================================

interface ParallaxGridProps {
  /** Number of columns at max width (1-4). Responsively collapses. */
  columns?: 1 | 2 | 3 | 4;
  children: JSX.Element;
}

export const ParallaxGrid: Component<ParallaxGridProps> = (props) => {
  const gridClass = () => `bg-mkt-grid-${props.columns ?? 3}`;

  return (
    <div
      class={`${gridClass()} bg-mkt-container`}
      style={{
        padding: `0 ${t.spacing.lg}`,
      }}
    >
      {props.children}
    </div>
  );
};
