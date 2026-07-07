/**
 * TenureOnboardingProvider - Root coordinator for Tenure onboarding
 *
 * Wraps Tenure content and manages the onboarding flow:
 * - Evaluates which steps/prompts to show based on current route
 * - Renders TenureWalkthroughPrompt, TenureSpotlightOverlay, and milestone toasts
 * - Exposes onboarding state to child components via SolidJS context
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  createSignal,
  createEffect,
  createContext,
  useContext,
  Show,
  onMount,
  untrack,
} from 'solid-js';
import type { JSX } from 'solid-js';
import type { WalkthroughStatus } from '@shared/ui';
import { TenureOnboardingService } from './tenure-onboarding.service';
import { TENURE_STEPS } from './tenure-onboarding-config';
import { TenureSpotlightOverlay } from './TenureSpotlightOverlay';
import { TenureWalkthroughPrompt } from './TenureWalkthroughPrompt';

// =============================================================================
// CONTEXT
// =============================================================================

interface TenureOnboardingContextValue {
  isActive: () => boolean;
  isStepDone: (stepId: string) => boolean;
  dismissStep: (stepId: string) => void;
  skipAll: () => void;
  triggerSubViewWalkthrough: (group: string) => void;
}

const TenureOnboardingContext = createContext<TenureOnboardingContextValue>();

export function useTenureOnboarding(): TenureOnboardingContextValue | undefined {
  return useContext(TenureOnboardingContext);
}

// =============================================================================
// TYPES
// =============================================================================

interface TenureOnboardingProviderProps {
  currentRoute: string;
  /** Reactive theme accessor from TenureApp — the source of truth for RIASEC colors */
  currentTheme: () => {
    colors: {
      primary: string;
      secondary: string;
      background: string;
      surface: string;
      text: string;
      textMuted: string;
      border: string;
    };
  };
  children: JSX.Element;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function TenureOnboardingProvider(props: TenureOnboardingProviderProps) {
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
    if (!TenureOnboardingService.isActive()) return;
    if (walkthroughStatus().inProgress) return;

    const prompt = TenureOnboardingService.shouldShowWalkthroughPrompt(route);
    setWalkthroughPrompt(prompt);
  });

  // Check for milestone toasts on route changes
  createEffect(() => {
    const route = props.currentRoute;
    void route;

    // Untrack to prevent infinite recursion - service state changes shouldn't re-trigger this effect
    if (!untrack(() => TenureOnboardingService.isActive())) return;
    checkMilestoneToasts();
  });

  function checkMilestoneToasts(): void {
    // Use untrack to prevent service state reads from creating reactive dependencies
    const state = untrack(() => TenureOnboardingService.getState());
    const prev = untrack(() => lastMilestoneCheck());

    const milestoneSteps = [
      { id: TENURE_STEPS.FIRST_ASSESSMENT, milestone: 'assessments_completed', threshold: 1 },
      { id: TENURE_STEPS.ALL_ASSESSMENTS, milestone: 'assessments_completed', threshold: 3 },
      { id: TENURE_STEPS.FIRST_RESUME, milestone: 'resumes_uploaded', threshold: 1 },
      { id: TENURE_STEPS.FIRST_JOB, milestone: 'jobs_added', threshold: 1 },
      { id: TENURE_STEPS.FIVE_JOBS, milestone: 'jobs_added', threshold: 5 },
      { id: TENURE_STEPS.FIRST_SALARY_ENTRY, milestone: 'salary_entries_added', threshold: 1 },
    ];

    for (const ms of milestoneSteps) {
      const current = state.milestones[ms.milestone] || 0;
      const previous = prev[ms.milestone] || 0;

      if (current >= ms.threshold && previous < ms.threshold) {
        const step = state.steps[ms.id];
        if (!step?.completed && !step?.dismissed) {
          // Untrack the completion call to prevent effect re-triggering
          untrack(() => TenureOnboardingService.completeStep(ms.id));
        }
      }
    }

    setLastMilestoneCheck({ ...state.milestones });
  }

  onMount(() => {
    const state = TenureOnboardingService.getState();
    setLastMilestoneCheck({ ...state.milestones });
  });

  // ===========================================================================
  // HANDLERS
  // ===========================================================================

  function handleAcceptWalkthrough(): void {
    const prompt = walkthroughPrompt();
    if (!prompt) return;

    const status = TenureOnboardingService.acceptGroupWalkthrough(prompt.group);
    setWalkthroughStatus(status);
    setWalkthroughPrompt(null);
  }

  function handleDeclineWalkthrough(): void {
    const prompt = walkthroughPrompt();
    if (!prompt) return;

    TenureOnboardingService.declineGroupWalkthrough(prompt.group);
    setWalkthroughPrompt(null);
  }

  function handleWalkthroughNext(): void {
    const status = TenureOnboardingService.nextWalkthroughStep();
    setWalkthroughStatus(status);
  }

  function handleWalkthroughBack(): void {
    const status = TenureOnboardingService.previousWalkthroughStep();
    setWalkthroughStatus(status);
  }

  function handleWalkthroughClose(): void {
    const status = TenureOnboardingService.endWalkthrough();
    setWalkthroughStatus(status);
  }

  function handleSkipAll(): void {
    TenureOnboardingService.skipAll();
    setWalkthroughPrompt(null);
    setWalkthroughStatus({
      inProgress: false,
      currentIndex: 0,
      totalSteps: 0,
      currentStep: null,
    });
  }

  function handleTriggerSubViewWalkthrough(group: string): void {
    if (!TenureOnboardingService.isActive()) return;
    if (walkthroughStatus().inProgress) return;

    const prompt = TenureOnboardingService.shouldShowWalkthroughPromptForGroup(group);
    if (!prompt) return;

    setWalkthroughPrompt(prompt);
  }

  // ===========================================================================
  // CONTEXT VALUE
  // ===========================================================================

  const contextValue: TenureOnboardingContextValue = {
    isActive: () => TenureOnboardingService.isActive(),
    isStepDone: (stepId: string) => TenureOnboardingService.isStepDone(stepId),
    dismissStep: (stepId: string) => TenureOnboardingService.dismissStep(stepId),
    skipAll: handleSkipAll,
    triggerSubViewWalkthrough: handleTriggerSubViewWalkthrough,
  };

  return (
    <TenureOnboardingContext.Provider value={contextValue}>
      {/* Walkthrough prompt modal */}
      <Show when={walkthroughPrompt()}>
        {(prompt) => (
          <TenureWalkthroughPrompt
            viewName={prompt().displayName}
            primaryColor={() => props.currentTheme().colors.primary}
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
          <TenureSpotlightOverlay
            primaryColor={() => props.currentTheme().colors.primary}
            step={currentStep()}
            currentIndex={walkthroughStatus().currentIndex}
            totalSteps={walkthroughStatus().totalSteps}
            onNext={handleWalkthroughNext}
            onBack={handleWalkthroughBack}
            onClose={handleWalkthroughClose}
          />
        )}
      </Show>
    </TenureOnboardingContext.Provider>
  );
}
