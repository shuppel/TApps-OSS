/**
 * Questionnaire Component System - Barrel Export
 *
 * S-tier questionnaire components for assessment flows.
 * Import all components from this index file.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// ============================================================================
// CORE COMPONENTS
// ============================================================================

export { QuestionnaireContainer } from './QuestionnaireContainer';
export { QuestionCard } from './QuestionCard';
export { LikertScale } from './LikertScale';
export { ProgressIndicator } from './ProgressIndicator';
export { NavigationBar } from './NavigationBar';

// ============================================================================
// TYPE EXPORTS
// ============================================================================

export type {
  QuestionOption,
  QuestionData,
  LikertScaleProps,
  QuestionCardProps,
  ProgressIndicatorProps,
  NavigationBarProps,
  QuestionnaireContainerProps,
  AnimationState,
  CompletionState,
  TraitScore,
  QuestionnaireResult,
} from './types';

// ============================================================================
// TOKEN EXPORTS
// ============================================================================

export {
  questionnaireTokens,
  questionnaireTypography,
  questionnaireSpacing,
  questionnaireColors,
  touchTargets,
  animationTimings,
  glassPresets,
  dimensions,
  safeArea,
  defaultLikertOptions,
} from './tokens';

export type { QuestionnaireTokens } from './tokens';
