/**
 * TempoMobileHeader - Simplified mobile header with icon row layout
 *
 * Layout: [Logo + Badge] [Notifications] [Settings] [Profile]
 * All actions open their respective drawers
 *
 * No text labels - icons only for clean mobile UI
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, JSX } from 'solid-js';
import { useMobile } from '../../tenure/lib/use-mobile';
import { mobileTokens } from '@shared/ui';
import { haptics } from '../../../lib/haptics';
import { useAuth } from '@shared/auth';
import { TempoLogo } from '../ui/logo';
import { appMenuStore } from '../../../stores/app-menu-store';

// ============================================================================
// TYPES
// ============================================================================

export interface TempoMobileHeaderProps {
  /** Notification count badge */
  notificationCount?: number;
  /** Callback when notification icon clicked */
  onNotificationClick?: () => void;
  /** Callback when settings icon clicked */
  onSettingsClick?: () => void;
  /** Callback when profile icon clicked */
  onProfileClick?: () => void;
  /** Which drawer is currently open */
  openDrawer?: 'notifications' | 'settings' | 'profile' | null;
  /** Current view title/breadcrumb (e.g., "The Queue", "Sessions") */
  breadcrumb?: string;
}

// ============================================================================
// ICONS
// ============================================================================

const NotificationIcon: Component<{ size?: number; count?: number }> = (props) => (
  <div style={{ position: 'relative' }}>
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
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
    <Show when={(props.count ?? 0) > 0}>
      <span
        style={{
          position: 'absolute',
          top: '-2px',
          right: '-2px',
          'min-width': '14px',
          height: '14px',
          padding: '0 3px',
          background: '#EF4444',
          'border-radius': '7px',
          'font-size': '9px',
          'font-weight': '700',
          'font-family': mobileTokens.fonts.body,
          color: 'white',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          'box-shadow': '0 1px 2px rgba(0,0,0,0.3)',
          border: '1.5px solid rgba(15, 15, 18, 0.9)',
        }}
      >
        {props.count! > 99 ? '99+' : props.count}
      </span>
    </Show>
  </div>
);

const SettingsIcon: Component<{ size?: number }> = (props) => (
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
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

const ProfileIcon: Component<{ size?: number }> = (props) => (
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
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

// ============================================================================
// COMPONENT
// ============================================================================

const IconButton: Component<{
  onClick: () => void;
  label: string;
  isActive?: boolean;
  children: JSX.Element;
}> = (props) => {
  return (
    <button
      onClick={() => {
        haptics.light();
        props.onClick();
      }}
      aria-label={props.label}
      aria-pressed={props.isActive}
      style={{
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'center',
        width: '44px',
        height: '44px',
        'min-width': '44px',
        'min-height': '44px',
        padding: '0',
        background: props.isActive
          ? 'linear-gradient(135deg, rgba(94, 106, 210, 0.3) 0%, rgba(94, 106, 210, 0.2) 100%)'
          : 'linear-gradient(135deg, rgba(255, 255, 255, 0.1) 0%, rgba(255, 255, 255, 0.05) 100%)',
        'backdrop-filter': 'blur(8px)',
        '-webkit-backdrop-filter': 'blur(8px)',
        border: props.isActive
          ? '1px solid rgba(94, 106, 210, 0.5)'
          : '1px solid rgba(255, 255, 255, 0.1)',
        'border-radius': '12px',
        color: props.isActive ? '#5E6AD2' : 'rgba(255, 255, 255, 0.8)',
        cursor: 'pointer',
        transition: 'all 0.15s ease',
        '-webkit-tap-highlight-color': 'transparent',
        'touch-action': 'manipulation',
        'flex-shrink': '0',
      }}
    >
      {props.children}
    </button>
  );
};

/**
 * Mobile header for Tempo - Clean icon row layout
 * Logo on left, action icons on right
 */
export const TempoMobileHeader: Component<TempoMobileHeaderProps> = (props) => {
  const isMobile = useMobile();
  const auth = useAuth();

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
          // Fixed layout - no overlap
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          // Height with safe area
          height: `calc(56px + env(safe-area-inset-top, 0px))`,
          'padding-top': `env(safe-area-inset-top, 0px)`,
          'padding-left': '16px',
          'padding-right': '16px',
          'padding-bottom': '0',
          // Glass styling
          background: 'rgba(15, 15, 18, 0.95)',
          'backdrop-filter': 'blur(20px) saturate(180%)',
          '-webkit-backdrop-filter': 'blur(20px) saturate(180%)',
          'border-bottom': '1px solid rgba(255, 255, 255, 0.08)',
          'box-sizing': 'border-box',
        }}
      >
        {/* Left: Logo with Extras Badge - Clickable to open App Menu */}
        <button
          onClick={() => {
            haptics.light();
            appMenuStore.open();
          }}
          style={{
            position: 'relative',
            display: 'inline-flex',
            'flex-shrink': '0',
            background: 'transparent',
            border: 'none',
            padding: '0',
            cursor: 'pointer',
            '-webkit-tap-highlight-color': 'transparent',
            'touch-action': 'manipulation',
          }}
          aria-label="Open app menu"
        >
          <TempoLogo size={32} withText={false} />

          {/* Extras Badge - Top Left */}
          <Show when={auth.hasAppExtras('tempo')}>
            <div
              style={{
                position: 'absolute',
                top: '-2px',
                left: '-2px',
                width: '10px',
                height: '10px',
                'border-radius': '50%',
                background: '#9333EA',
                border: '2px solid rgba(15, 15, 18, 0.95)',
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                'box-shadow': '0 0 4px rgba(147, 51, 234, 0.5)',
                'z-index': 10,
              }}
              title="Tempo Extras Active"
            >
              <svg width="5" height="5" viewBox="0 0 24 24" fill="white" stroke="none">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            </div>
          </Show>
        </button>

        {/* Breadcrumb - inline with logo, small text */}
        <Show when={props.breadcrumb}>
          <span
            style={{
              'font-size': '14px',
              'font-weight': '600',
              color: 'rgba(255, 255, 255, 0.85)',
              'margin-left': '8px',
            }}
          >
            {props.breadcrumb}
          </span>
        </Show>

        {/* Right: Action Icons Row */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
            'flex-shrink': '0',
          }}
        >
          {/* Notifications */}
          <IconButton
            onClick={() => props.onNotificationClick?.()}
            label={`Notifications${props.notificationCount ? ` (${props.notificationCount})` : ''}`}
            isActive={props.openDrawer === 'notifications'}
          >
            <NotificationIcon count={props.notificationCount} />
          </IconButton>

          {/* Settings */}
          <IconButton
            onClick={() => props.onSettingsClick?.()}
            label="Settings"
            isActive={props.openDrawer === 'settings'}
          >
            <SettingsIcon />
          </IconButton>

          {/* Profile */}
          <IconButton
            onClick={() => props.onProfileClick?.()}
            label="Profile"
            isActive={props.openDrawer === 'profile'}
          >
            <ProfileIcon />
          </IconButton>
        </div>
      </header>
    </Show>
  );
};

/** Header height for content padding calculations */
export const TEMPO_MOBILE_HEADER_HEIGHT = `calc(56px + env(safe-area-inset-top, 0px))`;

export default TempoMobileHeader;
