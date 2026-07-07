/**
 * TempoBottomNav - Glassomorphic bottom navigation for Tempo mobile
 *
 * Features:
 * - Frosted glass effect with backdrop blur
 * - Safe area handling for home indicator
 * - Sessions-first layout (center icon is always Sessions)
 * - Animated active states with glow effects
 * - Badge support for notifications
 * - Feature flag support for Braindump
 *
 * Layout: [Queue] [Braindump?] [Sessions] [Ledger] [Your Tempo]
 *          (4 or 5 items, Sessions always centered)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show } from 'solid-js';
import { mobileTokens } from '@shared/ui';
import { useMobile } from '../../tenure/lib/use-mobile';
import { haptics } from '../../../lib/haptics';

// ============================================================================
// TYPES
// ============================================================================

export type TempoTabId = 'queue' | 'braindump' | 'sessions' | 'ledger' | 'insights';

export interface TempoNavItem {
  /** Unique identifier */
  id: TempoTabId;
  /** Display label */
  label: string;
  /** Icon component */
  icon: Component<{ size?: number; color?: string; weight?: string }>;
  /** Accessible label */
  ariaLabel?: string;
  /** Badge count */
  badge?: number;
  /** Whether this is the center/primary action */
  isCenter?: boolean;
}

export interface TempoBottomNavProps {
  /** Currently active tab ID */
  activeTab: TempoTabId;
  /** Selection callback */
  onTabChange: (tabId: TempoTabId) => void;
  /** Whether braindump feature is enabled */
  braindumpEnabled?: boolean;
  /** Badge counts by tab */
  badges?: {
    queue?: number;
    sessions?: number;
    ledger?: number;
  };
}

// ============================================================================
// ICONS
// ============================================================================

