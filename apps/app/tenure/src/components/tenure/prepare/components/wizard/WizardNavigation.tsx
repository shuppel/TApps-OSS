/**
 * WizardNavigation - Bottom navigation bar for wizards
 *
 * Provides back/next buttons, progress dots, and mobile-optimized
 * touch targets (48px+). Used across all AI-powered wizards.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, JSX } from 'solid-js';
import { ArrowLeft, ArrowRight } from 'phosphor-solid';
import { useMobile } from '../../../lib/use-mobile';
import { mobileTokens } from '@/theme/mobile-tokens';
import { Row } from '@shared/ui'
import type { WizardNavigationProps } from './types';

export const WizardNavigation: Component<WizardNavigationProps> = (props) => {
  const isMobile = useMobile();

  // Default labels
  const backLabel = () => props.backLabel || 'Back';
  const nextLabel = () => {
    if (props.nextLabel) return props.nextLabel;
    if (props.currentStep === props.totalSteps) return 'Generate';
    return 'Continue';
  };

  // Determine if we should show the back button
  const showBack = () => props.showBack !== false && props.currentStep > 1;

  // Button styles
  const buttonPrimary = (): JSX.CSSProperties => ({
    padding: isMobile() ? '14px 20px' : '14px 24px',
    background: props.theme.colors.primary,
    border: 'none',
    'border-radius': mobileTokens.radii.md,
    color: props.theme.colors.background,
    'font-size': mobileTokens.fontSize.base,
    'font-family': props.theme.fonts.body,
    'font-weight': mobileTokens.fontWeight.semibold,
    cursor: props.canProceed && !props.isGenerating ? 'pointer' : 'not-allowed',
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    gap: '8px',
    transition: 'all 0.15s ease',
    'min-height': mobileTokens.touchTargets.minimum,
    opacity: props.canProceed && !props.isGenerating ? 1 : 0.5,
    flex: isMobile() ? 2 : 'none',
    'white-space': 'nowrap',
  });

  const buttonSecondary = (): JSX.CSSProperties => ({
    padding: isMobile() ? '14px 20px' : '14px 24px',
    background: 'transparent',
    border: `1px solid ${props.theme.colors.border}`,
    'border-radius': mobileTokens.radii.md,
    color: props.theme.colors.text,
    'font-size': mobileTokens.fontSize.base,
    'font-family': props.theme.fonts.body,
    'font-weight': mobileTokens.fontWeight.medium,
    cursor: 'pointer',
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    gap: '8px',
    transition: 'all 0.15s ease',
    'min-height': mobileTokens.touchTargets.minimum,
    flex: isMobile() ? 1 : 'none',
    'white-space': 'nowrap',
  });

  // Progress dots container
  const dotsContainerStyle = (): JSX.CSSProperties => ({
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    gap: '8px',
    padding: '8px 0',
  });

  // Individual dot style
  const dotStyle = (index: number): JSX.CSSProperties => {
    const isActive = index + 1 === props.currentStep;
    const isCompleted = index + 1 < props.currentStep;

    return {
      width: isActive ? '24px' : '8px',
      height: '8px',
      'border-radius': '4px',
      background: isActive
        ? props.theme.colors.primary
        : isCompleted
          ? `${props.theme.colors.primary}60`
          : props.theme.colors.border,
      transition: 'all 0.2s ease',
      cursor: 'pointer',
    };
  };

  // Navigation container style
  const containerStyle = (): JSX.CSSProperties => ({
    display: 'flex',
    'flex-direction': 'column',
    gap: '12px',
    padding: isMobile() ? '12px 16px' : '16px 24px',
    'border-top': `1px solid ${props.theme.colors.border}`,
    'flex-shrink': 0,
    background: props.theme.colors.surface,
  });

  return (
    <div style={containerStyle()}>
      {/* Progress Dots (hidden on mobile if space is tight) */}
      <Show when={props.totalSteps > 1 && !isMobile()}>
        <div style={dotsContainerStyle()}>
          <For each={Array.from({ length: props.totalSteps }, (_, i) => i)}>
            {(index) => (
              <div
                style={dotStyle(index)}
                onClick={() => {
                  // Allow clicking to navigate to completed steps
                  if (index + 1 < props.currentStep) {
                    // Navigate backward to this step
                    const stepsToGoBack = props.currentStep - (index + 1);
                    for (let i = 0; i < stepsToGoBack; i++) {
                      props.onBack();
                    }
                  }
                }}
                title={`Step ${index + 1}`}
              />
            )}
          </For>
        </div>
      </Show>

      {/* Navigation Buttons */}
      <Row
        gap="md"
        style={{
          'justify-content': 'space-between',
          width: '100%',
        }}
      >
        <Show when={showBack()}>
          <button
            onClick={props.onBack}
            disabled={props.isGenerating}
            style={{
              ...buttonSecondary(),
              opacity: props.isGenerating ? 0.5 : 1,
              cursor: props.isGenerating ? 'not-allowed' : 'pointer',
            }}
          >
            <ArrowLeft size={18} />
            <span>{backLabel()}</span>
          </button>
        </Show>

        <button
          onClick={props.onNext}
          disabled={!props.canProceed || props.isGenerating}
          style={buttonPrimary()}
        >
          <Show when={!props.isGenerating}>
            <span>{nextLabel()}</span>
            <ArrowRight size={18} />
          </Show>
          <Show when={props.isGenerating}>
            <span>Processing...</span>
          </Show>
        </button>
      </Row>
    </div>
  );
};

export default WizardNavigation;
