/**
 * QuestionnaireContainer - Fixed Viewport Questionnaire Layout
 *
 * S-tier questionnaire container with:
 * - Fixed viewport (no scrolling required)
 * - Full-height flex column layout
 * - Aurora mesh background support
 * - Mobile-first responsive design
 * - Keyboard navigation support
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, onMount, onCleanup, Show } from 'solid-js';
import type { Component } from 'solid-js';
import { X } from 'phosphor-solid';

import { useMobile } from '@/components/tenure/lib/use-mobile';
import { maxAurora, maximalist } from '@/theme/maximalist';
import { questionnaireTokens } from './tokens';
import type { QuestionnaireContainerProps } from './types';

import { QuestionCard } from './QuestionCard';
import { LikertScale } from './LikertScale';
import { ProgressIndicator } from './ProgressIndicator';
import { NavigationBar } from './NavigationBar';

// Destructure tokens for cleaner usage
const { safeArea, spacing, typography, colors, glass } = questionnaireTokens;

/**
 * Main Questionnaire Container Component
 *
 * Provides a fixed viewport questionnaire experience with:
 * - No scrolling required (all content fits in viewport)
 * - Aurora mesh background
 * - Progress indicator in header
 * - Question card in main area
 * - Answer options in footer
 * - Keyboard navigation (arrow keys, number keys)
 */
