/**
 * ProspectSidebar - Left navigation sidebar for Prospect tool
 * Collapsible to icon-only mode with tooltips
 * Includes sub-navigation for Insights (flow, analytics, trends)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createEffect, Show, For } from 'solid-js';
import { Link, useLocation } from '@tanstack/solid-router';
import { liquidTenure, pipelineAnimations } from '../theme/liquid-tenure';
import { Tooltip } from '../ui';
import { useMobile } from '../../lib/use-mobile';
import { MobileDrawer, MobileDrawerNavItem } from '../../lib/mobile-menu-context';
import { calmTokens } from '@/theme/calm-tokens';

export type ProspectSection = 'dashboard' | 'pipeline' | 'insights' | 'settings';
export type InsightsSubSection = 'flow' | 'analytics' | 'trends';

interface ProspectSidebarProps {
  activeSection: ProspectSection;
  onSectionChange: (section: ProspectSection, subSection?: InsightsSubSection) => void;
  currentTheme: () => Partial<typeof liquidTenure> & typeof liquidTenure;
}

// Main navigation items
const MAIN_NAV_ITEMS: MobileDrawerNavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: (props) => (
      <svg
        width={props.size || 20}
        height={props.size || 20}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        {/* Speedometer/Dashboard icon */}
        <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ),
    ariaLabel: 'Dashboard - Stats and recent activity',
  },
  {
    id: 'pipeline',
    label: 'Pipeline',
    icon: (props) => (
      <svg
        width={props.size || 20}
        height={props.size || 20}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        {/* Kanban columns icon */}
        <rect x="3" y="3" width="5" height="18" rx="1" />
        <rect x="10" y="3" width="5" height="12" rx="1" />
        <rect x="17" y="3" width="5" height="15" rx="1" />
      </svg>
    ),
    ariaLabel: 'Pipeline - Kanban board and list view',
  },
  {
    id: 'insights',
    label: 'Insights',
    icon: (props) => (
      <svg
        width={props.size || 20}
        height={props.size || 20}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        {/* Chart/Insights icon */}
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
    ariaLabel: 'Insights - Analytics and trends',
  },
];

// Insights sub-navigation items
interface SubNavItem {
  id: InsightsSubSection;
  label: string;
  icon: Component<{ size?: number }>;
  ariaLabel: string;
}

const IconFlow: Component<{ size?: number }> = (props) => (
  <svg
    width={props.size || 18}
    height={props.size || 18}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    {/* Sankey/Flow diagram icon */}
    <path d="M4 6h4v4H4z" />
    <path d="M14 4h4v4h-4z" />
    <path d="M14 14h4v4h-4z" />
    <path d="M4 16h4v4H4z" />
    <path d="M8 8l6-2" />
    <path d="M8 18l6 2" />
  </svg>
);

const IconAnalytics: Component<{ size?: number }> = (props) => (
  <svg
    width={props.size || 18}
    height={props.size || 18}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    {/* Analytics/funnel icon */}
    <path d="M3 3v18h18" />
    <path d="M18 9l-5 5-4-4-6 6" />
    <circle cx="18" cy="9" r="2" fill="currentColor" />
  </svg>
);

const IconTrends: Component<{ size?: number }> = (props) => (
  <svg
    width={props.size || 18}
    height={props.size || 18}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    {/* Clock/trends icon */}
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

const INSIGHTS_SUB_ITEMS: SubNavItem[] = [
  {
    id: 'flow',
    label: 'Flow',
    icon: IconFlow,
    ariaLabel: 'Pipeline flow visualization',
  },
  {
    id: 'analytics',
    label: 'Analytics',
    icon: IconAnalytics,
    ariaLabel: 'Conversion analytics',
  },
  {
    id: 'trends',
    label: 'Trends',
    icon: IconTrends,
    ariaLabel: 'Activity trends and BLS market intelligence',
  },
];

// Sidebar toggle icons
const IconSidebarOpen: Component<{ size?: number; color?: string }> = (props) => (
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
    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
    <line x1="9" y1="3" x2="9" y2="21" />
  </svg>
);

const IconSidebarClose: Component<{ size?: number; color?: string }> = (props) => (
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
    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
    <line x1="9" y1="3" x2="9" y2="21" />
    <polyline points="14 9 17 12 14 15" />
  </svg>
);

const STORAGE_KEY = 'prospect_sidebar_collapsed';

function loadCollapsedState(): boolean {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    // Default to collapsed (true) if no preference stored
    return stored === null ? true : stored === 'true';
  } catch {
    return true; // Default to collapsed for more visual real-estate
  }
}

function saveCollapsedState(collapsed: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, collapsed.toString());
  } catch {
    // Silent fail
  }
}

