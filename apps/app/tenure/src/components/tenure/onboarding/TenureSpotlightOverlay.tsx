/**
 * TenureSpotlightOverlay - Spotlight overlay using dynamic RIASEC theme colors
 *
 * Mirrors Tempo's SpotlightOverlay but uses useTenureTheme() for dynamic
 * primary/secondary colors that adapt to the user's RIASEC profile.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, createEffect, onMount, onCleanup, Show, For } from 'solid-js';
import { Portal } from 'solid-js/web';
import type { WalkthroughSequenceStep } from '@shared/ui';

// =============================================================================
// TYPES
// =============================================================================

interface TenureSpotlightOverlayProps {
  /** Reactive RIASEC primary color accessor */
  primaryColor: () => string;
  step: WalkthroughSequenceStep;
  currentIndex: number;
  totalSteps: number;
  onNext: () => void;
  onBack: () => void;
  onClose: () => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const SPOTLIGHT_PADDING = 8;
const TOOLTIP_GAP = 12;
const TOOLTIP_WIDTH = 340;
const ANIMATION_DURATION = 250;

const SPOTLIGHT_CSS = `
@keyframes tenure-spotlight-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes tenure-spotlight-slide-up {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
@media (prefers-reduced-motion: reduce) {
  .tenure-spotlight-overlay,
  .tenure-spotlight-tooltip {
    animation: none !important;
  }
}
`;

// =============================================================================
// COMPONENT
// =============================================================================

