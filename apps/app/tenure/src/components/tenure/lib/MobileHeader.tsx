/**
 * MobileHeader - Glassomorphic sticky header for mobile views
 *
 * Features:
 * - Frosted glass effect with backdrop blur
 * - Safe area handling for iPhone notch
 * - Tenure logo on left (opens app menu)
 * - Hamburger menu on right
 * - GPU accelerated for smooth scroll
 *
 * Layout: [Tenure Logo -> AppMenu] [Title] [Hamburger Menu]
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, Accessor } from 'solid-js';
import { useMobile } from './use-mobile';
import { useMobileMenu } from './mobile-menu-context';
import { appMenuStore } from '@shared/auth';
import { mobileTokens } from '../../../theme/mobile-tokens';
import { haptics } from '@shared/ui'

interface MobileHeaderProps {
  title: string;
  theme?: Accessor<{
    colors: {
      primary: string;
      border: string;
      text: string;
      background: string;
      textMuted: string;
    };
  }>;
  /** Optional subtitle shown below title */
  subtitle?: string;
  /** Whether to show a subtle gradient accent */
  showAccent?: boolean;
}

const defaultTheme = {
  colors: {
    primary: 'var(--calm-primary, #8B5CF6)',
    border: 'var(--calm-border, #E8E4DF)',
    text: 'var(--calm-text, #2D2A26)',
    background: 'var(--calm-surface, #FAF8F5)',
    textMuted: 'var(--calm-text-muted, #6B6560)',
  },
};

// Tenure Logo Icon - Matches web version exactly (slightly smaller for mobile)
const TenureLogo: Component<{ primaryColor?: string; shadow?: string }> = (props) => {
  const color = () => props.primaryColor || '#60A5FA';
  const shadow = () =>
    props.shadow || '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)';

  return (
    <div
      style={{
        width: '48px',
        height: '48px',
        'border-radius': '12px',
        background: 'transparent',
        border: `2px solid ${color()}`,
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'center',
        'box-shadow': shadow(),
      }}
    >
      <div
        style={{
          height: '48px',
          width: '48px',
          'background-color': color(),
          '-webkit-mask': 'url(/tenure/tenure_logo.png) center/contain no-repeat',
          mask: 'url(/tenure/tenure_logo.png) center/contain no-repeat',
        }}
      />
    </div>
  );
};

// Hamburger Icon
const HamburgerIcon: Component<{ size?: number }> = (props) => (
  <svg
    width={props.size || 22}
    height={props.size || 22}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="4" y1="12" x2="20" y2="12" />
    <line x1="4" y1="18" x2="20" y2="18" />
  </svg>
);

