/**
 * Additional Marketing Card Types for Braingate Premium
 *
 * Components:
 *   1. TestimonialCard  - Quote card with avatar and attribution
 *   2. PricingCompareCard - Side-by-side Free vs Premium comparison
 *   3. FeatureToggleCard - Interactive feature reveal with toggle state
 *   4. StatCard - Single metric card with label + value
 *   5. TestBankCard - Subject-specific test bank showcase card
 *
 * All cards support IntersectionObserver scroll reveals and are responsive.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, createSignal, onMount, onCleanup, For, Show } from 'solid-js';
import { mktTokens as t } from './tokens';
import { animations, staggered } from './animations';

// =============================================================================
// TestimonialCard
// =============================================================================

interface TestimonialCardProps {
  /** The testimonial quote */
  quote: string;
  /** Person's name */
  name: string;
  /** Role or context (e.g. "SAT Student", "MCAT Prep") */
  role: string;
  /** Avatar URL or initials fallback color */
  avatarUrl?: string;
  /** Accent color for quote mark */
  accentColor?: string;
  index?: number;
}

export const TestimonialCard: Component<TestimonialCardProps> = (props) => {
  let cardRef: HTMLDivElement | undefined;
  const [visible, setVisible] = createSignal(false);
  const accent = () => props.accentColor ?? t.colors.brand.secondary;

  onMount(() => {
    if (!cardRef) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(cardRef);
    onCleanup(() => observer.disconnect());
  });

  const initials = () =>
    props.name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

  return (
    <div
      ref={cardRef}
      style={{
        position: 'relative',
        padding: t.spacing.xl,
        background: t.colors.surface,
        border: `1px solid ${t.colors.border}`,
        'border-radius': t.radius.lg,
        opacity: visible() ? undefined : '0',
        animation: visible() ? staggered(animations.fadeInUp, props.index ?? 0, 120) : 'none',
      }}
    >
      {/* Large quote mark */}
      <div
        style={{
          position: 'absolute',
          top: t.spacing.md,
          left: t.spacing.lg,
          'font-size': '64px',
          'font-weight': '700',
          color: `${accent()}20`,
          'line-height': '1',
          'font-family': 'Georgia, serif',
          'user-select': 'none',
        }}
      >
        &ldquo;
      </div>

      {/* Quote text */}
      <p
        style={{
          margin: `${t.spacing.xl} 0 ${t.spacing.lg} 0`,
          'font-size': '15px',
          color: t.colors.textSecondary,
          'line-height': '1.7',
          'font-style': 'italic',
          'font-family': t.fonts.body,
        }}
      >
        {props.quote}
      </p>

      {/* Attribution */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: t.spacing.sm,
          'border-top': `1px solid ${t.colors.border}`,
          'padding-top': t.spacing.md,
        }}
      >
        {/* Avatar */}
        <Show
          when={props.avatarUrl}
          fallback={
            <div
              style={{
                width: '36px',
                height: '36px',
                'border-radius': '50%',
                background: `${accent()}20`,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                'font-size': '13px',
                'font-weight': '600',
                color: accent(),
                'flex-shrink': '0',
                'font-family': t.fonts.heading,
              }}
            >
              {initials()}
            </div>
          }
        >
          <img
            src={props.avatarUrl}
            alt={props.name}
            style={{
              width: '36px',
              height: '36px',
              'border-radius': '50%',
              'object-fit': 'cover',
              'flex-shrink': '0',
            }}
            loading="lazy"
            decoding="async"
          />
        </Show>

        <div>
          <div
            style={{
              'font-size': '14px',
              'font-weight': '600',
              color: t.colors.text,
              'font-family': t.fonts.heading,
            }}
          >
            {props.name}
          </div>
          <div
            style={{
              'font-size': '12px',
              color: t.colors.textMuted,
              'font-family': t.fonts.body,
            }}
          >
            {props.role}
          </div>
        </div>
      </div>
    </div>
  );
};

// =============================================================================
// PricingCompareCard
// =============================================================================

interface CompareRow {
  feature: string;
  free: string | boolean;
  premium: string | boolean;
}

