/**
 * useThemeColors - Hook for theme-aware CSS custom properties
 *
 * Returns CSS variable references that automatically adapt to light/dark mode
 * via the calm theme system. Use these instead of hardcoded colors.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { useTenureTheme } from '../TenureThemeProvider';

export interface ThemeColors {
  // Core backgrounds
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceLight: string;

  // Text colors
  text: string;
  textMuted: string;
  textSubtle: string;

  // Border colors
  border: string;
  borderSubtle: string;
  borderStrong: string;

  // Accent colors (dynamic from RIASEC)
  primary: string;
  secondary: string;
  accent: string;

  // Overlay/scrim
  overlay: string;
  scrim: string;

  // Semantic colors
  success: string;
  successBg: string;
  successBorder: string;
  warning: string;
  warningBg: string;
  warningBorder: string;
  error: string;
  errorBg: string;
  errorBorder: string;
  info: string;
  infoBg: string;
  infoBorder: string;
}

/**
 * Hook that returns theme-aware color values as CSS custom property references.
 * These properties are set by TenureThemeProvider and automatically update
 * when the user toggles between light and dark modes.
 *
 * @example
 * const colors = useThemeColors();
 * <div style={{ background: colors.background, color: colors.text }}>
 *   Themed content
 * </div>
 */
export function useThemeColors(): ThemeColors {
  const theme = useTenureTheme();
  const calm = theme.calm.colors;
  const semantic = theme.calm.semantic;

  return {
    // Core backgrounds - use CSS vars with calm theme fallbacks
    background: 'var(--calm-bg)',
    surface: 'var(--calm-surface)',
    surfaceElevated: 'var(--calm-surface-elevated)',
    surfaceLight: theme.mode === 'dark' ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',

    // Text colors
    text: 'var(--calm-text)',
    textMuted: 'var(--calm-text-muted)',
    textSubtle: 'var(--calm-text-subtle)',

    // Border colors
    border: 'var(--calm-border)',
    borderSubtle: 'var(--calm-border-subtle)',
    borderStrong: 'var(--calm-border-strong)',

    // Dynamic RIASEC colors (these are actual values, not CSS vars)
    primary: theme.colors.primary,
    secondary: theme.colors.secondary,
    accent: calm.accent,

    // Overlay/scrim
    overlay: 'var(--calm-overlay)',
    scrim: 'var(--calm-scrim)',

    // Semantic colors
    success: semantic.success.base,
    successBg: semantic.success.bg,
    successBorder: semantic.success.border,
    warning: semantic.warning.base,
    warningBg: semantic.warning.bg,
    warningBorder: semantic.warning.border,
    error: semantic.error.base,
    errorBg: semantic.error.bg,
    errorBorder: semantic.error.border,
    info: semantic.info.base,
    infoBg: semantic.info.bg,
    infoBorder: semantic.info.border,
  };
}

/**
 * Get theme colors for a specific mode without hook context.
 * Useful for generating static styles or server-side rendering.
 */
export function getThemeColorsForMode(mode: 'light' | 'dark'): ThemeColors {
  const isDark = mode === 'dark';

  return {
    // Core backgrounds
    background: isDark ? '#1A1917' : '#FDFCF9',
    surface: isDark ? '#252422' : '#FAF8F5',
    surfaceElevated: isDark ? '#2F2D2A' : '#F7F5F2',
    surfaceLight: isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',

    // Text colors
    text: isDark ? '#F5F3F0' : '#2D2A26',
    textMuted: isDark ? '#9A9590' : '#6B6560',
    textSubtle: isDark ? '#7A756F' : '#8B8580',

    // Border colors
    border: isDark ? '#3D3A36' : '#E8E4DF',
    borderSubtle: isDark ? '#2D2A26' : '#F0EDE8',
    borderStrong: isDark ? '#5A5650' : '#D5D0CA',

    // Accent colors (fallback when no RIASEC profile)
    primary: isDark ? '#FFFFFF' : '#8B5CF6',
    secondary: isDark ? '#A3A3A3' : '#EC4899',
    accent: '#F59E0B',

    // Overlay/scrim
    overlay: isDark ? 'rgba(26, 25, 23, 0.7)' : 'rgba(45, 42, 38, 0.4)',
    scrim: isDark ? 'rgba(26, 25, 23, 0.85)' : 'rgba(45, 42, 38, 0.6)',

    // Semantic colors - dark mode
    success: isDark ? '#6BAA7E' : '#5A9A6E',
    successBg: isDark ? 'rgba(107, 170, 126, 0.15)' : 'rgba(90, 154, 110, 0.12)',
    successBorder: isDark ? 'rgba(107, 170, 126, 0.3)' : 'rgba(90, 154, 110, 0.25)',
    warning: isDark ? '#D9A050' : '#C9903C',
    warningBg: isDark ? 'rgba(217, 160, 80, 0.15)' : 'rgba(201, 144, 60, 0.12)',
    warningBorder: isDark ? 'rgba(217, 160, 80, 0.3)' : 'rgba(201, 144, 60, 0.25)',
    error: isDark ? '#C96A6A' : '#B85A5A',
    errorBg: isDark ? 'rgba(201, 106, 106, 0.15)' : 'rgba(184, 90, 90, 0.12)',
    errorBorder: isDark ? 'rgba(201, 106, 106, 0.3)' : 'rgba(184, 90, 90, 0.25)',
    info: isDark ? '#6A8AAA' : '#5A7A9A',
    infoBg: isDark ? 'rgba(106, 138, 170, 0.15)' : 'rgba(90, 122, 154, 0.12)',
    infoBorder: isDark ? 'rgba(106, 138, 170, 0.3)' : 'rgba(90, 122, 154, 0.25)',
  };
}

export default useThemeColors;
