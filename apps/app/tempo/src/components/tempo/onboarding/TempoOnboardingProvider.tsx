/**
 * TempoOnboardingProvider - Root coordinator for Tempo onboarding
 *
 * Wraps Tempo content and manages the onboarding flow:
 * - Evaluates which steps/prompts to show based on current route
 * - Renders WalkthroughPrompt, SpotlightOverlay, and MilestoneToasts
 * - Exposes onboarding state to child components via SolidJS context
 * - Listens to route changes for trigger evaluation
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, createEffect, createContext, useContext, Show, onMount } from 'solid-js';
import type { JSX } from 'solid-js';
import type { WalkthroughStatus } from '../../../lib/onboarding';
import { TempoOnboardingService } from './tempo-onboarding.service';
import { TEMPO_STEPS } from './tempo-onboarding-config';
import { SpotlightOverlay } from './SpotlightOverlay';
import { WalkthroughPrompt } from './WalkthroughPrompt';
import { showMilestoneToast } from './MilestoneToast';
import { canUseTempoAI } from '@shared/auth';

// =============================================================================
// CONTEXT
// =============================================================================

interface OnboardingContextValue {
  /** Whether onboarding is actively providing guidance */
  isActive: () => boolean;
  /** Whether a specific step is done (completed or dismissed) */
  isStepDone: (stepId: string) => boolean;
  /** Dismiss a step */
  dismissStep: (stepId: string) => void;
  /** Skip all onboarding */
  skipAll: () => void;
  /** Whether the queue empty state should show an enhanced hint */
  shouldShowHint: (viewId: string) => boolean;
  /** Trigger a walkthrough for a sub-view (composition, collection, tag-view, entry-detail) */
  triggerSubViewWalkthrough: (group: string) => void;
}

const OnboardingContext = createContext<OnboardingContextValue>();

export function useOnboarding(): OnboardingContextValue | undefined {
  return useContext(OnboardingContext);
}

// =============================================================================
// TYPES
// =============================================================================

