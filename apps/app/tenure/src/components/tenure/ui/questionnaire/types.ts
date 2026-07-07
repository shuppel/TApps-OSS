/**
 * Questionnaire Component System - Type Definitions
 *
 * Comprehensive type system for S-tier questionnaire UI components.
 * Supports Likert scales, trait-based assessments, and multi-step flows.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type { JSX } from 'solid-js';

// Generic icon component type matching phosphor-solid exports (ref-forwarding)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type IconComponent = (props: any, ref: any) => JSX.Element;

// ============================================================================
// CORE DATA INTERFACES
// ============================================================================

/**
 * Single option for Likert scale or multiple choice questions
 */
export interface QuestionOption {
  /** Internal value for the option (e.g., 1-5 for Likert) */
  value: string | number;
  /** Display label for the option */
  label: string;
  /** Short label for mobile/constrained spaces */
  shortLabel?: string;
  /** Optional icon component (e.g. from phosphor-solid) */
  icon?: IconComponent;
  /** Optional color for this option (border, selected glow) */
  color?: string;
  /** Optional description/tooltip text */
  description?: string;
}

/**
 * Core question data structure
 */
export interface QuestionData {
  /** Unique identifier for the question */
  id: string;
  /** The question text/stem */
  text: string;
  /** Optional category or trait this question measures (e.g., 'R', 'I', 'A' for RIASEC) */
  trait?: string;
  /** Whether this is a reversed-scored question */
  reversed?: boolean;
  /** Optional question stem/context text (displayed above question) */
  stem?: string;
  /** Question type - defaults to 'likert' */
  type?: 'likert' | 'multiple_choice' | 'boolean';
  /** For multiple choice questions */
  options?: QuestionOption[];
  /** Whether question is required */
  required?: boolean;
}

// ============================================================================
// COMPONENT PROPS INTERFACES
// ============================================================================

/**
 * Props for the 5-point Likert scale component
 */
export interface LikertScaleProps {
  /** Current selected value (1-5) */
  value?: number;
  /** Callback when value changes */
  onChange: (value: number) => void;
  /** Array of 5 options for the scale */
  options?: QuestionOption[];
  /** Whether to use vertical layout (for accessibility) */
  vertical?: boolean;
  /** Whether the component is disabled */
  disabled?: boolean;
  /** Custom class for styling */
  class?: string;
  /** ID for accessibility */
  id?: string;
  /** Label for accessibility */
  'aria-label'?: string;
}

/**
 * Props for individual question card display
 */
export interface QuestionCardProps {
  /** The question data to display */
  question: QuestionData;
  /** Current question number (1-based) */
  questionNumber: number;
  /** Total number of questions */
  totalQuestions: number;
  /** Current selected value */
  value?: number | string;
  /** Whether this is the active question (for animations) */
  isActive?: boolean;
  /** Animation direction for transitions */
  direction?: 'left' | 'right' | 'none';
  /** Custom class for styling */
  class?: string;
}

/**
 * Props for animated progress indicator
 */
export interface ProgressIndicatorProps {
  /** Current progress (0-100) */
  progress: number;
  /** Current question number */
  current: number;
  /** Total number of questions */
  total: number;
  /** Whether to show percentage text */
  showPercentage?: boolean;
  /** Whether to use segmented view for trait-based assessments */
  segmented?: boolean;
  /** Trait segments for segmented view (e.g., ['R', 'I', 'A', 'S', 'E', 'C']) */
  segments?: string[];
  /** Progress per segment for segmented view */
  segmentProgress?: Record<string, number>;
  /** Custom class for styling */
  class?: string;
}

/**
 * Props for navigation bar component
 */
export interface NavigationBarProps {
  /** Whether previous button should be disabled */
  disablePrevious?: boolean;
  /** Whether next/submit button should be disabled */
  disableNext?: boolean;
  /** Whether this is the last question (shows submit instead of next) */
  isLast?: boolean;
  /** Callback for previous button */
  onPrevious: () => void;
  /** Callback for next/submit button */
  onNext: () => void;
  /** Callback for save & exit button */
  onSaveExit?: () => void;
  /** Custom text for next button */
  nextLabel?: string;
  /** Custom text for previous button */
  previousLabel?: string;
  /** Custom text for save & exit button */
  saveExitLabel?: string;
  /** Whether to show save & exit button */
  showSaveExit?: boolean;
  /** Custom class for styling */
  class?: string;
}

/**
 * Props for the main questionnaire container
 */
export interface QuestionnaireContainerProps {
  /** Array of questions to display */
  questions: QuestionData[];
  /** Current question index (0-based) */
  currentIndex: number;
  /** Current responses keyed by question ID */
  responses: Record<string, number | string>;
  /** Callback when user answers a question */
  onAnswer: (questionId: string, value: number | string) => void;
  /** Callback when user navigates to previous question */
  onPrevious: () => void;
  /** Callback when user navigates to next question */
  onNext: () => void;
  /** Callback when user submits the questionnaire */
  onSubmit: () => void;
  /** Callback when user saves and exits */
  onSaveExit?: () => void;
  /** Callback when user exits without saving */
  onExit?: () => void;
  /** Questionnaire title */
  title?: string;
  /** Questionnaire subtitle/description */
  subtitle?: string;
  /** Whether to use segmented progress for trait-based assessments */
  segmentedProgress?: boolean;
  /** Trait segments for segmented progress */
  traitSegments?: string[];
  /** Progress per trait for segmented view */
  traitProgress?: Record<string, number>;
  /** Custom Likert scale options (defaults to standard 1-5) */
  likertOptions?: QuestionOption[];
  /** Whether to allow keyboard navigation */
  enableKeyboard?: boolean;
  /** Whether to auto-advance to the next question after answering (on all devices) */
  autoAdvance?: boolean;
  /** Aurora background colors [primary, secondary] */
  auroraColors?: [string, string];
  /** Custom class for styling */
  class?: string;
  /** Children for custom content */
  children?: JSX.Element;
}

// ============================================================================
// UTILITY TYPES
// ============================================================================

/**
 * Animation state for question transitions
 */
export interface AnimationState {
  direction: 'left' | 'right' | 'none';
  isAnimating: boolean;
}

/**
 * Questionnaire completion state
 */
export interface CompletionState {
  isComplete: boolean;
  totalAnswered: number;
  totalQuestions: number;
  progress: number;
}

/**
 * Trait scoring result (for assessments like RIASEC)
 */
export interface TraitScore {
  trait: string;
  score: number;
  maxScore: number;
  percentage: number;
}

/**
 * Questionnaire result data
 */
export interface QuestionnaireResult {
  responses: Record<string, number | string>;
  traitScores?: TraitScore[];
  completionTime?: number;
  startedAt: Date;
  completedAt?: Date;
}
