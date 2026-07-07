/**
 * Questionnaire Design Tokens
 *
 * Comprehensive design tokens specific to questionnaire components.
 * Follows the design.xml rubric with mobile-first approach.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { maximalist, maxAurora } from '@/theme/maximalist';
import type { QuestionOption } from './types';

// ============================================================================
// TYPOGRAPHY SCALE (Questionnaire-Specific)
// ============================================================================

/**
 * Typography optimized for questionnaire readability
 * - Reduced sizes for dense question displays
 * - Clear hierarchy: number < stem < question < answers
 */
export const questionnaireTypography = {
  /** Question number indicator (e.g., "Question 12 of 44") */
  questionNumber: {
    mobile: '12px',
    desktop: '14px',
    weight: '500',
    lineHeight: '1.4',
    letterSpacing: '0.02em',
    color: maximalist.colors.textMuted,
  },

  /** Question stem/context text (small, muted) */
  questionStem: {
    mobile: '13px',
    desktop: '14px',
    weight: '400',
    lineHeight: '1.5',
    letterSpacing: '0',
    color: maximalist.colors.textMuted,
  },

  /** Main question text - MAX 22px mobile, 28px desktop */
  questionText: {
    mobile: '22px',
    desktop: '28px',
    weight: '600',
    lineHeight: '1.35',
    letterSpacing: '-0.01em',
    color: maximalist.colors.text,
  },

  /** Likert option labels */
  likertLabel: {
    mobile: '14px',
    desktop: '16px',
    weight: '500',
    lineHeight: '1.3',
    letterSpacing: '0',
    color: maximalist.colors.text,
  },

  /** Likert short labels (mobile only) */
  likertShortLabel: {
    mobile: '12px',
    desktop: '14px',
    weight: '500',
    lineHeight: '1.3',
    letterSpacing: '0.01em',
    color: maximalist.colors.textMuted,
  },

  /** Progress indicator text */
  progressText: {
    mobile: '12px',
    desktop: '14px',
    weight: '500',
    lineHeight: '1',
    letterSpacing: '0.02em',
    color: maximalist.colors.textMuted,
  },

  /** Navigation button text */
  navButtonText: {
    mobile: '14px',
    desktop: '15px',
    weight: '600',
    lineHeight: '1',
    letterSpacing: '0.01em',
    color: maximalist.colors.text,
  },

  /** Title text */
  title: {
    mobile: '24px',
    desktop: '32px',
    weight: '700',
    lineHeight: '1.2',
    letterSpacing: '-0.02em',
    color: maximalist.colors.text,
  },

  /** Subtitle text */
  subtitle: {
    mobile: '14px',
    desktop: '16px',
    weight: '400',
    lineHeight: '1.5',
    letterSpacing: '0',
    color: maximalist.colors.textMuted,
  },
} as const;

// ============================================================================
// SPACING SYSTEM (8px Base Unit)
// ============================================================================

/**
 * Spacing tokens for questionnaire layout
 * Mathematical precision with 8px base unit
 */
export const questionnaireSpacing = {
  /** 4px - Micro gaps */
  xs: '4px',
  /** 8px - Tight spacing */
  sm: '8px',
  /** 12px - Standard spacing */
  md: '12px',
  /** 16px - Section spacing */
  lg: '16px',
  /** 24px - Major sections */
  xl: '24px',
  /** 32px - Large breaks */
  '2xl': '32px',
  /** 48px - Extra large */
  '3xl': '48px',

  /** Container padding */
  container: {
    mobile: '16px',
    desktop: '24px',
  },

  /** Question card padding */
  cardPadding: {
    mobile: '20px',
    desktop: '32px',
  },

  /** Answer area padding */
  answerPadding: {
    mobile: '16px',
    desktop: '24px',
  },

  /** Gap between Likert options */
  likertGap: {
    mobile: '8px',
    desktop: '12px',
  },

  /** Gap between navigation buttons */
  navGap: {
    mobile: '8px',
    desktop: '12px',
  },
} as const;

