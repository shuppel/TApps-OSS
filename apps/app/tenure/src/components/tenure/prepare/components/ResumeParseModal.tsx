/**
 * ResumeParseModal - Parse progress overlay with animated step indicators
 *
 * Composes sub-components for the full parse flow visualization.
 * All heavy presentation logic lives in parse-modal/ sub-components.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show, createEffect, createSignal } from 'solid-js';
import { Portal } from 'solid-js/web';

import { StepRow } from './parse-modal/StepRow';
import { SectionRow } from './parse-modal/SectionRow';
import { ParseModalHeader } from './parse-modal/ParseModalHeader';
import { ParseProgressBar } from './parse-modal/ParseProgressBar';
import { ResultSummaryGrid } from './parse-modal/ResultSummaryGrid';
import { ModalActions } from './parse-modal/ModalActions';
import { MODAL_KEYFRAMES } from './parse-modal/keyframes';
import type {
  ParseStep,
  SectionProgress,
  ParseResultSummary,
  ParseModalTheme,
} from './parse-modal/types';

export type { ParseStep, SectionProgress, ParseResultSummary, ParseModalTheme };

interface ResumeParseModalProps {
  isOpen: boolean;
  currentStep: ParseStep;
  progress: number;
  statusMessage: string;
  errorMessage?: string;
  resultSummary?: ParseResultSummary;
  sectionProgress?: SectionProgress[];
  onClose: () => void;
  onRetry?: () => void;
  theme: ParseModalTheme;
}

export const ResumeParseModal: Component<ResumeParseModalProps> = (props) => {
  const [animatedProgress, setAnimatedProgress] = createSignal(0);

  createEffect(() => {
    const target = props.progress;
    const start = animatedProgress();
    if (target === start) return;

    const duration = 300;
    const startTime = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      setAnimatedProgress(start + (target - start) * ease);
      if (t < 1) requestAnimationFrame(animate);
    };

    requestAnimationFrame(animate);
  });

  const stepOrder: ParseStep[] = ['upload', 'extract', 'parse', 'complete'];
  const stepIndex = (id: ParseStep) => stepOrder.indexOf(id);
  const isStepComplete = (id: ParseStep) => stepIndex(id) < stepIndex(props.currentStep);

  return (
    <Portal>
      <Show when={props.isOpen}>
        <div
          style={{
            position: 'fixed',
            inset: 0,
            'z-index': 9999,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            background: 'rgba(0, 0, 0, 0.6)',
            'backdrop-filter': 'blur(4px)',
            animation: 'fadeIn 0.2s ease-out',
          }}
          onClick={(e) => {
            if (
              e.target === e.currentTarget &&
              (props.currentStep === 'complete' || props.currentStep === 'error')
            ) {
              props.onClose();
            }
          }}
        >
          <div
            style={{
              width: '90%',
              'max-width': '520px',
              background: props.theme.colors.surface || props.theme.colors.background,
              'border-radius': '20px',
              padding: '40px 32px',
              'box-shadow': '0 24px 48px rgba(0,0,0,0.3), 0 0 0 1px rgba(255,255,255,0.05)',
              animation: 'slideUp 0.3s ease-out',
              'text-align': 'center',
            }}
          >
            <ParseModalHeader
              step={props.currentStep}
              statusMessage={props.statusMessage}
              errorMessage={props.errorMessage}
              theme={props.theme}
            />

            <Show when={props.currentStep !== 'error'}>
              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: '12px',
                  'margin-bottom': '32px',
                }}
              >
                <StepRow
                  label="Uploading"
                  description="Sending your resume to the server..."
                  stepNum={1}
                  isComplete={
                    isStepComplete('upload') ||
                    props.currentStep === 'parse' ||
                    props.currentStep === 'complete'
                  }
                  isCurrent={props.currentStep === 'upload'}
                  theme={props.theme}
                />
                <StepRow
                  label="Extracting"
                  description="Reading text from your document..."
                  stepNum={2}
                  isComplete={
                    isStepComplete('extract') ||
                    props.currentStep === 'parse' ||
                    props.currentStep === 'complete'
                  }
                  isCurrent={props.currentStep === 'extract'}
                  theme={props.theme}
                />

                <Show
                  when={props.sectionProgress && props.sectionProgress.length > 0}
                  fallback={
                    <StepRow
                      label="Analyzing"
                      description="AI is parsing your resume..."
                      stepNum={3}
                      isComplete={props.currentStep === 'complete'}
                      isCurrent={props.currentStep === 'parse'}
                      showDots={props.currentStep === 'parse'}
                      theme={props.theme}
                    />
                  }
                >
                  <div
                    style={{
                      padding: '16px',
                      'border-radius': '12px',
                      background: `${props.theme.colors.primary}08`,
                      border: `1px solid ${props.theme.colors.primary}20`,
                    }}
                  >
                    <div
                      style={{
                        'font-size': '14px',
                        'font-weight': 600,
                        color: props.theme.colors.text,
                        'margin-bottom': '12px',
                        display: 'flex',
                        'align-items': 'center',
                        gap: '8px',
                      }}
                    >
                      <span
                        style={{
                          width: '24px',
                          height: '24px',
                          'border-radius': '50%',
                          background: props.theme.colors.primary,
                          color: 'white',
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'center',
                          'font-size': '12px',
                          'font-weight': 700,
                        }}
                      >
                        3
                      </span>
                      AI Analysis (Parallel)
                    </div>
                    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
                      <For each={props.sectionProgress}>
                        {(section) => <SectionRow section={section} theme={props.theme} />}
                      </For>
                    </div>
                  </div>
                </Show>

                <Show when={props.currentStep === 'complete'}>
                  <StepRow
                    label="Complete"
                    description="Your resume has been successfully parsed!"
                    stepNum={props.sectionProgress && props.sectionProgress.length > 0 ? 4 : 3}
                    isComplete={true}
                    isCurrent={false}
                    theme={props.theme}
                  />
                </Show>
              </div>
            </Show>

            <Show when={props.currentStep !== 'complete' && props.currentStep !== 'error'}>
              <ParseProgressBar progress={animatedProgress()} theme={props.theme} />
            </Show>

            <Show when={props.currentStep === 'complete' && props.resultSummary}>
              <ResultSummaryGrid summary={props.resultSummary!} theme={props.theme} />
            </Show>

            <ModalActions
              step={props.currentStep}
              onClose={props.onClose}
              onRetry={props.onRetry}
              theme={props.theme}
            />
          </div>

          <style>{MODAL_KEYFRAMES}</style>
        </div>
      </Show>
    </Portal>
  );
};

export default ResumeParseModal;
