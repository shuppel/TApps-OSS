/**
 * WalkthroughPrompt - Modal lightbox asking if the user wants a guided tour
 *
 * Appears as a centered modal with a backdrop when the user visits a view
 * for the first time. Offers "Quick Tour" (starts spotlight walkthrough)
 * or "I'll Explore" (dismisses, contextual hints still appear).
 *
 * "Don't show tips again" is a checkbox — a preference control, not a button —
 * so the user understands it's a permanent toggle that applies on their next action.
 *
 * Rendered via Portal so it sits above all content.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, onMount, onCleanup, Show } from 'solid-js';
import { Portal } from 'solid-js/web';
import { tempoDesign } from '../theme/tempo-design';

// =============================================================================
// TYPES
// =============================================================================

interface WalkthroughPromptProps {
  /** Name of the current view (e.g., "the Queue", "Focus Sessions") */
  viewName: string;
  /** Called when user accepts the tour */
  onAccept: () => void;
  /** Called when user declines */
  onDecline: () => void;
  /** Optional: show "Don't show tips again" checkbox */
  showSkipAll?: boolean;
  /** Called when user skips all */
  onSkipAll?: () => void;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function WalkthroughPrompt(props: WalkthroughPromptProps) {
  const [skipAllChecked, setSkipAllChecked] = createSignal(false);

  function handleKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      props.onDecline();
    }
  }

  function handleDecline(): void {
    if (skipAllChecked() && props.onSkipAll) {
      props.onSkipAll();
    } else {
      props.onDecline();
    }
  }

  function handleAccept(): void {
    if (skipAllChecked() && props.onSkipAll) {
      props.onSkipAll();
    } else {
      props.onAccept();
    }
  }

  onMount(() => {
    document.addEventListener('keydown', handleKeyDown);
  });

  onCleanup(() => {
    document.removeEventListener('keydown', handleKeyDown);
  });

  return (
    <Portal>
      {/* Backdrop */}
      <div
        style={{
          position: 'fixed',
          inset: '0',
          'z-index': '9998',
          background: 'rgba(0, 0, 0, 0.6)',
          'backdrop-filter': 'blur(4px)',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          'font-family': tempoDesign.typography.fontFamily,
          animation: 'onboarding-backdrop-in 200ms ease-out',
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            handleDecline();
          }
        }}
      >
        {/* Modal card */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Welcome to ${props.viewName}`}
          style={{
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            'text-align': 'center',
            padding: '40px 48px 32px',
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.primary}40`,
            'border-radius': tempoDesign.radius.xl,
            'box-shadow': `0 0 40px rgba(94, 106, 210, 0.15), 0 24px 48px rgba(0, 0, 0, 0.4)`,
            'max-width': '420px',
            width: '90vw',
            position: 'relative',
            overflow: 'hidden',
            animation: 'onboarding-modal-in 250ms ease-out',
          }}
        >
          {/* Accent gradient top border */}
          <div
            style={{
              position: 'absolute',
              top: '0',
              left: '0',
              right: '0',
              height: '3px',
              background: `linear-gradient(90deg, ${tempoDesign.colors.primary}, #8B5CF6, ${tempoDesign.colors.primary})`,
            }}
          />

          {/* Pulsing accent ring */}
          <div
            style={{
              width: '56px',
              height: '56px',
              'border-radius': '50%',
              background: `rgba(94, 106, 210, 0.1)`,
              border: `2px solid ${tempoDesign.colors.primary}50`,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              'margin-bottom': '20px',
            }}
          >
            <div
              style={{
                width: '12px',
                height: '12px',
                'border-radius': '50%',
                background: tempoDesign.colors.primary,
                'box-shadow': `0 0 12px ${tempoDesign.colors.primary}`,
              }}
            />
          </div>

          {/* Heading */}
          <h2
            style={{
              margin: '0 0 8px 0',
              'font-size': tempoDesign.typography.sizes.xl,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.foreground,
              'letter-spacing': '-0.01em',
            }}
          >
            New to {props.viewName}?
          </h2>

          {/* Subtext */}
          <p
            style={{
              margin: '0 0 28px 0',
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.mutedForeground,
              'line-height': tempoDesign.typography.lineHeights.relaxed,
              'max-width': '320px',
            }}
          >
            Take a quick guided tour of the key features, or jump right in and explore on your own.
          </p>

          {/* Action buttons */}
          <div style={{ width: '100%', 'max-width': '280px' }}>
            {/* Primary CTA */}
            <button
              onClick={handleAccept}
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                'justify-content': 'center',
                gap: '8px',
                padding: '12px 32px',
                width: '100%',
                background: tempoDesign.colors.primary,
                color: tempoDesign.colors.primaryForeground,
                border: 'none',
                'border-radius': tempoDesign.radius.md,
                'font-size': tempoDesign.typography.sizes.base,
                'font-weight': tempoDesign.typography.weights.medium,
                'font-family': tempoDesign.typography.fontFamily,
                cursor: 'pointer',
                transition: `all ${tempoDesign.transitions.fast}`,
                'margin-bottom': '12px',
              }}
            >
              Quick Tour
            </button>

            {/* Secondary: I'll Explore */}
            <button
              onClick={handleDecline}
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                'justify-content': 'center',
                width: '100%',
                padding: '10px 16px',
                background: 'transparent',
                color: tempoDesign.colors.mutedForeground,
                border: `1px solid ${tempoDesign.colors.cardBorder}`,
                'border-radius': tempoDesign.radius.md,
                'font-size': tempoDesign.typography.sizes.sm,
                'font-family': tempoDesign.typography.fontFamily,
                cursor: 'pointer',
                transition: `all ${tempoDesign.transitions.fast}`,
              }}
            >
              I'll explore on my own
            </button>
          </div>

          {/* Preference checkbox: separated from action buttons */}
          <Show when={props.showSkipAll && props.onSkipAll}>
            <label
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                'margin-top': '20px',
                'padding-top': '16px',
                'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
                width: '100%',
                'max-width': '280px',
                cursor: 'pointer',
                'user-select': 'none',
              }}
            >
              <div
                role="checkbox"
                aria-checked={skipAllChecked()}
                tabIndex={0}
                onClick={() => setSkipAllChecked(!skipAllChecked())}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    setSkipAllChecked(!skipAllChecked());
                  }
                }}
                style={{
                  width: '18px',
                  height: '18px',
                  'min-width': '18px',
                  'border-radius': '4px',
                  border: `1.5px solid ${skipAllChecked() ? tempoDesign.colors.primary : tempoDesign.colors.mutedForeground}`,
                  background: skipAllChecked() ? tempoDesign.colors.primary : 'transparent',
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  transition: `all ${tempoDesign.transitions.fast}`,
                  'flex-shrink': '0',
                }}
              >
                <Show when={skipAllChecked()}>
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M3 8.5L6.5 12L13 4"
                      stroke={tempoDesign.colors.primaryForeground}
                      stroke-width="2.5"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                </Show>
              </div>
              <span
                style={{
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                  'line-height': '1.3',
                }}
                onClick={() => setSkipAllChecked(!skipAllChecked())}
              >
                Don't show tips again
              </span>
            </label>
          </Show>
        </div>
      </div>

      {/* Inline keyframe animations */}
      <style>{`
        @keyframes onboarding-backdrop-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes onboarding-modal-in {
          from { opacity: 0; transform: scale(0.95) translateY(8px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
    </Portal>
  );
}