// ============================================================================
// COLOR TOKENS
// ============================================================================

/**
 * Color tokens for questionnaire states
 */
export const questionnaireColors = {
  /** Background colors */
  background: {
    default: maximalist.colors.background,
    surface: maximalist.colors.surface,
    elevated: 'rgba(255, 255, 255, 0.05)',
  },

  /** Text colors */
  text: {
    primary: maximalist.colors.text,
    secondary: maximalist.colors.textMuted,
    disabled: 'rgba(255, 255, 255, 0.4)',
  },

  /** Selected state colors */
  selected: {
    background: maximalist.colors.primary,
    backgroundHover: 'rgba(217, 70, 239, 0.8)',
    text: '#FFFFFF',
    border: maximalist.colors.primary,
    shadow: '0 0 20px rgba(217, 70, 239, 0.4)',
  },

  /** Unselected state colors */
  unselected: {
    background: 'rgba(255, 255, 255, 0.08)',
    backgroundHover: 'rgba(255, 255, 255, 0.12)',
    text: maximalist.colors.text,
    border: 'rgba(255, 255, 255, 0.12)',
  },

  /** Progress bar colors */
  progress: {
    background: 'rgba(255, 255, 255, 0.1)',
    fill: maxAurora.defaultPrimary,
    fillGradient: `linear-gradient(90deg, ${maxAurora.defaultPrimary}, ${maxAurora.defaultSecondary})`,
    segment: {
      complete: maxAurora.defaultPrimary,
      partial: 'rgba(139, 92, 246, 0.5)',
      empty: 'rgba(255, 255, 255, 0.1)',
    },
  },

  /** Navigation button colors */
  navButton: {
    primary: {
      background: maximalist.colors.primary,
      backgroundHover: 'rgba(217, 70, 239, 0.85)',
      text: '#FFFFFF',
    },
    secondary: {
      background: 'rgba(255, 255, 255, 0.08)',
      backgroundHover: 'rgba(255, 255, 255, 0.12)',
      text: maximalist.colors.text,
    },
    disabled: {
      background: 'rgba(255, 255, 255, 0.05)',
      text: 'rgba(255, 255, 255, 0.4)',
    },
  },
} as const;

// ============================================================================
// TOUCH TARGET SIZES (WCAG AAA Compliant)
// ============================================================================

/**
 * Touch target sizes following WCAG AAA guidelines
 * Minimum 48px for all interactive elements
 */
export const touchTargets = {
  /** 48px - Minimum touch target (WCAG AAA) */
  minimum: '48px',
  /** 52px - Comfortable touch target */
  comfortable: '52px',
  /** 56px - Large touch target (primary actions) */
  large: '56px',
  /** 64px - Extra large (main CTA) */
  xl: '64px',

  /** Likert button dimensions */
  likert: {
    mobile: {
      width: '56px',
      height: '64px',
    },
    desktop: {
      width: '110px',
      height: '72px',
    },
  },

  /** Navigation button height */
  navButton: {
    mobile: '48px',
    desktop: '52px',
  },
} as const;

// ============================================================================
// ANIMATION TIMINGS
// ============================================================================

/**
 * Animation timings for smooth transitions
 */
export const animationTimings = {
  /** 150ms - Fast (hover, focus) */
  fast: '150ms',
  /** 250ms - Standard (most transitions) */
  normal: '250ms',
  /** 350ms - Question slide */
  slide: '350ms',
  /** 400ms - Progress bar fill */
  progress: '400ms',
  /** 500ms - Card transitions */
  card: '500ms',

  /** Easing functions */
  easing: {
    smooth: 'cubic-bezier(0.4, 0, 0.2, 1)',
    bounce: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    slide: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
  },
} as const;

// ============================================================================
// GLASSMORPHIC PRESETS
// ============================================================================

