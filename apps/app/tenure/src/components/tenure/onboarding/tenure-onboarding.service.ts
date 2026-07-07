/**
 * Tenure Onboarding Service
 *
 * Singleton facade over the shared OnboardingEngine for Tenure-specific logic.
 * Mirrors Tempo's service pattern.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { OnboardingEngine } from '@shared/ui';
import type {
  OnboardingState,
  WalkthroughStatus,
  StepEvaluationContext,
} from '@shared/ui';
import {
  tenureOnboardingConfig,
  resolveRouteGroup,
  GROUP_DISPLAY_NAMES,
} from './tenure-onboarding-config';
import { logger } from '@shared/auth'

const log = logger.create('TenureOnboarding');

// =============================================================================
// SINGLETON ENGINE
// =============================================================================

let engineInstance: OnboardingEngine | null = null;

function getEngine(): OnboardingEngine {
  if (!engineInstance) {
    engineInstance = new OnboardingEngine(tenureOnboardingConfig);
    log.info('Tenure onboarding engine initialized');
  }
  return engineInstance;
}

// =============================================================================
// PUBLIC SERVICE API
// =============================================================================

export const TenureOnboardingService = {
  // ===========================================================================
  // STATE
  // ===========================================================================

  getState(): Readonly<OnboardingState> {
    return getEngine().getState();
  },

  isNewUser(): boolean {
    return getEngine().isNewUser();
  },

  isActive(): boolean {
    return getEngine().isActive();
  },

  isComplete(): boolean {
    return getEngine().isComplete();
  },

  isSkipped(): boolean {
    return getEngine().isSkipped();
  },

  // ===========================================================================
  // WALKTHROUGH PROMPTS
  // ===========================================================================

  shouldShowWalkthroughPrompt(route: string): { group: string; displayName: string } | null {
    const engine = getEngine();

    if (!engine.isActive()) return null;

    const group = resolveRouteGroup(route);
    if (!group) return null;

    if (engine.hasGroupWalkthroughBeenOffered(group)) return null;

    const groupSteps = engine.getGroupSteps(group);
    const hasWalkthrough = groupSteps.some((s) => s.variant === 'spotlight' && s.content.sequence);
    if (!hasWalkthrough) return null;

    return {
      group,
      displayName: GROUP_DISPLAY_NAMES[group] || group,
    };
  },

  shouldShowWalkthroughPromptForGroup(
    group: string
  ): { group: string; displayName: string } | null {
    const engine = getEngine();

    if (!engine.isActive()) return null;
    if (engine.hasGroupWalkthroughBeenOffered(group)) return null;

    const groupSteps = engine.getGroupSteps(group);
    const hasWalkthrough = groupSteps.some((s) => s.variant === 'spotlight' && s.content.sequence);
    if (!hasWalkthrough) return null;

    return {
      group,
      displayName: GROUP_DISPLAY_NAMES[group] || group,
    };
  },

  acceptGroupWalkthrough(group: string): WalkthroughStatus {
    const engine = getEngine();
    engine.acceptGroupWalkthrough(group);

    const groupSteps = engine.getGroupSteps(group);
    const walkthroughStep = groupSteps.find((s) => s.variant === 'spotlight' && s.content.sequence);

    if (walkthroughStep) {
      return engine.startWalkthrough(walkthroughStep.id);
    }

    return { inProgress: false, currentIndex: 0, totalSteps: 0, currentStep: null };
  },

  declineGroupWalkthrough(group: string): void {
    getEngine().declineGroupWalkthrough(group);
  },

  // ===========================================================================
  // WALKTHROUGH SEQUENCE CONTROL
  // ===========================================================================

  getWalkthroughStatus(): WalkthroughStatus {
    return getEngine().getWalkthroughStatus();
  },

  nextWalkthroughStep(): WalkthroughStatus {
    return getEngine().nextWalkthroughStep();
  },

  previousWalkthroughStep(): WalkthroughStatus {
    return getEngine().previousWalkthroughStep();
  },

  endWalkthrough(): WalkthroughStatus {
    return getEngine().endWalkthrough();
  },

  // ===========================================================================
  // STEP MANAGEMENT
  // ===========================================================================

  getActiveStep(context: StepEvaluationContext) {
    return getEngine().getActiveStep(context);
  },

  isStepDone(stepId: string): boolean {
    return getEngine().isStepDone(stepId);
  },

  recordStepView(stepId: string): void {
    getEngine().recordStepView(stepId);
  },

  completeStep(stepId: string): void {
    getEngine().completeStep(stepId);
  },

  dismissStep(stepId: string): void {
    getEngine().dismissStep(stepId);
  },

  // ===========================================================================
  // MILESTONE TRACKING
  // ===========================================================================

  trackAssessmentCompleted(): void {
    getEngine().incrementMilestone('assessments_completed');
  },

  trackResumeUploaded(): void {
    getEngine().incrementMilestone('resumes_uploaded');
  },

  trackJobAdded(): void {
    getEngine().incrementMilestone('jobs_added');
  },

  trackSalaryEntryAdded(): void {
    getEngine().incrementMilestone('salary_entries_added');
  },

  getMilestone(name: string): number {
    return getEngine().getState().milestones[name] || 0;
  },

  // ===========================================================================
  // PREMIUM SPOTLIGHTS
  // ===========================================================================

  shouldShowPremiumSpotlight(spotlightId: string): boolean {
    const state = getEngine().getPremiumSpotlightState(spotlightId);
    if (!state) return true;
    return !state.dismissed;
  },

  markPremiumSpotlightSeen(spotlightId: string): void {
    getEngine().markPremiumSpotlightSeen(spotlightId);
  },

  dismissPremiumSpotlight(spotlightId: string): void {
    getEngine().dismissPremiumSpotlight(spotlightId);
  },

  // ===========================================================================
  // LIFECYCLE
  // ===========================================================================

  skipAll(): void {
    getEngine().skipAll();
  },

  reset(): void {
    getEngine().reset();
  },

  reEnableTips(): void {
    getEngine().reEnableTips();
  },

  getGroupDisplayName(group: string): string | undefined {
    return GROUP_DISPLAY_NAMES[group];
  },

  /** Reset engine instance (for testing) */
  _resetInstance(): void {
    engineInstance = null;
  },
};
