/**
 * Tempo Mobile Menu Context
 *
 * SolidJS context provider for Tempo mobile menu state management.
 * Provides centralized control for mobile navigation drawer open/close state.
 *
 * Includes MobileDrawer component with Tempo-specific navigation sections.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  createContext,
  useContext,
  createSignal,
  ParentComponent,
  Accessor,
  Component,
  Show,
  For,
  JSX,
} from 'solid-js';
import { useNavigate } from '@tanstack/solid-router';

import { haptics } from '../../../lib/haptics';
import { logger } from '@shared/auth';
import { useAuth } from '@shared/auth';
import { mobileTokens } from '@shared/ui';
import { useMobile } from '../../tenure/lib/use-mobile';
import { Grid } from '@shared/ui';

// ============================================================================
// TYPES
// ============================================================================

interface MobileMenuContextValue {
  /** Whether the mobile menu is currently open */
  isOpen: Accessor<boolean>;
  /** Open the mobile menu */
  open: () => void;
  /** Close the mobile menu */
  close: () => void;
  /** Toggle the mobile menu state */
  toggle: () => void;
}

export interface TempoMobileDrawerProps {
  /** Currently active tab ID */
  activeTab: string;
  /** Callback when a navigation item is clicked */
  onNavigate: (tabId: string) => void;
  /** Whether braindump feature is enabled */
  braindumpEnabled?: boolean;
}

// ============================================================================
// ICONS
// ============================================================================

const IconClose: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 20}
    height={props.size || 20}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const IconQueue: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 20}
    height={props.size || 20}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <line x1="8" y1="6" x2="21" y2="6" />
    <line x1="8" y1="12" x2="21" y2="12" />
    <line x1="8" y1="18" x2="21" y2="18" />
    <line x1="3" y1="6" x2="3.01" y2="6" />
    <line x1="3" y1="12" x2="3.01" y2="12" />
    <line x1="3" y1="18" x2="3.01" y2="18" />
  </svg>
);

const IconBrain: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 20}
    height={props.size || 20}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 1.98-3A2.5 2.5 0 0 1 9.5 2Z" />
    <path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-1.98-3A2.5 2.5 0 0 0 14.5 2Z" />
  </svg>
);

const IconSessions: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 20}
    height={props.size || 20}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

const IconLedger: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 20}
    height={props.size || 20}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
  </svg>
);

const IconInsights: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 20}
    height={props.size || 20}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
);

const IconUser: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 20}
    height={props.size || 20}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const IconSettings: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 20}
    height={props.size || 20}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

const IconGrid: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 20}
    height={props.size || 20}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <rect x="14" y="14" width="7" height="7" rx="1" />
  </svg>
);

// TACo Ecosystem Apps
const TACO_APPS = [
  { id: 'tempo', name: 'Tempo', description: 'A.D.H.D Task Master', color: '#5E6AD2' },
  { id: 'tenure', name: 'Tenure', description: 'Career Companion', color: '#9333EA' },
  { id: 'echoprax', name: 'Echoprax', description: 'Boutique Fitness', color: '#FF6B6B' },
  { id: 'nurture', name: 'Nurture', description: 'Relationships', color: '#2D5A45' },
  { id: 'papertrail', name: 'PaperTrail', description: 'News Tracker', color: '#F59E0B' },
] as const;

// ============================================================================
// CONTEXT
// ============================================================================

const MobileMenuContext = createContext<MobileMenuContextValue>();

// ============================================================================
// PROVIDER
// ============================================================================

/**
 * Provider component for Tempo mobile menu state management.
 * Wrap your app or layout component with this provider to enable
 * mobile menu state access throughout the component tree.
 */
export const MobileMenuProvider: ParentComponent = (props) => {
  const [isOpen, setIsOpen] = createSignal(false);

  const open = () => {
    haptics.light();
    setIsOpen(true);
  };

  const close = () => {
    haptics.light();
    setIsOpen(false);
  };

  const toggle = () => {
    haptics.light();
    setIsOpen((prev) => !prev);
  };

  const value: MobileMenuContextValue = {
    isOpen,
    open,
    close,
    toggle,
  };

  return <MobileMenuContext.Provider value={value}>{props.children}</MobileMenuContext.Provider>;
};

