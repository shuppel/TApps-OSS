/**
 * ZenBreakScreen Component
 *
 * Full-screen zen overlay for break periods in Tempo sessions.
 *
 * Design Philosophy:
 * - ZERO interaction. Content washes over the user passively.
 * - Exit requires intentional effort (tiny, low-contrast close button).
 * - Calming dark aesthetic with slow animations.
 * - De-emphasized timer - present but not anxiety-inducing.
 * - Breathing circle provides a passive meditation focus point.
 * - Suggestions rotate automatically with gentle crossfade.
 * - Ambient sound plays if enabled by user.
 *
 * The zen screen covers the entire viewport as an overlay.
 * It auto-dismisses when the break timer reaches zero.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, createEffect, onMount, onCleanup, Show, For } from 'solid-js';
import { Portal } from 'solid-js/web';
import { X } from 'phosphor-solid';
import { BreathingCircle } from './BreathingCircle';
import { SuggestionDisplay } from './SuggestionDisplay';
import { ZenTimer } from './ZenTimer';
import {
  ambientSoundService,
  type AmbientSoundType,
  AMBIENT_SOUND_LABELS,
  AMBIENT_SOUND_OPTIONS,
} from '../../../services/ambient-sound.service';
import { logger } from '@shared/auth';

const log = logger.create('ZenBreak');

/** Inject overlay animation styles */
function injectZenOverlayStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('zen-overlay-styles')) return;

  const style = document.createElement('style');
  style.id = 'zen-overlay-styles';
  style.textContent = `
    @keyframes zen-overlay-enter {
      from {
        opacity: 0;
      }
      to {
        opacity: 1;
      }
    }

    @keyframes zen-overlay-exit {
      from {
        opacity: 1;
      }
      to {
        opacity: 0;
      }
    }

    .zen-overlay-entering {
      animation: zen-overlay-enter 1.5s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    .zen-overlay-exiting {
      animation: zen-overlay-exit 1s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    /* Tiny exit button - intentionally hard to target */
    .zen-exit-btn {
      position: absolute;
      top: calc(16px + env(safe-area-inset-top, 0px));
      right: calc(16px + env(safe-area-inset-right, 0px));
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: none;
      background: transparent;
      color: rgba(255, 255, 255, 0.15);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: color 0.3s ease, opacity 0.3s ease;
      opacity: 0.4;
      z-index: 10001;
      padding: 0;
      /* Larger touch target for mobile while keeping visual small */
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }

    .zen-exit-btn:hover {
      color: rgba(255, 255, 255, 0.35);
      opacity: 0.6;
    }

        /* Sound selector - subtle, bottom corner */
    .zen-sound-selector {
      position: absolute;
      bottom: calc(24px + env(safe-area-inset-bottom, 0px));
      right: calc(24px + env(safe-area-inset-right, 0px));
      display: flex;
      align-items: center;
      gap: 8px;
      z-index: 10001;
    }

    .zen-sound-btn {
      background: transparent;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 12px;
      color: rgba(255, 255, 255, 0.2);
      font-size: 10px;
      font-weight: 400;
      letter-spacing: 0.05em;
      padding: 4px 10px;
      cursor: pointer;
      transition: all 0.3s ease;
      font-family: 'Geist', 'DM Sans', system-ui, -apple-system, sans-serif;
    }

    .zen-sound-btn:hover {
      color: rgba(255, 255, 255, 0.4);
      border-color: rgba(255, 255, 255, 0.15);
    }

    .zen-sound-btn.active {
      color: rgba(255, 255, 255, 0.5);
      border-color: rgba(94, 106, 210, 0.4);
      background: rgba(94, 106, 210, 0.1);
    }
  `;
  document.head.appendChild(style);
}

export interface ZenBreakScreenProps {
  /** Whether the zen screen is active/visible */
  isOpen: boolean;
  /** Break type from the timebox */
  breakType: 'short-break' | 'long-break';
  /** Time remaining in seconds */
  timeRemaining: number | null;
  /** Total break duration in seconds */
  totalDuration: number;
  /** Whether the timer is actively counting down */
  isTimerRunning: boolean;
  /** Called when user clicks the tiny exit button to end break early */
  onEndBreak: () => void;
  /** Called when break timer naturally completes (for auto-advance) */
  onBreakComplete: () => void;
  /** User's preferred ambient sound from profile */
  ambientSound?: AmbientSoundType;
  /** Ambient sound volume (0-1) */
  ambientVolume?: number;
}

