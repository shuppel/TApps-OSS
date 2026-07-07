/**
 * RiasecAssessment Component
 *
 * O*NET Interest Profiler (RIASEC) assessment using the QuestionnaireContainer.
 * 60 questions with 5-point Likert scale measuring 6 interest areas.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, onMount } from 'solid-js';
import { XCircle, SmileySad, SmileyMeh, Smiley, Heart } from 'phosphor-solid';
import {
  QuestionnaireContainer,
  QuestionData,
  QuestionOption,
} from '@/components/tenure/ui/questionnaire';
import { calculateRiasecScores, getLocalQuestions } from '../../../data/riasec-questions';
import { logger } from '@shared/auth'
import { loadFromEngine, saveWithBackupEngine } from '@shared/sync'

const RIASEC_ANSWERS_LEGACY_KEY = 'tenure_riasec_answers';
const RIASEC_ANSWERS_ENGINE_PATH = 'tenure.discover.riasecAnswers';
const RIASEC_SCORES_ENGINE_PATH = 'tenure.discover.riasecScores';

export interface RiasecAssessmentProps {
  onComplete: () => void;
  onCancel: () => void;
  currentThemeGradient?: string;
  currentThemePrimary?: string;
  currentThemeTextOnPrimary?: string;
}

const RESPONSE_OPTIONS: QuestionOption[] = [
  { value: 1, label: 'Strongly Dislike', shortLabel: 'Dislike', color: '#EF4444', icon: XCircle },
  { value: 2, label: 'Dislike', shortLabel: 'Somewhat', color: '#F97316', icon: SmileySad },
  { value: 3, label: 'Unsure', shortLabel: 'Neutral', color: '#EAB308', icon: SmileyMeh },
  { value: 4, label: 'Like', shortLabel: 'Agree', color: '#22C55E', icon: Smiley },
  { value: 5, label: 'Strongly Like', shortLabel: 'Strongly', color: '#10B981', icon: Heart },
];

export const RiasecAssessment: Component<RiasecAssessmentProps> = (props) => {
  const [currentIndex, setCurrentIndex] = createSignal(0);
  const [answers, setAnswers] = createSignal<string[]>(new Array(60).fill('?'));

  // Load existing answers if resuming
  onMount(() => {
    let parsedAnswers: string[] | null = null;
    try {
      const fromEngine = loadFromEngine<string[]>(RIASEC_ANSWERS_ENGINE_PATH, [], false);
      if (fromEngine.length > 0) {
        parsedAnswers = fromEngine;
      } else {
        const legacy = localStorage.getItem(RIASEC_ANSWERS_LEGACY_KEY);
        if (legacy) {
          const parsed = JSON.parse(legacy);
          if (Array.isArray(parsed) && parsed.length === 60) {
            parsedAnswers = parsed;
            queueMicrotask(() => {
              try {
                saveWithBackupEngine(RIASEC_ANSWERS_ENGINE_PATH, parsed);
              } catch {
                // ignore seed failure
              }
            });
          }
        }
      }
    } catch (e) {
      logger.storage.error('Failed to load RIASEC answers:', e);
    }

    if (parsedAnswers) {
      setAnswers(parsedAnswers);
      const firstUnanswered = parsedAnswers.findIndex((a: string) => a === '?');
      if (firstUnanswered !== -1) {
        setCurrentIndex(firstUnanswered);
      }
    }
  });

  // Convert local questions to QuestionData format
  const localQuestions = getLocalQuestions();
  const questions: QuestionData[] = localQuestions.map((q) => ({
    id: String(q.index),
    text: q.text,
    trait: q.area,
    type: 'likert',
  }));

  // Map answers array to responses object keyed by question ID
  const responses = () => {
    const resp: Record<string, number> = {};
    answers().forEach((answer, idx) => {
      if (answer !== '?') {
        const questionId = String(idx + 1);
        resp[questionId] = parseInt(answer, 10);
      }
    });
    return resp;
  };

  // Save answers to engine
  const saveAnswers = (newAnswers: string[]) => {
    try {
      saveWithBackupEngine(RIASEC_ANSWERS_ENGINE_PATH, newAnswers);
    } catch (e) {
      logger.storage.error('Failed to save RIASEC answers:', e);
    }
  };

  // Handle answer selection
  const handleAnswer = (questionId: string, value: number | string) => {
    const numericValue = typeof value === 'string' ? parseInt(value, 10) : value;
    const idx = parseInt(questionId, 10) - 1;
    const newAnswers = [...answers()];
    newAnswers[idx] = String(numericValue);
    setAnswers(newAnswers);
    saveAnswers(newAnswers);
  };

  // Navigate to previous question
  const handlePrevious = () => {
    if (currentIndex() > 0) {
      setCurrentIndex(currentIndex() - 1);
    }
  };

  // Navigate to next question
  const handleNext = () => {
    if (currentIndex() < 59) {
      setCurrentIndex(currentIndex() + 1);
    }
  };

  // Submit assessment - works offline using local calculation
  const handleSubmit = () => {
    const currentAnswers = answers();
    const allAnswered = currentAnswers.every((a) => a !== '?');

    if (!allAnswered) {
      logger.root.warn('[RIASEC] Cannot submit: not all questions answered');
      return;
    }

    // Calculate scores locally (no API required - works offline)
    const scores = calculateRiasecScores(currentAnswers);

    if (!scores) {
      logger.root.error('[RIASEC] Score calculation failed - answers may be invalid');
      return;
    }

    // Save scores to engine (REQUIRED for parent component to load them)
    try {
      saveWithBackupEngine(RIASEC_SCORES_ENGINE_PATH, scores);
      logger.root.info('[RIASEC] Scores saved to engine - completing assessment');
    } catch (e) {
      logger.storage.error('Failed to save RIASEC scores:', e);
      // Continue anyway - attempt to complete
    }

    // Notify parent - this transitions to results view
    props.onComplete();
  };

  // Save and exit
  const handleSaveExit = () => {
    props.onCancel();
  };

  // Extract aurora colors from theme gradient if provided
  const auroraColors = (): [string, string] | undefined => {
    if (!props.currentThemeGradient) return undefined;
    return ['#F59E0B', '#EF4444']; // amber, red - warm tones for interests
  };

  // Trait segments for RIASEC
  const traitSegments = [
    'realistic',
    'investigative',
    'artistic',
    'social',
    'enterprising',
    'conventional',
  ];

  return (
    <QuestionnaireContainer
      title="Interest Profiler"
      subtitle="Discover your RIASEC work interest profile"
      questions={questions}
      currentIndex={currentIndex()}
      responses={responses()}
      onAnswer={handleAnswer}
      onPrevious={handlePrevious}
      onNext={handleNext}
      onSubmit={handleSubmit}
      onSaveExit={handleSaveExit}
      likertOptions={RESPONSE_OPTIONS}
      segmentedProgress={true}
      traitSegments={traitSegments}
      enableKeyboard={true}
      autoAdvance={true}
      auroraColors={auroraColors()}
    />
  );
};
