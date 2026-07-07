/**
 * Onboarding Engine - Pure logic for step lifecycle and milestone tracking
 *
 * This is the brain of the onboarding system. No UI, no framework, no themes.
 * It manages:
 *   - Step lifecycle: available → active → completed/dismissed
 *   - Prerequisite resolution: steps only activate when prerequisites are met
 *   - Milestone tracking: counters that trigger steps at thresholds
 *   - Walkthrough sequences: multi-step guided tours of a single screen
 *   - Existing user detection: auto-complete for users with data
 *   - Skip/reset capabilities
 *
 * Each app instantiates this with its own OnboardingConfig and provides
 * themed UI components that read engine state.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '@shared/auth';
import type { StorageService } from '@shared/sync/storage/StorageService';
import { createOnboardingStorage } from './onboarding-storage';
import { createDefaultOnboardingState, createExistingUserState } from './onboarding-schema';
import type {
  OnboardingConfig,
  OnboardingState,
  OnboardingStep,
  StepState,
  StepTrigger,
  ActiveStepResult,
  WalkthroughStatus,
  PremiumSpotlightState,
} from './onboarding-types';

const log = logger.create('Onboarding');

// =============================================================================
// ENGINE
// =============================================================================

export class OnboardingEngine {
  private config: OnboardingConfig;
  private storage: StorageService<OnboardingState>;
  private state: OnboardingState;

  /** Index of the current walkthrough sequence step (for multi-step spotlights) */
  private walkthroughIndex: number = 0;

  /** Step ID of the currently active walkthrough */
  private activeWalkthroughStepId: string | null = null;

  constructor(config: OnboardingConfig) {
    this.config = config;
    this.storage = createOnboardingStorage(config.storageKey);
    this.state = this.loadState();
  }

  // ===========================================================================
  // INITIALIZATION
  // ===========================================================================

  /**
   * Load state from storage, handling first-launch and existing-user scenarios.
   */
  private loadState(): OnboardingState {
    try {
      // Check if there's actually persisted data (not just defaults)
      const rawStored = localStorage.getItem(this.config.storageKey);

      if (rawStored) {
        // There's persisted data — load it through the storage service
        // (which handles validation and migration)
        const stored = this.storage.getOrNull();
        if (stored) {
          return stored;
        }
      }

      // No stored state — first launch. Check for existing user data.
      if (this.config.detectExistingUser()) {
        log.info('Existing user detected — auto-completing onboarding');
        const existingUserState = createExistingUserState();
        this.storage.save(existingUserState);
        return existingUserState;
      }

      // Genuinely new user
      log.info('New user detected — initializing onboarding');
      const newState = createDefaultOnboardingState();
      this.storage.save(newState);
      return newState;
    } catch (error) {
      log.error('Failed to load onboarding state, creating fresh', error);
      const fallback = createDefaultOnboardingState();
      try {
        this.storage.save(fallback);
      } catch {
        // Storage is really broken — operate in memory only
        log.error('Cannot persist onboarding state — operating in memory only');
      }
      return fallback;
    }
  }

  /**
   * Persist current state to storage.
   */
  private persist(): void {
    try {
      this.storage.save(this.state);
    } catch (error) {
      log.error('Failed to persist onboarding state', error);
    }
  }

  // ===========================================================================
  // STATE ACCESS
  // ===========================================================================

  /** Get the full current state (read-only snapshot) */
  getState(): Readonly<OnboardingState> {
    return this.state;
  }

  /** Whether the user is a new user who hasn't been offered a walkthrough yet */
  isNewUser(): boolean {
    return !this.state.walkthroughOffered && !this.state.completedAt && !this.state.skippedAt;
  }

  /** Whether all defined steps are completed */
  isComplete(): boolean {
    return !!this.state.completedAt;
  }

  /** Whether the user has skipped all onboarding */
  isSkipped(): boolean {
    return !!this.state.skippedAt;
  }

  /** Whether the user accepted the walkthrough offer */
  hasAcceptedWalkthrough(): boolean {
    return this.state.walkthroughAccepted;
  }

  /** Whether onboarding is effectively active (not complete and not skipped) */
  isActive(): boolean {
    return !this.isComplete() && !this.isSkipped();
  }

  /** Whether a specific group's walkthrough has been accepted */
  hasAcceptedGroupWalkthrough(group: string): boolean {
    return this.state.groupWalkthroughs[group] === true;
  }

  // ===========================================================================
  // WALKTHROUGH PROMPT
  // ===========================================================================

  /**
   * Record that the walkthrough has been offered to the user.
   * Called when the WalkthroughPrompt component is displayed.
   */
  markWalkthroughOffered(): void {
    this.state.walkthroughOffered = true;
    this.persist();
  }

  /**
   * User accepted the walkthrough offer.
   * Activates guided tour mode for the current screen.
   */
  acceptWalkthrough(): void {
    this.state.walkthroughOffered = true;
    this.state.walkthroughAccepted = true;
    this.persist();
    log.info('User accepted walkthrough');
  }

  /**
   * User declined the walkthrough ("I'll explore on my own").
   * Contextual hints and beacons still appear, but no guided spotlights.
   */
  declineWalkthrough(): void {
    this.state.walkthroughOffered = true;
    this.state.walkthroughAccepted = false;
    this.persist();
    log.info('User declined walkthrough — contextual hints still active');
  }

  /**
   * Accept a group-specific walkthrough (e.g., when visiting Sessions tab).
   */
  acceptGroupWalkthrough(group: string): void {
    this.state.groupWalkthroughs[group] = true;
    this.persist();
    log.info(`User accepted walkthrough for group: ${group}`);
  }

  /**
   * Decline a group-specific walkthrough.
   */
  declineGroupWalkthrough(group: string): void {
    this.state.groupWalkthroughs[group] = false;
    this.persist();
    log.info(`User declined walkthrough for group: ${group}`);
  }

  /**
   * Whether a group walkthrough prompt has been shown (accepted or declined).
   */
  hasGroupWalkthroughBeenOffered(group: string): boolean {
    return group in this.state.groupWalkthroughs;
  }

  // ===========================================================================
  // STEP LIFECYCLE
  // ===========================================================================

  /**
   * Get the step state for a specific step, or null if never interacted.
   */
  getStepState(stepId: string): StepState | null {
    return this.state.steps[stepId] || null;
  }

  /**
   * Check if a step has been completed or dismissed.
   */
  isStepDone(stepId: string): boolean {
    const state = this.state.steps[stepId];
    if (!state) return false;
    return state.completed || state.dismissed;
  }

  /**
   * Find the active step for a given context (route + view state).
   *
   * Evaluates all steps against their triggers and prerequisites.
   * Returns the highest-priority eligible step, or null if none.
   *
   * Priority order:
   * 1. Steps triggered by current route/view
   * 2. Steps triggered by milestones
   * 3. Premium teasers
   */
  getActiveStep(context: StepEvaluationContext): ActiveStepResult {
    if (!this.isActive()) {
      return { step: null, state: null };
    }

    for (const step of this.config.steps) {
      // Skip completed/dismissed steps
      if (this.isStepDone(step.id)) continue;

      // Check prerequisites
      if (!this.arePrerequisitesMet(step)) continue;

      // Check if any trigger matches the current context
      if (!this.isStepTriggered(step, context)) continue;

      // This step is eligible
      const stepState = this.getOrCreateStepState(step.id);
      return { step, state: stepState };
    }

    return { step: null, state: null };
  }

  /**
   * Get all steps eligible for a specific group (e.g., all "queue" steps).
   * Used for walkthrough sequences that show multiple spotlights in order.
   */
  getGroupSteps(group: string): OnboardingStep[] {
    return this.config.steps.filter(
      (step) => step.group === group && !this.isStepDone(step.id) && this.arePrerequisitesMet(step)
    );
  }

  /**
   * Record that a step was viewed (increment view count).
   */
  recordStepView(stepId: string): void {
    const state = this.getOrCreateStepState(stepId);
    state.viewCount++;
    this.persist();
  }

  /**
   * Mark a step as completed (user performed the expected action).
   */
  completeStep(stepId: string): void {
    const state = this.getOrCreateStepState(stepId);
    state.completed = true;
    state.completedAt = new Date().toISOString();
    this.persist();
    this.checkAllComplete();
    log.info(`Step completed: ${stepId}`);
  }

  /**
   * Mark a step as dismissed (user clicked "Got it" / "Skip").
   */
  dismissStep(stepId: string): void {
    const state = this.getOrCreateStepState(stepId);
    state.dismissed = true;
    state.dismissedAt = new Date().toISOString();
    this.persist();
    this.checkAllComplete();
    log.info(`Step dismissed: ${stepId}`);
  }

  // ===========================================================================
  // WALKTHROUGH SEQUENCES
  // ===========================================================================

  /**
   * Start a walkthrough sequence for a step that has a multi-step sequence.
   */
  startWalkthrough(stepId: string): WalkthroughStatus {
    const step = this.config.steps.find((s) => s.id === stepId);
    if (!step || !step.content.sequence || step.content.sequence.length === 0) {
      return { inProgress: false, currentIndex: 0, totalSteps: 0, currentStep: null };
    }

    this.activeWalkthroughStepId = stepId;
    this.walkthroughIndex = 0;
    this.recordStepView(stepId);

    return this.getWalkthroughStatus();
  }

  /**
   * Advance to the next step in the walkthrough sequence.
   * Returns the new status, or completes the walkthrough if at the end.
   */
  nextWalkthroughStep(): WalkthroughStatus {
    if (!this.activeWalkthroughStepId) {
      return { inProgress: false, currentIndex: 0, totalSteps: 0, currentStep: null };
    }

    const step = this.config.steps.find((s) => s.id === this.activeWalkthroughStepId);
    if (!step?.content.sequence) {
      return this.endWalkthrough();
    }

    this.walkthroughIndex++;

    if (this.walkthroughIndex >= step.content.sequence.length) {
      return this.endWalkthrough();
    }

    return this.getWalkthroughStatus();
  }

  /**
   * Go back to the previous step in the walkthrough sequence.
   */
  previousWalkthroughStep(): WalkthroughStatus {
    if (!this.activeWalkthroughStepId || this.walkthroughIndex <= 0) {
      return this.getWalkthroughStatus();
    }

    this.walkthroughIndex--;
    return this.getWalkthroughStatus();
  }

  /**
   * End the current walkthrough sequence, marking the step as completed.
   */
  endWalkthrough(): WalkthroughStatus {
    if (this.activeWalkthroughStepId) {
      this.completeStep(this.activeWalkthroughStepId);
      this.activeWalkthroughStepId = null;
      this.walkthroughIndex = 0;
    }
    return { inProgress: false, currentIndex: 0, totalSteps: 0, currentStep: null };
  }

  /**
   * Get current walkthrough status.
   */
  getWalkthroughStatus(): WalkthroughStatus {
    if (!this.activeWalkthroughStepId) {
      return { inProgress: false, currentIndex: 0, totalSteps: 0, currentStep: null };
    }

    const step = this.config.steps.find((s) => s.id === this.activeWalkthroughStepId);
    const sequence = step?.content.sequence || [];

    return {
      inProgress: true,
      currentIndex: this.walkthroughIndex,
      totalSteps: sequence.length,
      currentStep: sequence[this.walkthroughIndex] || null,
    };
  }

  // ===========================================================================
  // MILESTONES
  // ===========================================================================

  /**
   * Increment a milestone counter.
   * If any milestone threshold is crossed, the associated step becomes available.
   */
  incrementMilestone(name: string, amount: number = 1): void {
    const current = this.state.milestones[name] || 0;
    this.state.milestones[name] = current + amount;
    this.persist();

    // Check if any thresholds were crossed
    for (const milestone of this.config.milestones) {
      if (milestone.name !== name) continue;

      for (const threshold of milestone.thresholds) {
        if (current < threshold.value && this.state.milestones[name] >= threshold.value) {
          log.info(
            `Milestone threshold crossed: ${name} >= ${threshold.value} → ${threshold.stepId}`
          );
          // Step activation happens naturally via getActiveStep() evaluation
        }
      }
    }
  }

  /**
   * Get the current value of a milestone counter.
   */
  getMilestone(name: string): number {
    return this.state.milestones[name] || 0;
  }

  // ===========================================================================
  // PREMIUM SPOTLIGHTS
  // ===========================================================================

  /**
   * Record that a premium spotlight was shown.
   */
  markPremiumSpotlightSeen(spotlightId: string): void {
    if (!this.state.premiumSpotlights[spotlightId]) {
      this.state.premiumSpotlights[spotlightId] = {
        seen: true,
        dismissed: false,
      };
    } else {
      this.state.premiumSpotlights[spotlightId].seen = true;
    }
    this.persist();
  }

  /**
   * Record that a premium spotlight was dismissed.
   */
  dismissPremiumSpotlight(spotlightId: string): void {
    if (!this.state.premiumSpotlights[spotlightId]) {
      this.state.premiumSpotlights[spotlightId] = {
        seen: true,
        dismissed: true,
      };
    } else {
      this.state.premiumSpotlights[spotlightId].dismissed = true;
    }
    this.persist();
  }

  /**
   * Record that a premium conversion happened after seeing a spotlight.
   */
  markPremiumConversion(spotlightId: string): void {
    if (this.state.premiumSpotlights[spotlightId]) {
      this.state.premiumSpotlights[spotlightId].convertedAt = new Date().toISOString();
      this.persist();
    }
  }

  /**
   * Get the state of a premium spotlight.
   */
  getPremiumSpotlightState(spotlightId: string): PremiumSpotlightState | null {
    return this.state.premiumSpotlights[spotlightId] || null;
  }

  /**
   * Count how many premium spotlights have been seen (for TACo Club suggestion).
   */
  getPremiumSpotlightSeenCount(): number {
    return Object.values(this.state.premiumSpotlights).filter((s) => s.seen).length;
  }

  // ===========================================================================
  // GLOBAL ACTIONS
  // ===========================================================================

  /**
   * Skip all remaining onboarding.
   * Marks all steps as dismissed, records skip timestamp.
   */
  skipAll(): void {
    this.state.skippedAt = new Date().toISOString();

    // Dismiss all pending steps
    for (const step of this.config.steps) {
      if (!this.isStepDone(step.id)) {
        const state = this.getOrCreateStepState(step.id);
        state.dismissed = true;
        state.dismissedAt = this.state.skippedAt;
      }
    }

    this.activeWalkthroughStepId = null;
    this.walkthroughIndex = 0;
    this.persist();
    log.info('User skipped all onboarding');
  }

  /**
   * Reset onboarding to initial state (for "Replay Tour" in settings).
   * Preserves milestones (actual user data) but resets step completion.
   */
  reset(): void {
    const preservedMilestones = { ...this.state.milestones };
    this.state = createDefaultOnboardingState();
    this.state.milestones = preservedMilestones;
    this.activeWalkthroughStepId = null;
    this.walkthroughIndex = 0;
    this.persist();
    log.info('Onboarding reset — milestones preserved');
  }

  /**
   * Re-enable tips after user previously skipped.
   * Clears skippedAt/completedAt but preserves already-completed steps.
   */
  reEnableTips(): void {
    this.state.skippedAt = undefined;
    this.state.completedAt = undefined;
    this.persist();
    log.info('Tips re-enabled');
  }

  // ===========================================================================
  // PRIVATE HELPERS
  // ===========================================================================

  /**
   * Check if all prerequisites for a step are met.
   */
  private arePrerequisitesMet(step: OnboardingStep): boolean {
    for (const prereqId of step.prerequisites) {
      if (!this.isStepDone(prereqId)) return false;
    }
    return true;
  }

  /**
   * Check if any of a step's triggers match the current context.
   */
  private isStepTriggered(step: OnboardingStep, context: StepEvaluationContext): boolean {
    for (const trigger of step.triggers) {
      if (this.isTriggerActive(trigger, context)) return true;
    }
    return false;
  }

  /**
   * Evaluate a single trigger against the current context.
   */
  private isTriggerActive(trigger: StepTrigger, context: StepEvaluationContext): boolean {
    switch (trigger.type) {
      case 'route':
        return context.currentRoute?.startsWith(trigger.path) || false;

      case 'empty-state':
        return context.activeEmptyStates?.includes(trigger.viewId) || false;

      case 'milestone':
        return this.getMilestone(trigger.milestone) >= trigger.threshold;

      case 'manual':
        return false; // Manual triggers are activated programmatically, not via evaluation

      default:
        return false;
    }
  }

  /**
   * Get or create a step state entry.
   */
  private getOrCreateStepState(stepId: string): StepState {
    if (!this.state.steps[stepId]) {
      this.state.steps[stepId] = {
        completed: false,
        dismissed: false,
        viewCount: 0,
      };
    }
    return this.state.steps[stepId];
  }

  /**
   * Check if all steps are complete and update the completedAt timestamp.
   */
  private checkAllComplete(): void {
    const allDone = this.config.steps.every((step) => this.isStepDone(step.id));
    if (allDone && !this.state.completedAt) {
      this.state.completedAt = new Date().toISOString();
      this.persist();
      log.info('All onboarding steps complete');
    }
  }
}

// =============================================================================
// EVALUATION CONTEXT
// =============================================================================

/**
 * Context passed to the engine when evaluating which steps to show.
 * The app's provider component constructs this from the current route and UI state.
 */
export interface StepEvaluationContext {
  /** Current route path (e.g., "/tempo/queue") */
  currentRoute?: string;

  /** IDs of views currently in their empty state */
  activeEmptyStates?: string[];
}
