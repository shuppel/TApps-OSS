/**
 * VoiceInputOverlay Component
 *
 * Full-screen zen-like overlay for voice recording in Brain Dump.
 *
 * Design Philosophy (S-tier):
 * - ZERO cognitive load. Speak, orb responds, tap to finish.
 * - Audio-reactive orb as passive focal point (mirrors zen break BreathingCircle)
 * - Minimal UI - tiny exit button, subtle transcript at bottom
 * - Click anywhere to close (intuitive escape)
 * - Dark, calming aesthetic matching zen break screen
 * - Content washes over the user passively
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createEffect, onMount, onCleanup, Show } from 'solid-js';
import { Portal } from 'solid-js/web';
import { X, Microphone } from 'phosphor-solid';
import { VoiceRecordingOrb } from './VoiceRecordingOrb';
import { useAudioVisualization } from '../hooks/useAudioVisualization';
import { useVoiceTranscription, isSpeechRecognitionSupported } from '../../your-tempo';
import { tempoDesign } from '../../theme/tempo-design';
import { logger } from '@shared/auth';

const log = logger.create('VoiceInputOverlay');

// ============================================================================
// STYLES
// ============================================================================

/** Inject overlay animation styles (once) */
function injectOverlayStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('voice-overlay-styles')) return;

  const style = document.createElement('style');
  style.id = 'voice-overlay-styles';
  style.textContent = `
    @keyframes voice-overlay-enter {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    @keyframes voice-overlay-exit {
      from { opacity: 1; }
      to { opacity: 0; }
    }

    .voice-overlay-entering {
      animation: voice-overlay-enter 0.5s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    .voice-overlay-exiting {
      animation: voice-overlay-exit 0.3s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }

    .voice-exit-btn {
      position: absolute;
      top: 16px;
      right: 16px;
      width: 32px;
      height: 32px;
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
    }

    .voice-exit-btn:hover {
      color: rgba(255, 255, 255, 0.4);
      opacity: 0.7;
    }

    @keyframes voice-cursor-blink {
      0%, 100% { opacity: 1; }
      50% { opacity: 0; }
    }
  `;
  document.head.appendChild(style);
}

// ============================================================================
// TYPES
// ============================================================================

export interface VoiceInputOverlayProps {
  /** Whether the overlay is open */
  isOpen: boolean;
  /** Callback when overlay is closed with transcript */
  onClose: (transcript: string) => void;
  /** Callback when overlay is cancelled (no transcript) */
  onCancel: () => void;
}

// ============================================================================
// COMPONENT
// ============================================================================

