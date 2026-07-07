/**
 * ProsperView - Main container for Prosper with sidebar navigation
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createMemo, createEffect, onMount, onCleanup } from 'solid-js';
import { useLocation, useNavigate } from '@tanstack/solid-router';
import { prosperTenure } from '../theme/prosper-tenure';
import { ProsperSidebar, type ProsperSection } from './ProsperSidebar';
import { SidebarAppShell } from '../../lib/SidebarAppShell';
import { startProsperStorePersistence } from '../store';
import { DashboardView } from './DashboardView';
import { YourWorthView } from './YourWorthView';
import { JournalView } from './JournalView';
import { ReviewsView } from './ReviewsView';
import { ExportView } from './ExportView';

interface ProsperViewProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  currentTheme?: () => any; // Accept any theme shape from TenureApp
  onOpenProfile?: () => void;
  onOpenSettings?: () => void;
}

export const ProsperView: Component<ProsperViewProps> = (props) => {
  // v1.2.3: Start persistence effects only while Prosper is mounted
  let disposePersistence: (() => void) | undefined;

  onMount(() => {
    disposePersistence = startProsperStorePersistence();
    onCleanup(() => {
      disposePersistence?.();
    });
  });

  const location = useLocation();
  const navigate = useNavigate();

  // Determine active section from URL path
  const activeSection = createMemo((): ProsperSection => {
    const path = location.pathname;

    // Extract section from path like /tenure/prosper/dashboard
    const match = path.match(/\/tenure\/prosper\/([^/]+)/);
    if (match) {
      const section = match[1] as ProsperSection;
      // Validate it's a known section
      if (['dashboard', 'your-worth', 'journal', 'reviews', 'export'].includes(section)) {
        return section;
      }
    }

    // Default to dashboard
    return 'dashboard';
  });

  // Redirect to default section if on base /tenure/prosper path
  createEffect(() => {
    const path = location.pathname;
    if (path === '/tenure/prosper' || path === '/tenure/prosper/') {
      navigate({ to: `/tenure/prosper/dashboard`, ...{ replace: true } });
    }
  });

  // Merge provided theme with prosperTenure defaults
  // IMPORTANT: provided.colors.primary should override prosperTenure.colors.primary
  // to use dynamic RIASEC color instead of static Fuchsia
  const theme = () => {
    const provided = props.currentTheme?.() || {};
    return {
      ...prosperTenure,
      colors: {
        ...prosperTenure.colors,
        ...(provided.colors || {}), // Dynamic RIASEC primary overrides static primary
      },
      fonts: provided.fonts || prosperTenure.fonts,
      spacing: provided.spacing || prosperTenure.spacing,
      radii: { ...prosperTenure.radii, ...(provided.radii || {}) },
      ...provided, // Apply other provided properties
    } as typeof prosperTenure;
  };

  return (
    <SidebarAppShell
      sidebar={
        <div data-onboarding-id="tenure-prosper-sidebar">
          <ProsperSidebar
            activeSection={activeSection()}
            onSectionChange={(section) => navigate({ to: `/tenure/prosper/${section}` })}
            currentTheme={theme}
          />
        </div>
      }
      background={theme().colors.background}
      color={theme().colors.text}
      fontFamily={theme().fonts.body}
    >
      {/* Dashboard Section */}
      <Show when={activeSection() === 'dashboard'}>
        <DashboardView
          currentTheme={theme}
          onNavigate={(section) => navigate({ to: `/tenure/prosper/${section}` })}
          onOpenProfile={props.onOpenProfile}
          onOpenSettings={props.onOpenSettings}
        />
      </Show>

      {/* Your Worth Section */}
      <Show when={activeSection() === 'your-worth'}>
        <YourWorthView
          currentTheme={theme}
          onNavigate={(section) => navigate({ to: `/tenure/prosper/${section}` })}
          onOpenProfile={props.onOpenProfile}
          onOpenSettings={props.onOpenSettings}
        />
      </Show>

      {/* Journal Section */}
      <Show when={activeSection() === 'journal'}>
        <JournalView
          currentTheme={theme}
          onNavigate={(section) => navigate({ to: `/tenure/prosper/${section}` })}
          onOpenProfile={props.onOpenProfile}
          onOpenSettings={props.onOpenSettings}
        />
      </Show>

      {/* Reviews Section */}
      <Show when={activeSection() === 'reviews'}>
        <ReviewsView
          currentTheme={theme}
          onNavigate={(section) => navigate({ to: `/tenure/prosper/${section}` })}
          onOpenProfile={props.onOpenProfile}
          onOpenSettings={props.onOpenSettings}
        />
      </Show>

      {/* Export Section */}
      <Show when={activeSection() === 'export'}>
        <ExportView
          currentTheme={theme}
          onNavigate={(section) => navigate({ to: `/tenure/prosper/${section}` })}
          onOpenProfile={props.onOpenProfile}
          onOpenSettings={props.onOpenSettings}
        />
      </Show>
    </SidebarAppShell>
  );
};

export default ProsperView;
