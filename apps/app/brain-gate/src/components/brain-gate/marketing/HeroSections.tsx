/**
 * Hero Sections for Braingate Premium Marketing
 *
 * Four variants:
 *   1. HeroGradient - Full-width gradient text with glow backdrop
 *   2. HeroSplit   - Side-by-side text + visual (reversible)
 *   3. HeroStats   - Headline + animated stat counters
 *   4. HeroPaper   - Light-mode papermorphic hero with clip decoration
 *
 * All heroes are fully responsive with mobile-first breakpoints.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, createSignal, onMount, onCleanup, For, Show } from 'solid-js';
import { mktTokens as t } from './tokens';
import { animations } from './animations';

// =============================================================================
// HeroGradient
// =============================================================================

interface HeroGradientProps {
  /** Small label above the title */
  eyebrow?: string;
  title: string;
  subtitle: string;
  /** CTA button(s) slotted below subtitle */
  cta?: JSX.Element;
}

export const HeroGradient: Component<HeroGradientProps> = (props) => {
  const [visible, setVisible] = createSignal(false);

  onMount(() => {
    // Slight delay for page load animation
    requestAnimationFrame(() => setVisible(true));
  });

  return (
    <section
      class="bg-mkt-section"
      style={{
        position: 'relative',
        'text-align': 'center',
        overflow: 'hidden',
      }}
    >
      {/* Animated glow backdrop */}
      <div
        style={{
          position: 'absolute',
          top: '-40%',
          left: '50%',
          transform: 'translateX(-50%)',
          width: '140%',
          height: '120%',
          background: t.colors.gradients.glow,
          'pointer-events': 'none',
          animation: animations.glow,
        }}
      />

      {/* Rotating gradient orb */}
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          width: '600px',
          height: '600px',
          background: `conic-gradient(from 0deg, ${t.colors.brand.primary}08, ${t.colors.brand.secondary}06, ${t.colors.brand.success}04, transparent)`,
          'border-radius': '50%',
          animation: animations.glowRotate,
          'pointer-events': 'none',
          filter: 'blur(60px)',
        }}
      />

      <div
        class="bg-mkt-container-narrow"
        style={{
          position: 'relative',
          opacity: visible() ? '1' : '0',
          transform: visible() ? 'translateY(0)' : 'translateY(20px)',
          transition: 'opacity 0.8s ease, transform 0.8s ease',
        }}
      >
        <Show when={props.eyebrow}>
          <div
            style={{
              display: 'inline-block',
              padding: `${t.spacing.xs} ${t.spacing.md}`,
              background: `${t.colors.brand.primary}12`,
              border: `1px solid ${t.colors.brand.primary}25`,
              'border-radius': t.radius.pill,
              'font-size': '12px',
              'font-weight': '600',
              'letter-spacing': '1.2px',
              'text-transform': 'uppercase',
              color: t.colors.brand.primary,
              'margin-bottom': t.spacing.lg,
              'font-family': t.fonts.heading,
            }}
          >
            {props.eyebrow}
          </div>
        </Show>

        <h1
          class="bg-mkt-hero-title"
          style={{
            margin: `0 0 ${t.spacing.lg} 0`,
            background: t.colors.gradients.hero,
            'background-size': '200% auto',
            '-webkit-background-clip': 'text',
            '-webkit-text-fill-color': 'transparent',
            'background-clip': 'text',
            animation: animations.gradientShift,
            'font-family': t.fonts.brand,
          }}
        >
          {props.title}
        </h1>

        <p
          class="bg-mkt-body-lg"
          style={{
            margin: `0 0 ${t.spacing.xl} 0`,
            color: t.colors.textMuted,
            'max-width': '600px',
            'margin-left': 'auto',
            'margin-right': 'auto',
            'font-family': t.fonts.body,
          }}
        >
          {props.subtitle}
        </p>

        {props.cta}
      </div>
    </section>
  );
};

// =============================================================================
// HeroSplit
// =============================================================================

interface HeroSplitProps {
  eyebrow?: string;
  title: string;
  subtitle: string;
  cta?: JSX.Element;
  /** Visual element (image, illustration, mockup) */
  visual: JSX.Element;
  /** Swap text/visual sides */
  reverse?: boolean;
}

export const HeroSplit: Component<HeroSplitProps> = (props) => {
  let sectionRef: HTMLElement | undefined;
  const [visible, setVisible] = createSignal(false);

  onMount(() => {
    if (!sectionRef) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(sectionRef);
    onCleanup(() => observer.disconnect());
  });

  return (
    <section ref={sectionRef} class="bg-mkt-section bg-mkt-container">
      <div class="bg-mkt-split">
        {/* Text side */}
        <div
          style={{
            order: props.reverse ? 1 : 0,
            opacity: visible() ? '1' : '0',
            animation: visible()
              ? props.reverse
                ? animations.fadeInRight
                : animations.fadeInLeft
              : 'none',
          }}
        >
          <Show when={props.eyebrow}>
            <div
              style={{
                'font-size': '13px',
                'font-weight': '600',
                'letter-spacing': '1.5px',
                'text-transform': 'uppercase',
                color: t.colors.brand.primary,
                'margin-bottom': t.spacing.md,
                'font-family': t.fonts.heading,
              }}
            >
              {props.eyebrow}
            </div>
          </Show>

          <h2
            class="bg-mkt-section-title"
            style={{
              margin: `0 0 ${t.spacing.md} 0`,
              color: t.colors.text,
              'font-family': t.fonts.heading,
            }}
          >
            {props.title}
          </h2>

          <p
            style={{
              margin: `0 0 ${t.spacing.xl} 0`,
              'font-size': '18px',
              color: t.colors.textMuted,
              'line-height': '1.6',
              'font-family': t.fonts.body,
            }}
          >
            {props.subtitle}
          </p>

          {props.cta}
        </div>

        {/* Visual side */}
        <div
          style={{
            order: props.reverse ? 0 : 1,
            opacity: visible() ? '1' : '0',
            animation: visible()
              ? props.reverse
                ? animations.fadeInLeft
                : animations.fadeInRight
              : 'none',
          }}
        >
          {props.visual}
        </div>
      </div>
    </section>
  );
};

