/**
 * WizardStepContainer - Animated step wrapper for wizards
 *
 * Provides fade/slide transitions between steps with consistent
 * padding and spacing. Handles step validation states visually.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX, createSignal, createEffect, Show } from 'solid-js';
import { useMobile } from '../../../lib/use-mobile';
import { mobileTokens } from '@/theme/mobile-tokens';
import { Column } from '@shared/ui'
import type { WizardStepContainerProps } from './types';

// Animation keyframes
const stepAnimations = `
  @keyframes step-enter-forward {
    from {
      opacity: 0;
      transform: translateX(20px);
    }
    to {
      opacity: 1;
      transform: translateX(0);
    }
  }

  @keyframes step-enter-backward {
    from {
      opacity: 0;
      transform: translateX(-20px);
    }
    to {
      opacity: 1;
      transform: translateX(0);
    }
  }

  @keyframes step-exit-forward {
    from {
      opacity: 1;
      transform: translateX(0);
    }
    to {
      opacity: 0;
      transform: translateX(-20px);
    }
  }

  @keyframes step-exit-backward {
    from {
      opacity: 1;
      transform: translateX(0);
    }
    to {
      opacity: 0;
      transform: translateX(20px);
    }
  }

  @keyframes fade-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
`;

export const WizardStepContainer: Component<WizardStepContainerProps> = (props) => {
  const isMobile = useMobile();
  const [isVisible, setIsVisible] = createSignal(props.isActive);
  const [animationClass, setAnimationClass] = createSignal('');

  // Handle enter/exit animations
  createEffect(() => {
    if (props.isActive) {
      setIsVisible(true);
      // Small delay to ensure DOM is ready before animating in
      setTimeout(() => {
        setAnimationClass(
          props.direction === 'forward' ? 'step-enter-forward' : 'step-enter-backward'
        );
      }, 10);
    } else {
      setAnimationClass(props.direction === 'forward' ? 'step-exit-forward' : 'step-exit-backward');
      // Hide after animation completes
      setTimeout(() => {
        if (!props.isActive) {
          setIsVisible(false);
        }
      }, 250);
    }
  });

  // Container styles
  const containerStyle = (): JSX.CSSProperties => ({
    display: isVisible() ? 'flex' : 'none',
    'flex-direction': 'column',
    flex: 1,
    overflow: 'auto',
    '-webkit-overflow-scrolling': 'touch',
    padding: isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
    animation: `${animationClass()} 0.25s ease-out forwards`,
  });

  return (
    <>
      <style>{stepAnimations}</style>
      <Column gap="lg" style={containerStyle()}>
        {props.children}
      </Column>
    </>
  );
};

// ============================================================================
// STEP VALIDATION INDICATOR
// ============================================================================

/**
 * Props for the StepValidationIndicator component
 */
interface StepValidationIndicatorProps {
  isValid: boolean;
  message?: string;
  theme: { colors: { success: string; error: string; textMuted: string } };
}

/**
 * Visual indicator for step validation state
 */
export const StepValidationIndicator: Component<StepValidationIndicatorProps> = (props) => {
  const isMobile = useMobile();

  const containerStyle = (): JSX.CSSProperties => ({
    display: 'flex',
    'align-items': 'center',
    gap: '8px',
    padding: isMobile() ? '8px 12px' : '10px 14px',
    'border-radius': mobileTokens.radii.md,
    background: props.isValid ? `${props.theme.colors.success}15` : `${props.theme.colors.error}15`,
    border: `1px solid ${
      props.isValid ? `${props.theme.colors.success}30` : `${props.theme.colors.error}30`
    }`,
    'margin-top': '8px',
  });

  const iconStyle = (): JSX.CSSProperties => ({
    color: props.isValid ? props.theme.colors.success : props.theme.colors.error,
    'flex-shrink': 0,
  });

  const messageStyle = (): JSX.CSSProperties => ({
    'font-size': mobileTokens.fontSize.sm,
    color: props.isValid ? props.theme.colors.success : props.theme.colors.error,
    'font-family': mobileTokens.fonts.body,
    margin: 0,
  });

  return (
    <Show when={props.message}>
      <div style={containerStyle()}>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          style={iconStyle()}
        >
          <Show
            when={props.isValid}
            fallback={
              <>
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </>
            }
          >
            <path d="M20 6L9 17l-5-5" />
          </Show>
        </svg>
        <span style={messageStyle()}>{props.message}</span>
      </div>
    </Show>
  );
};

export default WizardStepContainer;