const IconQueue: Component<{ size?: number; color?: string; weight?: string }> = (props) => (
  <svg
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill={props.weight === 'fill' ? props.color || 'currentColor' : 'none'}
    stroke={props.weight === 'fill' ? 'none' : props.color || 'currentColor'}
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

const IconBrain: Component<{ size?: number; color?: string; weight?: string }> = (props) => (
  <svg
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill={props.weight === 'fill' ? props.color || 'currentColor' : 'none'}
    stroke={props.weight === 'fill' ? 'none' : props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 1.98-3A2.5 2.5 0 0 1 9.5 2Z" />
    <path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-1.98-3A2.5 2.5 0 0 0 14.5 2Z" />
  </svg>
);

const IconSessions: Component<{ size?: number; color?: string; weight?: string }> = (props) => (
  <svg
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill={props.weight === 'fill' ? props.color || 'currentColor' : 'none'}
    stroke={props.weight === 'fill' ? 'none' : props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

const IconLedger: Component<{ size?: number; color?: string; weight?: string }> = (props) => (
  <svg
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill={props.weight === 'fill' ? props.color || 'currentColor' : 'none'}
    stroke={props.weight === 'fill' ? 'none' : props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
  </svg>
);

const IconInsights: Component<{ size?: number; color?: string; weight?: string }> = (props) => (
  <svg
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill={props.weight === 'fill' ? props.color || 'currentColor' : 'none'}
    stroke={props.weight === 'fill' ? 'none' : props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
);

// ============================================================================
// THEME
// ============================================================================

const TEMPO_PRIMARY = '#5E6AD2';

// ============================================================================
// COMPONENT
// ============================================================================

/**
 * Bottom navigation bar for Tempo mobile.
 * Sessions is always the center icon.
 * Supports 4 or 5 items based on braindump feature flag.
 */
export const TempoBottomNav: Component<TempoBottomNavProps> = (props) => {
  const isMobile = useMobile();

  // Build nav items - Sessions always in center
  const getNavItems = (): TempoNavItem[] => {
    const items: TempoNavItem[] = [
      { id: 'queue', label: 'Queue', icon: IconQueue },
      { id: 'sessions', label: 'Sessions', icon: IconSessions, isCenter: true },
      { id: 'ledger', label: 'Ledger', icon: IconLedger },
      { id: 'insights', label: 'Tempo', icon: IconInsights },
    ];

    // Insert Braindump in second position if enabled
    if (props.braindumpEnabled) {
      items.splice(1, 0, { id: 'braindump', label: 'Braindump', icon: IconBrain });
    }

    return items;
  };

  const getBadgeForItem = (item: TempoNavItem): number | undefined => {
    if (item.id === 'queue') return props.badges?.queue;
    if (item.id === 'sessions') return props.badges?.sessions;
    if (item.id === 'ledger') return props.badges?.ledger;
    return undefined;
  };

  return (
    <Show when={isMobile()}>
      {/* Fixed bottom nav */}
      <nav
        role="navigation"
        aria-label="Main navigation"
        style={{
          position: 'fixed',
          bottom: '0',
          left: '0',
          right: '0',
          'z-index': mobileTokens.zIndex.sticky,
          // Glassomorphic styling
          background: mobileTokens.glass.presets.header.background,
          'backdrop-filter': mobileTokens.glass.presets.header.backdropFilter,
          '-webkit-backdrop-filter': mobileTokens.glass.presets.header.backdropFilter,
          // Border and shadow
          'border-top': `1px solid ${mobileTokens.glass.border.subtle}`,
          'box-shadow': '0 -4px 20px rgba(0, 0, 0, 0.15), 0 -1px 0 rgba(255, 255, 255, 0.03)',
          // Safe area padding
          'padding-bottom': 'env(safe-area-inset-bottom, 0px)',
          // Ensure full coverage including safe areas
          'padding-left': 'env(safe-area-inset-left, 0px)',
          'padding-right': 'env(safe-area-inset-right, 0px)',
        }}
      >
        {/* Subtle gradient accent at top - Hidden on mobile to avoid visual clutter */}
        <Show when={!isMobile()}>
          <div
            style={{
              position: 'absolute',
              top: '0',
              left: '0',
              right: '0',
              height: '1px',
              background: `linear-gradient(90deg, transparent 10%, ${TEMPO_PRIMARY}30 50%, transparent 90%)`,
            }}
          />
        </Show>

        <div
          style={{
            display: 'flex',
            'align-items': 'stretch',
            'justify-content': 'space-around',
            height: '68px',
            'max-width': '500px',
            margin: '0 auto',
            padding: '0 4px',
          }}
        >
          <For each={getNavItems()}>
            {(item) => {
              const isActive = () => props.activeTab === item.id;
              const badge = () => getBadgeForItem(item);

              return (
                <button
                  onClick={() => {
                    haptics.selection();
                    props.onTabChange(item.id);
                  }}
                  aria-label={item.ariaLabel || item.label}
                  aria-current={isActive() ? 'page' : undefined}
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    'align-items': 'center',
                    'justify-content': 'center',
                    gap: '6px',
                    flex: '1',
                    'min-width': '56px',
                    'max-width': item.isCenter ? '90px' : '80px',
                    padding: item.isCenter ? '8px 4px 6px' : '10px 4px 8px',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    position: 'relative',
                    transition: `all ${mobileTokens.duration.normal} ${mobileTokens.easing.flow}`,
                    '-webkit-tap-highlight-color': 'transparent',
                    'touch-action': 'manipulation',
                  }}
                >
                  {/* Active glow indicator */}
                  <Show when={isActive()}>
                    <div
                      style={{
                        position: 'absolute',
                        top: item.isCenter ? '4px' : '8px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: item.isCenter ? '52px' : '40px',
                        height: item.isCenter ? '36px' : '28px',
                        'border-radius': '18px',
                        background: `radial-gradient(ellipse at center, ${TEMPO_PRIMARY}30 0%, ${TEMPO_PRIMARY}10 50%, transparent 70%)`,
                        'box-shadow': `0 0 20px ${TEMPO_PRIMARY}40, 0 0 40px ${TEMPO_PRIMARY}20`,
                        filter: 'blur(1px)',
                      }}
                    />
                  </Show>

                  {/* Icon container */}
                  <div
                    style={{
                      position: 'relative',
                      'z-index': 1,
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      transition: `transform ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
                      transform: isActive() ? 'scale(1.1)' : 'scale(1)',
                    }}
                  >
                    <item.icon
                      size={item.isCenter ? 26 : 24}
                      color={isActive() ? TEMPO_PRIMARY : 'rgba(255, 255, 255, 0.45)'}
                      weight={isActive() ? 'fill' : 'regular'}
                    />

                    {/* Badge */}
                    <Show when={badge() && badge()! > 0}>
                      <div
                        style={{
                          position: 'absolute',
                          top: '-4px',
                          right: item.isCenter ? '-10px' : '-8px',
                          'min-width': '16px',
                          height: '16px',
                          padding: '0 4px',
                          background: '#EF4444',
                          'border-radius': '8px',
                          'font-size': '10px',
                          'font-weight': '700',
                          'font-family': mobileTokens.fonts.body,
                          color: 'white',
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'center',
                          'box-shadow': '0 2px 4px rgba(239, 68, 68, 0.4)',
                        }}
                      >
                        {badge()! > 99 ? '99+' : badge()}
                      </div>
                    </Show>
                  </div>

                  {/* Label */}
                  <span
                    style={{
                      position: 'relative',
                      'z-index': 1,
                      'font-size': item.isCenter ? '11px' : '10px',
                      'font-family': mobileTokens.fonts.body,
                      'font-weight': isActive() ? '600' : '500',
                      color: isActive() ? TEMPO_PRIMARY : 'rgba(255, 255, 255, 0.45)',
                      'letter-spacing': '0.02em',
                      transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
                    }}
                  >
                    {item.label}
                  </span>
                </button>
              );
            }}
          </For>
        </div>
      </nav>

      {/* Spacer to prevent content overlap */}
      <div
        aria-hidden="true"
        style={{
          height: `calc(68px + env(safe-area-inset-bottom, 0px))`,
          'flex-shrink': '0',
        }}
      />
    </Show>
  );
};

/** Total bottom nav height including safe area - use for content padding-bottom */
export const TEMPO_BOTTOM_NAV_HEIGHT = `calc(68px + env(safe-area-inset-bottom, 0px))`;

export default TempoBottomNav;
