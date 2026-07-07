/**
 * Apply-Tenure Theme - Extends liquidTenure with job application workflow colors
 *
 * Cyan/Emerald/Amber palette for search/apply/track workflow
 * Follows the same pattern as prosper-tenure.ts
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { liquidTenure, pipelineAnimations } from '../../pipeline/theme/liquid-tenure';
import { mobileTokens } from '../../../../theme/mobile-tokens';
import { getCurrentDuotone } from '../../pipeline/theme/riasec-colors';

// ============================================================================
// APPLY COLOR PALETTE
// ============================================================================

export const applyColors = {
  // Workflow step colors
  search: '#06B6D4', // Cyan - discovery, exploration
  evaluate: '#8B5CF6', // Purple - analysis, intelligence
  apply: '#10B981', // Emerald - action, success
  track: '#F59E0B', // Amber - monitoring, progress

  // Status colors for batch operations
  pending: '#6B7280',
  processing: '#3B82F6',
  completed: '#10B981',
  failed: '#EF4444',
  refunded: '#F59E0B',

  // Credit meter colors
  creditNormal: '#10B981',
  creditLow: '#F59E0B',
  creditCritical: '#EF4444',
  creditUnlimited: '#8B5CF6',
};

export const applyGradients = {
  // Step indicator gradients
  search: 'linear-gradient(135deg, #06B6D4, #0EA5E9)',
  evaluate: 'linear-gradient(135deg, #8B5CF6, #A855F7)',
  apply: 'linear-gradient(135deg, #10B981, #34D399)',
  track: 'linear-gradient(135deg, #F59E0B, #FBBF24)',

  // Aurora mesh background (uses RIASEC colors dynamically)
  aurora: (primary: string, secondary: string) => `
    radial-gradient(ellipse 80% 50% at 50% -20%, ${primary}15 0%, transparent 60%),
    radial-gradient(ellipse 60% 80% at 100% 50%, ${secondary}10 0%, transparent 60%),
    radial-gradient(ellipse 70% 60% at 0% 80%, ${primary}08 0%, transparent 60%)
  `,

  // Credit meter gradient
  creditMeter: 'linear-gradient(90deg, #10B981, #06B6D4, #8B5CF6)',
};

// ============================================================================
// STEP WORKFLOW CONFIG
// ============================================================================

export const applyWorkflowSteps = {
  search: {
    label: 'Search',
    color: applyColors.search,
    gradient: applyGradients.search,
    icon: 'MagnifyingGlass',
  },
  results: {
    label: 'Results',
    color: applyColors.search,
    gradient: applyGradients.search,
    icon: 'ListBullets',
  },
  review: {
    label: 'Review',
    color: applyColors.evaluate,
    gradient: applyGradients.evaluate,
    icon: 'Eye',
  },
  checkout: {
    label: 'Checkout',
    color: applyColors.apply,
    gradient: applyGradients.apply,
    icon: 'ShoppingCart',
  },
  track: {
    label: 'Track',
    color: applyColors.track,
    gradient: applyGradients.track,
    icon: 'ChartLine',
  },
} as const;

// ============================================================================
// CSS KEYFRAMES
// ============================================================================

export const applyKeyframes = `
  @keyframes apply-pulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.8; transform: scale(1.02); }
  }

  @keyframes apply-glow {
    0%, 100% { box-shadow: 0 0 20px currentColor; }
    50% { box-shadow: 0 0 30px currentColor; }
  }

  @keyframes apply-slide-up {
    from {
      opacity: 0;
      transform: translateY(16px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes apply-fade-in {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  @keyframes apply-spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }

  @keyframes apply-progress {
    0% { background-position: 0% 50%; }
    50% { background-position: 100% 50%; }
    100% { background-position: 0% 50%; }
  }

  @keyframes apply-shimmer {
    0% { background-position: -200% 0; }
    100% { background-position: 200% 0; }
  }

  @keyframes apply-bounce-in {
    0% { transform: scale(0.95); opacity: 0; }
    50% { transform: scale(1.02); }
    100% { transform: scale(1); opacity: 1; }
  }

  .apply-card {
    animation: apply-slide-up 0.3s cubic-bezier(0.4, 0, 0.2, 1) forwards;
  }

  .apply-card-hover:hover {
    transform: translateY(-3px);
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.35);
  }

  .apply-pulse {
    animation: apply-pulse 2s ease-in-out infinite;
  }

  .apply-shimmer {
    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent);
    background-size: 200% 100%;
    animation: apply-shimmer 1.5s ease-in-out infinite;
  }
`;

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Convert hex color to RGB components
 */
function hexToRgb(hex: string): string {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return '0, 0, 0';
  return `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`;
}

/**
 * Get dynamic duotone colors for Apply based on RIASEC profile
 */
export function getApplyDuotone() {
  return getCurrentDuotone();
}

/**
 * Generate aurora background for Apply views
 */
export function getApplyAurora() {
  const duotone = getCurrentDuotone();
  return applyGradients.aurora(duotone.primary, duotone.secondary);
}

/**
 * Get step-specific styling
 */