interface PricingCompareCardProps {
  rows: CompareRow[];
  /** Stagger index */
  index?: number;
}

export const PricingCompareCard: Component<PricingCompareCardProps> = (props) => {
  let cardRef: HTMLDivElement | undefined;
  const [visible, setVisible] = createSignal(false);

  onMount(() => {
    if (!cardRef) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(cardRef);
    onCleanup(() => observer.disconnect());
  });

  const renderCell = (val: string | boolean) => {
    if (typeof val === 'boolean') {
      return val ? (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke={t.colors.brand.success}
          stroke-width="2.5"
        >
          <path d="M20 6L9 17l-5-5" />
        </svg>
      ) : (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke={t.colors.textDim}
          stroke-width="2"
        >
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      );
    }
    return <span style={{ 'font-size': '13px', color: t.colors.textSecondary }}>{val}</span>;
  };

  return (
    <div
      ref={cardRef}
      class="bg-mkt-container"
      style={{
        background: t.colors.surface,
        border: `1px solid ${t.colors.border}`,
        'border-radius': t.radius.lg,
        overflow: 'hidden',
        opacity: visible() ? undefined : '0',
        animation: visible() ? animations.fadeInScale : 'none',
      }}
    >
      {/* Header row */}
      <div
        style={{
          display: 'grid',
          'grid-template-columns': '1fr 1fr 1fr',
          'border-bottom': `1px solid ${t.colors.border}`,
        }}
      >
        <div
          style={{
            padding: `${t.spacing.md} ${t.spacing.lg}`,
            'font-size': '13px',
            'font-weight': '600',
            color: t.colors.textMuted,
            'text-transform': 'uppercase',
            'letter-spacing': '0.5px',
            'font-family': t.fonts.heading,
          }}
        >
          Feature
        </div>
        <div
          style={{
            padding: `${t.spacing.md} ${t.spacing.lg}`,
            'text-align': 'center',
            'font-size': '13px',
            'font-weight': '600',
            color: t.colors.textMuted,
            'text-transform': 'uppercase',
            'letter-spacing': '0.5px',
            'font-family': t.fonts.heading,
          }}
        >
          Free
        </div>
        <div
          style={{
            padding: `${t.spacing.md} ${t.spacing.lg}`,
            'text-align': 'center',
            'font-size': '13px',
            'font-weight': '600',
            color: t.colors.brand.primary,
            'text-transform': 'uppercase',
            'letter-spacing': '0.5px',
            background: `${t.colors.brand.primary}08`,
            'font-family': t.fonts.heading,
          }}
        >
          Premium
        </div>
      </div>

      {/* Data rows */}
      <For each={props.rows}>
        {(row, i) => (
          <div
            style={{
              display: 'grid',
              'grid-template-columns': '1fr 1fr 1fr',
              'border-bottom':
                i() < props.rows.length - 1 ? `1px solid ${t.colors.border}` : 'none',
              'align-items': 'center',
            }}
          >
            <div
              style={{
                padding: `${t.spacing.sm} ${t.spacing.lg}`,
                'font-size': '14px',
                color: t.colors.text,
                'font-weight': '500',
                'font-family': t.fonts.body,
              }}
            >
              {row.feature}
            </div>
            <div
              style={{
                padding: `${t.spacing.sm} ${t.spacing.lg}`,
                'text-align': 'center',
                display: 'flex',
                'justify-content': 'center',
              }}
            >
              {renderCell(row.free)}
            </div>
            <div
              style={{
                padding: `${t.spacing.sm} ${t.spacing.lg}`,
                'text-align': 'center',
                display: 'flex',
                'justify-content': 'center',
                background: `${t.colors.brand.primary}04`,
              }}
            >
              {renderCell(row.premium)}
            </div>
          </div>
        )}
      </For>
    </div>
  );
};

// =============================================================================
// FeatureToggleCard
// =============================================================================

interface FeatureToggleCardProps {
  title: string;
  /** Description shown when collapsed */
  summary: string;
  /** Expanded detail content */
  detail: string;
  icon?: JSX.Element;
  accentColor?: string;
  index?: number;
}

