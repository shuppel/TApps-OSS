/**
 * PapermorphicCard - Paper-textured cards with tactile shadows and fold effects
 *
 * Features:
 *   - Four variants: flat, raised, lifted, folded
 *   - Folded corner decoration
 *   - Accent stripe with configurable color
 *   - Badge support for labels like "Most Popular"
 *   - Hover lift animation
 *   - PaperStack wrapper for stacked-paper visual
 *   - IntersectionObserver reveal with paper-unfold animation
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, createSignal, onMount, onCleanup, For, Show } from 'solid-js';
import { mktTokens as t } from './tokens';
import { animations, staggered } from './animations';

// =============================================================================
// PapermorphicCard
// =============================================================================

type PaperVariant = 'flat' | 'raised' | 'lifted' | 'folded';

interface PapermorphicCardProps {
  title: string;
  description: string;
  icon?: JSX.Element;
  variant?: PaperVariant;
  accentColor?: string;
  badge?: string;
  /** Stagger index for cascade reveals */
  index?: number;
  children?: JSX.Element;
}

const SHADOW_MAP: Record<PaperVariant, string> = {
  flat: '0 1px 3px rgba(0, 0, 0, 0.06)',
  raised: '0 4px 8px rgba(0, 0, 0, 0.08), 0 2px 4px rgba(0, 0, 0, 0.04)',
  lifted: '0 12px 24px rgba(0, 0, 0, 0.1), 0 4px 8px rgba(0, 0, 0, 0.06)',
  folded: '0 4px 8px rgba(0, 0, 0, 0.08), 0 2px 4px rgba(0, 0, 0, 0.04)',
};

const HOVER_SHADOW = '0 16px 32px rgba(0, 0, 0, 0.12), 0 6px 12px rgba(0, 0, 0, 0.08)';

export const PapermorphicCard: Component<PapermorphicCardProps> = (props) => {
  let cardRef: HTMLDivElement | undefined;
  const [isHovered, setIsHovered] = createSignal(false);
  const [isVisible, setIsVisible] = createSignal(false);

  const variant = () => props.variant ?? 'raised';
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
      { threshold: 0.1 }
    );
    observer.observe(cardRef);
    onCleanup(() => observer.disconnect());
  });

  const currentShadow = () => (isHovered() ? HOVER_SHADOW : SHADOW_MAP[variant()]);

  const getTransform = () => {
    const base = variant() === 'folded' ? 'rotate(-0.5deg)' : '';
    const hover = isHovered() ? 'translateY(-6px)' : '';
    return `${base} ${hover}`.trim() || 'none';
  };

  return (
    <div
      ref={cardRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        position: 'relative',
        padding: t.spacing.xl,
        background: t.colors.paper.white,
        'border-radius': t.radius.md,
        'box-shadow': currentShadow(),
        transform: getTransform(),
        transition: 'all 0.3s cubic-bezier(0.23, 1, 0.32, 1)',
        overflow: 'hidden',
        opacity: isVisible() ? undefined : '0',
        animation: isVisible() ? staggered(animations.paperUnfold, props.index ?? 0, 120) : 'none',
      }}
    >
      {/* Folded corner */}
      <Show when={variant() === 'folded'}>
        <div
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: '40px',
            height: '40px',
            background: `linear-gradient(135deg, transparent 50%, ${t.colors.paper.fold} 50%)`,
            'box-shadow': '-2px 2px 4px rgba(0, 0, 0, 0.04)',
          }}
        />
      </Show>

      {/* Accent stripe */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: '4px',
          background: accent(),
          transition: 'width 0.2s ease',
          ...(isHovered() ? { width: '5px' } : {}),
        }}
      />

      {/* Badge */}
      <Show when={props.badge}>
        <div
          style={{
            position: 'absolute',
            top: t.spacing.md,
            right: variant() === 'folded' ? '48px' : t.spacing.md,
            padding: `${t.spacing.xs} ${t.spacing.sm}`,
            background: `${accent()}10`,
            color: accent(),
            'font-size': '11px',
            'font-weight': '700',
            'letter-spacing': '0.5px',
            'text-transform': 'uppercase',
            'border-radius': t.radius.sm,
            'font-family': t.fonts.heading,
          }}
        >
          {props.badge}
        </div>
      </Show>

      {/* Content */}
      <div style={{ 'padding-left': t.spacing.md }}>
        <Show when={props.icon}>
          <div
            style={{
              width: '44px',
              height: '44px',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              background: t.colors.paper.cream,
              'border-radius': '50%',
              'margin-bottom': t.spacing.md,
              color: accent(),
            }}
          >
            {props.icon}
          </div>
        </Show>

        <h3
          style={{
            margin: `0 0 ${t.spacing.xs} 0`,
            'font-size': '18px',
            'font-weight': '600',
            color: t.colors.paper.ink,
            'letter-spacing': '-0.01em',
            'font-family': t.fonts.heading,
          }}
        >
          {props.title}
        </h3>

        <p
          style={{
            margin: 0,
            'font-size': '14px',
            color: t.colors.paper.pencil,
            'line-height': '1.7',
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
// PaperStack - Decorative stacked-paper wrapper
// =============================================================================

interface PaperStackProps {
  children: JSX.Element;
  /** Number of background paper layers (1-3) */
  layers?: 1 | 2 | 3;
}

export const PaperStack: Component<PaperStackProps> = (props) => {
  const layerCount = () => props.layers ?? 2;

  return (
    <div style={{ position: 'relative' }}>
      <For each={Array.from({ length: layerCount() }, (_, i) => i)}>
        {(i) => (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: t.colors.paper.white,
              'border-radius': t.radius.md,
              transform: `rotate(${(i + 1) * 1.2}deg) translateY(${(i + 1) * 4}px)`,
              'box-shadow': t.shadows.paper.flat,
              'z-index': -(i + 1),
              opacity: `${1 - (i + 1) * 0.15}`,
            }}
          />
        )}
      </For>
      {props.children}
    </div>
  );
};
