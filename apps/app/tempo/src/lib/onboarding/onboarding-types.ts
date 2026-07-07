/**
 * Onboarding System - Shared Type Contracts
 *
 * Defines the interface contract that ALL TACo apps implement against.
 * The engine is pure logic — no UI, no framework, no theme imports.
 * Each app builds its own themed components against these types.
 *
 * Architecture:
 *   OnboardingConfig → OnboardingEngine → OnboardingState (persisted)
 *   App-specific config defines steps, milestones, and premium spotlights.
 *   App-specific components render UI based on engine state.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// =============================================================================
// STEP TYPES
// =============================================================================

/**
 * When a step becomes available for display.
 *
 * Steps are evaluated against triggers to determine if they should be shown.
 * Multiple triggers can be combined — the step activates when ANY trigger fires.
 */
export type StepTrigger =
  | { type: 'route'; path: string }
  | { type: 'empty-state'; viewId: string }
  | { type: 'milestone'; milestone: string; threshold: number }
  | { type: 'manual' };

/**
 * How a step is marked as complete.
 *
 * - dismiss: User clicks "Got it" / dismiss button
 * - action: User performs a specific action (tracked via milestones)
 * - navigate: User navigates to a specific route
 */
export type CompletionCondition =
  | { type: 'dismiss' }
  | { type: 'action'; milestone: string; threshold: number }
  | { type: 'navigate'; path: string };

/**
 * Visual presentation style of the step.
 *
 * - spotlight: Portal overlay highlighting a specific UI element with tooltip
 * - hint: Inline card within the current view (e.g., enhanced empty state)
 * - beacon: Subtle pulsing indicator on a UI element
 * - premium-teaser: Premium feature preview with conversion CTA
 * - milestone-toast: Celebratory toast for achievements
 */
export type StepVariant = 'spotlight' | 'hint' | 'beacon' | 'premium-teaser' | 'milestone-toast';

/**
 * Content for a single step in a walkthrough sequence.
 * Used by spotlight overlays to walk through multiple elements on a screen.
 */
export interface WalkthroughSequenceStep {
  /** data-onboarding-id of the target element to highlight */
  targetId: string;
  /** Title displayed in the tooltip */
  title: string;
  /** Description text */
  description: string;
  /** Position of tooltip relative to target element */
  position?: 'top' | 'bottom' | 'left' | 'right' | 'auto';
}

/**
 * A single onboarding step definition.
 *
 * Steps are the atomic unit of onboarding. They define what to show, when to show it,
 * and when to consider it done. Steps can have prerequisites (other steps that must
 * be completed first) and can belong to a group for batch operations.
 */
export interface OnboardingStep {
  /** Unique step identifier. Convention: {app}-{view}-{concept} e.g., "tempo-queue-intro" */
  id: string;

  /** How this step is visually presented */
  variant: StepVariant;

  /** When this step becomes available */
  triggers: StepTrigger[];

  /** How this step is marked complete */
  completion: CompletionCondition;

  /** Step IDs that must be completed before this step activates */
  prerequisites: string[];

  /** Logical group for batch operations (e.g., "queue", "sessions", "ledger") */
  group: string;

  /** Whether this step highlights a premium feature */
  isPremium: boolean;

  /**
   * Content for the step. Structure depends on variant:
   * - spotlight: { title, description, targetId, position?, sequence? }
   * - hint: { title, description, icon? }
   * - beacon: { targetId, hintStepId }
   * - premium-teaser: { title, description, featureName, valueProposition }
   * - milestone-toast: { title, description }
   */
  content: StepContent;
}

/** Content payload for step rendering. Generic to allow app-specific extensions. */
export interface StepContent {
  title: string;
  description: string;
  /** data-onboarding-id of target element (for spotlight/beacon variants) */
  targetId?: string;
  /** Tooltip position relative to target (for spotlight variant) */
  position?: 'top' | 'bottom' | 'left' | 'right' | 'auto';
  /** Multi-step walkthrough sequence (for spotlight variant with guided tours) */
  sequence?: WalkthroughSequenceStep[];
  /** Icon identifier (app interprets this — e.g., phosphor icon name) */
  icon?: string;
  /** Feature name for premium teasers */
  featureName?: string;
  /** Value proposition text for premium teasers */
  valueProposition?: string;
  /** CTA label override (default: "Got it" for dismiss, "Unlock" for premium) */
  ctaLabel?: string;
  /** Secondary action label (e.g., "Maybe Later", "Skip All") */
  secondaryLabel?: string;
}

