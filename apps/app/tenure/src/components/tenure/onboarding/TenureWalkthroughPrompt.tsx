/**
 * TenureWalkthroughPrompt - Modal lightbox for first-visit walkthrough offers
 *
 * Uses dynamic RIASEC theme colors via primaryColor prop. Portal-based with
 * backdrop blur. "Don't show tips again" is a checkbox preference control,
 * visually separated from the action buttons.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, onMount, onCleanup, Show } from 'solid-js';
import { Portal } from 'solid-js/web';

// =============================================================================
// TYPES
// =============================================================================

interface TenureWalkthroughPromptProps {
  viewName: string;
  /** Reactive RIASEC primary color accessor */
  primaryColor: () => string;
  onAccept: () => void;
  onDecline: () => void;
  showSkipAll?: boolean;
  onSkipAll?: () => void;
}

// =============================================================================
// CSS (injected via Portal)
// =============================================================================

const PROMPT_CSS = `
@keyframes tenure-prompt-backdrop-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes tenure-prompt-card-in {
  from { opacity: 0; transform: scale(0.95) translateY(8px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}
@media (prefers-reduced-motion: reduce) {
  .tenure-prompt-backdrop,
  .tenure-prompt-card {
    animation: none !important;
  }
}
`;

// =============================================================================
// COMPONENT
// =============================================================================

export function TenureWalkthroughPrompt(props: TenureWalkthroughPromptProps) {
  const [skipAllChecked, setSkipAllChecked] = createSignal(false);
  let styleElement: HTMLStyleElement | null = null;

  onMount(() => {
    styleElement = document.createElement('style');
    styleElement.textContent = PROMPT_CSS;
    document.head.appendChild(styleElement);
  });

  onCleanup(() => {
    if (styleElement) {
      document.head.removeChild(styleElement);
    }
  });

  const primary = () => props.primaryColor();
  const primaryGlow = () => `0 0 32px ${props.primaryColor()}20`;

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

  return (
    <Portal>
      {/* Backdrop */}
      <div
        class="tenure-prompt-backdrop"
        style={{
          position: 'fixed',
          inset: '0',
          'z-index': '9999',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          background: 'rgba(0, 0, 0, 0.6)',
          'backdrop-filter': 'blur(4px)',
          animation: 'tenure-prompt-backdrop-in 200ms ease-out',
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) handleDecline();
        }}
      >
        {/* Card */}
        <div
          class="tenure-prompt-card"
          style={{
            width: '380px',
            'max-width': 'calc(100vw - 32px)',
            background: 'rgba(15, 23, 42, 0.95)',
            border: `1px solid ${primary()}40`,
            'border-radius': '16px',
            padding: '40px 32px 28px',
            'box-shadow': primaryGlow(),
            'backdrop-filter': 'blur(12px)',
            animation: 'tenure-prompt-card-in 250ms ease-out',
            'text-align': 'center',
            position: 'relative',
            overflow: 'hidden',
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
              background: `linear-gradient(90deg, ${primary()}, ${primary()}80, ${primary()})`,
            }}
          />

          {/* Icon circle */}
          <div
            style={{
              width: '56px',
              height: '56px',
              'border-radius': '50%',
              background: `${primary()}15`,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              margin: '0 auto 16px',
              border: `2px solid ${primary()}40`,
            }}
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke={primary()}
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
          </div>

          {/* Title */}
          <h3
            style={{
              margin: '0 0 8px 0',
              'font-size': '1.125rem',
              'font-weight': '600',
              color: '#F8FAFC',
              'font-family': "'Dosis', system-ui, sans-serif",
              'letter-spacing': '-0.01em',
            }}
          >
            New to {props.viewName}?
          </h3>

          {/* Description */}
          <p
            style={{
              margin: '0 0 28px 0',
              'font-size': '0.875rem',
              color: 'rgba(255,255,255,0.65)',
              'line-height': '1.6',
              'font-family': "'Gafata', Georgia, serif",
              'max-width': '300px',
              'margin-left': 'auto',
              'margin-right': 'auto',
            }}
          >
            Take a quick guided tour of the key features, or jump right in and explore on your own.
          </p>

          {/* Action buttons */}
          <div style={{ width: '100%', 'max-width': '280px', margin: '0 auto' }}>
            {/* Primary CTA */}
            <button
              onClick={handleAccept}
              style={{
                width: '100%',
                padding: '12px 20px',
                'border-radius': '12px',
                border: 'none',
                background: primary(),
                color: '#0F172A',
                'font-size': '0.9375rem',
                'font-weight': '600',
                'font-family': "'Gafata', Georgia, serif",
                cursor: 'pointer',
                transition: 'opacity 150ms ease',
                'margin-bottom': '12px',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.opacity = '0.85';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.opacity = '1';
              }}
            >
              Quick Tour
            </button>

            {/* Secondary: I'll Explore */}
            <button
              onClick={handleDecline}
              style={{
                width: '100%',
                padding: '10px 20px',
                'border-radius': '12px',
                border: '1px solid rgba(255,255,255,0.15)',
                background: 'transparent',
                color: 'rgba(255,255,255,0.6)',
                'font-size': '0.875rem',
                'font-weight': '500',
                'font-family': "'Gafata', Georgia, serif",
                cursor: 'pointer',
                transition: 'all 150ms ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'rgba(255,255,255,0.3)';
                e.currentTarget.style.color = 'rgba(255,255,255,0.8)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'rgba(255,255,255,0.15)';
                e.currentTarget.style.color = 'rgba(255,255,255,0.6)';
              }}
            >
              I'll explore on my own
            </button>
          </div>

          {/* Preference checkbox: visually separated from actions */}
          <Show when={props.showSkipAll && props.onSkipAll}>
            <label
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                'margin-top': '20px',
                'padding-top': '16px',
                'border-top': '1px solid rgba(255,255,255,0.08)',
                width: '100%',
                'max-width': '280px',
                'margin-left': 'auto',
                'margin-right': 'auto',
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
                  border: `1.5px solid ${skipAllChecked() ? primary() : 'rgba(255,255,255,0.4)'}`,
                  background: skipAllChecked() ? primary() : 'transparent',
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  transition: 'all 150ms ease',
                  'flex-shrink': '0',
                }}
              >
                <Show when={skipAllChecked()}>
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M3 8.5L6.5 12L13 4"
                      stroke="#0F172A"
                      stroke-width="2.5"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                </Show>
              </div>
              <span
                style={{
                  'font-size': '0.75rem',
                  color: 'rgba(255,255,255,0.5)',
                  'line-height': '1.3',
                  'font-family': "'Gafata', Georgia, serif",
                }}
                onClick={() => setSkipAllChecked(!skipAllChecked())}
              >
                Don't show tips again
              </span>
            </label>
          </Show>
        </div>
      </div>
    </Portal>
  );
}