export const VoiceInputOverlay: Component<VoiceInputOverlayProps> = (props) => {
  const [isExiting, setIsExiting] = createSignal(false);
  const [accumulatedTranscript, setAccumulatedTranscript] = createSignal('');

  // Audio visualization for orb animation
  const audio = useAudioVisualization();

  // Speech recognition for transcription
  const isSupported = isSpeechRecognitionSupported();
  const voice = isSupported
    ? useVoiceTranscription({
        continuous: true,
        onResult: (text) => {
          setAccumulatedTranscript((prev) => (prev ? prev + '\n' + text : text));
        },
      })
    : null;

  // Start recording when overlay opens
  createEffect(() => {
    if (props.isOpen && !isExiting()) {
      startRecording();
    }
  });

  // Handle escape key
  createEffect(() => {
    if (!props.isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    onCleanup(() => document.removeEventListener('keydown', handleKeyDown));
  });

  onMount(() => {
    injectOverlayStyles();
  });

  // --------------------------------------------------------------------------
  // Recording lifecycle
  // --------------------------------------------------------------------------

  const startRecording = async () => {
    log.info('Starting voice recording');
    await audio.start();
    voice?.startListening();
  };

  const stopRecording = () => {
    log.info('Stopping voice recording');
    audio.stop();
    voice?.stopListening();
  };

  // --------------------------------------------------------------------------
  // Close / cancel handlers
  // --------------------------------------------------------------------------

  /**
   * Collect final transcript text.
   *
   * Uses multiple sources to ensure we capture all spoken text:
   * 1. Hook's getFullTranscript() - combines finalTranscript + interimTranscript
   * 2. Our local accumulatedTranscript - built from onResult callbacks
   * We take whichever has more content for reliability.
   */
  const collectTranscript = (): string => {
    // Primary: use hook's accumulated transcript (final + interim)
    const hookTranscript = voice?.getFullTranscript() ?? '';
    // Fallback: our local accumulator combined with any remaining interim
    const localTranscript = accumulatedTranscript();
    const localInterim = voice?.interimTranscript() ?? '';
    const localCombined = localInterim
      ? localTranscript
        ? `${localTranscript}\n${localInterim}`
        : localInterim
      : localTranscript;

    // Use whichever has more content (belt & suspenders)
    const transcript =
      hookTranscript.length >= localCombined.length ? hookTranscript : localCombined;

    log.debug('collectTranscript', {
      hookLength: hookTranscript.length,
      localLength: localCombined.length,
      chosen: hookTranscript.length >= localCombined.length ? 'hook' : 'local',
    });

    return transcript.trim();
  };

  /**
   * Close overlay and return accumulated transcript.
   * If transcript is non-empty, calls onClose; otherwise onCancel.
   *
   * Uses polling to wait for recognition.stop() to actually complete,
   * rather than relying on a fixed timeout which may be too short.
   */
  const handleClose = () => {
    if (isExiting()) return;

    setIsExiting(true);
    stopRecording();

    // Poll until recognition has actually stopped, then collect transcript.
    // Max wait ~2 seconds (20 attempts * 100ms), but usually much faster.
    let attempts = 0;
    const maxAttempts = 20;

    const collectAndClose = () => {
      attempts++;

      // If voice has stopped listening OR we've waited long enough, collect and close
      if (!voice?.isListening() || attempts >= maxAttempts) {
        // Give one final 100ms for any pending state updates to flush
        setTimeout(() => {
          const transcript = collectTranscript();
          log.info('Voice input closed', {
            transcriptLength: transcript.length,
            hasContent: !!transcript,
            attempts,
          });

          if (transcript) {
            props.onClose(transcript);
          } else {
            props.onCancel();
          }
          setIsExiting(false);
          setAccumulatedTranscript('');
        }, 100);
      } else {
        // Still listening, check again in 100ms
        setTimeout(collectAndClose, 100);
      }
    };

    // Start checking after exit animation begins (300ms matches animation duration)
    setTimeout(collectAndClose, 300);
  };

  /**
   * Cancel and close without saving - explicit discard via X button.
   */
  const handleCancel = () => {
    if (isExiting()) return;

    setIsExiting(true);
    stopRecording();

    // Match animation duration (300ms exit animation)
    setTimeout(() => {
      props.onCancel();
      setIsExiting(false);
      setAccumulatedTranscript('');
    }, 300);
  };

  // --------------------------------------------------------------------------
  // Derived display
  // --------------------------------------------------------------------------

  /** Combined transcript: accumulated final segments + real-time interim */
  const displayTranscript = () => {
    const accumulated = accumulatedTranscript();
    const interim = voice?.interimTranscript() ?? '';
    if (interim) {
      return accumulated ? `${accumulated}\n${interim}` : interim;
    }
    return accumulated;
  };

  // --------------------------------------------------------------------------
  // Render
  // --------------------------------------------------------------------------

  return (
    <Show when={props.isOpen}>
      <Portal>
        <div
          class={isExiting() ? 'voice-overlay-exiting' : 'voice-overlay-entering'}
          onClick={handleClose}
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
            cursor: 'pointer',
            'user-select': 'none',
            overflow: 'hidden',
          }}
        >
          {/* Tiny exit button - intentionally subtle, mirrors zen break */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleCancel();
            }}
            title="Cancel"
            aria-label="Cancel voice input"
            style={{
              position: 'absolute',
              top: '16px',
              right: '16px',
              background: 'transparent',
              border: 'none',
              padding: '8px',
              cursor: 'pointer',
              color: 'rgba(255, 255, 255, 0.5)',
              transition: 'color 0.2s ease',
            }}
          >
            <X size={14} weight="bold" />
          </button>

          {/* Label - whisper-quiet, top center */}
          <span
            style={{
              position: 'absolute',
              top: '20px',
              left: '50%',
              transform: 'translateX(-50%)',
              'font-size': '10px',
              'font-weight': '500',
              'letter-spacing': '0.15em',
              'text-transform': 'uppercase',
              color: 'rgba(255, 255, 255, 0.12)',
              'font-family': tempoDesign.typography.fontFamily,
              display: 'flex',
              'align-items': 'center',
              gap: '6px',
            }}
          >
            <Microphone size={10} weight="fill" />
            Voice Input
          </span>

          {/* Browser not supported fallback */}
          <Show when={!isSupported}>
            <div
              style={{
                padding: '24px',
                background: tempoDesign.colors.card,
                'border-radius': tempoDesign.radius.lg,
                'text-align': 'center',
                'max-width': '300px',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <p
                style={{
                  color: tempoDesign.colors.foreground,
                  'font-size': tempoDesign.typography.sizes.base,
                  margin: '0 0 8px 0',
                }}
              >
                Voice input is not supported in this browser.
              </p>
              <p
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                  margin: 0,
                }}
              >
                Please use Chrome, Edge, or Safari.
              </p>
            </div>
          </Show>

          {/* Audio-reactive orb - THE focal point */}
          <Show when={isSupported}>
            <VoiceRecordingOrb audioLevel={audio.audioLevel()} size={180} />
          </Show>

          {/* Instruction hint - barely visible */}
          <Show when={isSupported}>
            <p
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                color: 'rgba(255, 255, 255, 0.25)',
                'text-align': 'center',
                'font-family': tempoDesign.typography.fontFamily,
                margin: 0,
              }}
            >
              Speak your tasks... tap anywhere when done
            </p>
          </Show>

          {/* Listening indicator - feedback when no transcript yet but actively listening */}
          <Show when={isSupported && voice?.isListening() && !displayTranscript()}>
            <p
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.primary,
                'text-align': 'center',
                'font-family': tempoDesign.typography.fontFamily,
                margin: 0,
                opacity: 0.7,
              }}
            >
              Listening...
            </p>
          </Show>

          {/* Transcript area - subtle, bottom-anchored, monospace */}
          <Show when={displayTranscript()}>
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'absolute',
                bottom: '60px',
                left: '50%',
                transform: 'translateX(-50%)',
                width: '90%',
                'max-width': '500px',
                'max-height': '150px',
                overflow: 'auto',
                padding: '16px 20px',
                background: 'rgba(255, 255, 255, 0.03)',
                'border-radius': tempoDesign.radius.lg,
                border: '1px solid rgba(255, 255, 255, 0.05)',
              }}
            >
              <p
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-family': tempoDesign.typography.monoFamily,
                  color: 'rgba(255, 255, 255, 0.5)',
                  'line-height': '1.6',
                  margin: 0,
                  'white-space': 'pre-wrap',
                }}
              >
                {displayTranscript()}
              </p>
              {/* Blinking cursor when interim text is being transcribed */}
              <Show when={voice?.interimTranscript()}>
                <span
                  style={{
                    display: 'inline-block',
                    width: '2px',
                    height: '14px',
                    background: tempoDesign.colors.primary,
                    'margin-left': '2px',
                    'vertical-align': 'middle',
                    animation: 'voice-cursor-blink 1s step-end infinite',
                  }}
                />
              </Show>
            </div>
          </Show>

          {/* Error message - mic access failed */}
          <Show when={audio.error()}>
            <p
              style={{
                position: 'absolute',
                bottom: '20px',
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.destructive,
                margin: 0,
                'text-align': 'center',
                padding: '0 20px',
              }}
            >
              {audio.error()}
            </p>
          </Show>

          {/* Error message - speech recognition errors (not 'aborted' which is normal on close) */}
          <Show when={voice?.error() && voice.error() !== 'aborted'}>
            <p
              style={{
                position: 'absolute',
                bottom: audio.error() ? '40px' : '20px',
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.destructive,
                margin: 0,
                'text-align': 'center',
                padding: '0 20px',
              }}
            >
              {voice?.getErrorMessage(voice.error())}
            </p>
          </Show>
        </div>
      </Portal>
    </Show>
  );
};
