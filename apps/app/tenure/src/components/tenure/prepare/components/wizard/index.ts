/**
 * Wizard Framework - Index
 *
 * Reusable wizard components for AI-powered content generation
 * across Tenure's prepare module.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// ============================================================================
// COMPONENTS
// ============================================================================

export { WizardHeader } from './WizardHeader';
export { WizardNavigation } from './WizardNavigation';
export { WizardStepContainer, StepValidationIndicator } from './WizardStepContainer';

// ============================================================================
// STYLES
// ============================================================================

export {
  wizardStyles,
  inputStyle,
  textareaStyle,
  labelStyle,
  helperTextStyle,
  buttonPrimaryStyle,
  buttonSecondaryStyle,
  buttonDangerStyle,
  buttonGhostStyle,
  progressBarContainerStyle,
  progressBarFillStyle,
  cardStyle,
  cardSelectedStyle,
  sectionCardStyle,
  chipStyle,
  badgeStyle,
  alertBannerStyle,
  flexColumn,
  flexRow,
  gridColumns,
  activeTouchStyles,
} from './wizard-styles';

// ============================================================================
// TYPES
// ============================================================================

export type {
  WizardStepType,
  WizardStep,
  WizardProps,
  WizardHeaderProps,
  WizardNavigationProps,
  WizardStepContainerProps,
  BaseWizardState,
  GeneratedOption,
  ThemeType,
} from './types';
