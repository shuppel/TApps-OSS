/**
 * BrainGate Onboarding Configuration
 *
 * Single-page dashboard onboarding. One walkthrough group covering the
 * analytics dashboard sections on first visit.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type {
  OnboardingConfig,
  OnboardingStep,
  MilestoneDefinition,
} from '../../../lib/onboarding';

// =============================================================================
// STEP IDS
// =============================================================================

export const BRAINGATE_STEPS = {
  DASHBOARD_WALKTHROUGH: 'braingate-dashboard-walkthrough',

  // Milestones
  FIRST_SYNC: 'braingate-milestone-first-sync',
} as const;

// =============================================================================
// TARGET IDS (data-onboarding-id values)
// =============================================================================

export const BRAINGATE_TARGETS = {
  STATS_GRID: 'braingate-stats-grid',
  CATEGORY_BREAKDOWN: 'braingate-category-breakdown',
  TOP_BLOCKED: 'braingate-top-blocked',
  DEVICES: 'braingate-devices',
  BUDDIES: 'braingate-buddies',
  EFFECTIVENESS: 'braingate-effectiveness',
} as const;

// =============================================================================
// STEP DEFINITIONS
// =============================================================================

const steps: OnboardingStep[] = [
  {
    id: BRAINGATE_STEPS.DASHBOARD_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/braingate/dashboard' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'dashboard',
    isPremium: false,
    content: {
      title: 'Analytics Dashboard',
      description:
        'See how BrainGate is helping you stay focused. Blocking stats, category breakdowns, and device management.',
      targetId: BRAINGATE_TARGETS.STATS_GRID,
      sequence: [
        {
          targetId: BRAINGATE_TARGETS.STATS_GRID,
          title: 'Your Stats',
          description:
            'Daily and weekly blocking stats at a glance — sites blocked, time saved, puzzles solved, and your current streak.',
          position: 'bottom',
        },
        {
          targetId: BRAINGATE_TARGETS.CATEGORY_BREAKDOWN,
          title: 'Category Breakdown',
          description:
            'See which categories are being blocked the most — pornography, social media, or entertainment. Helps you understand your patterns.',
          position: 'bottom',
        },
        {
          targetId: BRAINGATE_TARGETS.TOP_BLOCKED,
          title: 'Top Blocked Sites',
          description:
            'Your most-blocked domains ranked by count. Upgrade to BrainGate Extras for the full breakdown.',
          position: 'bottom',
        },
        {
          targetId: BRAINGATE_TARGETS.DEVICES,
          title: 'Connected Devices',
          description:
            'All browsers and devices running BrainGate. Online/offline status updates in real time via heartbeat.',
          position: 'top',
        },
        {
          targetId: BRAINGATE_TARGETS.BUDDIES,
          title: 'Accountability Buddies',
          description:
            'Invite trusted people to receive your weekly summary. They see your stats — you stay accountable.',
          position: 'top',
        },
      ],
    },
  },

  // Milestones
  {
    id: BRAINGATE_STEPS.FIRST_SYNC,
    variant: 'milestone-toast',
    triggers: [{ type: 'milestone', milestone: 'devices_connected', threshold: 1 }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'milestones',
    isPremium: false,
    content: {
      title: 'Extension Connected',
      description:
        'Your browser extension is syncing with TACo. Dashboard data will update automatically.',
    },
  },
];

// =============================================================================
// MILESTONES
// =============================================================================

const milestones: MilestoneDefinition[] = [
  {
    name: 'devices_connected',
    thresholds: [{ value: 1, stepId: BRAINGATE_STEPS.FIRST_SYNC }],
  },
];

// =============================================================================
// EXISTING USER DETECTION
// =============================================================================

function detectExistingBrainGateUser(): boolean {
  // BrainGate dashboard data comes from the server, not localStorage.
  // We consider the user "existing" if they've visited the dashboard before.
  try {
    const onboarding = localStorage.getItem('braingate_onboarding');
    if (onboarding) return true;
    return false;
  } catch {
    return false;
  }
}

// =============================================================================
// CONFIG EXPORT
// =============================================================================

export const BRAINGATE_ONBOARDING_STORAGE_KEY = 'braingate_onboarding';

export const braingateOnboardingConfig: OnboardingConfig = {
  storageKey: BRAINGATE_ONBOARDING_STORAGE_KEY,
  steps,
  milestones,
  version: 1,
  detectExistingUser: detectExistingBrainGateUser,
};

// =============================================================================
// ROUTE / GROUP MAPPINGS
// =============================================================================

export const GROUP_DISPLAY_NAMES: Record<string, string> = {
  dashboard: 'the Dashboard',
};

export function resolveRouteGroup(route: string): string | undefined {
  if (route.startsWith('/braingate/dashboard')) return 'dashboard';
  return undefined;
}