export const ZenBreakScreen = (props: ZenBreakScreenProps) => {
  const [isExiting, setIsExiting] = createSignal(false);
  // Initialize from prop inside an effect to respect reactivity
  const [selectedSound, setSelectedSound] = createSignal<AmbientSoundType>('silence');

  // Sync initial ambient sound from profile prop
  createEffect(() => {
    const preferred = props.ambientSound;
    if (preferred) {
      setSelectedSound(preferred);
    }
  });
  const [showSoundPicker, setShowSoundPicker] = createSignal(false);

  const breakVariant = (): 'short' | 'long' =>
    props.breakType === 'short-break' ? 'short' : 'long';

  const breakLabel = () => (props.breakType === 'short-break' ? 'Short Break' : 'Long Break');

  // Start ambient sound when zen screen opens
  createEffect(() => {
    if (props.isOpen && selectedSound() !== 'silence') {
      ambientSoundService.play(selectedSound(), props.ambientVolume ?? 0.3);
    }
  });

  // Handle ambient sound changes
  createEffect(() => {
    const sound = selectedSound();
    if (props.isOpen) {
      if (sound === 'silence') {
        ambientSoundService.stop();
      } else {
        ambientSoundService.play(sound, props.ambientVolume ?? 0.3);
      }
    }
  });

  // Detect timer completion for auto-advance
  createEffect(() => {
    if (props.isOpen && props.timeRemaining !== null && props.timeRemaining <= 0 && !isExiting()) {
      log.info('Break timer completed, triggering auto-advance');
      handleBreakComplete();
    }
  });

  // Clean up on unmount
  onCleanup(() => {
    ambientSoundService.stop();
  });

  onMount(() => {
    injectZenOverlayStyles();
  });

  /**
   * Handle break completion (timer reached 0).
   * Fade out, stop ambient sound, trigger auto-advance callback.
   */
  const handleBreakComplete = () => {
    if (isExiting()) return;
    setIsExiting(true);
    ambientSoundService.stop();

    // Wait for exit animation, then callback
    setTimeout(() => {
      props.onBreakComplete();
    }, 1000);
  };

  /**
   * Handle user manually ending break (tiny exit button).
   * Intentionally requires precise targeting.
   */
  const handleEarlyExit = () => {
    if (isExiting()) return;
    setIsExiting(true);
    ambientSoundService.stop();

    setTimeout(() => {
      props.onEndBreak();
    }, 1000);
  };

  /**
   * Toggle sound picker visibility (one of the only interactive elements).
   */
  const handleSoundChange = (sound: AmbientSoundType) => {
    setSelectedSound(sound);
    setShowSoundPicker(false);
  };

  return (
    <Show when={props.isOpen}>
      <Portal mount={document.body}>
        <div
          class={isExiting() ? 'zen-overlay-exiting' : 'zen-overlay-entering'}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            'z-index': 10000,
            background: 'linear-gradient(180deg, #06060a 0%, #0a0a12 40%, #08080e 100%)',
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            'justify-content': 'center',
            gap: '48px',
            'user-select': 'none',
            overflow: 'hidden',
            // Mobile: Ensure full coverage including safe areas
            'padding-top': 'env(safe-area-inset-top, 0px)',
            'padding-bottom': 'env(safe-area-inset-bottom, 0px)',
            'padding-left': 'env(safe-area-inset-left, 0px)',
            'padding-right': 'env(safe-area-inset-right, 0px)',
            'box-sizing': 'border-box',
          }}
        >
          {/* Exit button - subtle but accessible touch target on mobile */}
          <button
            class="zen-exit-btn"
            onClick={handleEarlyExit}
            title="End break early"
            aria-label="End break early"
          >
            <X size={14} weight="bold" />
          </button>

          {/* Break type label - very subtle */}
          <span
            style={{
              position: 'absolute',
              top: 'calc(20px + env(safe-area-inset-top, 0px))',
              left: '50%',
              transform: 'translateX(-50%)',
              'font-size': '10px',
              'font-weight': '500',
              'letter-spacing': '0.15em',
              'text-transform': 'uppercase',
              color: 'rgba(255, 255, 255, 0.12)',
              'font-family': "'Geist', 'DM Sans', system-ui, -apple-system, sans-serif",
            }}
          >
            {breakLabel()}
          </span>

          {/* Breathing Circle - focal point */}
          <BreathingCircle size={140} />

          {/* Suggestion Display - auto-rotating */}
          <SuggestionDisplay breakType={breakVariant()} />

          {/* Zen Timer - de-emphasized, bottom area */}
          <div style={{ 'margin-top': 'auto', 'margin-bottom': '60px' }}>
            <ZenTimer
              timeRemaining={props.timeRemaining}
              totalDuration={props.totalDuration}
              isRunning={props.isTimerRunning}
            />
          </div>

          {/* Sound Selector - subtle, bottom right */}
          <div class="zen-sound-selector">
            <Show
              when={showSoundPicker()}
              fallback={
                <button
                  class={`zen-sound-btn ${selectedSound() !== 'silence' ? 'active' : ''}`}
                  onClick={() => setShowSoundPicker(true)}
                >
                  {AMBIENT_SOUND_LABELS[selectedSound()]}
                </button>
              }
            >
              <For each={AMBIENT_SOUND_OPTIONS}>
                {(sound) => (
                  <button
                    class={`zen-sound-btn ${selectedSound() === sound ? 'active' : ''}`}
                    onClick={() => handleSoundChange(sound)}
                  >
                    {AMBIENT_SOUND_LABELS[sound]}
                  </button>
                )}
              </For>
            </Show>
          </div>
        </div>
      </Portal>
    </Show>
  );
};
