/**
 * PillTabs - Reusable pill-style tab navigation component
 *
 * Used across Tenure sub-views (Prepare, Apply, Discover) for consistent
 * sub-navigation styling.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show } from 'solid-js';

export interface PillTabItem {
  id: string;
  label: string;
  icon?: Component<{ size?: number; color?: string }>;
  disabled?: boolean;
}

export interface PillTabsTheme {
  activeGradient: string;
  activeTextColor: string;
  inactiveTextColor: string;
  disabledTextColor: string;
  borderColor: string;
  surfaceColor: string;
  fontFamily: string;
}

export interface PillTabsProps {
  tabs: PillTabItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  theme: PillTabsTheme;
  mobile?: boolean;
  centered?: boolean;
  marginBottom?: string;
}

export const PillTabs: Component<PillTabsProps> = (props) => {
  const container = (
    <div
      style={{
        display: 'flex',
        gap: '12px',
        padding: '4px',
        background: props.theme.surfaceColor,
        'border-radius': '12px',
        border: `1px solid ${props.theme.borderColor}`,
        width: 'fit-content',
      }}
    >
      <For each={props.tabs}>
        {(tab) => {
          const isActive = () => props.activeTab === tab.id;
          return (
            <button
              onClick={() => {
                if (!tab.disabled) {
                  props.onTabChange(tab.id);
                }
              }}
              disabled={tab.disabled}
              style={{
                padding: props.mobile ? '8px 16px' : '12px 20px',
                background: isActive() ? props.theme.activeGradient : 'transparent',
                border: 'none',
                'border-radius': '8px',
                color: isActive()
                  ? props.theme.activeTextColor
                  : tab.disabled
                    ? props.theme.disabledTextColor
                    : props.theme.inactiveTextColor,
                cursor: tab.disabled ? 'not-allowed' : 'pointer',
                'font-size': props.mobile ? '13px' : '14px',
                'font-weight': '600',
                'font-family': props.theme.fontFamily,
                transition: 'all 0.2s',
                display: 'flex',
                'align-items': 'center',
                gap: props.mobile ? '6px' : '8px',
                'flex-shrink': props.mobile ? 0 : undefined,
              }}
            >
              <Show when={tab.icon}>
                {(icon) => {
                  const Icon = icon();
                  return <Icon size={props.mobile ? 14 : 16} />;
                }}
              </Show>
              {tab.label}
            </button>
          );
        }}
      </For>
    </div>
  );

  return (
    <Show when={props.centered || props.marginBottom} fallback={container}>
      <div
        style={{
          display: 'flex',
          'justify-content': props.centered ? 'center' : undefined,
          'margin-bottom': props.marginBottom,
        }}
      >
        {container}
      </div>
    </Show>
  );
};
