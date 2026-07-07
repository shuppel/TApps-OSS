/**
 * Wizard Shared Style Primitives
 *
 * Centralized style factories for all wizard components.
 * Eliminates ~4,000 lines of duplicated inline styles across
 * ExperienceBulletWizard, SkillsWizard, SummaryWizard, MutationPanel,
 * JobTitlePanel, GapAnalysisView, MutationResultsView, and CoverLetterPanel.
 *
 * All functions are pure: accept (theme, isMobile) and return JSX.CSSProperties.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type { JSX } from 'solid-js';
import { ThemeType } from './types';
import { mobileTokens } from '@/theme/mobile-tokens';

// ============================================================================
// CORE FORM ELEMENTS
// ============================================================================

export function inputStyle(theme: ThemeType, isMobile: boolean): JSX.CSSProperties {
  return {
    width: '100%',
    padding: isMobile
      ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
      : `${mobileTokens.spacing.sm} ${mobileTokens.spacing.lg}`,
    'border-radius': mobileTokens.radii.md,
    background: theme.colors.background,
    border: `1px solid ${theme.colors.border}`,
    color: theme.colors.text,
    'font-size': mobileTokens.fontSize.base,
    'font-family': theme.fonts.body,
    'box-sizing': 'border-box',
    'min-height': mobileTokens.touchTargets.minimum,
  };
}

export function textareaStyle(
  theme: ThemeType,
  isMobile: boolean,
  minHeight?: number
): JSX.CSSProperties {
  return {
    width: '100%',
    padding: isMobile
      ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
      : `${mobileTokens.spacing.sm} ${mobileTokens.spacing.lg}`,
    'border-radius': mobileTokens.radii.md,
    background: theme.colors.background,
    border: `1px solid ${theme.colors.border}`,
    color: theme.colors.text,
    'font-size': mobileTokens.fontSize.base,
    'font-family': theme.fonts.body,
    'box-sizing': 'border-box',
    resize: 'vertical',
    'line-height': mobileTokens.lineHeight.normal,
    'min-height': minHeight !== undefined ? `${minHeight}px` : isMobile ? '80px' : '100px',
  };
}

export function labelStyle(theme: ThemeType): JSX.CSSProperties {
  return {
    display: 'block',
    'margin-bottom': mobileTokens.spacing.sm,
    'font-size': mobileTokens.fontSize.sm,
    'font-weight': mobileTokens.fontWeight.semibold,
    'font-family': theme.fonts.body,
    color: theme.colors.text,
  };
}

export function helperTextStyle(theme: ThemeType): JSX.CSSProperties {
  return {
    'margin-top': mobileTokens.spacing.xs,
    'font-size': mobileTokens.fontSize.sm,
    color: theme.colors.textMuted,
    'font-family': theme.fonts.body,
  };
}

// ============================================================================
// BUTTONS
// ============================================================================

export function buttonPrimaryStyle(theme: ThemeType, isMobile: boolean): JSX.CSSProperties {
  return {
    padding: isMobile ? '14px 20px' : '14px 24px',
    background: theme.colors.primary,
    border: 'none',
    'border-radius': mobileTokens.radii.md,
    color: theme.colors.background || '#ffffff',
    'font-size': mobileTokens.fontSize.base,
    'font-family': theme.fonts.body,
    'font-weight': mobileTokens.fontWeight.semibold,
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    gap: mobileTokens.spacing.sm,
    'min-height': mobileTokens.touchTargets.minimum,
    cursor: 'pointer',
    transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
  };
}

export function buttonSecondaryStyle(theme: ThemeType, isMobile: boolean): JSX.CSSProperties {
  return {
    padding: isMobile ? '14px 20px' : '14px 24px',
    background: 'transparent',
    border: `1px solid ${theme.colors.border}`,
    'border-radius': mobileTokens.radii.md,
    color: theme.colors.text,
    'font-size': mobileTokens.fontSize.base,
    'font-family': theme.fonts.body,
    'font-weight': mobileTokens.fontWeight.semibold,
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    gap: mobileTokens.spacing.sm,
    'min-height': mobileTokens.touchTargets.minimum,
    cursor: 'pointer',
    transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
  };
}

export function buttonDangerStyle(theme: ThemeType, isMobile: boolean): JSX.CSSProperties {
  return {
    padding: isMobile ? '14px 20px' : '14px 24px',
    background: theme.colors.error,
    border: 'none',
    'border-radius': mobileTokens.radii.md,
    color: '#ffffff',
    'font-size': mobileTokens.fontSize.base,
    'font-family': theme.fonts.body,
    'font-weight': mobileTokens.fontWeight.semibold,
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    gap: mobileTokens.spacing.sm,
    'min-height': mobileTokens.touchTargets.minimum,
    cursor: 'pointer',
    transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
  };
}

export function buttonGhostStyle(theme: ThemeType, isMobile: boolean): JSX.CSSProperties {
  return {
    padding: isMobile ? '14px 20px' : '14px 24px',
    background: 'transparent',
    border: 'none',
    'border-radius': mobileTokens.radii.md,
    color: theme.colors.textMuted,
    'font-size': mobileTokens.fontSize.base,
    'font-family': theme.fonts.body,
    'font-weight': mobileTokens.fontWeight.semibold,
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    gap: mobileTokens.spacing.sm,
    'min-height': mobileTokens.touchTargets.minimum,
    cursor: 'pointer',
    transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
  };
}

// ============================================================================
// PROGRESS (GPU-ACCELERATED)
// ============================================================================

export function progressBarContainerStyle(theme: ThemeType): JSX.CSSProperties {
  return {
    height: '4px',
    background: theme.colors.background,
    'border-radius': '2px',
    overflow: 'hidden',
    width: '100%',
  };
}

export function progressBarFillStyle(scale: number): JSX.CSSProperties {
  return {
    height: '100%',
    'border-radius': '2px',
    'transform-origin': 'left',
    transform: `scaleX(${scale})`,
    transition: `transform 0.3s ${mobileTokens.easing.flow}`,
    // Background is applied by consumers using theme colors
    'will-change': 'transform',
  };
}

// ============================================================================
// CARDS AND CONTAINERS
// ============================================================================

export function cardStyle(theme: ThemeType, isMobile: boolean): JSX.CSSProperties {
  return {
    padding: isMobile ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
    background: theme.colors.background,
    border: `1px solid ${theme.colors.border}`,
    'border-radius': mobileTokens.radii.lg,
  };
}

export function cardSelectedStyle(theme: ThemeType, isMobile: boolean): JSX.CSSProperties {
  return {
    padding: isMobile ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
    background: theme.colors.background,
    border: `2px solid ${theme.colors.primary}`,
    'border-radius': mobileTokens.radii.lg,
    'background-color': `${theme.colors.primary}15`,
  };
}

export function sectionCardStyle(theme: ThemeType, isMobile: boolean): JSX.CSSProperties {
  return {
    padding: isMobile ? mobileTokens.spacing.md : mobileTokens.spacing.lg,
    background: theme.colors.surface,
    border: `1px solid ${theme.colors.border}`,
    'border-radius': mobileTokens.radii.lg,
    transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
  };
}

// ============================================================================
// CHIPS AND BADGES
// ============================================================================

export function chipStyle(theme: ThemeType, isSelected?: boolean): JSX.CSSProperties {
  return {
    padding: '10px 16px',
    background: isSelected ? `${theme.colors.primary}20` : theme.colors.background,
    border: `1px solid ${isSelected ? theme.colors.primary : theme.colors.border}`,
    'border-radius': mobileTokens.radii.pill,
    color: isSelected ? theme.colors.primary : theme.colors.text,
    'font-size': mobileTokens.fontSize.base,
    'font-family': theme.fonts.body,
    'font-weight': mobileTokens.fontWeight.medium,
    cursor: 'pointer',
    display: 'inline-flex',
    'align-items': 'center',
    gap: mobileTokens.spacing.xs,
    'min-height': '36px',
    'box-sizing': 'border-box',
    transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
  };
}

export function badgeStyle(theme: ThemeType, color: string): JSX.CSSProperties {
  return {
    padding: '4px 10px',
    background: `${color}20`,
    border: `1px solid ${color}40`,
    'border-radius': '20px',
    'font-size': mobileTokens.fontSize.xs,
    'font-weight': '600',
    color: color,
    display: 'inline-flex',
    'align-items': 'center',
    gap: '6px',
    'font-family': theme.fonts.body,
    'line-height': mobileTokens.lineHeight.tight,
  };
}

// ============================================================================
// STATUS/ALERT BANNERS
// ============================================================================

export function alertBannerStyle(
  theme: ThemeType,
  variant: 'success' | 'error' | 'warning' | 'info'
): JSX.CSSProperties {
  const colors: Record<typeof variant, { bg: string; border: string; color: string }> = {
    success: {
      bg: `${theme.colors.success}15`,
      border: `1px solid ${theme.colors.success}30`,
      color: theme.colors.success,
    },
    error: {
      bg: `${theme.colors.error}15`,
      border: `1px solid ${theme.colors.error}30`,
      color: theme.colors.error,
    },
    warning: {
      bg: '#F59E0B15',
      border: '1px solid #F59E0B30',
      color: '#F59E0B',
    },
    info: {
      bg: `${theme.colors.primary}15`,
      border: `1px solid ${theme.colors.primary}30`,
      color: theme.colors.primary,
    },
  };

  const c = colors[variant];

  return {
    padding: '12px 16px',
    'border-radius': mobileTokens.radii.md,
    display: 'flex',
    'align-items': 'center',
    gap: mobileTokens.spacing.md,
    background: c.bg,
    border: c.border,
    color: c.color,
    'font-size': mobileTokens.fontSize.sm,
    'font-family': theme.fonts.body,
  };
}

// ============================================================================
// LAYOUT HELPERS
// ============================================================================

export function flexColumn(gap?: string): JSX.CSSProperties {
  return {
    display: 'flex',
    'flex-direction': 'column',
    gap: gap ?? mobileTokens.spacing.md,
  };
}

export function flexRow(gap?: string, wrap?: boolean): JSX.CSSProperties {
  return {
    display: 'flex',
    'flex-direction': 'row',
    'align-items': 'center',
    gap: gap ?? mobileTokens.spacing.md,
    'flex-wrap': wrap ? 'wrap' : 'nowrap',
  };
}

export function gridColumns(columns: number, gap?: string): JSX.CSSProperties {
  return {
    display: 'grid',
    'grid-template-columns': `repeat(${columns}, 1fr)`,
    gap: gap ?? mobileTokens.spacing.md,
  };
}

// ============================================================================
// ACTIVE/TOUCH STATE HELPERS
// ============================================================================

export function activeTouchStyles(
  baseColor: string,
  activeColor: string
): {
  onMouseDown: (e: MouseEvent) => void;
  onMouseUp: (e: MouseEvent) => void;
  onMouseLeave: (e: MouseEvent) => void;
  onTouchStart: (e: TouchEvent) => void;
  onTouchEnd: (e: TouchEvent) => void;
} {
  const apply = (el: HTMLElement) => {
    el.style.background = activeColor;
  };
  const revert = (el: HTMLElement) => {
    el.style.background = baseColor;
  };

  return {
    onMouseDown: (e: MouseEvent) => {
      apply(e.currentTarget as HTMLElement);
    },
    onMouseUp: (e: MouseEvent) => {
      revert(e.currentTarget as HTMLElement);
    },
    onMouseLeave: (e: MouseEvent) => {
      revert(e.currentTarget as HTMLElement);
    },
    onTouchStart: (e: TouchEvent) => {
      apply(e.currentTarget as HTMLElement);
    },
    onTouchEnd: (e: TouchEvent) => {
      revert(e.currentTarget as HTMLElement);
    },
  };
}

// ============================================================================
// CONVENIENCE OBJECT
// ============================================================================

export const wizardStyles = {
  input: inputStyle,
  textarea: textareaStyle,
  label: labelStyle,
  helper: helperTextStyle,
  buttonPrimary: buttonPrimaryStyle,
  buttonSecondary: buttonSecondaryStyle,
  buttonDanger: buttonDangerStyle,
  buttonGhost: buttonGhostStyle,
  progressBar: progressBarContainerStyle,
  progressFill: progressBarFillStyle,
  card: cardStyle,
  cardSelected: cardSelectedStyle,
  sectionCard: sectionCardStyle,
  chip: chipStyle,
  badge: badgeStyle,
  alert: alertBannerStyle,
  flexColumn,
  flexRow,
  gridColumns,
  activeTouch: activeTouchStyles,
} as const;
