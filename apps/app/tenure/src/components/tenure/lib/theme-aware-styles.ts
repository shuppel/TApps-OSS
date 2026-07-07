/**
 * theme-aware-styles.ts - Helper functions for theme-aware styling
 *
 * Provides utilities for creating styles that respond to theme changes.
 * All functions return values compatible with SolidJS inline styles.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { useTenureTheme } from '../TenureThemeProvider';

// ============================================================================
// CSS CUSTOM PROPERTY HELPERS
// ============================================================================

/**
 * Get the CSS custom property reference for theme background
 */
export function getThemeBackground(): string {
  return 'var(--calm-bg)';
}

/**
 * Get the CSS custom property reference for theme surface
 */
export function getThemeSurface(): string {
  return 'var(--calm-surface)';
}

/**
 * Get the CSS custom property reference for theme text
 */
export function getThemeText(): string {
  return 'var(--calm-text)';
}

/**
 * Get the CSS custom property reference for muted theme text
 */
export function getThemeTextMuted(): string {
  return 'var(--calm-text-muted)';
}

/**
 * Get the CSS custom property reference for theme border
 */
export function getThemeBorder(): string {
  return 'var(--calm-border)';
}

/**
 * Get the CSS custom property reference for subtle theme border
 */
export function getThemeBorderSubtle(): string {
  return 'var(--calm-border-subtle)';
}

/**
 * Get the CSS custom property reference for strong theme border
 */
export function getThemeBorderStrong(): string {
  return 'var(--calm-border-strong)';
}

/**
 * Get the CSS custom property reference for theme overlay
 */
export function getThemeOverlay(): string {
  return 'var(--calm-overlay)';
}

/**
 * Get the CSS custom property reference for theme scrim
 */
export function getThemeScrim(): string {
  return 'var(--calm-scrim)';
}

// ============================================================================
// DYNAMIC RIASEC COLOR HELPERS
// ============================================================================

/**
 * Hook that returns a function to blend RIASEC primary color with theme background
 * Useful for creating subtle accent backgrounds that work in both light/dark modes
 */
export function useRiasecBlend() {
  const theme = useTenureTheme();

  return (opacity: number = 0.15): string => {
    const primary = theme.colors.primary;
    // Convert hex to rgba
    const hex = primary.replace('#', '');
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  };
}

/**
 * Hook that returns a function to create a gradient using RIASEC colors
 */
export function useRiasecGradient() {
  const theme = useTenureTheme();

  return (angle: number = 135): string => {
    return `linear-gradient(${angle}deg, ${theme.colors.primary}, ${theme.colors.secondary})`;
  };
}

/**
 * Hook that returns the appropriate text color for a RIASEC-colored background
 */
export function useRiasecContrastColor() {
  const theme = useTenureTheme();
  const calm = theme.calm.colors;

  return (): string => {
    const primary = theme.colors.primary;
    // Calculate luminance
    const hex = primary.replace('#', '');
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Return appropriate calm theme text color
    return luminance > 0.5 ? calm.text : calm.text;
  };
}

// ============================================================================
// SEMANTIC COLOR HELPERS
// ============================================================================

/**
 * Hook that returns semantic color set for a given status
 */
export function useSemanticColorSet(type: 'success' | 'warning' | 'error' | 'info' | 'neutral') {
  const theme = useTenureTheme();
  const semantic = theme.calm.semantic;

  return semantic[type];
}

// ============================================================================
// STYLE OBJECT GENERATORS
// ============================================================================

/**
 * Generate a glassmorphism style object using theme colors
 */
export function useGlassStyle() {
  const theme = useTenureTheme();

  return (options?: { opacity?: number; blur?: number; borderOpacity?: number }) => {
    const { opacity = 0.6, blur = 12, borderOpacity = 0.08 } = options || {};

    return {
      background:
        theme.mode === 'dark' ? `rgba(30, 30, 30, ${opacity})` : `rgba(255, 255, 255, ${opacity})`,
      'backdrop-filter': `blur(${blur}px)`,
      '-webkit-backdrop-filter': `blur(${blur}px)`,
      border: `1px solid ${
        theme.mode === 'dark'
          ? `rgba(255, 255, 255, ${borderOpacity})`
          : `rgba(0, 0, 0, ${borderOpacity})`
      }`,
    };
  };
}

/**
 * Generate a surface card style object
 */
export function useCardStyle() {
  return (options?: { elevated?: boolean; interactive?: boolean }) => {
    const { elevated = false, interactive = false } = options || {};

    return {
      background: elevated ? 'var(--calm-surface-elevated)' : 'var(--calm-surface)',
      'border-radius': '12px',
      border: '1px solid var(--calm-border)',
      transition: interactive ? 'all 0.2s ease' : undefined,
    };
  };
}

/**
 * Generate a button style object that works with the theme
 */
export function useButtonStyle() {
  const theme = useTenureTheme();

  return (variant: 'default' | 'primary' | 'ghost' | 'outline' = 'default') => {
    const base = {
      padding: '12px 24px',
      'border-radius': '12px',
      'font-weight': '600',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
    };

    switch (variant) {
      case 'primary':
        return {
          ...base,
          background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.secondary})`,
          color: theme.calm.colors.text,
          border: 'none',
        };
      case 'ghost':
        return {
          ...base,
          background: 'transparent',
          color: 'var(--calm-text)',
          border: '1px solid var(--calm-border)',
        };
      case 'outline':
        return {
          ...base,
          background: 'transparent',
          color: 'var(--calm-text)',
          border: '2px solid var(--calm-border-strong)',
        };
      default:
        return {
          ...base,
          background: 'var(--calm-surface)',
          color: 'var(--calm-text)',
          border: '1px solid var(--calm-border)',
        };
    }
  };
}

// ============================================================================
// UTILITY FUNCTIONS (non-hook)
// ============================================================================

/**
 * Convert a hex color to rgba with given opacity
 */
export function hexToRgba(hex: string, opacity: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

/**
 * Get contrast text color for a background
 */
export function getContrastText(backgroundColor: string): string {
  const hex = backgroundColor.replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? '#2D2A26' : '#F5F3F0';
}

/**
 * Create a CSS variable reference with fallback
 */
export function cssVar(name: string, fallback?: string): string {
  return fallback ? `var(${name}, ${fallback})` : `var(${name})`;
}

export default {
  getThemeBackground,
  getThemeSurface,
  getThemeText,
  getThemeTextMuted,
  getThemeBorder,
  getThemeBorderSubtle,
  getThemeBorderStrong,
  getThemeOverlay,
  getThemeScrim,
  useRiasecBlend,
  useRiasecGradient,
  useRiasecContrastColor,
  useSemanticColorSet,
  useGlassStyle,
  useCardStyle,
  useButtonStyle,
  hexToRgba,
  getContrastText,
  cssVar,
};
