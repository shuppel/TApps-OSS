/**
 * BrainGate Onboarding Service
 *
 * Singleton facade over the shared OnboardingEngine for BrainGate.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { OnboardingEngine } from '../../../lib/onboarding';
import type { WalkthroughStatus } from '../../../lib/onboarding';
import {
  braingateOnboardingConfig,
  resolveRouteGroup,
  GROUP_DISPLAY_NAMES,
} from './braingate-onboarding-config';
import { logger } from '@shared/auth';

const log = logger.create('BrainGateOnboarding');

let engineInstance: OnboardingEngine | null = null;

function getEngine(): OnboardingEngine {
  if (!engineInstance) {
    engineInstance = new OnboardingEngine(braingateOnboardingConfig);
    log.info('BrainGate onboarding engine initialized');
  }
  return engineInstance;
}

export const BrainGateOnboardingService = {
  isActive: () => getEngine().isActive(),
  isNewUser: () => getEngine().isNewUser(),

  shouldShowWalkthroughPrompt(route: string): { group: string; displayName: string } | null {
    const engine = getEngine();
    if (!engine.isActive()) return null;

    const group = resolveRouteGroup(route);
    if (!group) return null;
    if (engine.hasGroupWalkthroughBeenOffered(group)) return null;

    const groupSteps = engine.getGroupSteps(group);
    const hasWalkthrough = groupSteps.some((s) => s.variant === 'spotlight' && s.content.sequence);
    if (!hasWalkthrough) return null;

    return { group, displayName: GROUP_DISPLAY_NAMES[group] || group };
  },

  acceptGroupWalkthrough(group: string): WalkthroughStatus {
    const engine = getEngine();
    engine.acceptGroupWalkthrough(group);
    const groupSteps = engine.getGroupSteps(group);
    const step = groupSteps.find((s) => s.variant === 'spotlight' && s.content.sequence);
    if (step) return engine.startWalkthrough(step.id);
    return { inProgress: false, currentIndex: 0, totalSteps: 0, currentStep: null };
  },

  declineGroupWalkthrough(group: string): void {
    getEngine().declineGroupWalkthrough(group);
  },

  getWalkthroughStatus: () => getEngine().getWalkthroughStatus(),
  nextWalkthroughStep: () => getEngine().nextWalkthroughStep(),
  previousWalkthroughStep: () => getEngine().previousWalkthroughStep(),
  endWalkthrough: () => getEngine().endWalkthrough(),

  isStepDone: (stepId: string) => getEngine().isStepDone(stepId),
  dismissStep: (stepId: string) => getEngine().dismissStep(stepId),

  trackDeviceConnected(): void {
    getEngine().incrementMilestone('devices_connected');
  },

  skipAll(): void {
    getEngine().skipAll();
  },

  reEnableTips(): void {
    getEngine().reEnableTips();
  },

  _resetInstance(): void {
    engineInstance = null;
  },
};
