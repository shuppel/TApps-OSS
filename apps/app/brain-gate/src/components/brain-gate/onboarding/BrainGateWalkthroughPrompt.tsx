/**
 * BrainGateWalkthroughPrompt - Modal lightbox for first-visit dashboard tour
 *
 * Uses BrainGate's Burnt Tangerine palette. Checkbox opt-out pattern.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, onMount, onCleanup, Show } from 'solid-js';
import { Portal } from 'solid-js/web';

interface BrainGateWalkthroughPromptProps {
  viewName: string;
  onAccept: () => void;
  onDecline: () => void;
  showSkipAll?: boolean;
  onSkipAll?: () => void;
}

const PRIMARY = '#D84727';
const FONT = "'Inter', 'Helvetica Neue', Helvetica, Arial, system-ui, sans-serif";

const CSS = `
@keyframes bg-prompt-backdrop { from { opacity: 0 } to { opacity: 1 } }
@keyframes bg-prompt-card { from { opacity: 0; transform: scale(0.95) translateY(8px) } to { opacity: 1; transform: scale(1) translateY(0) } }
@media (prefers-reduced-motion: reduce) { .bg-prompt-backdrop, .bg-prompt-card { animation: none !important } }
`;

export function BrainGateWalkthroughPrompt(props: BrainGateWalkthroughPromptProps) {
  const [skipAllChecked, setSkipAllChecked] = createSignal(false);
  let styleEl: HTMLStyleElement | null = null;

  onMount(() => {
    styleEl = document.createElement('style');
    styleEl.textContent = CSS;
    document.head.appendChild(styleEl);
  });
  onCleanup(() => {
    if (styleEl) document.head.removeChild(styleEl);
  });

  function handleDecline() {
    if (skipAllChecked() && props.onSkipAll) props.onSkipAll();
    else props.onDecline();
  }
  function handleAccept() {
    if (skipAllChecked() && props.onSkipAll) props.onSkipAll();
    else props.onAccept();
  }

  return (
    <Portal>
      <div
        class="bg-prompt-backdrop"
        style={{
          position: 'fixed',
          inset: '0',
          'z-index': '9999',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          background: 'rgba(0,0,0,0.6)',
          'backdrop-filter': 'blur(4px)',
          animation: 'bg-prompt-backdrop 200ms ease-out',
          'font-family': FONT,
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) handleDecline();
        }}
      >
        <div
          class="bg-prompt-card"
          role="dialog"
          aria-modal="true"
          aria-label={`Welcome to ${props.viewName}`}
          style={{
            width: '380px',
            'max-width': 'calc(100vw - 32px)',
            background: 'rgba(13, 15, 13, 0.95)',
            border: `1px solid ${PRIMARY}40`,
            'border-radius': '16px',
            padding: '40px 32px 28px',
            'box-shadow': `0 0 32px ${PRIMARY}20`,
            'backdrop-filter': 'blur(12px)',
            animation: 'bg-prompt-card 250ms ease-out',
            'text-align': 'center',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Accent top border */}
          <div
            style={{
              position: 'absolute',
              top: '0',
              left: '0',
              right: '0',
              height: '3px',
              background: `linear-gradient(90deg, ${PRIMARY}, #FFB30F, ${PRIMARY})`,
            }}
          />

          {/* Icon */}
          <div
            style={{
              width: '56px',
              height: '56px',
              'border-radius': '50%',
              background: `${PRIMARY}15`,
              border: `2px solid ${PRIMARY}40`,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              margin: '0 auto 16px',
            }}
          >
            <svg width="24" height="24" viewBox="0 0 256 256" fill={PRIMARY}>
              <path d="M208,40H48A16,16,0,0,0,32,56V200a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V56A16,16,0,0,0,208,40Zm0,160H48V56H208V200ZM176,96a8,8,0,0,1-8,8H88a8,8,0,0,1,0-16h80A8,8,0,0,1,176,96Zm0,32a8,8,0,0,1-8,8H88a8,8,0,0,1,0-16h80A8,8,0,0,1,176,128Zm0,32a8,8,0,0,1-8,8H88a8,8,0,0,1,0-16h80A8,8,0,0,1,176,160Z" />
            </svg>
          </div>

          <h3
            style={{
              margin: '0 0 8px',
              'font-size': '1.125rem',
              'font-weight': '600',
              color: '#F0F4EF',
              'letter-spacing': '-0.01em',
            }}
          >
            New to {props.viewName}?
          </h3>
          <p
            style={{
              margin: '0 0 28px',
              'font-size': '0.875rem',
              color: 'rgba(240,244,239,0.65)',
              'line-height': '1.6',
              'max-width': '300px',
              'margin-left': 'auto',
              'margin-right': 'auto',
            }}
          >
            Take a quick guided tour of your analytics dashboard, or jump right in.
          </p>

          <div style={{ width: '100%', 'max-width': '280px', margin: '0 auto' }}>
            <button
              onClick={handleAccept}
              style={{
                width: '100%',
                padding: '12px 20px',
                'border-radius': '12px',
                border: 'none',
                background: PRIMARY,
                color: 'white',
                'font-size': '0.9375rem',
                'font-weight': '600',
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

            <button
              onClick={handleDecline}
              style={{
                width: '100%',
                padding: '10px 20px',
                'border-radius': '12px',
                border: '1px solid rgba(240,244,239,0.15)',
                background: 'transparent',
                color: 'rgba(240,244,239,0.6)',
                'font-size': '0.875rem',
                'font-weight': '500',
                cursor: 'pointer',
                transition: 'all 150ms ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'rgba(240,244,239,0.3)';
                e.currentTarget.style.color = 'rgba(240,244,239,0.8)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'rgba(240,244,239,0.15)';
                e.currentTarget.style.color = 'rgba(240,244,239,0.6)';
              }}
            >
              I'll explore on my own
            </button>
          </div>

          <Show when={props.showSkipAll && props.onSkipAll}>
            <label
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                'margin-top': '20px',
                'padding-top': '16px',
                'border-top': '1px solid rgba(240,244,239,0.08)',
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
                  border: `1.5px solid ${skipAllChecked() ? PRIMARY : 'rgba(240,244,239,0.4)'}`,
                  background: skipAllChecked() ? PRIMARY : 'transparent',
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
                      stroke="white"
                      stroke-width="2.5"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                </Show>
              </div>
              <span
                onClick={() => setSkipAllChecked(!skipAllChecked())}
                style={{
                  'font-size': '0.75rem',
                  color: 'rgba(240,244,239,0.5)',
                  'line-height': '1.3',
                }}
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
