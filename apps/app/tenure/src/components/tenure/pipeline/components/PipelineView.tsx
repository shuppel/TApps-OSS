/**
 * PipelineView - Main container for Prospect with sidebar navigation
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, createMemo, createEffect, on } from 'solid-js';
import { Portal } from 'solid-js/web';
import { useLocation, useNavigate } from '@tanstack/solid-router';
import { pipelineStore, usePipelineStorePersistence } from '../store';
import { liquidTenure, pipelineKeyframes } from '../theme/liquid-tenure';
import { ProspectSidebar, type ProspectSection } from './ProspectSidebar';
import { useMobile } from '../../lib/use-mobile';
import { MobileLayout } from '../../lib/MobileLayout';
import { SidebarAppShell } from '../../lib/SidebarAppShell';
import { DashboardView } from './DashboardView';
import { PipelineDashboard } from './PipelineDashboard';
import { InsightsView } from './InsightsView';
import { SyncSettings } from './SyncSettings';
import { AddJobModal } from './AddJobModal';
import { ImportCSVModal } from './ImportCSVModal';
import { JobDetailSidebar } from './JobDetailSidebar';
import { JobApplication } from '../../../../schemas/tenure';
import { exportAndDownload } from '../utils/csv-export';
import { PROSPECT_NAV_ITEMS } from './prospect-navigation';
import { haptics } from '@shared/ui'

interface PipelineViewProps {
  currentTheme?: () => Partial<typeof liquidTenure>;
  /** Callback to open profile sidebar (from TenureApp) */
  onOpenProfile?: () => void;
  /** Callback to open settings sidebar (from TenureApp) */
  onOpenSettings?: () => void;
}

