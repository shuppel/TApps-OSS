/**
 * SidebarAppShell - Desktop layout shell for sidebar-based Tenure apps
 *
 * Renders a flex row with a sidebar on desktop and a full-width content
 * area with zero outer padding. Mobile header / drawer are intentionally
 * NOT rendered here; leaf views should use MobileLayout for mobile.
 *
 * Consumers: ProsperView, PipelineView, and any future sidebar app.
 *
 * Usage:
 * ```tsx
 * <SidebarAppShell
 *   sidebar={<MySidebar activeSection={...} />}
 *   background={theme().colors.background}
 *   color={theme().colors.text}
 *   fontFamily={theme().fonts.body}
 * >
 *   <Show when={activeSection() === 'dashboard'}>
 *     <DashboardView />
 *   </Show>
 * </SidebarAppShell>
 * ```
 */

import { Component, Show, JSX } from 'solid-js';
import { useMobile } from './use-mobile';

interface SidebarAppShellProps {
  /** Sidebar component; rendered on desktop only */
  sidebar: JSX.Element;

  /** Main content */
  children: JSX.Element;

  /** Background color for the outer flex container */
  background?: string;

  /** Text color for the outer flex container */
  color?: string;

  /** Font family for the outer flex container */
  fontFamily?: string;
}

export const SidebarAppShell: Component<SidebarAppShellProps> = (props) => {
  const isMobile = useMobile();

  return (
    <div
      style={{
        display: 'flex',
        'min-height': '100vh',
        background: props.background ?? 'transparent',
        color: props.color ?? 'inherit',
        'font-family': props.fontFamily ?? 'inherit',
      }}
    >
      <Show when={!isMobile()}>{props.sidebar}</Show>
      <main
        style={{
          flex: 1,
          'min-width': 0,
          overflow: 'auto',
        }}
      >
        {props.children}
      </main>
    </div>
  );
};

export default SidebarAppShell;
