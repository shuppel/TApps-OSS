/**
 * Onboarding System - Public API
 *
 * Shared onboarding infrastructure for all TACo apps.
 * Each app imports from here and builds themed components against these contracts.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// Engine
export { OnboardingEngine } from './onboarding-engine';
export type { StepEvaluationContext } from './onboarding-engine';

// Types
export type {
  OnboardingConfig,
  OnboardingState,
  OnboardingStep,
  StepTrigger,
  CompletionCondition,
  StepVariant,
  StepContent,
  StepState,
  PremiumSpotlightState,
  WalkthroughSequenceStep,
  WalkthroughStatus,
  ActiveStepResult,
  MilestoneDefinition,
  MilestoneThreshold,
} from './onboarding-types';

// Schema & Storage
export {
  OnboardingStateSchema,
  createDefaultOnboardingState,
  createExistingUserState,
  CURRENT_ONBOARDING_VERSION,
} from './onboarding-schema';
export { createOnboardingStorage } from './onboarding-storage';