// =============================================================================
// HeroStats
// =============================================================================

interface HeroStatsProps {
  title: string;
  subtitle: string;
  stats: Array<{ value: string; label: string }>;
}

export const HeroStats: Component<HeroStatsProps> = (props) => {
  let sectionRef: HTMLElement | undefined;
  const [visible, setVisible] = createSignal(false);

  onMount(() => {
    if (!sectionRef) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(sectionRef);
    onCleanup(() => observer.disconnect());
  });

  return (
    <section ref={sectionRef} class="bg-mkt-section" style={{ 'text-align': 'center' }}>
      <h2
        class="bg-mkt-section-title"
        style={{
          margin: `0 0 ${t.spacing.sm} 0`,
          color: t.colors.text,
          'font-family': t.fonts.heading,
          opacity: visible() ? '1' : '0',
          animation: visible() ? animations.fadeInUp : 'none',
        }}
      >
        {props.title}
      </h2>

      <p
        style={{
          margin: `0 0 ${t.spacing['2xl']} 0`,
          'font-size': '18px',
          color: t.colors.textMuted,
          'font-family': t.fonts.body,
          opacity: visible() ? '1' : '0',
          animation: visible() ? animations.fadeInUp : 'none',
        }}
      >
        {props.subtitle}
      </p>

      <div
        class="bg-mkt-flex-col-row"
        style={{
          'justify-content': 'center',
          'align-items': 'center',
          'flex-wrap': 'wrap',
        }}
      >
        <For each={props.stats}>
          {(stat, i) => (
            <div
              style={{
                'min-width': '140px',
                'text-align': 'center',
                padding: `${t.spacing.md} ${t.spacing.lg}`,
                opacity: visible() ? '1' : '0',
                animation: visible() ? `bg-count-up 0.5s ease-out ${i() * 150}ms forwards` : 'none',
              }}
            >
              <div
                style={{
                  'font-size': 'clamp(32px, 5vw, 48px)',
                  'font-weight': '700',
                  background: t.colors.gradients.hero,
                  '-webkit-background-clip': 'text',
                  '-webkit-text-fill-color': 'transparent',
                  'background-clip': 'text',
                  'line-height': '1.1',
                  'margin-bottom': t.spacing.xs,
                  'font-family': t.fonts.brand,
                }}
              >
                {stat.value}
              </div>
              <div
                style={{
                  'font-size': '13px',
                  color: t.colors.textDim,
                  'text-transform': 'uppercase',
                  'letter-spacing': '1.2px',
                  'font-weight': '500',
                  'font-family': t.fonts.heading,
                }}
              >
                {stat.label}
              </div>
            </div>
          )}
        </For>
      </div>
    </section>
  );
};

// =============================================================================
// HeroPaper
// =============================================================================

interface HeroPaperProps {
  title: string;
  subtitle: string;
  cta?: JSX.Element;
}

export const HeroPaper: Component<HeroPaperProps> = (props) => {
  let sectionRef: HTMLElement | undefined;
  const [visible, setVisible] = createSignal(false);

  onMount(() => {
    if (!sectionRef) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(sectionRef);
    onCleanup(() => observer.disconnect());
  });

  return (
    <section
      ref={sectionRef}
      class="bg-mkt-section"
      style={{
        background: t.colors.paper.cream,
        'text-align': 'center',
      }}
    >
      <div
        class="bg-mkt-container-narrow"
        style={{
          padding: t.spacing['2xl'],
          background: t.colors.paper.white,
          'border-radius': t.radius.xl,
          'box-shadow': t.shadows.paper.floating,
          position: 'relative',
          opacity: visible() ? '1' : '0',
          animation: visible() ? animations.paperUnfold : 'none',
        }}
      >
        {/* Paper clip decoration */}
        <div
          style={{
            position: 'absolute',
            top: '-14px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '64px',
            height: '28px',
            background: 'linear-gradient(180deg, #C4C4CC, #9A9AA8)',
            'border-radius': '4px 4px 14px 14px',
            'box-shadow': '0 2px 6px rgba(0, 0, 0, 0.12)',
          }}
        />
        {/* Paper clip inner cutout */}
        <div
          style={{
            position: 'absolute',
            top: '-8px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '40px',
            height: '16px',
            background: t.colors.paper.cream,
            'border-radius': '0 0 10px 10px',
          }}
        />

        <h2
          style={{
            margin: `${t.spacing.xl} 0 ${t.spacing.md} 0`,
            'font-size': 'clamp(24px, 4vw, 38px)',
            'font-weight': '600',
            'line-height': '1.25',
            color: t.colors.paper.ink,
            'letter-spacing': '-0.01em',
            'font-family': t.fonts.heading,
          }}
        >
          {props.title}
        </h2>

        <p
          style={{
            margin: `0 0 ${t.spacing.lg} 0`,
            'font-size': '16px',
            color: t.colors.paper.pencil,
            'line-height': '1.7',
            'max-width': '540px',
            'margin-left': 'auto',
            'margin-right': 'auto',
            'font-family': t.fonts.body,
          }}
        >
          {props.subtitle}
        </p>

        {props.cta}
      </div>
    </section>
  );
};
