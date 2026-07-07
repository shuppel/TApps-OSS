/**
 * Tempo Onboarding Service
 *
 * Wraps the shared OnboardingEngine with Tempo-specific logic:
 * - Singleton instance for the Tempo app
 * - Milestone increment helpers called from Tempo services
 * - Premium feature detection integration
 * - Convenience methods for Tempo components
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { OnboardingEngine } from '../../../lib/onboarding';
import type { OnboardingState, ActiveStepResult, WalkthroughStatus } from '../../../lib/onboarding';
import type { StepEvaluationContext } from '../../../lib/onboarding/onboarding-engine';
import { logger } from '@shared/auth';
import {
  tempoOnboardingConfig,
  resolveRouteGroup,
  GROUP_DISPLAY_NAMES,
} from './tempo-onboarding-config';

const log = logger.create('TempoOnboarding');

// =============================================================================
// SINGLETON
// =============================================================================

let engineInstance: OnboardingEngine | null = null;

/**
 * Get or create the Tempo onboarding engine instance.
 * Lazy-initialized on first call.
 */
function getEngine(): OnboardingEngine {
  if (!engineInstance) {
    engineInstance = new OnboardingEngine(tempoOnboardingConfig);
    log.info('Tempo onboarding engine initialized');
  }
  return engineInstance;
}

// =============================================================================
// SERVICE
// =============================================================================