export function TenureSpotlightOverlay(props: TenureSpotlightOverlayProps) {
  const [targetRect, setTargetRect] = createSignal<TargetRect | null>(null);
  const [tooltipPosition, setTooltipPosition] = createSignal<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const [isVisible, setIsVisible] = createSignal(false);
  let styleElement: HTMLStyleElement | null = null;

  onMount(() => {
    styleElement = document.createElement('style');
    styleElement.textContent = SPOTLIGHT_CSS;
    document.head.appendChild(styleElement);
    requestAnimationFrame(() => setIsVisible(true));
  });

  onCleanup(() => {
    if (styleElement) {
      document.head.removeChild(styleElement);
    }
  });

  function updateTargetRect(): void {
    const targetId = props.step.targetId;
    const element = document.querySelector(`[data-onboarding-id="${targetId}"]`);

    if (!element) {
      setTargetRect(null);
      return;
    }

    const rect = element.getBoundingClientRect();
    setTargetRect({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
    });

    if (rect.top < 0 || rect.bottom > window.innerHeight) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      requestAnimationFrame(() => {
        const newRect = element.getBoundingClientRect();
        setTargetRect({
          top: newRect.top,
          left: newRect.left,
          width: newRect.width,
          height: newRect.height,
        });
      });
    }
  }

  function computeTooltipPosition(rect: TargetRect): { top: number; left: number } {
    const position = props.step.position || 'bottom';
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let top = 0;
    let left = 0;

    switch (position) {
      case 'bottom':
        top = rect.top + rect.height + SPOTLIGHT_PADDING + TOOLTIP_GAP;
        left = rect.left + rect.width / 2 - TOOLTIP_WIDTH / 2;
        break;
      case 'top':
        top = rect.top - SPOTLIGHT_PADDING - TOOLTIP_GAP - 160;
        left = rect.left + rect.width / 2 - TOOLTIP_WIDTH / 2;
        break;
      case 'left':
        top = rect.top + rect.height / 2 - 80;
        left = rect.left - SPOTLIGHT_PADDING - TOOLTIP_GAP - TOOLTIP_WIDTH;
        break;
      case 'right':
        top = rect.top + rect.height / 2 - 80;
        left = rect.left + rect.width + SPOTLIGHT_PADDING + TOOLTIP_GAP;
        break;
      default: {
        top = rect.top + rect.height + SPOTLIGHT_PADDING + TOOLTIP_GAP;
        left = rect.left + rect.width / 2 - TOOLTIP_WIDTH / 2;
        if (top + 180 > viewportHeight) {
          top = rect.top - SPOTLIGHT_PADDING - TOOLTIP_GAP - 160;
        }
      }
    }

    left = Math.max(16, Math.min(left, viewportWidth - TOOLTIP_WIDTH - 16));
    top = Math.max(16, Math.min(top, viewportHeight - 200));

    return { top, left };
  }

  createEffect(() => {
    const _step = props.step;
    void _step;
    setTimeout(() => updateTargetRect(), 100);
  });

  createEffect(() => {
    const rect = targetRect();
    if (rect) {
      setTooltipPosition(computeTooltipPosition(rect));
    }
  });

  onMount(() => {
    const handleUpdate = () => updateTargetRect();
    window.addEventListener('resize', handleUpdate);
    window.addEventListener('scroll', handleUpdate, true);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') props.onClose();
      else if (e.key === 'ArrowRight' || e.key === 'Enter') props.onNext();
      else if (e.key === 'ArrowLeft') props.onBack();
    };
    window.addEventListener('keydown', handleKeyDown);

    onCleanup(() => {
      window.removeEventListener('resize', handleUpdate);
      window.removeEventListener('scroll', handleUpdate, true);
      window.removeEventListener('keydown', handleKeyDown);
    });
  });

  const isFirstStep = () => props.currentIndex === 0;
  const isLastStep = () => props.currentIndex === props.totalSteps - 1;

  // Dynamic colors from RIASEC profile (reactive prop from TenureApp)
  const primary = () => props.primaryColor();
  const primaryAlpha = () => `${props.primaryColor()}30`;
  const primaryGlow = () => `0 0 24px ${props.primaryColor()}25`;

  // Shared tooltip card renderer (used for both positioned and fallback)
  function renderTooltipContent() {
    return (
      <>
        {/* Step counter */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'space-between',
            'margin-bottom': '8px',
          }}
        >
          <span
            style={{
              'font-size': '0.75rem',
              color: primary(),
              'font-weight': '500',
              'font-family': "'Dosis', system-ui, sans-serif",
            }}
          >
            {props.currentIndex + 1} of {props.totalSteps}
          </span>
          <button
            onClick={props.onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(255,255,255,0.5)',
              cursor: 'pointer',
              padding: '2px',
              'font-size': '16px',
              'line-height': '1',
            }}
            aria-label="Close tour"
          >
            x
          </button>
        </div>

        {/* Title */}
        <h4
          style={{
            margin: '0',
            'font-size': '1rem',
            'font-weight': '600',
            color: '#F8FAFC',
            'margin-bottom': '4px',
            'font-family': "'Dosis', system-ui, sans-serif",
          }}
        >
          {props.step.title}
        </h4>

        {/* Description */}
        <p
          style={{
            margin: '0',
            'font-size': '0.875rem',
            color: 'rgba(255,255,255,0.7)',
            'line-height': '1.6',
            'margin-bottom': '24px',
            'font-family': "'Gafata', Georgia, serif",
          }}
        >
          {props.step.description}
        </p>

        {/* Progress dots */}
        <div
          style={{
            display: 'flex',
            gap: '6px',
            'justify-content': 'center',
            'margin-bottom': '16px',
          }}
        >
          <For each={Array.from({ length: props.totalSteps })}>
            {(_, i) => (
              <div
                style={{
                  width: '6px',
                  height: '6px',
                  'border-radius': '50%',
                  background: i() === props.currentIndex ? primary() : 'rgba(255,255,255,0.2)',
                  transition: `background 150ms ease`,
                }}
              />
            )}
          </For>
        </div>

        {/* Navigation buttons */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            'justify-content': 'flex-end',
          }}
        >
          <Show when={!isFirstStep()}>
            <button
              onClick={props.onBack}
              style={{
                ...buttonBase(),
                background: 'rgba(255,255,255,0.1)',
                color: 'rgba(255,255,255,0.8)',
              }}
            >
              Back
            </button>
          </Show>

          <button
            onClick={props.onClose}
            style={{
              ...buttonBase(),
              background: 'transparent',
              color: 'rgba(255,255,255,0.5)',
            }}
          >
            Skip Tour
          </button>

          <button
            onClick={props.onNext}
            style={{
              ...buttonBase(),
              background: primary(),
              color: '#0F172A',
            }}
          >
            {isLastStep() ? 'Done' : 'Next'}
          </button>
        </div>
      </>
    );
  }

  return (
    <Portal>
      <Show when={isVisible()}>
        <div
          style={{
            position: 'fixed',
            inset: '0',
            'z-index': '10000',
            'pointer-events': 'auto',
            animation: `tenure-spotlight-fade-in ${ANIMATION_DURATION}ms ease-out`,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) props.onClose();
          }}
        >
          {/* SVG overlay with cutout */}
          <Show when={targetRect()}>
            {(rect) => (
              <svg
                style={{
                  position: 'fixed',
                  inset: '0',
                  width: '100%',
                  height: '100%',
                  'pointer-events': 'none',
                }}
              >
                <defs>
                  <mask id="tenure-spotlight-mask">
                    <rect width="100%" height="100%" fill="white" />
                    <rect
                      x={rect().left - SPOTLIGHT_PADDING}
                      y={rect().top - SPOTLIGHT_PADDING}
                      width={rect().width + SPOTLIGHT_PADDING * 2}
                      height={rect().height + SPOTLIGHT_PADDING * 2}
                      rx="10"
                      fill="black"
                    />
                  </mask>
                </defs>
                <rect
                  width="100%"
                  height="100%"
                  fill="rgba(0, 0, 0, 0.7)"
                  mask="url(#tenure-spotlight-mask)"
                />
              </svg>
            )}
          </Show>

          {/* Spotlight ring around target */}
          <Show when={targetRect()}>
            {(rect) => (
              <div
                style={{
                  position: 'fixed',
                  top: `${rect().top - SPOTLIGHT_PADDING}px`,
                  left: `${rect().left - SPOTLIGHT_PADDING}px`,
                  width: `${rect().width + SPOTLIGHT_PADDING * 2}px`,
                  height: `${rect().height + SPOTLIGHT_PADDING * 2}px`,
                  border: `2px solid ${primary()}`,
                  'border-radius': '16px',
                  'box-shadow': `0 0 0 4px ${primaryAlpha()}, ${primaryGlow()}`,
                  'pointer-events': 'none',
                  transition: `all ${ANIMATION_DURATION}ms ease-out`,
                }}
              />
            )}
          </Show>

          {/* Positioned tooltip card */}
          <Show when={targetRect()}>
            <div
              class="tenure-spotlight-tooltip"
              style={{
                position: 'fixed',
                top: `${tooltipPosition().top}px`,
                left: `${tooltipPosition().left}px`,
                width: `${TOOLTIP_WIDTH}px`,
                background: 'rgba(15, 23, 42, 0.95)',
                border: `1px solid ${primary()}`,
                'border-radius': '16px',
                padding: '24px',
                'box-shadow': primaryGlow(),
                'backdrop-filter': 'blur(12px)',
                'pointer-events': 'auto',
                'z-index': '10001',
                animation: `tenure-spotlight-slide-up ${ANIMATION_DURATION}ms ease-out`,
              }}
            >
              {renderTooltipContent()}
            </div>
          </Show>

          {/* Fallback: target not in DOM — centered card with full styling */}
          <Show when={!targetRect()}>
            <div
              class="tenure-spotlight-tooltip"
              style={{
                position: 'fixed',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: `${TOOLTIP_WIDTH}px`,
                background: 'rgba(15, 23, 42, 0.95)',
                border: `1px solid ${primary()}`,
                'border-radius': '16px',
                padding: '24px',
                'box-shadow': primaryGlow(),
                'backdrop-filter': 'blur(12px)',
                'pointer-events': 'auto',
                'z-index': '10001',
                animation: `tenure-spotlight-slide-up ${ANIMATION_DURATION}ms ease-out`,
              }}
            >
              {renderTooltipContent()}
            </div>
          </Show>
        </div>
      </Show>
    </Portal>
  );
}

// =============================================================================
// STYLE HELPERS
// =============================================================================

function buttonBase(): Record<string, string> {
  return {
    display: 'inline-flex',
    'align-items': 'center',
    'justify-content': 'center',
    padding: '6px 14px',
    'border-radius': '12px',
    'font-size': '0.875rem',
    'font-weight': '500',
    'font-family': "'Gafata', Georgia, serif",
    border: 'none',
    cursor: 'pointer',
    transition: 'all 150ms ease',
    'white-space': 'nowrap',
  };
}