/**
 * Glassmorphic card presets for questionnaire components
 */
export const glassPresets = {
  /** Main question card */
  questionCard: {
    background: 'rgba(30, 30, 30, 0.6)',
    backdropFilter: 'blur(20px) saturate(150%)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '20px',
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
  },

  /** Answer/Likert option buttons */
  optionButton: {
    unselected: {
      background: 'rgba(255, 255, 255, 0.08)',
      backdropFilter: 'blur(8px)',
      border: '1px solid rgba(255, 255, 255, 0.12)',
      borderRadius: '12px',
    },
    selected: {
      background: 'rgba(217, 70, 239, 0.25)',
      backdropFilter: 'blur(12px)',
      border: `1px solid ${maximalist.colors.primary}`,
      borderRadius: '12px',
      boxShadow: '0 0 20px rgba(217, 70, 239, 0.3)',
    },
  },

  /** Navigation bar container */
  navContainer: {
    background: 'rgba(18, 18, 18, 0.85)',
    backdropFilter: 'blur(16px) saturate(150%)',
    borderTop: '1px solid rgba(255, 255, 255, 0.08)',
  },

  /** Progress bar container */
  progressContainer: {
    background: 'rgba(255, 255, 255, 0.08)',
    backdropFilter: 'blur(8px)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '9999px',
  },
} as const;

// ============================================================================
// DIMENSION TOKENS
// ============================================================================

/**
 * Fixed dimensions for questionnaire layout
 */
export const dimensions = {
  /** Header height */
  headerHeight: {
    mobile: '56px',
    desktop: '64px',
  },

  /** Footer/navigation bar height */
  footerHeight: {
    mobile: '80px',
    desktop: '88px',
  },

  /** Maximum content width */
  maxWidth: {
    mobile: '100%',
    desktop: '720px',
  },

  /** Progress bar height */
  progressHeight: {
    mobile: '6px',
    desktop: '8px',
  },

  /** Likert scale container */
  likertContainer: {
    mobile: {
      maxWidth: '100%',
    },
    desktop: {
      maxWidth: '600px',
    },
  },
} as const;

// ============================================================================
// SAFE AREA SUPPORT
// ============================================================================

/**
 * Safe area insets for mobile devices
 */
export const safeArea = {
  /** Top safe area (notch, status bar) */
  top: 'env(safe-area-inset-top, 0px)',
  /** Bottom safe area (home indicator) */
  bottom: 'env(safe-area-inset-bottom, 0px)',
  /** Left safe area (landscape) */
  left: 'env(safe-area-inset-left, 0px)',
  /** Right safe area (landscape) */
  right: 'env(safe-area-inset-right, 0px)',

  /** Pre-composed values with minimums */
  padding: {
    top: 'max(16px, env(safe-area-inset-top, 0px))',
    bottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
  },
} as const;

// ============================================================================
// DEFAULT LIKERT OPTIONS
// ============================================================================

/**
 * Default 5-point Likert scale options
 */
export const defaultLikertOptions: QuestionOption[] = [
  { value: 1, label: 'Strongly Disagree', shortLabel: 'Disagree' },
  { value: 2, label: 'Disagree', shortLabel: 'Somewhat' },
  { value: 3, label: 'Neutral', shortLabel: 'Neutral' },
  { value: 4, label: 'Agree', shortLabel: 'Agree' },
  { value: 5, label: 'Strongly Agree', shortLabel: 'Strongly' },
];

// ============================================================================
// COMBINED EXPORT
// ============================================================================

/**
 * Complete questionnaire design token system
 */
export const questionnaireTokens = {
  typography: questionnaireTypography,
  spacing: questionnaireSpacing,
  colors: questionnaireColors,
  touchTargets,
  animation: animationTimings,
  glass: glassPresets,
  dimensions,
  safeArea,
  defaultLikertOptions,
} as const;

export type QuestionnaireTokens = typeof questionnaireTokens;