export const TempoOnboardingService = {
  // ===========================================================================
  // STATE ACCESS
  // ===========================================================================

  /** Get the full onboarding state */
  getState(): Readonly<OnboardingState> {
    return getEngine().getState();
  },

  /** Whether the user is a brand new user (no walkthrough offered yet) */
  isNewUser(): boolean {
    return getEngine().isNewUser();
  },

  /** Whether onboarding is actively providing guidance */
  isActive(): boolean {
    return getEngine().isActive();
  },

  /** Whether onboarding is fully complete */
  isComplete(): boolean {
    return getEngine().isComplete();
  },

  /** Whether the user has skipped all onboarding */
  isSkipped(): boolean {
    return getEngine().isSkipped();
  },

  // ===========================================================================
  // WALKTHROUGH PROMPTS
  // ===========================================================================

  /**
   * Check if a walkthrough prompt should be shown for a given route.
   * Returns the group name and display name if the prompt should show.
   */
  shouldShowWalkthroughPrompt(route: string): { group: string; displayName: string } | null {
    const engine = getEngine();

    // Not active — no prompts
    if (!engine.isActive()) return null;

    // Find the group for this route
    const group = resolveRouteGroup(route);
    if (!group) return null;

    // Already offered for this group
    if (engine.hasGroupWalkthroughBeenOffered(group)) return null;

    // Check if there are walkthrough steps for this group
    const groupSteps = engine.getGroupSteps(group);
    const hasWalkthrough = groupSteps.some((s) => s.variant === 'spotlight' && s.content.sequence);
    if (!hasWalkthrough) return null;

    return {
      group,
      displayName: GROUP_DISPLAY_NAMES[group] || group,
    };
  },

  /**
   * Check if a walkthrough prompt should show for a specific group (used by sub-views).
   * Unlike shouldShowWalkthroughPrompt which resolves from a route, this takes a group directly.
   */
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

  /** Accept a group's walkthrough and start it */
  acceptGroupWalkthrough(group: string): WalkthroughStatus {
    const engine = getEngine();
    engine.acceptGroupWalkthrough(group);

    // Find the walkthrough step for this group and start it
    const groupSteps = engine.getGroupSteps(group);
    const walkthroughStep = groupSteps.find((s) => s.variant === 'spotlight' && s.content.sequence);

    if (walkthroughStep) {
      return engine.startWalkthrough(walkthroughStep.id);
    }

    return { inProgress: false, currentIndex: 0, totalSteps: 0, currentStep: null };
  },

  /** Decline a group's walkthrough */
  declineGroupWalkthrough(group: string): void {
    getEngine().declineGroupWalkthrough(group);
  },

  // ===========================================================================
  // WALKTHROUGH SEQUENCE CONTROL
  // ===========================================================================

  /** Get current walkthrough status */
  getWalkthroughStatus(): WalkthroughStatus {
    return getEngine().getWalkthroughStatus();
  },

  /** Advance to next step in walkthrough */
  nextWalkthroughStep(): WalkthroughStatus {
    return getEngine().nextWalkthroughStep();
  },

  /** Go back in walkthrough */
  previousWalkthroughStep(): WalkthroughStatus {
    return getEngine().previousWalkthroughStep();
  },

  /** End walkthrough early */
  endWalkthrough(): WalkthroughStatus {
    return getEngine().endWalkthrough();
  },

  // ===========================================================================
  // STEP EVALUATION
  // ===========================================================================

  /** Get the currently active step for a given context */
  getActiveStep(context: StepEvaluationContext): ActiveStepResult {
    return getEngine().getActiveStep(context);
  },

  /** Check if a specific step is done */
  isStepDone(stepId: string): boolean {
    return getEngine().isStepDone(stepId);
  },

  /** Record a step view */
  recordStepView(stepId: string): void {
    getEngine().recordStepView(stepId);
  },

  /** Complete a step */
  completeStep(stepId: string): void {
    getEngine().completeStep(stepId);
  },

  /** Dismiss a step */
  dismissStep(stepId: string): void {
    getEngine().dismissStep(stepId);
  },

  // ===========================================================================
  // MILESTONE TRACKING (called from Tempo services)
  // ===========================================================================

  /** Track task creation */
  trackTaskCreated(): void {
    getEngine().incrementMilestone('tasks_created');
  },

  /** Track task completion */
  trackTaskCompleted(): void {
    getEngine().incrementMilestone('tasks_completed');
  },

  /** Track session creation */
  trackSessionCreated(): void {
    getEngine().incrementMilestone('sessions_created');
  },

  /** Track session completion */
  trackSessionCompleted(): void {
    getEngine().incrementMilestone('sessions_completed');
  },

  /** Track ledger entry creation */
  trackEntryCreated(): void {
    getEngine().incrementMilestone('entries_created');
  },

  /** Track brain dump processing */
  trackBrainDumpProcessed(): void {
    getEngine().incrementMilestone('brain_dumps_processed');
  },

  /** Track debrief creation */
  trackDebriefCreated(): void {
    getEngine().incrementMilestone('debriefs_created');
  },

  /** Get current milestone value */
  getMilestone(name: string): number {
    return getEngine().getMilestone(name);
  },

  // ===========================================================================
  // PREMIUM SPOTLIGHTS
  // ===========================================================================

  /** Check if a premium spotlight should be shown (not yet seen/dismissed) */
  shouldShowPremiumSpotlight(spotlightId: string): boolean {
    const state = getEngine().getPremiumSpotlightState(spotlightId);
    if (!state) return true; // Never seen
    return !state.dismissed;
  },

  /** Mark premium spotlight as seen */
  markPremiumSpotlightSeen(spotlightId: string): void {
    getEngine().markPremiumSpotlightSeen(spotlightId);
  },

  /** Dismiss premium spotlight */
  dismissPremiumSpotlight(spotlightId: string): void {
    getEngine().dismissPremiumSpotlight(spotlightId);
  },

  /** Record premium conversion */
  markPremiumConversion(spotlightId: string): void {
    getEngine().markPremiumConversion(spotlightId);
  },

  /** Get count of premium spotlights seen (for TACo Club suggestion timing) */
  getPremiumSpotlightSeenCount(): number {
    return getEngine().getPremiumSpotlightSeenCount();
  },

  // ===========================================================================
  // GLOBAL ACTIONS
  // ===========================================================================

  /** Skip all onboarding */
  skipAll(): void {
    getEngine().skipAll();
  },

  /** Reset onboarding (for "Replay Tour" in settings) */
  reset(): void {
    getEngine().reset();
  },

  /** Re-enable tips after user previously skipped/completed */
  reEnableTips(): void {
    getEngine().reEnableTips();
  },

  // ===========================================================================
  // INTERNAL (for testing)
  // ===========================================================================

  /** Reset the singleton engine instance (for tests) */
  _resetInstance(): void {
    engineInstance = null;
  },
};