// =============================================================================
// STATE TYPES
// =============================================================================

/** Persisted state for a single step */
export interface StepState {
  completed: boolean;
  completedAt?: string;
  dismissed: boolean;
  dismissedAt?: string;
  /** How many times this step was shown to the user */
  viewCount: number;
}

/** Persisted state for a premium spotlight */
export interface PremiumSpotlightState {
  seen: boolean;
  dismissed: boolean;
  /** ISO timestamp if user converted (purchased) after seeing this */
  convertedAt?: string;
}

/**
 * Root onboarding state persisted to localStorage.
 *
 * This is the full state shape stored under the app's onboarding key.
 * The engine reads and writes this state through OnboardingStorage.
 */
export interface OnboardingState {
  /** Schema version for migrations */
  version: number;

  /** Whether the user has seen and dismissed the initial walkthrough prompt */
  walkthroughOffered: boolean;

  /** Whether the user accepted the walkthrough (vs. "I'll explore") */
  walkthroughAccepted: boolean;

  /** Per-step completion and view tracking */
  steps: Record<string, StepState>;

  /** Milestone counters (e.g., tasks_created: 5) */
  milestones: Record<string, number>;

  /** Premium feature spotlight tracking */
  premiumSpotlights: Record<string, PremiumSpotlightState>;

  /** ISO timestamp when ALL steps are complete */
  completedAt?: string;

  /** ISO timestamp when user chose "Skip All Tips" */
  skippedAt?: string;

  /** Per-group walkthrough acceptance tracking */
  groupWalkthroughs: Record<string, boolean>;
}

// =============================================================================
// MILESTONE TYPES
// =============================================================================

/**
 * Definition of a milestone that triggers actions when thresholds are reached.
 *
 * Milestones are counters incremented by app code (e.g., when a task is created).
 * When a counter crosses a threshold, the associated step becomes available.
 */
export interface MilestoneDefinition {
  /** Milestone name (e.g., "tasks_created") */
  name: string;
  /** Thresholds that trigger celebration/guidance */
  thresholds: MilestoneThreshold[];
}

export interface MilestoneThreshold {
  /** Counter value that triggers this milestone */
  value: number;
  /** Step ID to activate when this threshold is reached */
  stepId: string;
}

// =============================================================================
// CONFIG TYPE
// =============================================================================

/**
 * Configuration for an app's onboarding system.
 *
 * Each app creates one config object that defines all its onboarding content.
 * The OnboardingEngine operates on this config + persisted state.
 */
export interface OnboardingConfig {
  /** localStorage key for this app's onboarding state (e.g., "tempo_onboarding") */
  storageKey: string;

  /** All step definitions */
  steps: OnboardingStep[];

  /** Milestone definitions with thresholds */
  milestones: MilestoneDefinition[];

  /** Current schema version */
  version: number;

  /**
   * Function to detect if the user has existing data (not a new user).
   * Returns true if user has data, meaning onboarding should be auto-completed.
   * Each app implements this based on its own localStorage keys.
   */
  detectExistingUser: () => boolean;
}

// =============================================================================
// ENGINE RESULT TYPES
// =============================================================================

/** Result of evaluating which steps are currently actionable */
export interface ActiveStepResult {
  /** The step that should be displayed, or null if none */
  step: OnboardingStep | null;
  /** Current state for this step (view count, etc.) */
  state: StepState | null;
}

/** Result of a walkthrough sequence evaluation */
export interface WalkthroughStatus {
  /** Whether a walkthrough is currently in progress */
  inProgress: boolean;
  /** Current sequence step index (0-based) */
  currentIndex: number;
  /** Total steps in the sequence */
  totalSteps: number;
  /** The current sequence step content */
  currentStep: WalkthroughSequenceStep | null;
}