export const FeatureToggleCard: Component<FeatureToggleCardProps> = (props) => {
  let cardRef: HTMLDivElement | undefined;
  const [isExpanded, setIsExpanded] = createSignal(false);
  const [visible, setVisible] = createSignal(false);
  const accent = () => props.accentColor ?? t.colors.brand.primary;

  onMount(() => {
    if (!cardRef) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(cardRef);
    onCleanup(() => observer.disconnect());
  });

  return (
    <div
      ref={cardRef}
      onClick={() => setIsExpanded(!isExpanded())}
      style={{
        position: 'relative',
        padding: t.spacing.lg,
        background: isExpanded() ? t.colors.surfaceHover : t.colors.surface,
        border: `1px solid ${isExpanded() ? accent() + '40' : t.colors.border}`,
        'border-radius': t.radius.lg,
        cursor: 'pointer',
        transition: 'all 0.3s ease',
        overflow: 'hidden',
        opacity: visible() ? undefined : '0',
        animation: visible() ? staggered(animations.fadeInUp, props.index ?? 0, 100) : 'none',
      }}
    >
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: t.spacing.md,
        }}
      >
        <Show when={props.icon}>
          <div
            style={{
              width: '40px',
              height: '40px',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              background: `${accent()}12`,
              'border-radius': t.radius.md,
              color: accent(),
              'flex-shrink': '0',
              transition: 'background 0.3s ease',
            }}
          >
            {props.icon}
          </div>
        </Show>

        <div style={{ flex: '1', 'min-width': '0' }}>
          <h4
            style={{
              margin: 0,
              'font-size': '16px',
              'font-weight': '600',
              color: t.colors.text,
              'font-family': t.fonts.heading,
            }}
          >
            {props.title}
          </h4>
          <p
            style={{
              margin: `${t.spacing.xs} 0 0 0`,
              'font-size': '13px',
              color: t.colors.textMuted,
              'line-height': '1.5',
              'font-family': t.fonts.body,
            }}
          >
            {props.summary}
          </p>
        </div>

        {/* Expand/collapse chevron */}
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke={t.colors.textMuted}
          stroke-width="2"
          style={{
            'flex-shrink': '0',
            transform: isExpanded() ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.3s ease',
          }}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </div>

      {/* Expanded detail */}
      <div
        style={{
          'max-height': isExpanded() ? '200px' : '0',
          opacity: isExpanded() ? '1' : '0',
          overflow: 'hidden',
          transition: 'max-height 0.35s cubic-bezier(0.23, 1, 0.32, 1), opacity 0.25s ease',
          'margin-top': isExpanded() ? t.spacing.md : '0',
          'padding-top': isExpanded() ? t.spacing.md : '0',
          'border-top': isExpanded() ? `1px solid ${t.colors.border}` : 'none',
        }}
      >
        <p
          style={{
            margin: 0,
            'font-size': '14px',
            color: t.colors.textSecondary,
            'line-height': '1.7',
            'font-family': t.fonts.body,
          }}
        >
          {props.detail}
        </p>
      </div>
    </div>
  );
};

// =============================================================================
// StatCard
// =============================================================================

interface StatCardProps {
  value: string;
  label: string;
  accentColor?: string;
  index?: number;
}

export const StatCard: Component<StatCardProps> = (props) => {
  let cardRef: HTMLDivElement | undefined;
  const [visible, setVisible] = createSignal(false);
  const accent = () => props.accentColor ?? t.colors.brand.primary;

  onMount(() => {
    if (!cardRef) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(cardRef);
    onCleanup(() => observer.disconnect());
  });

  return (
    <div
      ref={cardRef}
      style={{
        padding: t.spacing.lg,
        background: t.colors.surface,
        border: `1px solid ${t.colors.border}`,
        'border-radius': t.radius.lg,
        'text-align': 'center',
        opacity: visible() ? undefined : '0',
        animation: visible() ? staggered(animations.fadeInScale, props.index ?? 0, 100) : 'none',
      }}
    >
      <div
        style={{
          'font-size': 'clamp(28px, 4vw, 40px)',
          'font-weight': '700',
          color: accent(),
          'line-height': '1.1',
          'margin-bottom': t.spacing.xs,
          'font-family': t.fonts.brand,
        }}
      >
        {props.value}
      </div>
      <div
        style={{
          'font-size': '13px',
          color: t.colors.textDim,
          'text-transform': 'uppercase',
          'letter-spacing': '1px',
          'font-weight': '500',
          'font-family': t.fonts.heading,
        }}
      >
        {props.label}
      </div>
    </div>
  );
};

