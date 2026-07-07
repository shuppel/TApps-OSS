/**
 * OceanAssessment Component (Refactored)
 *
 * Big Five (OCEAN) personality assessment using the new QuestionnaireContainer.
 * 44 questions with 5-point Likert scale.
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
import { BFI_QUESTIONS_SORTED, BFI_QUESTION_STEM } from '../../../data/bfi-questions';
import {
  calculateOceanProfile,
  saveOceanAnswers,
  saveOceanProfile,
  loadOceanAnswers,
} from '../services/ocean';
import { findOceanArchetype } from '../../../data/ocean-archetypes';
import { BfiAnswer } from '../../../schemas/ocean.schema';

export interface OceanAssessmentProps {
  onComplete: () => void;
  onCancel: () => void;
  currentThemeGradient?: string;
  currentThemePrimary?: string;
  currentThemeTextOnPrimary?: string;
}

const RESPONSE_OPTIONS: QuestionOption[] = [
  { value: 1, label: 'Strongly Disagree', shortLabel: 'Disagree', color: '#EF4444', icon: XCircle },
  { value: 2, label: 'Disagree', shortLabel: 'Somewhat', color: '#F97316', icon: SmileySad },
  { value: 3, label: 'Neutral', shortLabel: 'Neutral', color: '#EAB308', icon: SmileyMeh },
  { value: 4, label: 'Agree', shortLabel: 'Agree', color: '#22C55E', icon: Smiley },
  { value: 5, label: 'Strongly Agree', shortLabel: 'Strongly', color: '#10B981', icon: Heart },
];

export const OceanAssessment: Component<OceanAssessmentProps> = (props) => {
  const [currentIndex, setCurrentIndex] = createSignal(0);
  const [answers, setAnswers] = createSignal<BfiAnswer[]>(new Array(44).fill(null));
  const [_isSubmitting, setIsSubmitting] = createSignal(false);

  // Load existing answers if resuming
  onMount(() => {
    const saved = loadOceanAnswers();
    if (saved && saved.length === 44) {
      setAnswers(saved);
    }
  });

  // Convert BFI questions to QuestionData format
  const questions: QuestionData[] = BFI_QUESTIONS_SORTED.map((q) => ({
    id: String(q.id),
    text: q.text,
    trait: q.trait,
    reversed: q.reversed,
    stem: BFI_QUESTION_STEM,
    type: 'likert',
  }));

  // Map answers array to responses object keyed by question ID
  const responses = () => {
    const resp: Record<string, number> = {};
    answers().forEach((answer, idx) => {
      if (answer !== null) {
        const questionId = String(BFI_QUESTIONS_SORTED[idx].id);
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
    newAnswers[currentIndex()] = numericValue as BfiAnswer;
    setAnswers(newAnswers);

    // Save progress
    saveOceanAnswers(newAnswers);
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
    const profile = calculateOceanProfile(answers());

    // Find archetype
    const archetype = findOceanArchetype(profile);

    // Save results
    saveOceanProfile(profile, {
      id: archetype.id,
      title: archetype.title,
      description: archetype.description,
    });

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
    return ['#8B5CF6', '#06B6D4']; // violet, cyan
  };

  // Trait segments for OCEAN
  const traitSegments = [
    'openness',
    'conscientiousness',
    'extraversion',
    'agreeableness',
    'neuroticism',
  ];

  return (
    <QuestionnaireContainer
      title="Big Five Assessment"
      subtitle="Discover your personality profile"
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
