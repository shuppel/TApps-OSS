/**
 * BraingatePremiumLanding - Full marketing page composition
 *
 * Assembles all marketing components into a complete premium pitch:
 *   1. Hero gradient with CTA
 *   2. Stats bar
 *   3. Parallax feature cards
 *   4. Split hero with adaptive learning visual
 *   5. Papermorphic test coverage section
 *   6. Feature toggle accordion
 *   7. Pricing comparison table
 *   8. Testimonials
 *   9. Paper hero CTA close
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, onMount } from 'solid-js';
import { useNavigate } from '@tanstack/solid-router';
import { mktTokens as t } from './tokens';
import { injectMarketingAnimations } from './animations';
import { HeroGradient, HeroSplit, HeroStats, HeroPaper } from './HeroSections';
import { ParallaxCard, ParallaxGrid } from './ParallaxCard';
import { PapermorphicCard, PaperStack } from './PapermorphicCard';
import { CTAButton } from './CTAButton';
import { TestimonialCard, PricingCompareCard, FeatureToggleCard } from './CardTypes';

// =============================================================================
// Inline SVG Icons (avoids Phosphor dependency for marketing page)
// =============================================================================

const IconTarget = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="6" />
    <circle cx="12" cy="12" r="2" />
  </svg>
);

const IconBrain = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" />
    <path d="M12 6v6l4 2" />
  </svg>
);

const IconChart = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M3 3v18h18" />
    <path d="M18 9l-5 5-4-4-3 3" />
  </svg>
);

const IconShield = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M12 2L3 7v6c0 5.5 3.8 10.7 9 12 5.2-1.3 9-6.5 9-12V7l-9-5z" />
  </svg>
);

const IconBook = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M4 19.5A2.5 2.5 0 016.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
  </svg>
);

const IconZap = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
  </svg>
);

const IconUsers = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 00-3-3.87" />
    <path d="M16 3.13a4 4 0 010 7.75" />
  </svg>
);

// =============================================================================
// Adaptive Learning Visual (for split hero)
// =============================================================================

const AdaptiveLearningVisual: Component = () => (
  <div
    style={{
      background: t.colors.surfaceElevated,
      border: `1px solid ${t.colors.border}`,
      'border-radius': t.radius.xl,
      padding: t.spacing.xl,
      position: 'relative',
      overflow: 'hidden',
    }}
  >
    {/* Glow */}
    <div
      style={{
        position: 'absolute',
        top: '-20%',
        right: '-20%',
        width: '60%',
        height: '60%',
        background: `radial-gradient(circle, ${t.colors.brand.primary}15, transparent 70%)`,
        'pointer-events': 'none',
      }}
    />

    {/* Mock adaptive dashboard */}
    <div style={{ position: 'relative' }}>
      <div
        style={{
          'font-size': '13px',
          'font-weight': '600',
          color: t.colors.textMuted,
          'text-transform': 'uppercase',
          'letter-spacing': '1px',
          'margin-bottom': t.spacing.md,
          'font-family': t.fonts.heading,
        }}
      >
        Your Performance
      </div>

      {/* Progress bars */}
      <For
        each={[
          { label: 'Algebra', pct: 92, color: t.colors.brand.success },
          { label: 'Geometry', pct: 78, color: t.colors.brand.secondary },
          { label: 'Statistics', pct: 65, color: t.colors.brand.primary },
          { label: 'Calculus', pct: 41, color: t.colors.accent.rose },
        ]}
      >
        {(item) => (
          <div style={{ 'margin-bottom': t.spacing.sm }}>
            <div
              style={{
                display: 'flex',
                'justify-content': 'space-between',
                'margin-bottom': '4px',
              }}
            >
              <span
                style={{
                  'font-size': '13px',
                  color: t.colors.textSecondary,
                  'font-family': t.fonts.body,
                }}
              >
                {item.label}
              </span>
              <span
                style={{
                  'font-size': '13px',
                  color: item.color,
                  'font-weight': '600',
                  'font-family': t.fonts.mono,
                }}
              >
                {item.pct}%
              </span>
            </div>
            <div
              style={{
                height: '6px',
                background: t.colors.surface,
                'border-radius': '3px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${item.pct}%`,
                  background: item.color,
                  'border-radius': '3px',
                  transition: 'width 1s ease',
                }}
              />
            </div>
          </div>
        )}
      </For>

      {/* Recommendation */}
      <div
        style={{
          'margin-top': t.spacing.lg,
          padding: t.spacing.md,
          background: `${t.colors.brand.primary}08`,
          border: `1px solid ${t.colors.brand.primary}20`,
          'border-radius': t.radius.md,
        }}
      >
        <div
          style={{
            'font-size': '12px',
            'font-weight': '600',
            color: t.colors.brand.primary,
            'margin-bottom': '4px',
            'font-family': t.fonts.heading,
          }}
        >
          Next Focus Area
        </div>
        <div
          style={{
            'font-size': '13px',
            color: t.colors.textSecondary,
            'font-family': t.fonts.body,
          }}
        >
          Calculus: Limits & Derivatives (15 questions queued)
        </div>
      </div>
    </div>
  </div>
);