export const PipelineView: Component<PipelineViewProps> = (props) => {
  // Start persistence effects only while Pipeline is mounted
  usePipelineStorePersistence();

  const location = useLocation();
  const navigate = useNavigate();
  const isMobile = useMobile();

  // Determine active section from URL path
  const activeSection = createMemo((): ProspectSection => {
    const path = location.pathname;

    // Extract section from path like /tenure/prospect/dashboard
    const match = path.match(/\/tenure\/prospect\/([^/]+)/);
    if (match) {
      const section = match[1] as ProspectSection;
      // Validate it's a known section
      if (['dashboard', 'pipeline', 'insights', 'settings'].includes(section)) {
        return section;
      }
    }

    // Default to user's configured default or 'pipeline'
    const defaultSection = pipelineStore.state.settings.defaultProspectSection || 'pipeline';
    return defaultSection;
  });

  // Job detail state
  const [selectedJob, setSelectedJob] = createSignal<JobApplication | null>(null);

  // Modal state
  const [isAddJobModalOpen, setIsAddJobModalOpen] = createSignal(false);
  const [isImportModalOpen, setIsImportModalOpen] = createSignal(false);

  // Mobile ellipsis menu state
  const [isMobileMenuOpen, setIsMobileMenuOpen] = createSignal(false);

  // Mobile ellipsis menu position state
  const [menuPosition, setMenuPosition] = createSignal({ top: 0, right: 0 });

  // Undo toast notification state
  const [showUndoToast, setShowUndoToast] = createSignal(false);
  const [undoDescription, setUndoDescription] = createSignal('');

  // Track action history changes for toast notifications
  createEffect(() => {
    const canUndo = pipelineStore.state.canUndo;
    const lastAction = pipelineStore.getLastActionDescription?.();

    if (canUndo && lastAction) {
      setUndoDescription(lastAction);
      setShowUndoToast(true);

      // Auto-hide after 5 seconds
      const timer = setTimeout(() => {
        setShowUndoToast(false);
      }, 5000);

      return () => clearTimeout(timer);
    } else {
      setShowUndoToast(false);
    }
  });

  // Keyboard shortcut handler for undo (Ctrl+Z)
  createEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check for Ctrl+Z (or Cmd+Z on Mac)
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        if (pipelineStore.state.canUndo) {
          const success = pipelineStore.undo();
          if (success) {
            setShowUndoToast(false); // Hide toast since we just undid
          }
        }
      }

      // Ctrl+Shift+Z or Ctrl+Y for redo
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.shiftKey && e.key === 'z'))) {
        e.preventDefault();
        if (pipelineStore.state.canRedo) {
          pipelineStore.redo();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  });

  // Redirect to default section if on base /tenure/prospect path.
  // Uses `on()` to explicitly track only the pathname and avoid
  // re-triggering when unrelated store settings change.
  createEffect(
    on(
      () => location.pathname,
      (path) => {
        if (path === '/tenure/prospect' || path === '/tenure/prospect/') {
          const defaultSection = pipelineStore.state.settings.defaultProspectSection || 'pipeline';
          navigate({ to: `/tenure/prospect/${defaultSection}`, ...{ replace: true } });
        }
      }
    )
  );

  // Export CSV handler
  const handleExportCSV = () => {
    exportAndDownload(pipelineStore.state.applications);
  };

  // Update menu position based on button location
  const updateMenuPosition = () => {
    if (menuButtonRef) {
      const rect = menuButtonRef.getBoundingClientRect();
      setMenuPosition({
        top: rect.bottom + 8,
        right: window.innerWidth - rect.right,
      });
    }
  };

  // Click outside handler for mobile menu
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let menuContainerRef: any;
  let menuButtonRef: HTMLButtonElement | undefined;

  // Close menu when clicking outside and update position
  createEffect(() => {
    if (!isMobileMenuOpen()) return;

    // Update position initially
    updateMenuPosition();

    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuContainerRef &&
        !menuContainerRef.contains(target) &&
        menuButtonRef &&
        !menuButtonRef.contains(target)
      ) {
        setIsMobileMenuOpen(false);
      }
    };

    const handleResize = () => {
      updateMenuPosition();
    };

    document.addEventListener('mousedown', handler);
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleResize, true);

    return () => {
      document.removeEventListener('mousedown', handler);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleResize, true);
    };
  });

  // Inject keyframes on mount
  if (typeof document !== 'undefined') {
    const styleId = 'pipeline-keyframes';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = pipelineKeyframes;
      document.head.appendChild(style);
    }
  }

  // Merge provided theme with liquidTenure defaults (memoized to prevent
  // creating new objects on every access, which was causing excessive
  // reactive re-computation downstream)
  const theme = createMemo(() => {
    const provided = props.currentTheme?.() || {};
    return {
      ...liquidTenure,
      ...provided,
      colors: { ...liquidTenure.colors, ...(provided.colors || {}) },
      fonts: provided.fonts || liquidTenure.fonts,
      spacing: provided.spacing || liquidTenure.spacing,
      radii: { ...liquidTenure.radii, ...(provided.radii || {}) },
    } as typeof liquidTenure;
  });

  return (
    <SidebarAppShell
      sidebar={
        <ProspectSidebar
          activeSection={activeSection()}
          onSectionChange={(section, subSection) => {
            if (subSection) {
              navigate({ to: `/tenure/prospect/${section}/${subSection}` });
            } else {
              navigate({ to: `/tenure/prospect/${section}` });
            }
          }}
          currentTheme={theme}
        />
      }
      background={theme().colors.background}
      color={theme().colors.text}
      fontFamily={theme().fonts.body}
    >
      <MobileLayout
        title="Prospect"
        theme={theme}
        drawerProps={{
          appName: 'Prospect',
          navItems: PROSPECT_NAV_ITEMS,
          currentSection: activeSection(),
          onNavigate: (section: string) => navigate({ to: `/tenure/prospect/${section}` }),
          basePath: '/tenure/prospect',
          currentTenureApp: 'prospect',
          onProfileClick: props.onOpenProfile,
          onSettingsClick: props.onOpenSettings,
        }}
        maxWidth="none"
        minHeight="100vh"
        edgeToEdge
        desktopPadding={false}
      >
        <div
          style={{
            display: 'flex',
            'min-height': '100vh',
            background: theme().colors.background,
            color: theme().colors.text,
            'font-family': theme().fonts.body,
          }}
        >
          {/* Main Content Area */}
          <div
            style={{
              flex: 1,
              'min-width': 0, // Prevent flex overflow
              overflow: 'auto',
              background: theme().colors.background,
              padding: isMobile() ? '0' : '24px 32px',
            }}
          >
            {/* Dashboard Section */}
            <Show when={activeSection() === 'dashboard'}>
              <DashboardView
                currentTheme={theme}
                onSelectJob={setSelectedJob}
                onAddJob={() => setIsAddJobModalOpen(true)}
                onImportCSV={() => setIsImportModalOpen(true)}
                onNavigateToPipeline={() => navigate({ to: '/tenure/prospect/pipeline' })}
                onNavigateToPrepare={() => navigate({ to: '/tenure/prepare' })}
              />
            </Show>

            {/* Pipeline Section */}
            <Show when={activeSection() === 'pipeline'}>
              <div>
                {/* Pipeline Header */}
                <div
                  style={{
                    position: 'relative',
                    display: 'flex',
                    'flex-direction': isMobile() ? 'column' : 'row',
                    'align-items': isMobile() ? 'stretch' : 'center',
                    'justify-content': 'space-between',
                    padding: isMobile() ? '16px' : '24px 32px',
                    gap: isMobile() ? '16px' : '0',
                    'border-bottom': `1px solid ${theme().colors.border}`,
                    background: `linear-gradient(135deg, ${theme().colors.surface} 0%, ${theme().colors.primary}08 100%)`,
                    overflow: 'hidden',
                  }}
                >
                  {/* Subtle animated gradient backdrop */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      background: `radial-gradient(ellipse at top right, ${theme().colors.primary}10 0%, transparent 50%)`,
                      opacity: 0.6,
                      'pointer-events': 'none',
                    }}
                  />

                  <div style={{ position: 'relative', 'z-index': 1, flex: 1 }}>
                    {/* Title with accent glow - show on both mobile and desktop */}
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'space-between',
                        gap: '12px',
                        'margin-bottom': '12px',
                      }}
                    >
                      <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
                        <h1
                          style={{
                            margin: 0,
                            'font-size': isMobile() ? '20px' : '32px',
                            'font-family': theme().fonts.heading,
                            'font-weight': '700',
                            color: theme().colors.text,
                            'text-shadow': `0 0 40px ${theme().colors.primary}40, 0 0 20px ${theme().colors.primary}20`,
                            'letter-spacing': '-0.02em',
                          }}
                        >
                          JOB PIPELINE
                        </h1>
                        {/* Application Count - Mobile only, next to title */}
                        <Show when={isMobile() && pipelineStore.state.applications.length > 0}>
                          <span
                            style={{
                              'font-size': '14px',
                              'font-family': theme().fonts.body,
                              'font-weight': '600',
                              color: theme().colors.secondary,
                              padding: '4px 10px',
                              background: `${theme().colors.secondary}20`,
                              'border-radius': '12px',
                            }}
                          >
                            {pipelineStore.state.applications.length}
                          </span>
                        </Show>
                      </div>

                      {/* Mobile Ellipsis Menu */}
                      <Show when={isMobile()}>
                        <div
                          ref={(el) => {
                            menuContainerRef = el;
                          }}
                        >
                          <button
                            ref={(el) => {
                              menuButtonRef = el;
                            }}
                            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen())}
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'center',
                              width: '36px',
                              height: '36px',
                              padding: 0,
                              background: 'transparent',
                              border: `1px solid ${theme().colors.border}`,
                              'border-radius': '8px',
                              color: theme().colors.text,
                              cursor: 'pointer',
                              transition: 'all 0.2s ease',
                            }}
                          >
                            <svg
                              width="18"
                              height="18"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            >
                              <circle cx="12" cy="5" r="1" />
                              <circle cx="12" cy="12" r="1" />
                              <circle cx="12" cy="19" r="1" />
                            </svg>
                          </button>

                          {/* Dropdown Menu */}
                          <Show when={isMobileMenuOpen()}>
                            <Portal>
                              <div
                                style={{
                                  position: 'fixed',
                                  top: `${menuPosition().top}px`,
                                  right: `${menuPosition().right}px`,
                                  'min-width': '160px',
                                  background: theme().colors.surface,
                                  border: `1px solid ${theme().colors.border}`,
                                  'border-radius': '12px',
                                  padding: '6px',
                                  'box-shadow': `0 10px 40px rgba(0, 0, 0, 0.3), 0 0 0 1px ${theme().colors.border}`,
                                  'z-index': 99999,
                                }}
                              >
                                {/* Add Job */}
                                <button
                                  onClick={() => {
                                    haptics.light();
                                    setIsMobileMenuOpen(false);
                                    setIsAddJobModalOpen(true);
                                  }}
                                  style={{
                                    display: 'flex',
                                    'align-items': 'center',
                                    gap: '10px',
                                    width: '100%',
                                    padding: '12px 14px',
                                    background: 'transparent',
                                    border: 'none',
                                    'border-radius': '8px',
                                    color: theme().colors.text,
                                    'font-size': '14px',
                                    'font-family': theme().fonts.body,
                                    cursor: 'pointer',
                                    transition: 'background 0.15s ease',
                                    'min-height': '44px',
                                    '-webkit-tap-highlight-color': 'transparent',
                                    'touch-action': 'manipulation',
                                  }}
                                  onTouchStart={(e) => {
                                    e.currentTarget.style.background = `${theme().colors.primary}20`;
                                  }}
                                  onTouchEnd={(e) => {
                                    e.currentTarget.style.background = 'transparent';
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.background = `${theme().colors.primary}15`;
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.background = 'transparent';
                                  }}
                                >
                                  <svg
                                    width="18"
                                    height="18"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke={theme().colors.primary}
                                    stroke-width="2"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                  >
                                    <line x1="12" y1="5" x2="12" y2="19" />
                                    <line x1="5" y1="12" x2="19" y2="12" />
                                  </svg>
                                  Add Job
                                </button>

                                {/* Import CSV */}
                                <button
                                  onClick={() => {
                                    haptics.light();
                                    setIsMobileMenuOpen(false);
                                    setIsImportModalOpen(true);
                                  }}
                                  style={{
                                    display: 'flex',
                                    'align-items': 'center',
                                    gap: '10px',
                                    width: '100%',
                                    padding: '12px 14px',
                                    background: 'transparent',
                                    border: 'none',
                                    'border-radius': '8px',
                                    color: theme().colors.text,
                                    'font-size': '14px',
                                    'font-family': theme().fonts.body,
                                    cursor: 'pointer',
                                    transition: 'background 0.15s ease',
                                    'min-height': '44px',
                                    '-webkit-tap-highlight-color': 'transparent',
                                    'touch-action': 'manipulation',
                                  }}
                                  onTouchStart={(e) => {
                                    e.currentTarget.style.background = `${theme().colors.primary}20`;
                                  }}
                                  onTouchEnd={(e) => {
                                    e.currentTarget.style.background = 'transparent';
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.background = `${theme().colors.primary}15`;
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.background = 'transparent';
                                  }}
                                >
                                  <svg
                                    width="18"
                                    height="18"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke={theme().colors.textMuted}
                                    stroke-width="2"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                  >
                                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                    <polyline points="17 8 12 3 7 8" />
                                    <line x1="12" y1="3" x2="12" y2="15" />
                                  </svg>
                                  Import CSV
                                </button>

                                {/* Export CSV */}
                                <button
                                  onClick={() => {
                                    haptics.light();
                                    setIsMobileMenuOpen(false);
                                    handleExportCSV();
                                  }}
                                  style={{
                                    display: 'flex',
                                    'align-items': 'center',
                                    gap: '10px',
                                    width: '100%',
                                    padding: '12px 14px',
                                    background: 'transparent',
                                    border: 'none',
                                    'border-radius': '8px',
                                    color: theme().colors.text,
                                    'font-size': '14px',
                                    'font-family': theme().fonts.body,
                                    cursor: 'pointer',
                                    transition: 'background 0.15s ease',
                                    'min-height': '44px',
                                    '-webkit-tap-highlight-color': 'transparent',
                                    'touch-action': 'manipulation',
                                  }}
                                  onTouchStart={(e) => {
                                    e.currentTarget.style.background = `${theme().colors.primary}20`;
                                  }}
                                  onTouchEnd={(e) => {
                                    e.currentTarget.style.background = 'transparent';
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.background = `${theme().colors.primary}15`;
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.background = 'transparent';
                                  }}
                                >
                                  <svg
                                    width="18"
                                    height="18"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke={theme().colors.textMuted}
                                    stroke-width="2"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                  >
                                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                    <polyline points="7 10 12 15 17 10" />
                                    <line x1="12" y1="15" x2="12" y2="3" />
                                  </svg>
                                  Export CSV
                                </button>
                              </div>
                            </Portal>
                          </Show>
                        </div>
                      </Show>
                    </div>

                    {/* Metadata Cards - Sophisticated data presentation */}
                    {(() => {
                      const profile = pipelineStore.state.profile;
                      const appCount = pipelineStore.state.applications.length;

                      return (
                        <Show
                          when={profile?.name}
                          fallback={
                            <p
                              style={{
                                margin: 0,
                                'font-size': '15px',
                                'font-family': theme().fonts.body,
                                color: theme().colors.textMuted,
                                'letter-spacing': '0.01em',
                              }}
                            >
                              Track your job applications
                            </p>
                          }
                        >
                          <div
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              gap: '12px',
                              'flex-wrap': 'wrap',
                            }}
                          >
                            {/* Name Badge - Desktop only */}
                            <Show when={!isMobile()}>
                              <div
                                style={{
                                  display: 'inline-flex',
                                  'align-items': 'center',
                                  gap: '8px',
                                  padding: '6px 14px',
                                  background: theme().colors.surfaceLight,
                                  border: `1px solid ${theme().colors.border}`,
                                  'border-radius': '8px',
                                  'backdrop-filter': 'blur(8px)',
                                }}
                              >
                                <svg
                                  width="14"
                                  height="14"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  stroke-width="2"
                                  stroke-linecap="round"
                                  stroke-linejoin="round"
                                  style={{ color: theme().colors.primary, opacity: 0.8 }}
                                >
                                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                                  <circle cx="12" cy="7" r="4" />
                                </svg>
                                <span
                                  style={{
                                    'font-size': '14px',
                                    'font-family': theme().fonts.body,
                                    'font-weight': '600',
                                    color: theme().colors.text,
                                    'letter-spacing': '0.01em',
                                  }}
                                >
                                  {profile?.name}
                                </span>
                              </div>
                            </Show>

                            {/* Occupation Badge - Primary Info (highlighted) - Desktop only */}
                            <Show when={!isMobile() && profile?.primaryOccupation}>
                              <div
                                style={{
                                  display: 'inline-flex',
                                  'align-items': 'center',
                                  gap: '8px',
                                  padding: '6px 14px',
                                  background: `linear-gradient(135deg, ${theme().colors.primary}26 0%, ${theme().colors.secondary}26 100%)`,
                                  border: `1px solid ${theme().colors.primary}4D`,
                                  'border-radius': '8px',
                                  'backdrop-filter': 'blur(8px)',
                                  'box-shadow': `0 0 20px ${theme().colors.primary}26`,
                                }}
                              >
                                <svg
                                  width="14"
                                  height="14"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  stroke-width="2"
                                  stroke-linecap="round"
                                  stroke-linejoin="round"
                                  style={{ color: theme().colors.primary, opacity: 0.9 }}
                                >
                                  <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                                  <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                                </svg>
                                <span
                                  style={{
                                    'font-size': '14px',
                                    'font-family': theme().fonts.body,
                                    'font-weight': '600',
                                    color: theme().colors.primary,
                                    filter: 'brightness(1.2)',
                                    'letter-spacing': '0.01em',
                                  }}
                                >
                                  {profile?.primaryOccupation}
                                </span>
                              </div>
                            </Show>

                            {/* Application Count Badge - Info semantic color - Desktop only */}
                            <Show when={!isMobile() && appCount > 0}>
                              <div
                                style={{
                                  display: 'inline-flex',
                                  'align-items': 'center',
                                  gap: '8px',
                                  padding: '6px 14px',
                                  background: theme().colors.secondary
                                    ? `${theme().colors.secondary}20`
                                    : 'rgba(6, 182, 212, 0.12)',
                                  border: `1px solid ${theme().colors.secondary ? `${theme().colors.secondary}40` : 'rgba(6, 182, 212, 0.25)'}`,
                                  'border-radius': '8px',
                                  'backdrop-filter': 'blur(8px)',
                                }}
                              >
                                <svg
                                  width="14"
                                  height="14"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  stroke-width="2"
                                  stroke-linecap="round"
                                  stroke-linejoin="round"
                                  style={{ color: theme().colors.secondary, opacity: 0.9 }}
                                >
                                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                                  <polyline points="22 4 12 14.01 9 11.01" />
                                </svg>
                                <span
                                  style={{
                                    'font-size': '14px',
                                    'font-family': theme().fonts.body,
                                    'font-weight': '700',
                                    color: theme().colors.secondary,
                                    'letter-spacing': '0.01em',
                                  }}
                                >
                                  {appCount}
                                </span>
                                <span
                                  style={{
                                    'font-size': '13px',
                                    'font-family': theme().fonts.body,
                                    'font-weight': '500',
                                    color: theme().colors.secondary,
                                    opacity: 0.7,
                                    'letter-spacing': '0.01em',
                                  }}
                                >
                                  {appCount === 1 ? 'application' : 'applications'}
                                </span>
                              </div>
                            </Show>
                          </div>
                        </Show>
                      );
                    })()}
                  </div>

                  {/* Action Buttons */}
                  <div
                    style={{
                      display: 'flex',
                      gap: '10px',
                      'flex-wrap': isMobile() ? 'wrap' : 'nowrap',
                      width: isMobile() ? '100%' : 'auto',
                    }}
                  >
                    {/* On mobile: show Import/Export in a collapsed state, prioritize Add Job */}
                    <Show when={!isMobile()}>
                      <button
                        class="pipeline-btn"
                        data-onboarding-id="tenure-pipeline-import"
                        onClick={() => setIsImportModalOpen(true)}
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '8px',
                          padding: '10px 18px',
                          background: 'transparent',
                          border: `1px solid ${theme().colors.border}`,
                          'border-radius': '10px',
                          color: theme().colors.text,
                          'font-size': '14px',
                          'font-family': "'Space Grotesk', system-ui, sans-serif",
                          'font-weight': '500',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        >
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="17 8 12 3 7 8" />
                          <line x1="12" y1="3" x2="12" y2="15" />
                        </svg>
                        Import CSV
                      </button>
                      <button
                        class="pipeline-btn"
                        onClick={handleExportCSV}
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '8px',
                          padding: '10px 18px',
                          background: 'transparent',
                          border: `1px solid ${theme().colors.border}`,
                          'border-radius': '10px',
                          color: theme().colors.text,
                          'font-size': '14px',
                          'font-family': "'Space Grotesk', system-ui, sans-serif",
                          'font-weight': '500',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        >
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="7 10 12 15 17 10" />
                          <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                        Export CSV
                      </button>
                    </Show>
                    {/* Desktop Add Job Button */}
                    <Show when={!isMobile()}>
                      <button
                        class="pipeline-btn"
                        data-onboarding-id="tenure-pipeline-add-job"
                        onClick={() => setIsAddJobModalOpen(true)}
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'center',
                          gap: '8px',
                          padding: '10px 18px',
                          background: theme().colors.primary,
                          border: 'none',
                          'border-radius': '10px',
                          color: theme().colors.background,
                          'font-size': '14px',
                          'font-family': "'Space Grotesk', system-ui, sans-serif",
                          'font-weight': '600',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        >
                          <line x1="12" y1="5" x2="12" y2="19" />
                          <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                        Add Job
                      </button>
                    </Show>
                  </div>
                </div>

                {/* Pipeline Content */}
                <div style={{ padding: isMobile() ? '12px' : '12px 16px' }}>
                  <PipelineDashboard
                    currentTheme={theme}
                    onSelectJob={setSelectedJob}
                    selectedJob={selectedJob()}
                  />
                </div>

                {/* Mobile FAB for Add Job */}
                <Show when={isMobile() && activeSection() === 'pipeline'}>
                  <button
                    onClick={() => {
                      haptics.light();
                      setIsAddJobModalOpen(true);
                    }}
                    style={{
                      position: 'fixed',
                      bottom: 'calc(80px + env(safe-area-inset-bottom, 0px))',
                      right: '16px',
                      width: '56px',
                      height: '56px',
                      'border-radius': '50%',
                      background: theme().colors.primary,
                      border: 'none',
                      color: theme().colors.background,
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      'box-shadow': `0 4px 12px ${theme().colors.primary}66`,
                      cursor: 'pointer',
                      'z-index': 50,
                      '-webkit-tap-highlight-color': 'transparent',
                      'touch-action': 'manipulation',
                      transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                    }}
                    onTouchStart={(e) => {
                      e.currentTarget.style.transform = 'scale(0.92)';
                    }}
                    onTouchEnd={(e) => {
                      e.currentTarget.style.transform = 'scale(1)';
                    }}
                    aria-label="Add job"
                  >
                    <svg
                      width="28"
                      height="28"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.5"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    >
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                  </button>
                </Show>
              </div>
            </Show>

            {/* Insights Section */}
            <Show when={activeSection() === 'insights'}>
              <InsightsView currentTheme={theme} onSelectJob={setSelectedJob} />
            </Show>

            {/* Settings Section */}
            <Show when={activeSection() === 'settings'}>
              <div
                style={{
                  padding: isMobile() ? '16px' : '32px',
                  'max-width': '1200px',
                }}
              >
                <div style={{ 'margin-bottom': '32px' }}>
                  <h1
                    class="desktop-only"
                    style={{
                      margin: '0 0 8px 0',
                      'font-size': '32px',
                      'font-family': "'Playfair Display', Georgia, serif",
                      'font-weight': '700',
                      color: theme().colors.text,
                    }}
                  >
                    Settings
                  </h1>
                  <p
                    style={{
                      margin: 0,
                      'font-size': '15px',
                      'font-family': "'Space Grotesk', system-ui, sans-serif",
                      color: theme().colors.textMuted,
                    }}
                  >
                    Manage your criteria, sync preferences, and tool settings
                  </p>
                </div>
                <SyncSettings currentTheme={theme} />
              </div>
            </Show>
          </div>

          {/* Modals */}
          <AddJobModal
            isOpen={isAddJobModalOpen()}
            onClose={() => setIsAddJobModalOpen(false)}
            currentTheme={theme}
          />

          <ImportCSVModal
            isOpen={isImportModalOpen()}
            onClose={() => setIsImportModalOpen(false)}
            currentTheme={theme}
          />

          {/* Job Detail Sidebar */}
          <JobDetailSidebar
            job={selectedJob()}
            onClose={() => setSelectedJob(null)}
            currentTheme={theme}
          />

          {/* Undo Toast Notification */}
          <Show when={showUndoToast()}>
            <Portal>
              <div
                style={{
                  position: 'fixed',
                  bottom: isMobile() ? '80px' : '24px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  'z-index': 9999,
                  animation: 'toast-slide-in 0.3s ease-out',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '12px',
                    padding: '12px 16px',
                    background: theme().colors.surface,
                    border: `1px solid ${theme().colors.primary}50`,
                    'border-radius': '10px',
                    'box-shadow': `0 8px 32px rgba(0, 0, 0, 0.4), 0 0 0 1px ${theme().colors.primary}30`,
                    'backdrop-filter': 'blur(12px)',
                  }}
                >
                  <span
                    style={{
                      'font-size': '14px',
                      'font-family': "'Space Grotesk', system-ui, sans-serif",
                      color: theme().colors.text,
                    }}
                  >
                    {undoDescription()}
                  </span>
                  <button
                    onClick={() => {
                      pipelineStore.undo();
                      setShowUndoToast(false);
                    }}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '4px',
                      padding: '6px 12px',
                      background: `${theme().colors.primary}20`,
                      border: `1px solid ${theme().colors.primary}50`,
                      'border-radius': '6px',
                      color: theme().colors.primary,
                      'font-size': '13px',
                      'font-family': "'Space Grotesk', system-ui, sans-serif",
                      'font-weight': '600',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    >
                      <path d="M3 7v6h6" />
                      <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
                    </svg>
                    Undo
                  </button>
                  <button
                    onClick={() => setShowUndoToast(false)}
                    style={{
                      padding: '4px',
                      background: 'transparent',
                      border: 'none',
                      'border-radius': '4px',
                      color: theme().colors.textMuted,
                      cursor: 'pointer',
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                    }}
                    title="Dismiss"
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    >
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>
              </div>
              <style>{`
                @keyframes toast-slide-in {
                  from {
                    transform: translateX(-50%) translateY(100px);
                    opacity: 0;
                  }
                  to {
                    transform: translateX(-50%) translateY(0);
                    opacity: 1;
                  }
                }
              `}</style>
            </Portal>
          </Show>
        </div>
      </MobileLayout>
    </SidebarAppShell>
  );
};

export default PipelineView;
