/**
 * MobileLayout - Standardized mobile page layout wrapper
 *
 * Provides consistent structure for all mobile views:
 * - MobileMenuProvider (navigation state)
 * - MobileHeader (sticky header with navigation)
 * - Responsive container padding
 * - MobileDrawer (slide-out navigation)
 *
 * Usage:
 * ```tsx
 * <MobileLayout
 *   title="Dashboard"
 *   theme={theme}
 *   drawerProps={{
 *     appName: "Prospect",
 *     navItems: NAV_ITEMS,
 *     currentSection: "dashboard",
 *     onNavigate: handleNavigate,
 *     currentTenureApp: "prospect"
 *   }}
 * >
 *   <YourContent />
 * </MobileLayout>
 * ```
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, Show, Accessor } from 'solid-js';
import { useMobile } from './use-mobile';
import { MobileMenuProvider, MobileDrawer, MobileDrawerProps } from './mobile-menu-context';
import { MobileHeader, MOBILE_HEADER_HEIGHT } from './MobileHeader';
import { mobileTokens } from '../../../theme/mobile-tokens';

export interface MobileLayoutProps {
  /** Page title shown in mobile header */
  title: string;

  /** Theme configuration for header and drawer */
  theme?: Accessor<{
    colors: {
      border: string;
      text: string;
      background: string;
      textMuted: string;
      primary: string;
    };
  }>;

  /** Content to render inside the layout */
  children: JSX.Element;

  /** Props for the mobile drawer navigation */
  drawerProps: Omit<MobileDrawerProps, 'theme'>;

  /**
   * Container max-width (defaults to '1200px')
   * Set to 'none' for full-width layouts
   */
  maxWidth?: string;

  /**
   * Minimum height for the content area
   * Useful for ensuring full viewport height
   */
  minHeight?: string;

  /**
   * Additional container styles
   */
  containerStyle?: JSX.CSSProperties;

  /**
   * Edge-to-edge mode for mobile - removes horizontal padding
   * Use when cards should span full width (dense data layouts)
   * @default true - mobile is edge-to-edge by default for seamless experience
   */
  edgeToEdge?: boolean;

  /**
   * Inner gutter padding when edgeToEdge is true
   * Allows cards to have internal spacing while container is edge-to-edge
   * @default '16px' - standard mobile gutter
   */
  gutter?: string;

  /**
   * When false, removes all desktop padding. Used by sidebar apps where
   * the parent shell (SidebarAppShell) owns the desktop layout.
   * @default true
   */
  desktopPadding?: boolean;
}

/**
 * MobileLayout Component
 *
 * Enforces consistent mobile page structure across all Tenure views.
 * By default, mobile layouts are EDGE-TO-EDGE for maximum content density.
 *
 * PHILOSOPHY: Mobile screens are precious. Double padding/container nesting is forbidden.
 * - Container: ZERO outer padding (edge-to-edge)
 * - Cards/Content: Handle internal padding for readability
 * - Result: Maximum screen utilization, seamless experience
 */
export const MobileLayout: Component<MobileLayoutProps> = (props) => {
  const isMobile = useMobile();

  // Default to edge-to-edge on mobile for seamless experience
  const edgeToEdge = props.edgeToEdge ?? true;
  const desktopPadding = props.desktopPadding ?? true;

  const desktopPad = desktopPadding ? mobileTokens.spacing.containerPadding.desktop : '0';

  return (
    <MobileMenuProvider>
      {/* Mobile Header - Only shown on mobile */}
      <Show when={isMobile()}>
        <MobileHeader title={props.title} theme={props.theme} />
      </Show>

      {/* Main Content Container */}
      <div
        style={{
          'padding-top': isMobile()
            ? `calc(${MOBILE_HEADER_HEIGHT} + ${mobileTokens.spacing.sm})`
            : desktopPad,
          'padding-left': isMobile() ? (edgeToEdge ? '0' : mobileTokens.spacing.sm) : desktopPad,
          'padding-right': isMobile() ? (edgeToEdge ? '0' : mobileTokens.spacing.sm) : desktopPad,
          'padding-bottom': isMobile() ? mobileTokens.spacing.sm : desktopPad,
          'max-width': props.maxWidth ?? '1200px',
          margin: '0 auto',
          'min-height': props.minHeight,
          ...props.containerStyle,
        }}
      >
        {props.children}
      </div>

      {/* Mobile Drawer - Only shown on mobile */}
      <Show when={isMobile()}>
        <MobileDrawer {...props.drawerProps} theme={props.theme} />
      </Show>
    </MobileMenuProvider>
  );
};

export default MobileLayout;
