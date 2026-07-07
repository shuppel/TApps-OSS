/**
 * Wizard Framework - Shared Types
 *
 * Type definitions for the reusable wizard framework used across
 * Tenure's prepare module for AI-powered content generation wizards.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type { ThemeType } from '../Modal';

// ============================================================================
// STEP TYPES
// ============================================================================

/**
 * Supported wizard step types
 */
export type WizardStepType =
  | 'welcome'
  | 'input'
  | 'multiselect'
  | 'select'
  | 'textarea'
  | 'review'
  | 'generating'
  | 'results';

// ============================================================================
// STEP DEFINITION
// ============================================================================

/**
 * Individual step configuration in a wizard flow
 */
export interface WizardStep {
  id: string;
  type: WizardStepType;
  title: string;
  subtitle?: string;
  required?: boolean;
  validate?: (value: unknown) => boolean | string;
}

// ============================================================================
// MAIN WIZARD PROPS
// ============================================================================

/**
 * Props for wizard components with generic state and result types
 *
 * @template TState - The wizard's internal state type
 * @template TResult - The type of data returned on completion
 */
export interface WizardProps<TState, TResult> {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: () => ThemeType;
  initialState?: Partial<TState>;
  onComplete: (result: TResult) => void;
  onManualEdit?: () => void;
}

// ============================================================================
// HEADER PROPS
// ============================================================================

/**
 * Props for the WizardHeader component
 */
export interface WizardHeaderProps {
  title: string;
  subtitle?: string;
  currentStep: number;
  totalSteps: number;
  onClose: () => void;
  theme: ThemeType;
}

// ============================================================================
// NAVIGATION PROPS
// ============================================================================

/**
 * Props for the WizardNavigation component
 */
export interface WizardNavigationProps {
  currentStep: number;
  totalSteps: number;
  canProceed: boolean;
  onNext: () => void;
  onBack: () => void;
  theme: ThemeType;
  isGenerating?: boolean;
  nextLabel?: string;
  backLabel?: string;
  showBack?: boolean;
}

// ============================================================================
// STEP CONTAINER PROPS
// ============================================================================

/**
 * Props for the WizardStepContainer component
 */
export interface WizardStepContainerProps {
  children: JSX.Element;
  stepId: string;
  isActive: boolean;
  direction: 'forward' | 'backward';
  theme: ThemeType;
}

// ============================================================================
// UTILITY TYPES
// ============================================================================

/**
 * Generic wizard state with common fields
 */
export interface BaseWizardState {
  selectedOption: 'ai' | 'manual' | null;
}

/**
 * Result from AI generation
 */
export interface GeneratedOption {
  id: string;
  text: string;
  tone?: string;
}

// ============================================================================
// IMPORT TYPES
// ============================================================================

import type { JSX } from 'solid-js';

export type { ThemeType };