// ============================================================================
// HOOK
// ============================================================================

/**
 * Hook to access mobile menu state and actions.
 * Must be used within a MobileMenuProvider.
 *
 * @throws Error if used outside of MobileMenuProvider
 */
export function useMobileMenu(): MobileMenuContextValue {
  const context = useContext(MobileMenuContext);

  if (!context) {
    const error = new Error('useMobileMenu must be used within a MobileMenuProvider');
    logger.features.error('Mobile menu context error:', error);
    throw error;
  }

  return context;
}

// ============================================================================
// COMPONENTS
// ============================================================================

/**
 * Hamburger menu button component.
 * Only renders on mobile viewports (width <= 768px).
 * Uses the mobile menu context to trigger open state.
 */
export const MobileMenuButton: Component<{ style?: JSX.CSSProperties }> = (props) => {
  const isMobile = useMobile();
  const menu = useMobileMenu();

  return (
    <Show when={isMobile()}>
      <button
        onClick={() => menu.open()}
        aria-label="Open navigation menu"
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          width: '48px',
          height: '48px',
          padding: '0',
          background: `linear-gradient(135deg, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0.05) 100%)`,
          'backdrop-filter': mobileTokens.glass.blur.medium,
          '-webkit-backdrop-filter': mobileTokens.glass.blur.medium,
          border: `1px solid ${mobileTokens.glass.border.light}`,
          'border-radius': mobileTokens.radii.xl,
          color: 'rgba(255, 255, 255, 0.9)',
          cursor: 'pointer',
          transition: `all ${mobileTokens.duration.normal} ${mobileTokens.easing.flow}`,
          '-webkit-tap-highlight-color': 'transparent',
          'touch-action': 'manipulation',
          'box-shadow': `
            inset 0 1px 1px rgba(255, 255, 255, 0.1),
            0 2px 8px rgba(0, 0, 0, 0.15)
          `,
          ...props.style,
        }}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
      </button>
    </Show>
  );
};

/**
 * Mobile navigation drawer component for Tempo.
 * Slides in from the right side when opened via MobileMenuButton.
 * Includes Tempo-specific navigation items and TACo apps section.
 */
