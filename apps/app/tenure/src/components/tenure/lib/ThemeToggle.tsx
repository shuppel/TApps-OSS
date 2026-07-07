/**
 * ThemeToggle - Sun/Moon toggle for light/dark mode
 *
 * Features:
 * - Sun icon for light mode, moon icon for dark mode
 * - Smooth transitions between states
 * - Keyboard accessible (Enter/Space to toggle)
 * - Proper ARIA labeling
 * - Calm theme colors
 * - Reduced motion support
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createSignal, createEffect, JSX } from 'solid-js';
import {
  calmColorsLight,
  calmColorsDark,
  getEffectiveTheme,
  ThemeMode,
} from '../../../theme/calm-theme';

interface ThemeToggleProps {
  /** Current theme mode */
  mode: ThemeMode;
  /** Callback when theme is toggled */
  onToggle: () => void;
  /** Optional size in pixels (default: 40) */
  size?: number;
  /** Optional additional class */
  class?: string;
  /** Optional inline styles */
  style?: JSX.CSSProperties;
}

/**
 * Sun icon for light mode
 */
const SunIcon: Component<{ size: number; color: string }> = (props) => (
  <svg
    width={props.size}
    height={props.size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {/* Sun circle */}
    <circle cx="12" cy="12" r="5" />
    {/* Sun rays */}
    <line x1="12" y1="1" x2="12" y2="3" />
    <line x1="12" y1="21" x2="12" y2="23" />
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
    <line x1="1" y1="12" x2="3" y2="12" />
    <line x1="21" y1="12" x2="23" y2="12" />
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
  </svg>
);

/**
 * Moon icon for dark mode
 */
const MoonIcon: Component<{ size: number; color: string }> = (props) => (
  <svg
    width={props.size}
    height={props.size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {/* Crescent moon */}
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
);

/**
 * Theme toggle button with sun/moon icons
 */
export const ThemeToggle: Component<ThemeToggleProps> = (props) => {
  const size = () => props.size || 40;
  const iconSize = () => Math.round(size() * 0.55);

  // Track effective dark mode state (resolved from system if needed)
  const [isDark, setIsDark] = createSignal(false);

  // Update effective dark mode when mode prop changes
  createEffect(() => {
    const theme = getEffectiveTheme(props.mode);
    setIsDark(theme.isDark);
  });

  // Get appropriate colors based on current effective mode
  const colors = () => (isDark() ? calmColorsDark : calmColorsLight);

  // Handle click
  const handleClick = () => {
    props.onToggle();
  };

  // Handle keyboard
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      props.onToggle();
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      aria-label={isDark() ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark() ? 'Switch to light mode' : 'Switch to dark mode'}
      class={props.class}
      style={{
        width: `${size()}px`,
        height: `${size()}px`,
        'border-radius': '12px',
        border: `1px solid ${colors().border}`,
        background: colors().surface,
        cursor: 'pointer',
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'center',
        transition: 'all 0.3s ease',
        position: 'relative',
        overflow: 'hidden',
        // Touch optimization
        '-webkit-tap-highlight-color': 'transparent',
        'touch-action': 'manipulation',
        // Remove default button styles
        padding: 0,
        margin: 0,
        outline: 'none',
        ...props.style,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = colors().surfaceElevated;
        e.currentTarget.style.borderColor = colors().borderStrong;
        e.currentTarget.style.transform = 'scale(1.05)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = colors().surface;
        e.currentTarget.style.borderColor = colors().border;
        e.currentTarget.style.transform = 'scale(1)';
      }}
      onFocus={(e) => {
        e.currentTarget.style.boxShadow = `0 0 0 2px ${colors().primary}40`;
      }}
      onBlur={(e) => {
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      {/* Background glow effect */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          'border-radius': '12px',
          background: isDark()
            ? `radial-gradient(circle at center, ${calmColorsDark.primary}15 0%, transparent 70%)`
            : `radial-gradient(circle at center, ${calmColorsLight.accent}15 0%, transparent 70%)`,
          opacity: 0,
          transition: 'opacity 0.3s ease',
        }}
      />

      {/* Icon container with rotation animation */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          transform: isDark() ? 'rotate(0deg)' : 'rotate(0deg)',
          transition: 'transform 0.3s ease',
        }}
      >
        <Show
          when={isDark()}
          fallback={<SunIcon size={iconSize()} color={calmColorsLight.textMuted} />}
        >
          <MoonIcon size={iconSize()} color={calmColorsDark.textMuted} />
        </Show>
      </div>

      {/* Reduced motion media query support */}
      <style>{`
        @media (prefers-reduced-motion: reduce) {
          .theme-toggle,
          .theme-toggle * {
            transition: none !important;
          }
        }
      `}</style>
    </button>
  );
};

/**
 * Simple text-based theme toggle for accessibility preference
 */
export const TextThemeToggle: Component<ThemeToggleProps> = (props) => {
  const [isDark, setIsDark] = createSignal(false);

  createEffect(() => {
    const theme = getEffectiveTheme(props.mode);
    setIsDark(theme.isDark);
  });

  const colors = () => (isDark() ? calmColorsDark : calmColorsLight);

  const handleClick = () => {
    props.onToggle();
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      props.onToggle();
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      aria-label={isDark() ? 'Switch to light mode' : 'Switch to dark mode'}
      style={{
        padding: '8px 16px',
        'border-radius': '8px',
        border: `1px solid ${colors().border}`,
        background: colors().surface,
        color: colors().text,
        cursor: 'pointer',
        'font-size': '14px',
        'font-weight': '500',
        transition: 'all 0.3s ease',
        outline: 'none',
        '-webkit-tap-highlight-color': 'transparent',
        'touch-action': 'manipulation',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = colors().surfaceElevated;
        e.currentTarget.style.borderColor = colors().borderStrong;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = colors().surface;
        e.currentTarget.style.borderColor = colors().border;
      }}
      onFocus={(e) => {
        e.currentTarget.style.boxShadow = `0 0 0 2px ${colors().primary}40`;
      }}
      onBlur={(e) => {
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      {isDark() ? 'Light Mode' : 'Dark Mode'}
    </button>
  );
};

export default ThemeToggle;