// =============================================================================
// Main Landing Page Component
// =============================================================================

export const BraingatePremiumLanding: Component = () => {
  const navigate = useNavigate();

  onMount(() => {
    injectMarketingAnimations();
  });

  return (
    <div
      style={{
        background: t.colors.background,
        'min-height': '100vh',
        overflow: 'hidden',
        color: t.colors.text,
        'font-family': t.fonts.body,
      }}
    >
      {/* ================================================================ */}
      {/* SECTION 1: Hero Gradient                                         */}
      {/* ================================================================ */}
      <HeroGradient
        eyebrow="Braingate Premium"
        title="Master Any Test. Know You're Ready."
        subtitle="Adaptive practice powered by real exam patterns. SAT, ACT, LSAT, GMAT, MCAT, and advanced mathematics -- all verified, all in one place."
        cta={
          <div
            class="bg-mkt-flex-col-row"
            style={{
              'justify-content': 'center',
              'align-items': 'center',
            }}
          >
            <CTAButton variant="primary" size="lg" glow onClick={() => navigate({ to: '/pricing' })}>
              Upgrade to Premium
            </CTAButton>
            <CTAButton variant="secondary" size="lg" onClick={() => navigate({ to: '/brain-gate' })}>
              View Demo
            </CTAButton>
          </div>
        }
      />

      {/* ================================================================ */}
      {/* SECTION 2: Stats Bar                                             */}
      {/* ================================================================ */}
      <HeroStats
        title="Precision Practice"
        subtitle="Numbers that matter"
        stats={[
          { value: '50K+', label: 'Questions' },
          { value: '6', label: 'Major Tests' },
          { value: '92%', label: 'Improve' },
          { value: '0', label: 'Hallucinations' },
        ]}
      />

      {/* ================================================================ */}
      {/* SECTION 3: Parallax Feature Cards                                */}
      {/* ================================================================ */}
      <section class="bg-mkt-section">
        <div
          class="bg-mkt-container"
          style={{ 'text-align': 'center', 'margin-bottom': t.spacing.xl }}
        >
          <h2
            class="bg-mkt-section-title"
            style={{
              color: t.colors.text,
              'margin-bottom': t.spacing.sm,
              'font-family': t.fonts.heading,
            }}
          >
            Premium Features
          </h2>
          <p
            class="bg-mkt-body-lg"
            style={{
              color: t.colors.textMuted,
              'max-width': '500px',
              margin: '0 auto',
              'font-family': t.fonts.body,
            }}
          >
            Everything you need to maximize your score
          </p>
        </div>

        <ParallaxGrid columns={2}>
          <ParallaxCard
            title="Curated Test Banks"
            description="Deep question banks for SAT, ACT, LSAT, GMAT, MCAT, and pure math through Linear Algebra, Graph Theory, and Multivariable Calculus."
            icon={<IconTarget />}
            accentColor={t.colors.brand.primary}
            depth="medium"
            index={0}
            float
          />
          <ParallaxCard
            title="Adaptive Learning Engine"
            description="Tracks what you know, identifies weak spots, and serves exactly the right questions at the right time. No wasted reps."
            icon={<IconBrain />}
            accentColor={t.colors.accent.violet}
            depth="medium"
            index={1}
            float
          />
          <ParallaxCard
            title="Meaningful Progress Tracking"
            description="Performance by topic, difficulty, and time intervals that predict real test-day readiness -- not vanity metrics."
            icon={<IconChart />}
            accentColor={t.colors.accent.cyan}
            depth="medium"
            index={2}
            float
          />
          <ParallaxCard
            title="Verified Question Quality"
            description="Every question sourced from official materials, academic texts, and verified community contributions. Zero hallucinated content."
            icon={<IconShield />}
            accentColor={t.colors.brand.success}
            depth="medium"
            index={3}
            float
          />
        </ParallaxGrid>
      </section>

      {/* ================================================================ */}
      {/* SECTION 4: Split Hero - Adaptive Learning                        */}
      {/* ================================================================ */}
      <HeroSplit
        eyebrow="Adaptive Intelligence"
        title="Practice That Learns You"
        subtitle="Braingate analyzes every answer to build a real-time model of your knowledge. Weak areas get more attention. Mastered topics fade to maintenance. Every question moves you forward."
        visual={<AdaptiveLearningVisual />}
        cta={
          <CTAButton variant="primary" size="md" onClick={() => navigate({ to: '/pricing' })}>
            Start Training Smarter
          </CTAButton>
        }
      />

      {/* ================================================================ */}
      {/* SECTION 5: Papermorphic Test Coverage                            */}
      {/* ================================================================ */}
      <section
        class="bg-mkt-section"
        style={{
          background: t.colors.paper.cream,
        }}
      >
        <div class="bg-mkt-container">
          <h2
            class="bg-mkt-section-title"
            style={{
              'text-align': 'center',
              color: t.colors.paper.ink,
              'margin-bottom': t.spacing['2xl'],
              'font-family': t.fonts.heading,
            }}
          >
            Test Coverage
          </h2>

          <div class="bg-mkt-grid-3">
            <PaperStack layers={2}>
              <PapermorphicCard
                title="SAT"
                description="Complete Math and Evidence-Based Reading & Writing coverage with section-specific adaptive practice."
                variant="raised"
                badge="Most Popular"
                accentColor={t.colors.brand.primary}
                index={0}
              />
            </PaperStack>

            <PapermorphicCard
              title="ACT"
              description="English, Math, Reading, Science, and optional Writing sections with full-length practice test simulation."
              variant="raised"
              accentColor={t.colors.accent.indigo}
              index={1}
            />

            <PapermorphicCard
              title="LSAT"
              description="Logical Reasoning, Analytical Reasoning, and Reading Comprehension with timed section practice."
              variant="folded"
              accentColor={t.colors.accent.violet}
              index={2}
            />

            <PapermorphicCard
              title="GMAT"
              description="Quantitative, Verbal, Integrated Reasoning, and Analytical Writing for graduate admissions."
              variant="raised"
              accentColor={t.colors.accent.cyan}
              index={3}
            />

            <PapermorphicCard
              title="MCAT"
              description="Biological Sciences, Physical Sciences, CARS, and Psychology & Sociology coverage."
              variant="raised"
              accentColor={t.colors.accent.rose}
              index={4}
            />

            <PaperStack layers={1}>
              <PapermorphicCard
                title="Advanced Math"
                description="From Algebra through Linear Algebra, Graph Theory, Discrete Math, and Multivariable Calculus."
                variant="folded"
                badge="Deep Coverage"
                accentColor={t.colors.brand.secondary}
                index={5}
              />
            </PaperStack>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* SECTION 6: Feature Toggle Accordion                              */}
      {/* ================================================================ */}
      <section class="bg-mkt-section">
        <div class="bg-mkt-container-narrow">
          <h2
            class="bg-mkt-section-title"
            style={{
              'text-align': 'center',
              color: t.colors.text,
              'margin-bottom': t.spacing.xl,
              'font-family': t.fonts.heading,
            }}
          >
            How It Works
          </h2>

          <div style={{ display: 'flex', 'flex-direction': 'column', gap: t.spacing.sm }}>
            <FeatureToggleCard
              title="Choose Your Test Bank"
              summary="Pick from SAT, ACT, LSAT, GMAT, MCAT, or advanced math topics."
              detail="Browse by exam type, subject area, or difficulty level. Build custom practice sets that target exactly what you need to study. Mix and match across exams for comprehensive preparation."
              icon={<IconBook />}
              accentColor={t.colors.brand.primary}
              index={0}
            />
            <FeatureToggleCard
              title="Adaptive Question Selection"
              summary="Our engine selects the optimal next question based on your performance."
              detail="Using spaced repetition and knowledge-graph analysis, Braingate identifies concept gaps and serves questions that maximize learning efficiency. Questions you miss are re-queued with increasing difficulty."
              icon={<IconZap />}
              accentColor={t.colors.accent.violet}
              index={1}
            />
            <FeatureToggleCard
              title="Track Progress at Meaningful Intervals"
              summary="Score tracking by topic, session, week, and projected test-day readiness."
              detail="View granular breakdowns of your accuracy by concept area. Weekly trend reports show velocity of improvement. Readiness scores predict your likely performance on the actual exam based on historical correlations."
              icon={<IconChart />}
              accentColor={t.colors.accent.cyan}
              index={2}
            />
            <FeatureToggleCard
              title="Verified Source Material"
              summary="Every question traced to its origin. No AI-generated hallucinations."
              detail="Questions are sourced from officially released exams, textbooks, and verified community contributions. Synthetic questions are generated from authoritative source material and validated by subject-matter experts before entering the bank."
              icon={<IconShield />}
              accentColor={t.colors.brand.success}
              index={3}
            />
            <FeatureToggleCard
              title="Community Contributions"
              summary="Crowdsourced questions reviewed by experts expand the bank continuously."
              detail="Submit your own questions for expert review. Approved contributions earn contributor badges. Community-sourced questions go through a multi-stage validation pipeline including accuracy checks, difficulty calibration, and deduplication."
              icon={<IconUsers />}
              accentColor={t.colors.brand.secondary}
              index={4}
            />
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* SECTION 7: Pricing Comparison                                    */}
      {/* ================================================================ */}
      <section class="bg-mkt-section">
        <div class="bg-mkt-container-narrow">
          <h2
            class="bg-mkt-section-title"
            style={{
              'text-align': 'center',
              color: t.colors.text,
              'margin-bottom': t.spacing.xl,
              'font-family': t.fonts.heading,
            }}
          >
            Free vs Premium
          </h2>

          <PricingCompareCard
            rows={[
              { feature: 'Question Bank', free: 'Standard', premium: 'All 6 exams + Math' },
              { feature: 'Adaptive Learning', free: false, premium: true },
              {
                feature: 'Progress Analytics',
                free: 'Basic stats',
                premium: 'Deep by topic & time',
              },
              { feature: 'Question Sources', free: 'Community', premium: 'Official + Verified' },
              { feature: 'Score Predictions', free: false, premium: true },
              { feature: 'Custom Practice Sets', free: false, premium: true },
              { feature: 'Offline Access', free: false, premium: true },
            ]}
          />
        </div>
      </section>

      {/* ================================================================ */}
      {/* SECTION 8: Testimonials                                          */}
      {/* ================================================================ */}
      <section class="bg-mkt-section">
        <div class="bg-mkt-container">
          <h2
            class="bg-mkt-section-title"
            style={{
              'text-align': 'center',
              color: t.colors.text,
              'margin-bottom': t.spacing.xl,
              'font-family': t.fonts.heading,
            }}
          >
            What Students Say
          </h2>

          <div class="bg-mkt-grid-3">
            <TestimonialCard
              quote="The adaptive engine caught gaps in my Calculus prep that I didn't even know I had. Went from a 680 to a 760 on the SAT Math in 6 weeks."
              name="Jordan K."
              role="SAT Student"
              accentColor={t.colors.brand.primary}
              index={0}
            />
            <TestimonialCard
              quote="Finally, questions I can trust. No more wondering if the answer key is wrong. Every question has a source I can verify."
              name="Priya M."
              role="MCAT Prep"
              accentColor={t.colors.accent.violet}
              index={1}
            />
            <TestimonialCard
              quote="The progress tracking showed me I was spending too much time on topics I'd already mastered. Braingate refocused my study time where it mattered."
              name="Alex T."
              role="LSAT Candidate"
              accentColor={t.colors.accent.cyan}
              index={2}
            />
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* SECTION 9: Paper CTA Close                                       */}
      {/* ================================================================ */}
      <HeroPaper
        title="Your test date isn't moving. Start training smarter today."
        subtitle="One subscription. Every major test. Unlimited adaptive practice with verified questions and meaningful progress tracking."
        cta={
          <CTAButton variant="paper" size="lg" onClick={() => navigate({ to: '/pricing' })}>
            Unlock Braingate Premium
          </CTAButton>
        }
      />

      {/* Spacer for bottom breathing room */}
      <div style={{ height: t.spacing['2xl'], background: t.colors.background }} />
    </div>
  );
};