export const MobileHeader: Component<MobileHeaderProps> = (props) => {
  const isMobile = useMobile();
  const menu = useMobileMenu();

  const getTheme = () => props.theme?.() ?? defaultTheme;

  // Glassomorphic button style
  const buttonStyle = (): Record<string, string> => ({
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    width: '48px',
    height: '48px',
    'min-width': mobileTokens.touchTargets.minimum,
    'min-height': mobileTokens.touchTargets.minimum,
    padding: '0',
    // Glassomorphic background with depth
    background: `linear-gradient(135deg, 
      rgba(255, 255, 255, 0.1) 0%, 
      rgba(255, 255, 255, 0.04) 100%)`,
    'backdrop-filter': mobileTokens.glass.blur.medium,
    '-webkit-backdrop-filter': mobileTokens.glass.blur.medium,
    // Subtle border for definition
    border: `1px solid rgba(255, 255, 255, 0.1)`,
    'border-radius': mobileTokens.radii.lg,
    color: getTheme().colors.text,
    cursor: 'pointer',
    transition: `all ${mobileTokens.duration.normal} ${mobileTokens.easing.flow}`,
    // Touch optimization
    '-webkit-tap-highlight-color': 'transparent',
    'touch-action': 'manipulation',
    // 3D depth effect
    'box-shadow': `
      inset 0 1px 1px rgba(255, 255, 255, 0.08),
      0 2px 8px rgba(0, 0, 0, 0.15)
    `
      .replace(/\s+/g, ' ')
      .trim(),
  });

  // Logo button style - sized to fit 56px logo
  const logoButtonStyle = (): Record<string, string> => ({
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    width: '60px',
    height: '60px',
    'min-width': '60px',
    'min-height': '60px',
    padding: '0',
    // No background or border - logo has its own
    background: 'transparent',
    border: 'none',
    'border-radius': '16px',
    color: getTheme().colors.primary,
    cursor: 'pointer',
    transition: `all ${mobileTokens.duration.normal} ${mobileTokens.easing.flow}`,
    // Touch optimization
    '-webkit-tap-highlight-color': 'transparent',
    'touch-action': 'manipulation',
    'box-shadow': 'none',
  });

  // Hover handlers
  const handleButtonHover = (e: MouseEvent | FocusEvent, isHover: boolean, isLogo = false) => {
    const btn = e.currentTarget as HTMLElement;
    if (isHover) {
      if (isLogo) {
        // Logo hover - subtle scale only (logo has its own border/shadow)
        btn.style.transform = 'scale(1.05)';
      } else {
        btn.style.background = `linear-gradient(135deg,
          rgba(255, 255, 255, 0.15) 0%,
          rgba(255, 255, 255, 0.06) 100%)`.replace(/\s+/g, ' ');
        btn.style.borderColor = 'rgba(255, 255, 255, 0.18)';
        btn.style.transform = 'scale(1.02)';
        btn.style.boxShadow = `
          inset 0 1px 1px rgba(255, 255, 255, 0.12),
          0 4px 12px rgba(0, 0, 0, 0.2)
        `
          .replace(/\s+/g, ' ')
          .trim();
      }
    } else {
      if (isLogo) {
        // Reset logo
        btn.style.transform = 'scale(1)';
      } else {
        btn.style.background = `linear-gradient(135deg,
          rgba(255, 255, 255, 0.1) 0%,
          rgba(255, 255, 255, 0.04) 100%)`.replace(/\s+/g, ' ');
        btn.style.borderColor = 'rgba(255, 255, 255, 0.1)';
        btn.style.transform = 'scale(1)';
        btn.style.boxShadow = `
          inset 0 1px 1px rgba(255, 255, 255, 0.08),
          0 2px 8px rgba(0, 0, 0, 0.15)
        `
          .replace(/\s+/g, ' ')
          .trim();
      }
    }
  };

  const handleLogoClick = () => {
    haptics.selection();
    appMenuStore.open();
  };

  const handleHamburgerClick = () => {
    haptics.impact();
    menu.open();
  };

  return (
    <Show when={isMobile()}>
      <header
        style={{
          position: 'fixed',
          top: '0',
          left: '0',
          right: '0',
          width: '100%',
          'z-index': mobileTokens.zIndex.sticky,
          // Hardware acceleration for stable fixed positioning
          transform: 'translateZ(0)',
          'backface-visibility': 'hidden',
          'will-change': 'transform',
          // Glassomorphic styling
          background: mobileTokens.glass.presets.header.background,
          'backdrop-filter': mobileTokens.glass.presets.header.backdropFilter,
          '-webkit-backdrop-filter': mobileTokens.glass.presets.header.backdropFilter,
          // Layout
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          // Height with safe area
          height: `calc(64px + env(safe-area-inset-top, 0px))`,
          'padding-top': `calc(6px + env(safe-area-inset-top, 0px))`,
          'padding-left': mobileTokens.spacing.xl,
          'padding-right': mobileTokens.spacing.xl,
          'padding-bottom': '6px',
          // Border and shadow for depth
          'border-bottom': mobileTokens.glass.presets.header.border,
          'box-shadow': '0 1px 0 rgba(255, 255, 255, 0.03), 0 4px 20px rgba(0, 0, 0, 0.15)',
          'box-sizing': 'border-box',
        }}
      >
        {/* Subtle gradient accent line at top */}
        <Show when={props.showAccent !== false}>
          <div
            style={{
              position: 'absolute',
              top: 'env(safe-area-inset-top, 0px)',
              left: '0',
              right: '0',
              height: '1px',
              background: `linear-gradient(90deg, transparent 0%, ${getTheme().colors.primary}40 50%, transparent 100%)`,
              opacity: '0.6',
            }}
          />
        </Show>

        {/* Left: Tenure Logo (opens App Menu) */}
        <button
          onClick={handleLogoClick}
          aria-label="Open app menu"
          style={logoButtonStyle()}
          onMouseEnter={(e) => handleButtonHover(e, true, true)}
          onMouseLeave={(e) => handleButtonHover(e, false, true)}
        >
          <TenureLogo primaryColor={getTheme().colors.primary} />
        </button>

        {/* Center: Title (and optional subtitle) */}
        <div
          style={{
            flex: '1',
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            'justify-content': 'center',
            padding: `0 ${mobileTokens.spacing.md}`,
            overflow: 'hidden',
          }}
        >
          <h1
            style={{
              margin: '0',
              'font-size': mobileTokens.fontSize.lg,
              'font-family': mobileTokens.fonts.heading,
              'font-weight': mobileTokens.fontWeight.bold,
              'text-align': 'center',
              'white-space': 'nowrap',
              overflow: 'hidden',
              'text-overflow': 'ellipsis',
              'max-width': '100%',
              'letter-spacing': '-0.01em',
              // Use solid text color with subtle glow instead of gradient
              color: getTheme().colors.text,
              'text-shadow': `0 0 12px ${getTheme().colors.primary}40, 0 0 2px ${getTheme().colors.primary}20`,
            }}
          >
            {props.title}
          </h1>
          <Show when={props.subtitle}>
            <span
              style={{
                margin: '2px 0 0 0',
                'font-size': mobileTokens.fontSize.xs,
                'font-family': mobileTokens.fonts.body,
                'font-weight': mobileTokens.fontWeight.normal,
                color: getTheme().colors.textMuted,
                'text-align': 'center',
                'white-space': 'nowrap',
                overflow: 'hidden',
                'text-overflow': 'ellipsis',
                'max-width': '100%',
              }}
            >
              {props.subtitle}
            </span>
          </Show>
        </div>

        {/* Right: Hamburger Menu Button */}
        <button
          onClick={handleHamburgerClick}
          aria-label="Open navigation menu"
          style={buttonStyle()}
          onMouseEnter={(e) => handleButtonHover(e, true, false)}
          onMouseLeave={(e) => handleButtonHover(e, false, false)}
        >
          <HamburgerIcon size={20} />
        </button>
      </header>
    </Show>
  );
};

/** Total header height including safe area - use for content padding-top */
export const MOBILE_HEADER_HEIGHT = `calc(64px + env(safe-area-inset-top, 0px))`;

export default MobileHeader;
