/**
 * Calm Tokens - CSS Custom Property References with Fallbacks
 *
 * This module provides a centralized token system for the calm theme,
 * using CSS custom properties (variables) with sensible fallbacks.
 * These tokens ensure consistent styling across the application while
 * allowing for runtime customization via CSS variables.
 *
 * Usage:
 * ```typescript
 * import { calmTokens } from '@/theme/calm-tokens';
 *
 * const style = {
 *   backgroundColor: calmTokens.colors.background,
 *   color: calmTokens.colors.text,
 * };
 * ```
 */

/**
 * Color tokens for backgrounds, surfaces, text, and borders
 */
const colors = {
  /** Primary background color - warm off-white for light mode */
  background: 'var(--calm-bg, #FDFCF9)',
  /** Surface color for cards and elevated elements - warm surface */
  surface: 'var(--calm-surface, #FAF8F5)',
  /** Elevated surface color for modals, popovers */
  surfaceElevated: 'var(--calm-surface-elevated, #F7F5F2)',
  /** Light surface color for subtle backgrounds, hover states - dark opacity on light bg */
  surfaceLight: 'var(--calm-surface-light, rgba(0, 0, 0, 0.02))',
  /** Primary text color - soft dark text */
  text: 'var(--calm-text, #2D2A26)',
  /** Muted text for secondary content */
  textMuted: 'var(--calm-text-muted, #6B6560)',
  /** Subtle text for hints, placeholders */
  textSubtle: 'var(--calm-text-subtle, #8B8580)',
  /** Standard border color */
  border: 'var(--calm-border, #E8E4DF)',
  /** Subtle border for dividers, separators */
  borderSubtle: 'var(--calm-border-subtle, #F0EDE8)',
  /** Strong border for focus states, active elements */
  borderStrong: 'var(--calm-border-strong, #D5D0CA)',
  /** Primary accent color - violet */
  primary: 'var(--calm-primary, #8B5CF6)',
  /** Secondary accent color - pink */
  secondary: 'var(--calm-secondary, #EC4899)',
  /** Tertiary accent color - amber */
  accent: 'var(--calm-accent, #F59E0B)',
  /** Overlay for modals, backdrops */
  overlay: 'var(--calm-overlay, rgba(45, 42, 38, 0.4))',
  /** Strong overlay for full-screen modals */
  scrim: 'var(--calm-scrim, rgba(45, 42, 38, 0.6))',
} as const;

/**
 * Semantic color tokens for states and feedback
 */
const semantic = {
  /** Success state - green */
  success: 'var(--calm-success, #6BAA7E)',
  /** Success background for alerts, badges */
  successBg: 'var(--calm-success-bg, rgba(107, 170, 126, 0.15))',
  /** Success border for outlines */
  successBorder: 'var(--calm-success-border, rgba(107, 170, 126, 0.3))',
  /** Warning state - amber/gold */
  warning: 'var(--calm-warning, #D9A050)',
  /** Warning background for alerts, badges */
  warningBg: 'var(--calm-warning-bg, rgba(217, 160, 80, 0.15))',
  /** Warning border for outlines */
  warningBorder: 'var(--calm-warning-border, rgba(217, 160, 80, 0.3))',
  /** Error state - red/coral */
  error: 'var(--calm-error, #C96A6A)',
  /** Error background for alerts, badges */
  errorBg: 'var(--calm-error-bg, rgba(201, 106, 106, 0.15))',
  /** Error border for outlines */
  errorBorder: 'var(--calm-error-border, rgba(201, 106, 106, 0.3))',
  /** Info state - blue/steel */
  info: 'var(--calm-info, #6A8AAA)',
  /** Info background for alerts, badges */
  infoBg: 'var(--calm-info-bg, rgba(106, 138, 170, 0.15))',
  /** Info border for outlines */
  infoBorder: 'var(--calm-info-border, rgba(106, 138, 170, 0.3))',
  /** Optimal state - teal */
  optimal: 'var(--calm-optimal, #5AAAAA)',
  /** Optimal background for alerts, badges */
  optimalBg: 'var(--calm-optimal-bg, rgba(90, 170, 170, 0.15))',
  /** Optimal border for outlines */
  optimalBorder: 'var(--calm-optimal-border, rgba(90, 170, 170, 0.3))',
  /** Neutral state - gray */
  neutral: 'var(--calm-neutral, #8A8580)',
  /** Neutral background for badges, tags */
  neutralBg: 'var(--calm-neutral-bg, rgba(138, 133, 128, 0.12))',
  /** Neutral border for outlines */
  neutralBorder: 'var(--calm-neutral-border, rgba(138, 133, 128, 0.22))',
} as const;

/**
 * Shadow tokens for elevation and depth
 */
const shadows = {
  /** Small shadow for subtle elevation */
  sm: 'var(--calm-shadow-sm, 0 2px 8px rgba(45, 42, 38, 0.06))',
  /** Medium shadow for cards, buttons */
  md: 'var(--calm-shadow-md, 0 4px 16px rgba(45, 42, 38, 0.08))',
  /** Large shadow for modals, dropdowns */
  lg: 'var(--calm-shadow-lg, 0 8px 32px rgba(45, 42, 38, 0.1))',
  /** Extra large shadow for full-screen overlays */
  xl: 'var(--calm-shadow-xl, 0 16px 48px rgba(45, 42, 38, 0.12))',
} as const;

/**
 * Complete calm theme token system
 */
export const calmTokens = {
  colors,
  semantic,
  shadows,
} as const;

/**
 * Type definition for calm theme tokens
 */
export type CalmTokens = typeof calmTokens;

/**
 * Default export for convenience
 */
export default calmTokens;
