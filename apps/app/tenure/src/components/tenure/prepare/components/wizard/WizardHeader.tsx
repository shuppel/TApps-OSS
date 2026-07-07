/**
 * WizardHeader - Reusable wizard header component
 *
 * Shows title, subtitle, progress bar, and close button.
 * Used across all AI-powered wizards in the prepare module.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, JSX } from 'solid-js';
import { X } from 'phosphor-solid';
import { useMobile } from '../../../lib/use-mobile';
import { mobileTokens } from '@/theme/mobile-tokens';
import type { WizardHeaderProps } from './types';

export const WizardHeader: Component<WizardHeaderProps> = (props) => {
  const isMobile = useMobile();

  // Calculate progress percentage (0-100)
  const progressPercent = () => {
    if (props.totalSteps <= 1) return 100;
    return Math.min(100, Math.max(0, (props.currentStep / props.totalSteps) * 100));
  };

  // Styles
  const headerStyle = (): JSX.CSSProperties => ({
    display: 'flex',
    'flex-direction': 'column',
    gap: isMobile() ? '12px' : '16px',
    padding: isMobile() ? '16px' : '20px 24px',
    'border-bottom': `1px solid ${props.theme.colors.border}`,
    'flex-shrink': 0,
  });

  const titleRowStyle = (): JSX.CSSProperties => ({
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'space-between',
    gap: '12px',
  });

  const titleStyle = (): JSX.CSSProperties => ({
    margin: 0,
    'font-size': isMobile() ? '18px' : '20px',
    'font-family': props.theme.fonts.heading,
    'font-weight': '600',
    color: props.theme.colors.text,
    'line-height': '1.3',
  });

  const subtitleStyle = (): JSX.CSSProperties => ({
    margin: 0,
    'font-size': isMobile() ? '13px' : '14px',
    'font-family': props.theme.fonts.body,
    color: props.theme.colors.textMuted,
    'line-height': '1.5',
  });

  const closeButtonStyle = (): JSX.CSSProperties => ({
    background: isMobile() ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
    border: isMobile() ? `1px solid ${props.theme.colors.border}` : 'none',
    cursor: 'pointer',
    padding: isMobile() ? '12px' : '8px',
    'min-width': isMobile() ? mobileTokens.touchTargets.minimum : 'auto',
    'min-height': isMobile() ? mobileTokens.touchTargets.minimum : 'auto',
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    color: props.theme.colors.textMuted,
    transition: 'all 0.15s ease',
    'border-radius': isMobile() ? '10px' : '6px',
    'flex-shrink': 0,
  });

  const progressBarContainerStyle = (): JSX.CSSProperties => ({
    height: '4px',
    background: props.theme.colors.background,
    'border-radius': '2px',
    overflow: 'hidden',
    width: '100%',
  });

  const progressBarFillStyle = (): JSX.CSSProperties => ({
    height: '100%',
    width: '100%',
    background: `linear-gradient(90deg, ${props.theme.colors.primary}, ${props.theme.colors.secondary})`,
    transform: `scaleX(${progressPercent() / 100})`,
    'transform-origin': 'left',
    transition: 'transform 0.3s ease',
    'border-radius': '2px',
  });

  const progressTextStyle = (): JSX.CSSProperties => ({
    'font-size': '12px',
    color: props.theme.colors.textMuted,
    'font-family': props.theme.fonts.body,
    'font-weight': '500',
  });

  const progressRowStyle = (): JSX.CSSProperties => ({
    display: 'flex',
    'align-items': 'center',
    gap: '12px',
    'margin-top': isMobile() ? '4px' : '8px',
  });

  return (
    <div style={headerStyle()}>
      {/* Title Row */}
      <div style={titleRowStyle()}>
        <div style={{ display: 'flex', 'flex-direction': 'column', gap: '4px', flex: 1 }}>
          <h2 style={titleStyle()}>{props.title}</h2>
          <Show when={props.subtitle}>
            <p style={subtitleStyle()}>{props.subtitle}</p>
          </Show>
        </div>
        <button
          onClick={props.onClose}
          style={closeButtonStyle()}
          onMouseOver={(e) => {
            e.currentTarget.style.color = props.theme.colors.text;
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.color = props.theme.colors.textMuted;
          }}
          aria-label="Close wizard"
        >
          <X size={isMobile() ? 22 : 20} />
        </button>
      </div>

      {/* Progress Bar */}
      <Show when={props.totalSteps > 1}>
        <div style={progressRowStyle()}>
          <div style={progressBarContainerStyle()}>
            <div style={progressBarFillStyle()} />
          </div>
          <span style={progressTextStyle()}>
            {props.currentStep} / {props.totalSteps}
          </span>
        </div>
      </Show>
    </div>
  );
};

export default WizardHeader;
