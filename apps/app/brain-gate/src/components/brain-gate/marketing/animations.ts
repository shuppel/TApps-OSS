/**
 * Braingate Marketing - CSS Keyframe Animations
 *
 * Provides a single injectable stylesheet with all marketing animations.
 * Call `injectMarketingAnimations()` once on mount to register all keyframes.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

const STYLE_ID = 'braingate-marketing-animations';

/**
 * All keyframe definitions for marketing components.
 * Each animation is prefixed with `bg-` to avoid global collisions.
 */
const KEYFRAMES = `
/* Float - gentle vertical bob for cards and decorations */
@keyframes bg-float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}

@keyframes bg-float-slow {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-12px); }
}

@keyframes bg-float-subtle {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-4px); }
}

/* Pulse - attention-drawing throb for CTAs and badges */
@keyframes bg-pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.85; transform: scale(1.03); }
}

@keyframes bg-pulse-glow {
  0%, 100% { box-shadow: 0 0 20px rgba(216, 71, 39, 0.2); }
  50% { box-shadow: 0 0 40px rgba(216, 71, 39, 0.4); }
}

/* Shimmer - sweeping highlight effect for premium badges */
@keyframes bg-shimmer {
  0% { background-position: -200% center; }
  100% { background-position: 200% center; }
}

/* Glow - pulsing radial glow for hero backgrounds */
@keyframes bg-glow {
  0%, 100% { opacity: 0.6; }
  50% { opacity: 1; }
}

@keyframes bg-glow-rotate {
  0% { transform: translate(-50%, -50%) rotate(0deg); }
  100% { transform: translate(-50%, -50%) rotate(360deg); }
}

/* Fade-in variants for scroll-triggered reveals */
@keyframes bg-fade-in-up {
  0% { opacity: 0; transform: translateY(24px); }
  100% { opacity: 1; transform: translateY(0); }
}

@keyframes bg-fade-in-down {
  0% { opacity: 0; transform: translateY(-24px); }
  100% { opacity: 1; transform: translateY(0); }
}

@keyframes bg-fade-in-left {
  0% { opacity: 0; transform: translateX(-24px); }
  100% { opacity: 1; transform: translateX(0); }
}

@keyframes bg-fade-in-right {
  0% { opacity: 0; transform: translateX(24px); }
  100% { opacity: 1; transform: translateX(0); }
}

@keyframes bg-fade-in-scale {
  0% { opacity: 0; transform: scale(0.95); }
  100% { opacity: 1; transform: scale(1); }
}

/* Paper-specific animations */
@keyframes bg-paper-unfold {
  0% { transform: rotateX(8deg) scale(0.97); opacity: 0; }
  100% { transform: rotateX(0deg) scale(1); opacity: 1; }
}

@keyframes bg-paper-lift {
  0%, 100% { box-shadow: 0 4px 8px rgba(0, 0, 0, 0.08); }
  50% { box-shadow: 0 12px 24px rgba(0, 0, 0, 0.12); }
}

/* Counter / number animation for stats */
@keyframes bg-count-up {
  0% { opacity: 0; transform: translateY(16px); }
  100% { opacity: 1; transform: translateY(0); }
}

/* Parallax depth layers */
@keyframes bg-parallax-drift {
  0%, 100% { transform: translateX(0) translateY(0); }
  25% { transform: translateX(2px) translateY(-2px); }
  50% { transform: translateX(0) translateY(-4px); }
  75% { transform: translateX(-2px) translateY(-2px); }
}

/* Gradient background animation for hero sections */
@keyframes bg-gradient-shift {
  0% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
  100% { background-position: 0% 50%; }
}
`;

/**
 * Responsive helpers injected as CSS classes for marketing layouts.
 * These use the breakpoints from tokens to provide mobile-first responsive utilities.
 */
