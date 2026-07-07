/**
 * Tenure Theme Utilities Index
 *
 * Centralized exports for theme-aware styling utilities.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

export { useThemeColors, getThemeColorsForMode, type ThemeColors } from './use-theme-colors';

export {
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
} from './theme-aware-styles';
