/**
 * SuggestionDisplay Component
 *
 * Displays break suggestions with gentle crossfade transitions.
 * Manages its own rotation timer based on break type.
 * Zero interaction - text appears and dissolves passively.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, createEffect, onCleanup, onMount, Show } from 'solid-js';
import type { BreakSuggestion, BreakCategory } from '../../lib/break-suggestions';
import { BREAK_CATEGORY_LABELS } from '../../lib/break-suggestions';
import { createBreakRotation, ROTATION_CONFIG } from '../../lib/break-suggestion-engine';

/** Inject suggestion transition styles */
function injectSuggestionStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('zen-suggestion-styles')) return;

  const style = document.createElement('style');
  style.id = 'zen-suggestion-styles';
  style.textContent = `
    @keyframes zen-suggestion-in {
      from {
        opacity: 0;
        transform: translateY(8px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @keyframes zen-suggestion-out {
      from {
        opacity: 1;
        transform: translateY(0);
      }
      to {
        opacity: 0;
        transform: translateY(-8px);
      }
    }

    .zen-suggestion-enter {
      animation: zen-suggestion-in ${ROTATION_CONFIG.FADE_DURATION_MS}ms cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    .zen-suggestion-exit {
      animation: zen-suggestion-out ${ROTATION_CONFIG.FADE_DURATION_MS}ms cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }
  `;
  document.head.appendChild(style);
}

interface SuggestionDisplayProps {
  /** 'short' or 'long' break type */
  breakType: 'short' | 'long';
  /** Optional set of enabled categories */
  enabledCategories?: Set<BreakCategory>;
}

export const SuggestionDisplay = (props: SuggestionDisplayProps) => {
  const [currentSuggestion, setCurrentSuggestion] = createSignal<BreakSuggestion | null>(null);
  const [isVisible, setIsVisible] = createSignal(false);

  let rotation: BreakSuggestion[] = [];
  let rotationIndex = 0;
  let rotationTimer: ReturnType<typeof setTimeout> | null = null;
  let fadeTimer: ReturnType<typeof setTimeout> | null = null;

  const getInterval = () =>
    props.breakType === 'short'
      ? ROTATION_CONFIG.SHORT_BREAK_INTERVAL_MS
      : ROTATION_CONFIG.LONG_BREAK_INTERVAL_MS;

  /**
   * Show the next suggestion with fade transition.
   */
  const showNext = () => {
    if (rotation.length === 0) return;

    // If we've exhausted all suggestions, regenerate rotation
    if (rotationIndex >= rotation.length) {
      rotation = createBreakRotation(props.breakType, props.enabledCategories);
      rotationIndex = 0;
    }

    // Fade out current
    setIsVisible(false);

    fadeTimer = setTimeout(() => {
      // Set new suggestion
      setCurrentSuggestion(rotation[rotationIndex]);
      rotationIndex++;

      // Fade in
      setIsVisible(true);

      // Schedule next rotation
      rotationTimer = setTimeout(showNext, getInterval());
    }, ROTATION_CONFIG.FADE_DURATION_MS);
  };

  onMount(() => {
    injectSuggestionStyles();

    // Generate initial rotation
    rotation = createBreakRotation(props.breakType, props.enabledCategories);

    // Delay first suggestion to let user settle
    rotationTimer = setTimeout(() => {
      if (rotation.length > 0) {
        setCurrentSuggestion(rotation[0]);
        rotationIndex = 1;
        setIsVisible(true);

        // Start rotation cycle
        rotationTimer = setTimeout(showNext, getInterval());
      }
    }, ROTATION_CONFIG.INITIAL_DELAY_MS);
  });

  // Re-generate rotation if break type or categories change
  createEffect(() => {
    const bt = props.breakType;
    const cats = props.enabledCategories;
    // This effect body accesses reactive props, ensuring it re-runs on change
    rotation = createBreakRotation(bt, cats);
    rotationIndex = 0;
  });

  onCleanup(() => {
    if (rotationTimer) clearTimeout(rotationTimer);
    if (fadeTimer) clearTimeout(fadeTimer);
  });

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        'align-items': 'center',
        'justify-content': 'center',
        'text-align': 'center',
        'min-height': '100px',
        padding: '0 32px',
        'max-width': '480px',
      }}
    >
      <Show when={currentSuggestion()}>
        <div
          class={isVisible() ? 'zen-suggestion-enter' : 'zen-suggestion-exit'}
          style={{
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            gap: '12px',
          }}
        >
          {/* Main suggestion text */}
          <p
            style={{
              margin: 0,
              'font-size': '18px',
              'font-weight': '400',
              'line-height': '1.6',
              color: 'rgba(255, 255, 255, 0.7)',
              'letter-spacing': '0.01em',
              'font-family': "'Geist', 'DM Sans', system-ui, -apple-system, sans-serif",
            }}
          >
            {currentSuggestion()!.text}
          </p>

          {/* Subtext */}
          <Show when={currentSuggestion()!.subtext}>
            <p
              style={{
                margin: 0,
                'font-size': '13px',
                'font-weight': '400',
                'line-height': '1.5',
                color: 'rgba(255, 255, 255, 0.35)',
                'max-width': '380px',
                'font-family': "'Geist', 'DM Sans', system-ui, -apple-system, sans-serif",
              }}
            >
              {currentSuggestion()!.subtext}
            </p>
          </Show>

          {/* Category label */}
          <span
            style={{
              'font-size': '10px',
              'font-weight': '500',
              'letter-spacing': '0.1em',
              'text-transform': 'uppercase',
              color: 'rgba(255, 255, 255, 0.2)',
              'margin-top': '4px',
            }}
          >
            {BREAK_CATEGORY_LABELS[currentSuggestion()!.category]}
          </span>
        </div>
      </Show>
    </div>
  );
};
