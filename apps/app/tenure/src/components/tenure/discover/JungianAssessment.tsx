/**
 * JungianAssessment Component (Refactored)
 *
 * OEJTS (Open-Source Jung Type Scales) assessment using the QuestionnaireContainer.
 * 32 questions with 5-point Likert scale measuring 4 dichotomies.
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
import {
  calculateJungianProfile,
  saveJungianAnswers,
  saveJungianProfile,
  loadJungianAnswers,
  OEJTS_QUESTIONS,
} from '../services/jungian';
import { OejtsAnswer } from '../../../schemas/jungian.schema';

export interface JungianAssessmentProps {
  onComplete: () => void;
  onCancel: () => void;
  currentThemeGradient?: string;
  currentThemePrimary?: string;
  currentThemeTextOnPrimary?: string;
}

const RESPONSE_OPTIONS: QuestionOption[] = [
  { value: 1, label: 'Disagree Strongly', shortLabel: 'Disagree', color: '#EF4444', icon: XCircle },
  { value: 2, label: 'Disagree', shortLabel: 'Somewhat', color: '#F97316', icon: SmileySad },
  { value: 3, label: 'Neutral', shortLabel: 'Neutral', color: '#EAB308', icon: SmileyMeh },
  { value: 4, label: 'Agree', shortLabel: 'Agree', color: '#22C55E', icon: Smiley },
  { value: 5, label: 'Agree Strongly', shortLabel: 'Strongly', color: '#10B981', icon: Heart },
];

export const JungianAssessment: Component<JungianAssessmentProps> = (props) => {
  const [currentIndex, setCurrentIndex] = createSignal(0);
  const [answers, setAnswers] = createSignal<OejtsAnswer[]>(new Array(32).fill(null));
  const [_isSubmitting, setIsSubmitting] = createSignal(false);

  // Load existing answers if resuming
  onMount(() => {
    const saved = loadJungianAnswers();
    if (saved && saved.length === 32) {
      setAnswers(saved);
    }
  });

  // Convert OEJTS questions to QuestionData format
  const questions: QuestionData[] = OEJTS_QUESTIONS.map((q) => ({
    id: String(q.id),
    text: q.text,
    trait: q.dichotomy,
    type: 'likert',
  }));

  // Map answers array to responses object keyed by question ID
  const responses = () => {
    const resp: Record<string, number> = {};
    answers().forEach((answer, idx) => {
      if (answer !== null) {
        const questionId = String(OEJTS_QUESTIONS[idx].id);
        resp[questionId] = answer;
      }
    });
    return resp;
  };

  // Check if all questions are answered
  const allAnswered = () => answers().every((a) => a !== null);

  // Handle answer selection
  const handleAnswer = (questionId: string, value: number | string) => {
    const numericValue = typeof value === 'string' ? parseInt(value, 10) : value;
    const newAnswers = [...answers()];
    newAnswers[currentIndex()] = numericValue as OejtsAnswer;
    setAnswers(newAnswers);

    // Save progress
    saveJungianAnswers(newAnswers);
  };

  // Navigate to previous question
  const handlePrevious = () => {
    if (currentIndex() > 0) {
      setCurrentIndex(currentIndex() - 1);
    }
  };

  // Navigate to next question
  const handleNext = () => {
    if (currentIndex() < questions.length - 1) {
      setCurrentIndex(currentIndex() + 1);
    }
  };

  // Submit assessment
  const handleSubmit = () => {
    if (!allAnswered()) return;

    setIsSubmitting(true);

    // Calculate profile
    const profile = calculateJungianProfile(answers());

    // Save results
    saveJungianProfile(profile);

    setTimeout(() => {
      setIsSubmitting(false);
      props.onComplete();
    }, 500);
  };

  // Save and exit
  const handleSaveExit = () => {
    props.onCancel();
  };

  // Extract aurora colors from theme gradient if provided
  const auroraColors = (): [string, string] | undefined => {
    if (!props.currentThemeGradient) return undefined;
    return ['#6366F1', '#8B5CF6']; // indigo, violet
  };

  // Trait segments for Jungian dichotomies
  const traitSegments = ['EI', 'SN', 'TF', 'JP'];

  return (
    <QuestionnaireContainer
      title="Jungian Type Assessment"
      subtitle="Discover your personality type"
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
      auroraColors={auroraColors()}
    />
  );
};