// =============================================================================
// TestBankCard - Subject-specific test bank showcase
// =============================================================================

interface TestBankCardProps {
  /** Test name (e.g. "SAT", "MCAT") */
  testName: string;
  /** Brief description of coverage */
  description: string;
  /** Number of questions available */
  questionCount: string;
  /** Subject areas covered */
  subjects: string[];
  accentColor?: string;
  badge?: string;
  index?: number;
}

export const TestBankCard: Component<TestBankCardProps> = (props) => {
  let cardRef: HTMLDivElement | undefined;
  const [isHovered, setIsHovered] = createSignal(false);
  const [visible, setVisible] = createSignal(false);
  const accent = () => props.accentColor ?? t.colors.brand.primary;

  onMount(() => {
    if (!cardRef) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(cardRef);
    onCleanup(() => observer.disconnect());
  });

  return (
    <div
      ref={cardRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        position: 'relative',
        padding: t.spacing.xl,
        background: t.colors.surface,
        border: `1px solid ${isHovered() ? accent() + '40' : t.colors.border}`,
        'border-radius': t.radius.lg,
        overflow: 'hidden',
        transition: 'all 0.3s ease',
        transform: isHovered() ? 'translateY(-4px)' : 'none',
        'box-shadow': isHovered() ? `0 12px 32px ${accent()}15` : 'none',
        opacity: visible() ? undefined : '0',
        animation: visible() ? staggered(animations.fadeInUp, props.index ?? 0, 120) : 'none',
      }}
    >
      {/* Top gradient bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: '3px',
          background: `linear-gradient(90deg, ${accent()}, ${accent()}60)`,
        }}
      />

      {/* Badge */}
      <Show when={props.badge}>
        <div
          style={{
            position: 'absolute',
            top: t.spacing.md,
            right: t.spacing.md,
            padding: `${t.spacing.xs} ${t.spacing.sm}`,
            background: `${accent()}15`,
            color: accent(),
            'font-size': '10px',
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

      {/* Test name as hero element */}
      <div
        style={{
          'font-size': '28px',
          'font-weight': '700',
          color: accent(),
          'margin-bottom': t.spacing.xs,
          'font-family': t.fonts.brand,
        }}
      >
        {props.testName}
      </div>

      {/* Question count */}
      <div
        style={{
          'font-size': '13px',
          color: t.colors.textMuted,
          'margin-bottom': t.spacing.md,
          'font-family': t.fonts.body,
        }}
      >
        {props.questionCount} questions
      </div>

      {/* Description */}
      <p
        style={{
          margin: `0 0 ${t.spacing.md} 0`,
          'font-size': '14px',
          color: t.colors.textSecondary,
          'line-height': '1.6',
          'font-family': t.fonts.body,
        }}
      >
        {props.description}
      </p>

      {/* Subject tags */}
      <div
        style={{
          display: 'flex',
          'flex-wrap': 'wrap',
          gap: t.spacing.xs,
        }}
      >
        <For each={props.subjects}>
          {(subject) => (
            <span
              style={{
                padding: `2px ${t.spacing.sm}`,
                background: `${accent()}08`,
                color: t.colors.textMuted,
                'font-size': '11px',
                'border-radius': t.radius.sm,
                'font-family': t.fonts.body,
                border: `1px solid ${accent()}15`,
              }}
            >
              {subject}
            </span>
          )}
        </For>
      </div>
    </div>
  );
};