export const ProspectSidebar: Component<ProspectSidebarProps> = (props) => {
  const theme = () => props.currentTheme();
  const isMobile = useMobile();
  const location = useLocation();
  const [isCollapsed, setIsCollapsed] = createSignal(loadCollapsedState());

  // Persist collapse state
  createEffect(() => {
    saveCollapsedState(isCollapsed());
  });

  const toggleCollapse = () => {
    setIsCollapsed(!isCollapsed());
  };

  const sidebarWidth = () => (isCollapsed() ? '60px' : '240px');

  // Determine active insights sub-section from URL
  const activeInsightsSubSection = (): InsightsSubSection | null => {
    const path = location.pathname;
    const match = path.match(/\/tenure\/prospect\/insights\/([^/]+)/);
    if (match) {
      const sub = match[1] as InsightsSubSection;
      if (['flow', 'analytics', 'trends'].includes(sub)) {
        return sub;
      }
    }
    return null;
  };

  // Check if insights section is active
  const isInsightsActive = () => props.activeSection === 'insights';

  return (
    <>
      {/* Mobile: Slide-out menu overlay */}
      <Show when={isMobile()}>
        <MobileDrawer
          appName="Prospect"
          navItems={MAIN_NAV_ITEMS}
          currentSection={props.activeSection}
          onNavigate={(section) => props.onSectionChange(section as ProspectSection)}
          basePath="/tenure/prospect"
          theme={theme}
          currentTenureApp="prospect"
        />
      </Show>

      {/* Desktop/Tablet: Collapsible sidebar */}
      <Show when={!isMobile()}>
        <aside
          style={{
            width: sidebarWidth(),
            height: '100vh',
            background: `linear-gradient(180deg, ${calmTokens.colors.surfaceElevated}, ${calmTokens.colors.surface})`,
            'border-right': `1px solid ${theme().colors.border}`,
            display: 'flex',
            'flex-direction': 'column',
            'flex-shrink': 0,
            transition: `width ${pipelineAnimations.normal} cubic-bezier(0.4, 0, 0.2, 1)`,
            'z-index': 100,
            position: 'relative',
          }}
        >
          {/* Logo / Header */}
          <div
            style={{
              padding: isCollapsed() ? '16px 12px' : '16px 20px',
              'border-bottom': `1px solid ${theme().colors.border}`,
              display: 'flex',
              'align-items': 'center',
              'justify-content': isCollapsed() ? 'center' : 'space-between',
              'min-height': '64px',
              transition: `padding ${pipelineAnimations.normal}`,
            }}
          >
            <Show when={!isCollapsed()}>
              <div
                style={{
                  'font-size': '18px',
                  'font-family': "'Playfair Display', Georgia, serif",
                  'font-weight': '700',
                  color: theme().colors.text,
                  'letter-spacing': '-0.02em',
                }}
              >
                Prospect
              </div>
            </Show>

            {/* Toggle Button */}
            <Tooltip
              content={isCollapsed() ? 'Expand sidebar' : 'Collapse sidebar'}
              position="right"
              delay={200}
            >
              <button
                onClick={toggleCollapse}
                aria-label={isCollapsed() ? 'Expand sidebar' : 'Collapse sidebar'}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  width: '36px',
                  height: '36px',
                  padding: '8px',
                  background: 'transparent',
                  border: `1px solid ${theme().colors.border}`,
                  'border-radius': '8px',
                  color: theme().colors.textMuted,
                  cursor: 'pointer',
                  transition: `all ${pipelineAnimations.fast}`,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = calmTokens.colors.surfaceElevated;
                  e.currentTarget.style.borderColor = theme().colors.primary;
                  e.currentTarget.style.color = theme().colors.primary;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.borderColor = theme().colors.border;
                  e.currentTarget.style.color = theme().colors.textMuted;
                }}
              >
                <Show when={isCollapsed()} fallback={<IconSidebarOpen size={18} />}>
                  <IconSidebarClose size={18} />
                </Show>
              </button>
            </Tooltip>
          </div>

          {/* Navigation Items */}
          <nav
            style={{
              flex: 1,
              padding: '12px 8px',
              display: 'flex',
              'flex-direction': 'column',
              gap: '4px',
              'overflow-y': 'auto',
            }}
            aria-label="Prospect navigation"
          >
            <For each={MAIN_NAV_ITEMS}>
              {(item) => {
                const isActive = () => props.activeSection === item.id;
                const isInsightsItem = () => item.id === 'insights';

                const navButton = (
                  <Link to={`/tenure/prospect/${item.id}`}
                    aria-label={item.ariaLabel}
                    aria-current={isActive() ? 'page' : undefined}
                    style={{
                      width: '100%',
                      display: 'flex',
                      'align-items': 'center',
                      gap: '12px',
                      padding: isCollapsed() ? '12px' : '12px 16px',
                      background: isActive()
                        ? `linear-gradient(135deg, ${calmTokens.colors.border}, ${calmTokens.colors.surface})`
                        : 'transparent',
                      border: 'none',
                      'border-radius': '10px',
                      color: isActive() ? theme().colors.primary : theme().colors.textMuted,
                      'font-size': '14px',
                      'font-family': "'Space Grotesk', system-ui, sans-serif",
                      'font-weight': isActive() ? '600' : '500',
                      'text-align': 'left',
                      'text-decoration': 'none',
                      position: 'relative',
                      overflow: 'visible',
                      transition: `background ${pipelineAnimations.fast}, color ${pipelineAnimations.fast}, padding ${pipelineAnimations.fast}`,
                      'justify-content': isCollapsed() ? 'center' : 'flex-start',
                    }}
                    onMouseEnter={(e) => {
                      if (!isActive()) {
                        e.currentTarget.style.background = calmTokens.colors.surfaceElevated;
                        e.currentTarget.style.color = theme().colors.text;
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isActive()) {
                        e.currentTarget.style.background = 'transparent';
                        e.currentTarget.style.color = theme().colors.textMuted;
                      }
                    }}
                  >
                    {/* Active indicator */}
                    <Show when={isActive()}>
                      <div
                        style={{
                          position: 'absolute',
                          left: 0,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          width: '3px',
                          height: '20px',
                          background: theme().colors.primary,
                          'border-radius': '0 2px 2px 0',
                          'box-shadow': `0 0 8px ${theme().colors.primary}50`,
                        }}
                      />
                    </Show>

                    <item.icon size={20} />

                    <Show when={!isCollapsed()}>
                      <span style={{ flex: 1 }}>{item.label}</span>
                    </Show>
                  </Link>
                );

                return (
                  <>
                    {/* Main nav item with tooltip */}
                    <Tooltip
                      content={item.label}
                      position="right"
                      delay={200}
                      disabled={!isCollapsed()}
                    >
                      {navButton}
                    </Tooltip>

                    {/* Sub-navigation for Insights - only show when Insights is active and sidebar is expanded */}
                    <Show when={isInsightsItem() && isInsightsActive() && !isCollapsed()}>
                      <div
                        style={{
                          'margin-left': '36px',
                          'margin-top': '4px',
                          'margin-bottom': '8px',
                          display: 'flex',
                          'flex-direction': 'column',
                          gap: '2px',
                        }}
                      >
                        <For each={INSIGHTS_SUB_ITEMS}>
                          {(subItem) => {
                            const isSubActive = () => activeInsightsSubSection() === subItem.id;

                            return (
                              <Link to={`/tenure/prospect/insights/${subItem.id}`}
                                aria-label={subItem.ariaLabel}
                                aria-current={isSubActive() ? 'page' : undefined}
                                onClick={() => props.onSectionChange('insights', subItem.id)}
                                style={{
                                  width: '100%',
                                  display: 'flex',
                                  'align-items': 'center',
                                  gap: '10px',
                                  padding: '8px 12px',
                                  background: isSubActive()
                                    ? `linear-gradient(135deg, ${theme().colors.primary}15, transparent)`
                                    : 'transparent',
                                  border: 'none',
                                  'border-radius': '8px',
                                  color: isSubActive()
                                    ? theme().colors.primary
                                    : theme().colors.textMuted,
                                  'font-size': '13px',
                                  'font-family': "'Space Grotesk', system-ui, sans-serif",
                                  'font-weight': isSubActive() ? '600' : '400',
                                  'text-align': 'left',
                                  'text-decoration': 'none',
                                  position: 'relative',
                                  transition: `all ${pipelineAnimations.fast}`,
                                }}
                                onMouseEnter={(e) => {
                                  if (!isSubActive()) {
                                    e.currentTarget.style.background =
                                      calmTokens.colors.surfaceElevated;
                                    e.currentTarget.style.color = theme().colors.text;
                                  }
                                }}
                                onMouseLeave={(e) => {
                                  if (!isSubActive()) {
                                    e.currentTarget.style.background = 'transparent';
                                    e.currentTarget.style.color = theme().colors.textMuted;
                                  }
                                }}
                              >
                                {/* Sub-active indicator */}
                                <Show when={isSubActive()}>
                                  <div
                                    style={{
                                      position: 'absolute',
                                      left: 0,
                                      top: '50%',
                                      transform: 'translateY(-50%)',
                                      width: '2px',
                                      height: '16px',
                                      background: theme().colors.primary,
                                      'border-radius': '0 2px 2px 0',
                                      opacity: 0.6,
                                    }}
                                  />
                                </Show>

                                <subItem.icon size={16} />
                                <span>{subItem.label}</span>
                              </Link>
                            );
                          }}
                        </For>
                      </div>
                    </Show>
                  </>
                );
              }}
            </For>
          </nav>
        </aside>
      </Show>
    </>
  );
};

export default ProspectSidebar;
