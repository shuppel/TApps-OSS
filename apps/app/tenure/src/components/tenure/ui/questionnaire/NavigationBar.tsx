/**
 * NavigationBar - Questionnaire Navigation Controls
 *
 * S-tier navigation with:
 * - Previous button (disabled on first question)
 * - Save & Exit button
 * - Submit/Next button (adapts to context)
 * - Mobile: full-width stacked or flex layout
 * - Desktop: horizontal button row
 * - Keyboard accessible
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Show } from 'solid-js';
import type { Component } from 'solid-js';
import { ArrowLeft, ArrowRight, FloppyDisk, Check } from 'phosphor-solid';

import { useMobile } from '@/components/tenure/lib/use-mobile';
import { questionnaireTokens } from './tokens';
import type { NavigationBarProps } from './types';

const { typography, spacing, colors, touchTargets, animation } = questionnaireTokens;

/**
 * Navigation Bar Component
 *
 * Provides navigation controls:
 * - Previous: Go back (disabled on first question)
 * - Save & Exit: Save progress and exit
 * - Next/Submit: Continue or complete questionnaire
 */
export const NavigationBar: Component<NavigationBarProps> = (props) => {
  const isMobile = useMobile();

  // Default labels
  const previousLabel = () => props.previousLabel || 'Previous';
  const nextLabel = () => {
    if (props.nextLabel) return props.nextLabel;
    return props.isLast ? 'Submit' : 'Next';
  };
  const saveExitLabel = () => props.saveExitLabel || 'Save & Exit';

  // Button base styles
  const buttonBaseStyles = {
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    gap: spacing.sm,
    height: isMobile() ? touchTargets.navButton.mobile : touchTargets.navButton.desktop,
    padding: `0 ${isMobile() ? spacing.lg : spacing.xl}`,
    'border-radius': '12px',
    'font-size': isMobile() ? typography.navButtonText.mobile : typography.navButtonText.desktop,
    'font-weight': typography.navButtonText.weight,
    cursor: 'pointer',
    transition: `all ${animation.fast} ${animation.easing.smooth}`,
    'flex-shrink': '0',
  } as const;

  return (
    <nav
      style={{
        display: 'flex',
        'flex-direction': isMobile() ? 'column-reverse' : 'row',
        'justify-content': 'space-between',
        'align-items': 'center',
        gap: isMobile() ? spacing.md : spacing.lg,
        width: '100%',
      }}
      aria-label="Questionnaire navigation"
    >
      {/* Left Side - Previous & Save/Exit */}
      <div
        style={{
          display: 'flex',
          'flex-direction': isMobile() ? 'row' : 'row',
          gap: spacing.md,
          width: isMobile() ? '100%' : 'auto',
        }}
      >
        {/* Previous Button */}
        <button
          type="button"
          onClick={props.onPrevious}
          disabled={props.disablePrevious}
          aria-disabled={props.disablePrevious}
          style={{
            ...buttonBaseStyles,
            background: props.disablePrevious
              ? colors.navButton.disabled.background
              : colors.navButton.secondary.background,
            color: props.disablePrevious
              ? colors.navButton.disabled.text
              : colors.navButton.secondary.text,
            border: '1px solid rgba(255, 255, 255, 0.12)',
            opacity: props.disablePrevious ? 0.6 : 1,
            cursor: props.disablePrevious ? 'not-allowed' : 'pointer',
            width: isMobile() ? 'auto' : 'auto',
            'flex-grow': isMobile() ? '0' : '0',
          }}
          aria-label={previousLabel()}
        >
          <ArrowLeft size={18} weight="bold" />
          <Show when={!isMobile()}>
            <span>{previousLabel()}</span>
          </Show>
        </button>

        {/* Save & Exit Button */}
        <Show when={props.showSaveExit && props.onSaveExit}>
          <button
            type="button"
            onClick={props.onSaveExit}
            style={{
              ...buttonBaseStyles,
              background: colors.navButton.secondary.background,
              color: colors.navButton.secondary.text,
              border: '1px solid rgba(255, 255, 255, 0.12)',
              width: isMobile() ? 'auto' : 'auto',
            }}
            aria-label={saveExitLabel()}
          >
            <FloppyDisk size={18} weight="bold" />
            <Show when={!isMobile()}>
              <span>{saveExitLabel()}</span>
            </Show>
          </button>
        </Show>
      </div>

      {/* Right Side - Next/Submit */}
      <button
        type="button"
        onClick={props.onNext}
        disabled={props.disableNext}
        aria-disabled={props.disableNext}
        style={{
          ...buttonBaseStyles,
          background: props.disableNext
            ? colors.navButton.disabled.background
            : colors.navButton.primary.background,
          color: props.disableNext ? colors.navButton.disabled.text : colors.navButton.primary.text,
          border: 'none',
          'box-shadow': props.disableNext ? 'none' : '0 4px 14px rgba(217, 70, 239, 0.3)',
          opacity: props.disableNext ? 0.6 : 1,
          cursor: props.disableNext ? 'not-allowed' : 'pointer',
          width: isMobile() ? '100%' : 'auto',
          'min-width': isMobile() ? 'auto' : '140px',
        }}
        aria-label={nextLabel()}
      >
        <span>{nextLabel()}</span>
        <Show when={props.isLast} fallback={<ArrowRight size={18} weight="bold" />}>
          <Check size={18} weight="bold" />
        </Show>
      </button>
    </nav>
  );
};
