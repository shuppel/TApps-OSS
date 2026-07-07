/**
 * DiscoverSubTabs Component
 *
 * Sub-navigation for the Discover panel.
 * Shows Overview | Interests | Personality | Cognitive Style tabs.
 * Delegates rendering to the shared PillTabs component.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, type Component as ComponentType } from 'solid-js';
import { PillTabs } from '@/components/tenure/ui/PillTabs';
import { IconChartBar, IconTarget, IconBrain, IconMindmap } from '../pipeline/ui/Icons';

export type DiscoverSubTab = 'overview' | 'interests' | 'personality' | 'cognitive-style';

export interface DiscoverSubTabsProps {
  activeTab: DiscoverSubTab;
  onTabChange: (tab: DiscoverSubTab) => void;
  showInterests: boolean; // Show when RIASEC is complete
  showPersonality: boolean; // Show when OCEAN is complete
  showCognitiveStyle: boolean; // Show when Jungian is complete
  theme: {
    activeGradient: string;
    activeTextColor: string;
    inactiveTextColor: string;
    disabledTextColor: string;
    borderColor: string;
    surfaceColor: string;
    fontFamily: string;
  };
}

export const DiscoverSubTabs: Component<DiscoverSubTabsProps> = (props) => {
  const tabs = () => {
    const result: Array<{
      id: DiscoverSubTab;
      label: string;
      icon: ComponentType<{ size?: number; color?: string; weight?: string }>;
      disabled: boolean;
    }> = [];

    // Overview is always available
    result.push({ id: 'overview', label: 'Overview', icon: IconChartBar, disabled: false });

    // Interests tab (RIASEC)
    result.push({
      id: 'interests',
      label: 'Interests',
      icon: IconTarget,
      disabled: !props.showInterests,
    });

    // Personality tab (OCEAN)
    result.push({
      id: 'personality',
      label: 'Personality',
      icon: IconBrain,
      disabled: !props.showPersonality,
    });

    // Cognitive Style tab (Jungian)
    result.push({
      id: 'cognitive-style',
      label: 'Cognitive Style',
      icon: IconMindmap,
      disabled: !props.showCognitiveStyle,
    });

    return result;
  };

  return (
    <PillTabs
      tabs={tabs().map((tab) => ({
        id: tab.id,
        label: tab.label,
        icon: tab.icon,
        disabled: tab.disabled,
      }))}
      activeTab={props.activeTab}
      onTabChange={(id) => props.onTabChange(id as DiscoverSubTab)}
      theme={props.theme}
    />
  );
};