export const QuestionnaireContainer: Component<QuestionnaireContainerProps> = (props) => {
  const isMobile = useMobile();

  // Animation direction for question transitions
  const [direction, setDirection] = createSignal<'left' | 'right' | 'none'>('none');
  const [isAnimating, setIsAnimating] = createSignal(false);

  // Create reactive accessor for currentIndex to ensure reactivity tracking
  const currentIndex = () => props.currentIndex;

  // Calculate progress - reactive memo that re-computes when currentIndex changes
  const progress = () => {
    if (props.questions.length === 0) return 0;
    return Math.round((currentIndex() / props.questions.length) * 100);
  };

  // Get current question - reactive accessor
  const currentQuestion = () => props.questions[currentIndex()] || null;

  // Get current response value
  const currentValue = () => {
    const q = currentQuestion();
    return q ? props.responses[q.id] : undefined;
  };

  // Check if current question is answered
  const isAnswered = () => currentValue() !== undefined;

  // Check if we're on the last question - reactive
  const isLastQuestion = () => currentIndex() === props.questions.length - 1;

  // Calculate trait progress for segmented view
  const calculateTraitProgress = () => {
    if (!props.segmentedProgress || !props.traitSegments) return {};

    const progress: Record<string, number> = {};
    props.traitSegments.forEach((trait) => {
      const traitQuestions = props.questions.filter((q) => q.trait === trait);
      const answered = traitQuestions.filter((q) => props.responses[q.id] !== undefined).length;
      progress[trait] = traitQuestions.length > 0 ? (answered / traitQuestions.length) * 100 : 0;
    });
    return progress;
  };

  // Handle keyboard navigation
  const handleKeyDown = (e: KeyboardEvent) => {
    if (props.enableKeyboard === false) return;

    // Number keys 1-5 for Likert responses
    if (e.key >= '1' && e.key <= '5') {
      const value = parseInt(e.key, 10);
      const q = currentQuestion();
      if (q && q.type !== 'multiple_choice') {
        props.onAnswer(q.id, value);
        // Auto-advance after short delay
        setTimeout(() => handleNext(), 300);
      }
      return;
    }

    // Arrow keys for navigation
    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault();
        handlePrevious();
        break;
      case 'ArrowRight':
      case 'Enter':
        e.preventDefault();
        if (isAnswered()) handleNext();
        break;
      case 'Escape':
        e.preventDefault();
        props.onSaveExit?.();
        break;
    }
  };

  // Navigation handlers with animation
  const handlePrevious = () => {
    if (currentIndex() > 0) {
      setDirection('right');
      setIsAnimating(true);
      setTimeout(() => {
        props.onPrevious();
        setIsAnimating(false);
      }, 150);
    }
  };

  const handleNext = () => {
    const idx = currentIndex();
    const total = props.questions.length;

    if (idx < total - 1) {
      setDirection('left');
      setIsAnimating(true);
      setTimeout(() => {
        props.onNext();
        setIsAnimating(false);
      }, 150);
    } else if (isAnswered() && idx === total - 1) {
      // On last question and answered - submit
      props.onSubmit();
    }
  };

  const handleAnswer = (value: number) => {
    const q = currentQuestion();
    if (q) {
      props.onAnswer(q.id, value);
      // Auto-advance on mobile after selection (or if explicitly enabled)
      if (isMobile() || props.autoAdvance) {
        setTimeout(() => handleNext(), 400);
      }
    }
  };

  // Setup keyboard listeners
  onMount(() => {
    if (props.enableKeyboard !== false) {
      window.addEventListener('keydown', handleKeyDown);
    }
  });

  onCleanup(() => {
    window.removeEventListener('keydown', handleKeyDown);
  });

  // Aurora colors (default to violet/cyan if not provided)
  const auroraPrimary = () => props.auroraColors?.[0] || maxAurora.defaultPrimary;
  const auroraSecondary = () => props.auroraColors?.[1] || maxAurora.defaultSecondary;

  return (
    <div
      style={{
        position: 'fixed',
        inset: '0',
        display: 'flex',
        'flex-direction': 'column',
        width: '100%',
        height: '100%',
        'max-width': '100%',
        margin: '0',
        background: maximalist.colors.background,
        'font-family': typography.questionText.weight,
        overflow: 'hidden',
      }}
    >
      {/* Aurora Mesh Background */}
      <div
        style={{
          position: 'absolute',
          inset: '0',
          'z-index': '0',
          background: maxAurora.mesh(auroraPrimary(), auroraSecondary()),
          'pointer-events': 'none',
        }}
      />

      {/* Animated Aurora Orbs */}
      <div
        style={{
          position: 'absolute',
          ...maxAurora.orbs.top(auroraPrimary()),
          'z-index': '0',
          'pointer-events': 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          ...maxAurora.orbs.right(auroraSecondary()),
          'z-index': '0',
          'pointer-events': 'none',
        }}
      />

      {/* Header - Progress Indicator */}
      <header
        style={{
          position: 'relative',
          'z-index': '10',
          display: 'flex',
          'flex-direction': 'column',
          gap: spacing.md,
          padding: `${safeArea.padding.top} ${isMobile() ? spacing.container.mobile : spacing.container.desktop} ${spacing.lg}`,
          'flex-shrink': '0',
        }}
      >
        {/* Top Bar - Exit & Title */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'space-between',
            width: '100%',
          }}
        >
          {/* Exit Button */}
          <Show when={props.onExit || props.onSaveExit}>
            <button
              onClick={() => props.onSaveExit?.() || props.onExit?.()}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                width: isMobile() ? '40px' : '44px',
                height: isMobile() ? '40px' : '44px',
                'border-radius': '10px',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                background: 'rgba(255, 255, 255, 0.05)',
                color: colors.text.secondary,
                cursor: 'pointer',
                transition: 'all 200ms ease',
                'flex-shrink': '0',
              }}
              aria-label="Save and exit"
              title="Save and exit (Esc)"
            >
              <X size={20} weight="bold" />
            </button>
          </Show>

          {/* Title */}
          <Show when={props.title}>
            <h1
              style={{
                'font-size': isMobile() ? typography.title.mobile : typography.title.desktop,
                'font-weight': typography.title.weight,
                color: typography.title.color,
                margin: '0',
                'text-align': 'center',
                'flex-grow': '1',
              }}
            >
              {props.title}
            </h1>
          </Show>

          {/* Spacer for alignment */}
          <div style={{ width: isMobile() ? '40px' : '44px', 'flex-shrink': '0' }} />
        </div>

        {/* Subtitle */}
        <Show when={props.subtitle}>
          <p
            style={{
              'font-size': isMobile() ? typography.subtitle.mobile : typography.subtitle.desktop,
              'font-weight': typography.subtitle.weight,
              color: typography.subtitle.color,
              margin: '0',
              'text-align': 'center',
            }}
          >
            {props.subtitle}
          </p>
        </Show>

        {/* Progress Indicator */}
        <ProgressIndicator
          progress={progress()}
          current={currentIndex() + 1}
          total={props.questions.length}
          showPercentage={!isMobile()}
          segmented={props.segmentedProgress}
          segments={props.traitSegments}
          segmentProgress={calculateTraitProgress()}
        />
      </header>

      {/* Main Content - Question Card */}
      <main
        style={{
          position: 'relative',
          'z-index': '10',
          display: 'flex',
          'flex-direction': 'column',
          'align-items': 'center',
          'justify-content': 'center',
          'flex-grow': '1',
          padding: `0 ${isMobile() ? spacing.container.mobile : spacing.container.desktop}`,
          'min-height': '0',
          overflow: 'hidden',
        }}
      >
        <Show when={currentQuestion()}>
          {(question) => (
            <QuestionCard
              question={question()}
              questionNumber={currentIndex() + 1}
              totalQuestions={props.questions.length}
              value={currentValue()}
              direction={direction()}
              isActive={!isAnimating()}
            />
          )}
        </Show>
      </main>

      {/* Footer - Answer Options & Navigation */}
      <footer
        style={{
          position: 'relative',
          'z-index': '10',
          display: 'flex',
          'flex-direction': 'column',
          gap: spacing.lg,
          padding: `${spacing.xl} ${isMobile() ? spacing.container.mobile : spacing.container.desktop} ${safeArea.padding.bottom}`,
          'flex-shrink': '0',
          ...glass.navContainer,
        }}
      >
        {/* Answer Area - Likert Scale */}
        <div
          style={{
            display: 'flex',
            'justify-content': 'center',
            width: '100%',
          }}
        >
          <Show when={currentQuestion()}>
            {(question) => (
              <LikertScale
                value={typeof currentValue() === 'number' ? (currentValue() as number) : undefined}
                onChange={handleAnswer}
                options={props.likertOptions || questionnaireTokens.defaultLikertOptions}
                vertical={false}
                id={`question-${question().id}`}
                aria-label={`Response options for question ${currentIndex() + 1}`}
              />
            )}
          </Show>
        </div>

        {/* Navigation Bar */}
        <NavigationBar
          disablePrevious={currentIndex() === 0}
          disableNext={!isAnswered()}
          isLast={isLastQuestion()}
          onPrevious={handlePrevious}
          onNext={handleNext}
          onSaveExit={props.onSaveExit}
          showSaveExit={!isMobile()}
          nextLabel={isLastQuestion() ? 'Submit' : undefined}
        />
      </footer>
    </div>
  );
};