export function getStepStyles(step: keyof typeof applyWorkflowSteps) {
  const config = applyWorkflowSteps[step];
  return {
    color: config.color,
    gradient: config.gradient,
    glow: `0 0 24px rgba(${hexToRgb(config.color)}, 0.3)`,
  };
}

// ============================================================================
// APPLY TENURE THEME (extends liquidTenure - same pattern as prosper-tenure)
// ============================================================================

export const applyTenure = {
  ...liquidTenure,

  // Keep RIASEC dynamic primary color, only add apply-specific colors
  colors: {
    ...liquidTenure.colors,
    // primary: inherited from liquidTenure (RIASEC dynamic color)
    secondary: applyColors.apply, // Emerald for action
    accent: applyColors.search, // Cyan for discovery
  },

  // Add apply-specific gradients
  gradients: {
    ...liquidTenure.gradients,
    ...applyGradients,
  },

  // Apply-specific exports
  apply: {
    colors: applyColors,
    gradients: applyGradients,
    workflow: applyWorkflowSteps,
    getApplyDuotone,
    getApplyAurora,
    getStepStyles,
  },
};

// ============================================================================
// TYPOGRAPHY SCALE (extends from liquidTenure)
// ============================================================================

export const applyTypography = {
  fonts: {
    heading: liquidTenure.fonts.heading,
    body: liquidTenure.fonts.body,
    mono: "'JetBrains Mono', 'Fira Code', monospace",
  },

  // Modular scale (1.25 ratio from 16px base)
  sizes: {
    xs: '12px',
    sm: '14px',
    base: '16px',
    lg: '18px',
    xl: '20px',
    '2xl': '24px',
    '3xl': '30px',
    '4xl': '36px',
  },

  weights: {
    normal: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },

  lineHeights: {
    tight: '1.25',
    normal: '1.5',
    relaxed: '1.75',
  },
} as const;

// ============================================================================
// SPACING SYSTEM (8px grid - extends liquidTenure)
// ============================================================================

export const applySpacing = {
  ...liquidTenure.spacing,
  '0': '0',
  '1': '4px',
  '2': '8px',
  '3': '12px',
  '4': '16px',
  '5': '20px',
  '6': '24px',
  '8': '32px',
  '10': '40px',
  '12': '48px',
  '16': '64px',
} as const;

// ============================================================================
// BORDER RADII (extends liquidTenure)
// ============================================================================

export const applyRadii = {
  ...liquidTenure.radii,
  none: '0',
  sm: '6px',
  md: '10px',
  lg: '14px',
  xl: '18px',
  '2xl': '24px',
  full: '9999px',
} as const;

// ============================================================================
// SHADOWS & GLOWS
// ============================================================================

export const applyShadows = {
  // Card shadows
  card: '0 4px 24px rgba(0, 0, 0, 0.2)',
  cardHover: '0 8px 40px rgba(0, 0, 0, 0.3)',
  cardElevated: '0 12px 48px rgba(0, 0, 0, 0.35)',

  // Button shadows
  button: '0 2px 8px rgba(0, 0, 0, 0.15)',
  buttonHover: '0 4px 16px rgba(0, 0, 0, 0.25)',

  // Glow effects (dynamic based on color)
  glow: (color: string, intensity: number = 0.3) =>
    `0 0 24px rgba(${hexToRgb(color)}, ${intensity})`,

  // Soft inner glow
  innerGlow: (_color: string) =>
    `inset 0 1px 0 rgba(255, 255, 255, 0.1), inset 0 -1px 0 rgba(0, 0, 0, 0.1)`,
} as const;

// ============================================================================
// GLASS MORPHISM
// ============================================================================

export const applyGlass = {
  // Background variants - theme-aware with CSS custom properties
  background: {
    light: 'var(--calm-surface-light, rgba(0, 0, 0, 0.02))',
    medium: 'var(--calm-surface, rgba(0, 0, 0, 0.04))',
    dark: 'var(--calm-surface-elevated, rgba(255, 255, 255, 0.8))',
    solid: 'var(--calm-surface-elevated, rgba(255, 255, 255, 0.9))',
  },

  // Backdrop blur levels
  blur: {
    sm: 'blur(8px)',
    md: 'blur(12px)',
    lg: 'blur(20px)',
  },

  // Border styles - theme-aware
  border: {
    subtle: '1px solid var(--calm-border, rgba(0, 0, 0, 0.06))',
    light: '1px solid var(--calm-border, rgba(0, 0, 0, 0.1))',
    medium: '1px solid var(--calm-border-strong, rgba(0, 0, 0, 0.15))',
    accent: (color: string) => `1px solid ${color}40`,
  },
} as const;

// ============================================================================
// ANIMATIONS
// ============================================================================

