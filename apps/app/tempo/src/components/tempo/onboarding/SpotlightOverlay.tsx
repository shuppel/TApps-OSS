/**
 * SpotlightOverlay - Portal-based overlay that highlights real UI elements
 *
 * Renders a dark overlay with a "spotlight" cutout around the target element,
 * plus a positioned tooltip card explaining the feature. Walks through
 * multi-step sequences for guided tours.
 *
 * Uses data-onboarding-id attributes on target elements for targeting.
 * Handles scroll, resize, and element visibility. Respects prefers-reduced-motion.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, createEffect, onMount, onCleanup, Show, For } from 'solid-js';
import { Portal } from 'solid-js/web';
import type { WalkthroughSequenceStep } from '../../../lib/onboarding';
import { tempoDesign } from '../theme/tempo-design';

// =============================================================================
// TYPES
// =============================================================================

interface SpotlightOverlayProps {
  /** Current walkthrough step to highlight */
  step: WalkthroughSequenceStep;
  /** Current step index (0-based) */
  currentIndex: number;
  /** Total number of steps */
  totalSteps: number;
  /** Called when user clicks "Next" or performs the step action */
  onNext: () => void;
  /** Called when user clicks "Back" */
  onBack: () => void;
  /** Called when user clicks "Skip Tour" or closes */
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
const TOOLTIP_WIDTH = 320;
const ANIMATION_DURATION = 250;

const SPOTLIGHT_CSS = `
@keyframes tempo-spotlight-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes tempo-spotlight-slide-up {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
@media (prefers-reduced-motion: reduce) {
  .tempo-spotlight-overlay,
  .tempo-spotlight-tooltip {
    animation: none !important;
  }
}
`;

// =============================================================================
// COMPONENT
// =============================================================================

