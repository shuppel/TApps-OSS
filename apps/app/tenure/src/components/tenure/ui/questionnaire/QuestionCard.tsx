/**
 * QuestionCard - Question Display Component
 *
 * S-tier question display with:
 * - Clear visual hierarchy (number < stem < question)
 * - Glassmorphic card styling
 * - Smooth fade transitions between questions
 * - Mobile-optimized typography
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Show, createSignal, createEffect } from 'solid-js';
import type { Component } from 'solid-js';

import { useMobile } from '@/components/tenure/lib/use-mobile';
import { questionnaireTokens } from './tokens';
import type { QuestionCardProps } from './types';

const { typography, spacing, glass, animation } = questionnaireTokens;

/**
 * Question Card Component
 *
 * Displays a single question with:
 * - Question number indicator
 * - Optional question stem
 * - Question text with proper typography
 * - Smooth transitions between questions
 */
export const QuestionCard: Component<QuestionCardProps> = (props) => {
  const isMobile = useMobile();
  const [isVisible, setIsVisible] = createSignal(true);
  const [displayQuestion, setDisplayQuestion] = createSignal(props.question);

  // Handle question change with fade transition
  createEffect(() => {
    const newQuestion = props.question;
    const currentDisplay = displayQuestion();

    if (newQuestion.id !== currentDisplay.id) {
      // Fade out
      setIsVisible(false);

      // Change question and fade in
      setTimeout(() => {
        setDisplayQuestion(newQuestion);
        setIsVisible(true);
      }, parseInt(animation.normal));
    }
  });

  // Calculate slide transform based on direction
  const slideTransform = () => {
    if (!props.isActive) {
      switch (props.direction) {
        case 'left':
          return 'translateX(-30px)';
        case 'right':
          return 'translateX(30px)';
        default:
          return 'translateX(0)';
      }
    }
    return 'translateX(0)';
  };

  return (
    <div
      style={{
        width: '100%',
        'max-width': isMobile() ? '100%' : '680px',
        ...glass.questionCard,
        padding: isMobile() ? spacing.cardPadding.mobile : spacing.cardPadding.desktop,
        opacity: isVisible() ? 1 : 0,
        transform: slideTransform(),
        transition: `opacity ${animation.normal} ${animation.easing.smooth}, transform ${animation.normal} ${animation.easing.slide}`,
      }}
      role="region"
      aria-labelledby={`question-text-${displayQuestion().id}`}
    >
      {/* Question Number Indicator */}
      <div
        style={{
          'font-size': isMobile()
            ? typography.questionNumber.mobile
            : typography.questionNumber.desktop,
          'font-weight': typography.questionNumber.weight,
          'line-height': typography.questionNumber.lineHeight,
          'letter-spacing': typography.questionNumber.letterSpacing,
          color: typography.questionNumber.color,
          'margin-bottom': spacing.sm,
          'text-transform': 'uppercase',
        }}
      >
        Question {props.questionNumber} of {props.totalQuestions}
      </div>

      {/* Question Stem (if provided) */}
      <Show when={displayQuestion().stem}>
        <div
          style={{
            'font-size': isMobile()
              ? typography.questionStem.mobile
              : typography.questionStem.desktop,
            'font-weight': typography.questionStem.weight,
            'line-height': typography.questionStem.lineHeight,
            'letter-spacing': typography.questionStem.letterSpacing,
            color: typography.questionStem.color,
            'margin-bottom': spacing.md,
            'padding-bottom': spacing.md,
            'border-bottom': '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          {displayQuestion().stem}
        </div>
      </Show>

      {/* Question Text */}
      <h2
        id={`question-text-${displayQuestion().id}`}
        style={{
          'font-size': isMobile()
            ? typography.questionText.mobile
            : typography.questionText.desktop,
          'font-weight': typography.questionText.weight,
          'line-height': typography.questionText.lineHeight,
          'letter-spacing': typography.questionText.letterSpacing,
          color: typography.questionText.color,
          margin: '0',
          'text-align': 'center',
        }}
      >
        {displayQuestion().text}
      </h2>
    </div>
  );
};