export const applyAnimations = {
  // Timing functions
  ease: {
    in: 'cubic-bezier(0.4, 0, 1, 1)',
    out: 'cubic-bezier(0, 0, 0.2, 1)',
    inOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
    bounce: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    flow: pipelineAnimations.flow,
  },

  // Durations
  duration: {
    instant: '75ms',
    fast: '150ms',
    normal: '250ms',
    slow: '400ms',
    slower: '600ms',
  },

  // Transition presets
  transition: {
    default: 'all 250ms cubic-bezier(0.4, 0, 0.2, 1)',
    fast: 'all 150ms cubic-bezier(0.4, 0, 0.2, 1)',
    transform: 'transform 250ms cubic-bezier(0.4, 0, 0.2, 1)',
    opacity: 'opacity 250ms cubic-bezier(0.4, 0, 0.2, 1)',
  },
} as const;

// ============================================================================
// COMPONENT STYLE PRESETS
// ============================================================================

export const applyStyles = {
  // Card variants
  card: {
    base: {
      background: 'var(--calm-surface, #FAF8F5)',
      border: applyGlass.border.subtle,
      'border-radius': applyRadii.xl,
      'backdrop-filter': applyGlass.blur.md,
      padding: applySpacing['6'],
      transition: applyAnimations.transition.default,
    },
    elevated: {
      background: 'var(--calm-surface-elevated, #F7F5F2)',
      border: applyGlass.border.light,
      'border-radius': applyRadii.xl,
      'box-shadow': 'var(--calm-shadow-md, 0 4px 16px rgba(45, 42, 38, 0.08))',
      padding: applySpacing['6'],
      transition: applyAnimations.transition.default,
    },
    interactive: {
      cursor: 'pointer',
      ':hover': {
        transform: 'translateY(-2px)',
        'box-shadow': applyShadows.cardHover,
        'border-color': 'rgba(255, 255, 255, 0.15)',
      },
    },
  },

  // Button variants
  button: {
    base: {
      padding: `${applySpacing['3']} ${applySpacing['6']}`,
      'border-radius': applyRadii.lg,
      'font-size': applyTypography.sizes.base,
      'font-weight': applyTypography.weights.semibold,
      'font-family': applyTypography.fonts.body,
      cursor: 'pointer',
      border: 'none',
      transition: applyAnimations.transition.default,
      'min-height': mobileTokens.touchTargets.minimum,
      display: 'inline-flex',
      'align-items': 'center',
      'justify-content': 'center',
      gap: applySpacing['2'],
    },
    primary: {
      background: applyGradients.apply,
      color: '#FFFFFF', // Keep white for contrast on emerald gradient
      'box-shadow': 'var(--calm-shadow-sm, 0 2px 8px rgba(45, 42, 38, 0.06))',
    },
    secondary: {
      background: 'transparent',
      color: liquidTenure.colors.text,
      border: applyGlass.border.medium,
    },
    ghost: {
      background: 'transparent',
      color: liquidTenure.colors.textMuted,
      border: 'none',
    },
    disabled: {
      opacity: '0.5',
      cursor: 'not-allowed',
      'pointer-events': 'none',
    },
  },

  // Input variants
  input: {
    base: {
      width: '100%',
      padding: `${applySpacing['3']} ${applySpacing['4']}`,
      background: applyGlass.background.dark,
      border: applyGlass.border.light,
      'border-radius': applyRadii.lg,
      color: liquidTenure.colors.text,
      'font-size': applyTypography.sizes.base,
      'font-family': applyTypography.fonts.body,
      outline: 'none',
      transition: applyAnimations.transition.fast,
      'min-height': mobileTokens.touchTargets.minimum,
    },
    focus: {
      'border-color': liquidTenure.colors.primary,
      'box-shadow': `0 0 0 2px ${liquidTenure.colors.primary}30`,
    },
  },

  // Badge variants
  badge: {
    base: {
      display: 'inline-flex',
      'align-items': 'center',
      gap: applySpacing['1'],
      padding: `${applySpacing['1']} ${applySpacing['3']}`,
      'border-radius': applyRadii.full,
      'font-size': applyTypography.sizes.xs,
      'font-weight': applyTypography.weights.semibold,
      'text-transform': 'uppercase',
      'letter-spacing': '0.5px',
    },
    status: (color: string) => ({
      background: `${color}20`,
      border: `1px solid ${color}40`,
      color: color,
    }),
  },

  // Progress bar
  progress: {
    track: {
      height: '8px',
      background: applyGlass.background.medium,
      'border-radius': applyRadii.full,
      overflow: 'hidden',
    },
    fill: {
      height: '100%',
      'border-radius': applyRadii.full,
      transition: 'width 500ms cubic-bezier(0.4, 0, 0.2, 1)',
    },
  },
} as const;

// ============================================================================
// COMBINED DESIGN OBJECT (for backward compatibility)
// ============================================================================

export const applyDesign = {
  // Use liquidTenure colors as base (will be merged with currentTheme in component)
  colors: {
    ...liquidTenure.colors,
    ...applyColors,
  },
  typography: applyTypography,
  spacing: applySpacing,
  radii: applyRadii,
  shadows: applyShadows,
  glass: applyGlass,
  gradients: applyGradients,
  animations: applyAnimations,
  styles: applyStyles,
  workflow: applyWorkflowSteps,
  keyframes: applyKeyframes,
  // Utility exports
  getApplyDuotone,
  getApplyAurora,
  getStepStyles,
} as const;

export default applyTenure;