const RESPONSIVE_CLASSES = `
/* Mobile-first responsive grid utilities for marketing sections */
.bg-mkt-grid-1 {
  display: grid;
  grid-template-columns: 1fr;
  gap: 24px;
}

.bg-mkt-grid-2 {
  display: grid;
  grid-template-columns: 1fr;
  gap: 24px;
}

.bg-mkt-grid-3 {
  display: grid;
  grid-template-columns: 1fr;
  gap: 24px;
}

.bg-mkt-grid-4 {
  display: grid;
  grid-template-columns: 1fr;
  gap: 24px;
}

@media (min-width: 480px) {
  .bg-mkt-grid-2 { grid-template-columns: repeat(2, 1fr); }
  .bg-mkt-grid-3 { grid-template-columns: repeat(2, 1fr); }
  .bg-mkt-grid-4 { grid-template-columns: repeat(2, 1fr); }
}

@media (min-width: 768px) {
  .bg-mkt-grid-3 { grid-template-columns: repeat(3, 1fr); }
  .bg-mkt-grid-4 { grid-template-columns: repeat(2, 1fr); }
}

@media (min-width: 1024px) {
  .bg-mkt-grid-4 { grid-template-columns: repeat(4, 1fr); }
}

/* Responsive typography scale */
.bg-mkt-hero-title {
  font-size: clamp(32px, 7vw, 72px);
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.03em;
}

.bg-mkt-section-title {
  font-size: clamp(24px, 4vw, 40px);
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.02em;
}

.bg-mkt-body-lg {
  font-size: clamp(16px, 2vw, 20px);
  line-height: 1.6;
}

/* Responsive spacing */
.bg-mkt-section {
  padding: 48px 16px;
}

@media (min-width: 768px) {
  .bg-mkt-section {
    padding: 64px 24px;
  }
}

@media (min-width: 1024px) {
  .bg-mkt-section {
    padding: 96px 32px;
  }
}

/* Container constraint */
.bg-mkt-container {
  max-width: 1200px;
  margin: 0 auto;
  width: 100%;
}

.bg-mkt-container-narrow {
  max-width: 800px;
  margin: 0 auto;
  width: 100%;
}

/* Hide on mobile / desktop utilities */
.bg-mkt-hide-mobile {
  display: none;
}

@media (min-width: 768px) {
  .bg-mkt-hide-mobile {
    display: block;
  }
  .bg-mkt-hide-desktop {
    display: none;
  }
}

/* Responsive flex direction */
.bg-mkt-flex-col-row {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

@media (min-width: 768px) {
  .bg-mkt-flex-col-row {
    flex-direction: row;
  }
}

/* Stack on mobile for split heroes */
.bg-mkt-split {
  display: grid;
  grid-template-columns: 1fr;
  gap: 32px;
  align-items: center;
}

@media (min-width: 768px) {
  .bg-mkt-split {
    grid-template-columns: 1fr 1fr;
    gap: 48px;
  }
}

/* Reduce motion preference */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
`;

let injected = false;

/**
 * Injects all marketing CSS (keyframes + responsive utilities) into the document head.
 * Safe to call multiple times; only injects once.
 */
export function injectMarketingAnimations(): void {
  if (injected) return;
  if (typeof document === 'undefined') return;

  const existing = document.getElementById(STYLE_ID);
  if (existing) {
    injected = true;
    return;
  }

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = KEYFRAMES + RESPONSIVE_CLASSES;
  document.head.appendChild(style);
  injected = true;
}

/**
 * Animation shorthand helpers for inline style usage.
 * Usage: style={{ animation: animations.float }}
 */
export const animations = {
  float: 'bg-float 4s ease-in-out infinite',
  floatSlow: 'bg-float-slow 6s ease-in-out infinite',
  floatSubtle: 'bg-float-subtle 3s ease-in-out infinite',
  pulse: 'bg-pulse 2s ease-in-out infinite',
  pulseGlow: 'bg-pulse-glow 2.5s ease-in-out infinite',
  shimmer: 'bg-shimmer 3s linear infinite',
  glow: 'bg-glow 3s ease-in-out infinite',
  glowRotate: 'bg-glow-rotate 12s linear infinite',
  fadeInUp: 'bg-fade-in-up 0.6s cubic-bezier(0.23, 1, 0.32, 1) forwards',
  fadeInDown: 'bg-fade-in-down 0.6s cubic-bezier(0.23, 1, 0.32, 1) forwards',
  fadeInLeft: 'bg-fade-in-left 0.6s cubic-bezier(0.23, 1, 0.32, 1) forwards',
  fadeInRight: 'bg-fade-in-right 0.6s cubic-bezier(0.23, 1, 0.32, 1) forwards',
  fadeInScale: 'bg-fade-in-scale 0.5s cubic-bezier(0.23, 1, 0.32, 1) forwards',
  paperUnfold: 'bg-paper-unfold 0.5s cubic-bezier(0.23, 1, 0.32, 1) forwards',
  paperLift: 'bg-paper-lift 3s ease-in-out infinite',
  countUp: 'bg-count-up 0.4s ease-out forwards',
  parallaxDrift: 'bg-parallax-drift 8s ease-in-out infinite',
  gradientShift: 'bg-gradient-shift 6s ease infinite',
} as const;

/**
 * Returns a staggered delay animation string.
 * Useful for cascading card reveals in grids.
 *
 * @param base - The base animation shorthand (from `animations`)
 * @param index - The item index in the grid
 * @param staggerMs - Delay between each item (default 100ms)
 */
export function staggered(base: string, index: number, staggerMs = 100): string {
  const delay = index * staggerMs;
  // Insert delay before "forwards" or at the end
  if (base.includes('forwards')) {
    return base.replace('forwards', `${delay}ms forwards`);
  }
  return `${base} ${delay}ms`;
}