interface TempoOnboardingProviderProps {
  /** Current route path */
  currentRoute: string;
  /** Children to render */
  children: JSX.Element;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function TempoOnboardingProvider(props: TempoOnboardingProviderProps) {
  // State
  const [walkthroughPrompt, setWalkthroughPrompt] = createSignal<{
    group: string;
    displayName: string;
  } | null>(null);
  const [walkthroughStatus, setWalkthroughStatus] = createSignal<WalkthroughStatus>({
    inProgress: false,
    currentIndex: 0,
    totalSteps: 0,
    currentStep: null,
  });
  const [lastMilestoneCheck, setLastMilestoneCheck] = createSignal<Record<string, number>>({});

  // Check for walkthrough prompt when route changes
  createEffect(() => {
    const route = props.currentRoute;
    if (!TempoOnboardingService.isActive()) return;

    // Don't show prompt if a walkthrough is already in progress
    if (walkthroughStatus().inProgress) return;

    const prompt = TempoOnboardingService.shouldShowWalkthroughPrompt(route);
    setWalkthroughPrompt(prompt);
  });

  // Check for milestone toasts periodically
  createEffect(() => {
    const route = props.currentRoute;
    void route; // dependency

    if (!TempoOnboardingService.isActive()) return;

    checkMilestoneToasts();
  });

  function checkMilestoneToasts(): void {
    const state = TempoOnboardingService.getState();
    const prev = lastMilestoneCheck();

    // Check each milestone step
    const milestoneSteps = [
      { id: TEMPO_STEPS.FIRST_TASK, milestone: 'tasks_created', threshold: 1 },
      { id: TEMPO_STEPS.FIVE_TASKS, milestone: 'tasks_created', threshold: 5 },
      { id: TEMPO_STEPS.FIRST_SESSION, milestone: 'sessions_completed', threshold: 1 },
      { id: TEMPO_STEPS.THREE_SESSIONS, milestone: 'sessions_completed', threshold: 3 },
      { id: TEMPO_STEPS.FIRST_DEBRIEF, milestone: 'debriefs_created', threshold: 1 },
      { id: TEMPO_STEPS.TEN_TASKS_COMPLETE, milestone: 'tasks_completed', threshold: 10 },
    ];

    for (const ms of milestoneSteps) {
      const current = state.milestones[ms.milestone] || 0;
      const previous = prev[ms.milestone] || 0;

      // Threshold was just crossed
      if (current >= ms.threshold && previous < ms.threshold) {
        const step = TempoOnboardingService.getState().steps[ms.id];
        if (!step?.completed && !step?.dismissed) {
          // Find the step content from the config
          const activeStep = TempoOnboardingService.getActiveStep({
            currentRoute: props.currentRoute,
          });
          if (activeStep.step?.id === ms.id) {
            showMilestoneToast({
              title: activeStep.step.content.title,
              description: activeStep.step.content.description,
            });
            TempoOnboardingService.completeStep(ms.id);
          }
        }
      }
    }

    // Update the check state
    setLastMilestoneCheck({ ...state.milestones });
  }

  // Initialize milestone check state on mount
  onMount(() => {
    const state = TempoOnboardingService.getState();
    setLastMilestoneCheck({ ...state.milestones });
  });

  // ===========================================================================
  // HANDLERS
  // ===========================================================================

  function handleAcceptWalkthrough(): void {
    const prompt = walkthroughPrompt();
    if (!prompt) return;

    const status = TempoOnboardingService.acceptGroupWalkthrough(prompt.group);
    setWalkthroughStatus(status);
    setWalkthroughPrompt(null);
  }

  function handleDeclineWalkthrough(): void {
    const prompt = walkthroughPrompt();
    if (!prompt) return;

    TempoOnboardingService.declineGroupWalkthrough(prompt.group);
    setWalkthroughPrompt(null);
  }

  function handleWalkthroughNext(): void {
    const status = TempoOnboardingService.nextWalkthroughStep();
    setWalkthroughStatus(status);
  }

  function handleWalkthroughBack(): void {
    const status = TempoOnboardingService.previousWalkthroughStep();
    setWalkthroughStatus(status);
  }

  function handleWalkthroughClose(): void {
    const status = TempoOnboardingService.endWalkthrough();
    setWalkthroughStatus(status);
  }

  function handleSkipAll(): void {
    TempoOnboardingService.skipAll();
    setWalkthroughPrompt(null);
    setWalkthroughStatus({
      inProgress: false,
      currentIndex: 0,
      totalSteps: 0,
      currentStep: null,
    });
  }

  // ===========================================================================
  // CONTEXT VALUE
  // ===========================================================================

  function handleTriggerSubViewWalkthrough(group: string): void {
    if (!TempoOnboardingService.isActive()) return;
    if (walkthroughStatus().inProgress) return;

    // Use the service's prompt logic with a synthetic route for this group
    const prompt = TempoOnboardingService.shouldShowWalkthroughPromptForGroup(group);
    if (!prompt) return;

    setWalkthroughPrompt(prompt);
  }

  const contextValue: OnboardingContextValue = {
    isActive: () => TempoOnboardingService.isActive(),
    isStepDone: (stepId: string) => TempoOnboardingService.isStepDone(stepId),
    dismissStep: (stepId: string) => TempoOnboardingService.dismissStep(stepId),
    skipAll: handleSkipAll,
    triggerSubViewWalkthrough: handleTriggerSubViewWalkthrough,
    shouldShowHint: (viewId: string) => {
      if (!TempoOnboardingService.isActive()) return false;

      // Map viewId to step ID
      const hintStepMap: Record<string, string> = {
        queue: TEMPO_STEPS.QUEUE_EMPTY_HINT,
        sessions: TEMPO_STEPS.SESSIONS_EMPTY_HINT,
        ledger: TEMPO_STEPS.LEDGER_EMPTY_HINT,
        braindump: TEMPO_STEPS.BRAIN_DUMP_INTRO,
        insights: TEMPO_STEPS.YOUR_TEMPO_INTRO,
      };

      const stepId = hintStepMap[viewId];
      if (!stepId) return false;

      // For brain dump premium teaser, check AI access
      if (viewId === 'braindump') {
        const aiAccess = canUseTempoAI();
        if (!aiAccess.allowed) {
          return !TempoOnboardingService.isStepDone(TEMPO_STEPS.BRAIN_DUMP_PREMIUM);
        }
      }

      return !TempoOnboardingService.isStepDone(stepId);
    },
  };

  return (
    <OnboardingContext.Provider value={contextValue}>
      {/* Walkthrough prompt (inline, before content) */}
      <Show when={walkthroughPrompt()}>
        {(prompt) => (
          <WalkthroughPrompt
            viewName={prompt().displayName}
            onAccept={handleAcceptWalkthrough}
            onDecline={handleDeclineWalkthrough}
            showSkipAll={true}
            onSkipAll={handleSkipAll}
          />
        )}
      </Show>

      {/* Children (app content) */}
      {props.children}

      {/* Spotlight overlay (portal, on top of everything) */}
      <Show when={walkthroughStatus().inProgress && walkthroughStatus().currentStep}>
        {(currentStep) => (
          <SpotlightOverlay
            step={currentStep()}
            currentIndex={walkthroughStatus().currentIndex}
            totalSteps={walkthroughStatus().totalSteps}
            onNext={handleWalkthroughNext}
            onBack={handleWalkthroughBack}
            onClose={handleWalkthroughClose}
          />
        )}
      </Show>
    </OnboardingContext.Provider>
  );
}