export function SpotlightOverlay(props: SpotlightOverlayProps) {
  const [targetRect, setTargetRect] = createSignal<TargetRect | null>(null);
  const [tooltipPosition, setTooltipPosition] = createSignal<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const [isVisible, setIsVisible] = createSignal(false);
  let styleElement: HTMLStyleElement | null = null;

  // Inject CSS keyframes on mount
  onMount(() => {
    styleElement = document.createElement('style');
    styleElement.textContent = SPOTLIGHT_CSS;
    document.head.appendChild(styleElement);

    // Small delay for entrance animation
    requestAnimationFrame(() => setIsVisible(true));
  });

  onCleanup(() => {
    if (styleElement) {
      document.head.removeChild(styleElement);
    }
  });

  // Find and track the target element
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

    // Scroll element into view if needed
    if (rect.top < 0 || rect.bottom > window.innerHeight) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // Recompute after scroll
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

  // Compute tooltip position based on target rect and preferred position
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
        top = rect.top - SPOTLIGHT_PADDING - TOOLTIP_GAP - 160; // Estimate tooltip height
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
        // Auto: prefer bottom, fall back to top
        top = rect.top + rect.height + SPOTLIGHT_PADDING + TOOLTIP_GAP;
        left = rect.left + rect.width / 2 - TOOLTIP_WIDTH / 2;
        if (top + 180 > viewportHeight) {
          top = rect.top - SPOTLIGHT_PADDING - TOOLTIP_GAP - 160;
        }
      }
    }

    // Clamp to viewport
    left = Math.max(16, Math.min(left, viewportWidth - TOOLTIP_WIDTH - 16));
    top = Math.max(16, Math.min(top, viewportHeight - 200));

    return { top, left };
  }

  // Reactive: update when step changes
  createEffect(() => {
    // Access the prop to create the dependency
    const _step = props.step;
    void _step;

    // Delay to allow DOM to settle
    setTimeout(() => {
      updateTargetRect();
    }, 100);
  });

  // Reactive: compute tooltip position when target rect changes
  createEffect(() => {
    const rect = targetRect();
    if (rect) {
      setTooltipPosition(computeTooltipPosition(rect));
    }
  });

  // Handle resize and scroll
  onMount(() => {
    const handleUpdate = () => updateTargetRect();
    window.addEventListener('resize', handleUpdate);
    window.addEventListener('scroll', handleUpdate, true);

    // Handle keyboard
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        props.onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        props.onNext();
      } else if (e.key === 'ArrowLeft') {
        props.onBack();
      }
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

  return (
    <Portal>
      <Show when={isVisible()}>
        {/* Dark overlay with spotlight cutout */}
        <div
          style={{
            position: 'fixed',
            inset: '0',
            'z-index': '10000',
            'pointer-events': 'auto',
            animation: `tempo-spotlight-fade-in ${ANIMATION_DURATION}ms ease-out`,
          }}
          onClick={(e) => {
            // Only close if clicking the overlay background, not the tooltip
            if (e.target === e.currentTarget) {
              props.onClose();
            }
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
                  <mask id="tempo-spotlight-mask">
                    <rect width="100%" height="100%" fill="white" />
                    <rect
                      x={rect().left - SPOTLIGHT_PADDING}
                      y={rect().top - SPOTLIGHT_PADDING}
                      width={rect().width + SPOTLIGHT_PADDING * 2}
                      height={rect().height + SPOTLIGHT_PADDING * 2}
                      rx="8"
                      fill="black"
                    />
                  </mask>
                </defs>
                <rect
                  width="100%"
                  height="100%"
                  fill="rgba(0, 0, 0, 0.65)"
                  mask="url(#tempo-spotlight-mask)"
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
                  border: `2px solid ${tempoDesign.colors.primary}`,
                  'border-radius': tempoDesign.radius.md,
                  'box-shadow': `0 0 0 4px rgba(94, 106, 210, 0.2), ${tempoDesign.shadows.lg}`,
                  'pointer-events': 'none',
                  transition: `all ${ANIMATION_DURATION}ms ease-out`,
                }}
              />
            )}
          </Show>

          {/* Tooltip card */}
          <Show when={targetRect()}>
            <div
              class="tempo-spotlight-tooltip"
              style={{
                position: 'fixed',
                top: `${tooltipPosition().top}px`,
                left: `${tooltipPosition().left}px`,
                width: `${TOOLTIP_WIDTH}px`,
                background: tempoDesign.colors.card,
                border: `1px solid ${tempoDesign.colors.primary}`,
                'border-radius': tempoDesign.radius.lg,
                padding: tempoDesign.spacing.lg,
                'box-shadow': `0 0 24px rgba(94, 106, 210, 0.15), ${tempoDesign.shadows.lg}`,
                'pointer-events': 'auto',
                'z-index': '10001',
                animation: `tempo-spotlight-slide-up ${ANIMATION_DURATION}ms ease-out`,
                'font-family': tempoDesign.typography.fontFamily,
              }}
            >
              {/* Step counter */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'space-between',
                  'margin-bottom': tempoDesign.spacing.sm,
                }}
              >
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.primary,
                    'font-weight': tempoDesign.typography.weights.medium,
                  }}
                >
                  {props.currentIndex + 1} of {props.totalSteps}
                </span>
                <button
                  onClick={() => props.onClose()}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: tempoDesign.colors.mutedForeground,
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
                  'font-size': tempoDesign.typography.sizes.md,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.foreground,
                  'margin-bottom': tempoDesign.spacing.xs,
                }}
              >
                {props.step.title}
              </h4>

              {/* Description */}
              <p
                style={{
                  margin: '0',
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                  'line-height': tempoDesign.typography.lineHeights.relaxed,
                  'margin-bottom': tempoDesign.spacing.lg,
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
                  'margin-bottom': tempoDesign.spacing.md,
                }}
              >
                <For each={Array.from({ length: props.totalSteps })}>
                  {(_, i) => (
                    <div
                      style={{
                        width: '6px',
                        height: '6px',
                        'border-radius': '50%',
                        background:
                          i() === props.currentIndex
                            ? tempoDesign.colors.primary
                            : tempoDesign.colors.secondary,
                        transition: `background ${tempoDesign.transitions.fast}`,
                      }}
                    />
                  )}
                </For>
              </div>

              {/* Navigation buttons */}
              <div
                style={{
                  display: 'flex',
                  gap: tempoDesign.spacing.sm,
                  'justify-content': 'flex-end',
                }}
              >
                <Show when={!isFirstStep()}>
                  <button
                    onClick={() => props.onBack()}
                    style={{
                      ...buttonBase(),
                      background: tempoDesign.colors.secondary,
                      color: tempoDesign.colors.secondaryForeground,
                    }}
                  >
                    Back
                  </button>
                </Show>

                <button
                  onClick={() => props.onClose()}
                  style={{
                    ...buttonBase(),
                    background: 'transparent',
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  Skip Tour
                </button>

                <button
                  onClick={() => props.onNext()}
                  style={{
                    ...buttonBase(),
                    background: tempoDesign.colors.primary,
                    color: tempoDesign.colors.primaryForeground,
                  }}
                >
                  {isLastStep() ? 'Done' : 'Next'}
                </button>
              </div>
            </div>
          </Show>
        </div>
      </Show>

      {/* Fallback: target not in DOM — show centered card with full styling */}
      <Show when={!targetRect()}>
        <div
          class="tempo-spotlight-tooltip"
          style={{
            position: 'fixed',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: `${TOOLTIP_WIDTH}px`,
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.primary}`,
            'border-radius': tempoDesign.radius.lg,
            padding: tempoDesign.spacing.lg,
            'box-shadow': `0 0 24px rgba(94, 106, 210, 0.15), ${tempoDesign.shadows.lg}`,
            'pointer-events': 'auto',
            'z-index': '10001',
            animation: `tempo-spotlight-slide-up ${ANIMATION_DURATION}ms ease-out`,
            'font-family': tempoDesign.typography.fontFamily,
          }}
        >
          {/* Step counter */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              'margin-bottom': tempoDesign.spacing.sm,
            }}
          >
            <span
              style={{
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.primary,
                'font-weight': tempoDesign.typography.weights.medium,
              }}
            >
              {props.currentIndex + 1} of {props.totalSteps}
            </span>
            <button
              onClick={() => props.onClose()}
              style={{
                background: 'none',
                border: 'none',
                color: tempoDesign.colors.mutedForeground,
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
              'font-size': tempoDesign.typography.sizes.md,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.foreground,
              'margin-bottom': tempoDesign.spacing.xs,
            }}
          >
            {props.step.title}
          </h4>

          {/* Description */}
          <p
            style={{
              margin: '0',
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.mutedForeground,
              'line-height': tempoDesign.typography.lineHeights.relaxed,
              'margin-bottom': tempoDesign.spacing.lg,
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
              'margin-bottom': tempoDesign.spacing.md,
            }}
          >
            <For each={Array.from({ length: props.totalSteps })}>
              {(_, i) => (
                <div
                  style={{
                    width: '6px',
                    height: '6px',
                    'border-radius': '50%',
                    background:
                      i() === props.currentIndex
                        ? tempoDesign.colors.primary
                        : tempoDesign.colors.secondary,
                    transition: `background ${tempoDesign.transitions.fast}`,
                  }}
                />
              )}
            </For>
          </div>

          {/* Navigation buttons */}
          <div
            style={{
              display: 'flex',
              gap: tempoDesign.spacing.sm,
              'justify-content': 'flex-end',
            }}
          >
            <Show when={!isFirstStep()}>
              <button
                onClick={() => props.onBack()}
                style={{
                  ...buttonBase(),
                  background: tempoDesign.colors.secondary,
                  color: tempoDesign.colors.secondaryForeground,
                }}
              >
                Back
              </button>
            </Show>

            <button
              onClick={() => props.onClose()}
              style={{
                ...buttonBase(),
                background: 'transparent',
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              Skip Tour
            </button>

            <button
              onClick={() => props.onNext()}
              style={{
                ...buttonBase(),
                background: tempoDesign.colors.primary,
                color: tempoDesign.colors.primaryForeground,
              }}
            >
              {isLastStep() ? 'Done' : 'Next'}
            </button>
          </div>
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
    'border-radius': tempoDesign.radius.md,
    'font-size': tempoDesign.typography.sizes.sm,
    'font-weight': tempoDesign.typography.weights.medium,
    'font-family': tempoDesign.typography.fontFamily,
    border: 'none',
    cursor: 'pointer',
    transition: `all ${tempoDesign.transitions.fast}`,
    'white-space': 'nowrap',
  };
}