export const TempoMobileDrawer: Component<TempoMobileDrawerProps> = (props) => {
  const menu = useMobileMenu();
  const navigate = useNavigate();
  const auth = useAuth();

  // Swipe gesture state
  let touchStartX = 0;
  let touchCurrentX = 0;
  let isDragging = false;
  const SWIPE_THRESHOLD = 100;
  const SWIPE_VELOCITY_THRESHOLD = 0.5;
  let touchStartTime = 0;

  const handleTouchStart = (e: TouchEvent) => {
    touchStartX = e.touches[0].clientX;
    touchCurrentX = touchStartX;
    touchStartTime = Date.now();
    isDragging = true;
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (!isDragging) return;
    touchCurrentX = e.touches[0].clientX;

    const dragDistance = touchCurrentX - touchStartX;

    if (dragDistance > 0) {
      const drawer = e.currentTarget as HTMLElement;
      drawer.style.transform = `translateX(${Math.min(dragDistance, 280)}px)`;
    }
  };

  const handleTouchEnd = (e: TouchEvent) => {
    if (!isDragging) return;
    isDragging = false;

    const drawer = e.currentTarget as HTMLElement;
    const dragDistance = touchCurrentX - touchStartX;
    const touchDuration = Date.now() - touchStartTime;
    const velocity = Math.abs(dragDistance) / touchDuration;

    if (
      dragDistance > SWIPE_THRESHOLD ||
      (dragDistance > 50 && velocity > SWIPE_VELOCITY_THRESHOLD)
    ) {
      menu.close();
    }

    drawer.style.transform = '';
  };

  const handleNavClick = (tabId: string) => {
    haptics.light();
    props.onNavigate(tabId);
    menu.close();
  };

  const handleProfileClick = () => {
    haptics.light();
    navigate({ to: '/tempo/settings/profile' });
    menu.close();
  };

  const handleSettingsClick = () => {
    haptics.light();
    navigate({ to: '/tempo/settings' });
    menu.close();
  };

  const handleTacoAppClick = (appId: string) => {
    haptics.selection();
    navigate({ to: `/${appId}` });
    menu.close();
  };

  const tempoFeatures = [
    { id: 'queue', label: 'Queue', icon: IconQueue },
    ...(props.braindumpEnabled ? [{ id: 'braindump', label: 'Braindump', icon: IconBrain }] : []),
    { id: 'sessions', label: 'Sessions', icon: IconSessions },
    { id: 'ledger', label: 'Ledger', icon: IconLedger },
  ];

  const mainNavItems = [{ id: 'insights', label: 'Your Tempo', icon: IconInsights }];

  return (
    <Show when={menu.isOpen()}>
      {/* Backdrop */}
      <div
        onClick={menu.close}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.5)',
          'backdrop-filter': 'blur(8px)',
          '-webkit-backdrop-filter': 'blur(8px)',
          'z-index': mobileTokens.zIndex.backdrop,
          animation: 'tempo-drawer-fade-in 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      />

      {/* Slide-out Panel from Right */}
      <aside
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: '280px',
          'max-width': '85vw',
          background: mobileTokens.glass.presets.header.background,
          'backdrop-filter': `${mobileTokens.glass.blur.heavy} saturate(180%)`,
          '-webkit-backdrop-filter': `${mobileTokens.glass.blur.heavy} saturate(180%)`,
          'border-left': `1px solid ${mobileTokens.glass.border.light}`,
          'box-shadow': '-4px 0 24px rgba(0, 0, 0, 0.3), inset 1px 0 0 rgba(255, 255, 255, 0.05)',
          display: 'flex',
          'flex-direction': 'column',
          'z-index': mobileTokens.zIndex.modal,
          animation: 'tempo-drawer-slide-in 0.3s cubic-bezier(0.32, 0.72, 0, 1)',
          'will-change': 'transform',
        }}
      >
        {/* Header with App Name and Close Button */}
        <div
          style={{
            padding: `calc(16px + env(safe-area-inset-top, 0px)) 20px 16px`,
            'border-bottom': `1px solid ${mobileTokens.glass.border.subtle}`,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'space-between',
            'min-height': '64px',
            position: 'relative',
          }}
        >
          {/* Gradient accent line */}
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: '20px',
              right: '20px',
              height: '1px',
              background: `linear-gradient(90deg, transparent 0%, #5E6AD240 50%, transparent 100%)`,
            }}
          />
          <div
            style={{
              'font-size': '18px',
              'font-family': "'Playfair Display', Georgia, serif",
              'font-weight': '700',
              color: 'rgba(255, 255, 255, 0.95)',
              'letter-spacing': '-0.02em',
            }}
          >
            Tempo
          </div>
          <button
            onClick={() => {
              haptics.light();
              menu.close();
            }}
            aria-label="Close menu"
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              width: mobileTokens.touchTargets.comfortable,
              height: mobileTokens.touchTargets.comfortable,
              'min-width': mobileTokens.touchTargets.minimum,
              'min-height': mobileTokens.touchTargets.minimum,
              padding: '0',
              background: `linear-gradient(135deg, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0.05) 100%)`,
              'backdrop-filter': mobileTokens.glass.blur.medium,
              '-webkit-backdrop-filter': mobileTokens.glass.blur.medium,
              border: `1px solid ${mobileTokens.glass.border.light}`,
              'border-radius': mobileTokens.radii.xl,
              color: 'rgba(255, 255, 255, 0.6)',
              cursor: 'pointer',
              transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
              '-webkit-tap-highlight-color': 'transparent',
              'box-shadow': `inset 0 1px 1px rgba(255, 255, 255, 0.1), 0 2px 8px rgba(0, 0, 0, 0.15)`,
            }}
          >
            <IconClose size={20} />
          </button>
        </div>

        {/* Tempo Features Section */}
        <div
          style={{
            padding: mobileTokens.spacing.md,
            'border-bottom': `1px solid ${mobileTokens.glass.border.subtle}`,
          }}
        >
          <div
            style={{
              'font-size': '11px',
              'text-transform': 'uppercase',
              'letter-spacing': '0.5px',
              color: 'rgba(255, 255, 255, 0.6)',
              'margin-bottom': '8px',
              'padding-left': '8px',
            }}
          >
            Features
          </div>
          <Grid columns={2} gap="sm">
            <For each={tempoFeatures}>
              {(feature) => {
                const isActive = () => props.activeTab === feature.id;
                return (
                  <button
                    onClick={() => handleNavClick(feature.id)}
                    aria-label={`Go to ${feature.label}`}
                    aria-current={isActive() ? 'page' : undefined}
                    style={{
                      display: 'flex',
                      'flex-direction': 'column',
                      'align-items': 'center',
                      gap: '6px',
                      padding: '12px 8px',
                      background: isActive()
                        ? 'linear-gradient(135deg, rgba(94, 106, 210, 0.2), rgba(94, 106, 210, 0.1))'
                        : 'rgba(255, 255, 255, 0.04)',
                      border: isActive()
                        ? `1px solid #5E6AD240`
                        : `1px solid ${mobileTokens.glass.border.subtle}`,
                      'border-radius': '10px',
                      color: isActive() ? '#5E6AD2' : 'rgba(255, 255, 255, 0.7)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <feature.icon size={22} />
                    <span
                      style={{
                        'font-size': '11px',
                        'font-family': "'Space Grotesk', system-ui, sans-serif",
                        'font-weight': isActive() ? '600' : '500',
                      }}
                    >
                      {feature.label}
                    </span>
                  </button>
                );
              }}
            </For>
          </Grid>
        </div>

        {/* Main Navigation */}
        <nav
          style={{
            flex: 1,
            padding: '16px 12px',
            display: 'flex',
            'flex-direction': 'column',
            gap: '8px',
            'overflow-y': 'auto',
          }}
          aria-label="Tempo navigation"
        >
          <For each={mainNavItems}>
            {(item) => {
              const isActive = () => props.activeTab === item.id;
              return (
                <button
                  onClick={() => handleNavClick(item.id)}
                  aria-label={item.label}
                  aria-current={isActive() ? 'page' : undefined}
                  style={{
                    width: '100%',
                    display: 'flex',
                    'align-items': 'center',
                    gap: '14px',
                    padding: '14px 18px',
                    'min-height': '52px',
                    background: isActive()
                      ? 'linear-gradient(135deg, rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0.06))'
                      : 'transparent',
                    border: 'none',
                    'border-radius': '12px',
                    color: isActive() ? '#5E6AD2' : 'rgba(255, 255, 255, 0.7)',
                    'font-size': '15px',
                    'font-family': "'Space Grotesk', system-ui, sans-serif",
                    'font-weight': isActive() ? '600' : '500',
                    'text-align': 'left',
                    cursor: 'pointer',
                    position: 'relative',
                  }}
                >
                  <Show when={isActive()}>
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: '4px',
                        height: '24px',
                        background: '#5E6AD2',
                        'border-radius': '0 3px 3px 0',
                        'box-shadow': '0 0 8px #5E6AD250',
                      }}
                    />
                  </Show>
                  <item.icon size={22} />
                  <span>{item.label}</span>
                </button>
              );
            }}
          </For>

          {/* Settings Link */}
          <button
            onClick={handleSettingsClick}
            aria-label="Go to Settings"
            style={{
              width: '100%',
              display: 'flex',
              'align-items': 'center',
              gap: '14px',
              padding: '14px 18px',
              'min-height': '52px',
              background: 'transparent',
              border: 'none',
              'border-radius': '12px',
              color: 'rgba(255, 255, 255, 0.7)',
              'font-size': '15px',
              'font-family': "'Space Grotesk', system-ui, sans-serif",
              'font-weight': '500',
              'text-align': 'left',
              cursor: 'pointer',
            }}
          >
            <IconSettings size={22} />
            <span>Settings</span>
          </button>
        </nav>

        {/* Divider */}
        <div
          style={{
            height: '1px',
            background: mobileTokens.glass.border.subtle,
            margin: '0 16px',
          }}
        />

        {/* Profile & Auth Status */}
        <div
          style={{
            padding: '12px',
            display: 'flex',
            gap: '8px',
          }}
        >
          {/* Profile Link */}
          <button
            onClick={handleProfileClick}
            aria-label="Go to Profile"
            style={{
              flex: 1,
              display: 'flex',
              'flex-direction': 'column',
              'align-items': 'center',
              gap: '4px',
              padding: '10px 4px',
              background: 'rgba(255, 255, 255, 0.04)',
              border: `1px solid ${mobileTokens.glass.border.subtle}`,
              'border-radius': '10px',
              color: 'rgba(255, 255, 255, 0.7)',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              position: 'relative',
            }}
          >
            {/* Auth status dot */}
            <div
              style={{
                position: 'absolute',
                top: '6px',
                right: '6px',
                width: '7px',
                height: '7px',
                'border-radius': '50%',
                background: auth.isAuthenticated() ? '#10B981' : '#EF4444',
                'box-shadow': auth.isAuthenticated()
                  ? '0 0 4px rgba(16, 185, 129, 0.5)'
                  : '0 0 4px rgba(239, 68, 68, 0.5)',
              }}
            />
            {/* Extras badge */}
            <Show when={auth.hasAppExtras('tempo')}>
              <div
                style={{
                  position: 'absolute',
                  top: '5px',
                  left: '5px',
                  width: '9px',
                  height: '9px',
                  'border-radius': '50%',
                  background: '#9333EA',
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                }}
              >
                <svg width="6" height="6" viewBox="0 0 24 24" fill="white" stroke="none">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
              </div>
            </Show>
            <IconUser size={20} />
            <span
              style={{
                'font-size': '10px',
                'font-family': mobileTokens.fonts.body,
                'font-weight': '500',
                'letter-spacing': '0.02em',
              }}
            >
              Profile
            </span>
          </button>
        </div>

        {/* TACo Apps Section */}
        <div
          style={{
            padding: '12px',
            'padding-bottom': 'calc(16px + env(safe-area-inset-bottom, 0px))',
            'border-top': `1px solid ${mobileTokens.glass.border.subtle}`,
          }}
        >
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
              'margin-bottom': '10px',
              'padding-left': '4px',
            }}
          >
            <IconGrid size={14} color="rgba(255, 255, 255, 0.4)" />
            <span
              style={{
                'font-size': '11px',
                'text-transform': 'uppercase',
                'letter-spacing': '0.5px',
                color: 'rgba(255, 255, 255, 0.4)',
              }}
            >
              TACo Apps
            </span>
          </div>
          <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '6px' }}>
            <For each={TACO_APPS}>
              {(app) => {
                const isCurrentApp = () => window.location.pathname.startsWith(`/${app.id}`);
                return (
                  <button
                    onClick={() => handleTacoAppClick(app.id)}
                    aria-label={`Go to ${app.name}`}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '6px',
                      padding: '8px 12px',
                      background: isCurrentApp()
                        ? `linear-gradient(135deg, ${app.color}20, ${app.color}10)`
                        : 'rgba(255, 255, 255, 0.04)',
                      border: isCurrentApp()
                        ? `1px solid ${app.color}40`
                        : `1px solid ${mobileTokens.glass.border.subtle}`,
                      'border-radius': '8px',
                      color: isCurrentApp() ? app.color : 'rgba(255, 255, 255, 0.6)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div
                      style={{
                        width: '8px',
                        height: '8px',
                        'border-radius': '50%',
                        background: app.color,
                        'box-shadow': isCurrentApp() ? `0 0 6px ${app.color}` : 'none',
                      }}
                    />
                    <span
                      style={{
                        'font-size': '12px',
                        'font-family': mobileTokens.fonts.body,
                        'font-weight': isCurrentApp() ? '600' : '500',
                      }}
                    >
                      {app.name}
                    </span>
                  </button>
                );
              }}
            </For>
          </div>
        </div>
      </aside>

      {/* CSS Animations */}
      <style>{`
        @keyframes tempo-drawer-fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes tempo-drawer-slide-in {
          from { 
            transform: translateX(100%);
            opacity: 0.8;
          }
          to { 
            transform: translateX(0);
            opacity: 1;
          }
        }
      `}</style>
    </Show>
  );
};

// Export icons for reuse
export { IconQueue, IconBrain, IconSessions, IconLedger, IconInsights };
