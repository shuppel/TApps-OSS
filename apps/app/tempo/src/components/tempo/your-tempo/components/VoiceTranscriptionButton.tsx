/**
 * Voice Transcription Button Component
 *
 * A reusable button for voice-to-text transcription in the debrief modal.
 * Shows recording state, interim transcript, and handles errors gracefully.
 *
 * Features:
 * - Microphone button with visual recording indicator
 * - Real-time interim transcript display
 * - Accessibility labels
 * - Error messages with recovery hints
 * - Browser support detection with fallback UI
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Show, createMemo, untrack } from 'solid-js';
import {
  useVoiceTranscription,
  isSpeechRecognitionSupported,
} from '../hooks/useVoiceTranscription';
import { tempoDesign } from '../../theme/tempo-design';
import { logger } from '@shared/auth';

const log = logger.create('VoiceButton');

// ============================================================================
// TYPES
// ============================================================================

export interface VoiceTranscriptionButtonProps {
  /** Callback when final transcript is available */
  onTranscript: (transcript: string) => void;
  /** Language for recognition (defaults to browser locale) */
  language?: string;
  /** Whether the button is disabled */
  disabled?: boolean;
  /** Custom aria-label */
  ariaLabel?: string;
  /** Size variant */
  size?: 'small' | 'medium' | 'large';
  /** Whether to show interim transcript below button */
  showInterimTranscript?: boolean;
  /** Placeholder text when not recording */
  placeholder?: string;
}

// ============================================================================
// ICONS
// ============================================================================

function MicrophoneIcon(props: { size?: number; color?: string }) {
  return (
    <svg
      width={props.size ?? 24}
      height={props.size ?? 24}
      viewBox="0 0 24 24"
      fill="none"
      stroke={props.color ?? 'currentColor'}
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  );
}

function MicrophoneOffIcon(props: { size?: number; color?: string }) {
  return (
    <svg
      width={props.size ?? 24}
      height={props.size ?? 24}
      viewBox="0 0 24 24"
      fill="none"
      stroke={props.color ?? 'currentColor'}
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <line x1="1" y1="1" x2="23" y2="23" />
      <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6" />
      <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  );
}

function StopIcon(props: { size?: number; color?: string }) {
  return (
    <svg
      width={props.size ?? 24}
      height={props.size ?? 24}
      viewBox="0 0 24 24"
      fill={props.color ?? 'currentColor'}
    >
      <rect x="6" y="6" width="12" height="12" rx="2" />
    </svg>
  );
}

// ============================================================================
// COMPONENT
// ============================================================================

export function VoiceTranscriptionButton(props: VoiceTranscriptionButtonProps) {
  // Check browser support upfront
  const supported = isSpeechRecognitionSupported();

  // Initialize hook only if supported
  // Props are configuration that does not change during the component lifetime
  const voice = supported
    ? useVoiceTranscription({
        language: untrack(() => props.language ?? navigator.language),
        onResult: (transcript) => {
          log.info('Transcript received', { length: transcript.length });
          untrack(() => props.onTranscript)?.(transcript);
        },
        onError: (error) => {
          log.warn('Voice transcription error', { error });
        },
      })
    : null;

  // Size configurations
  const sizeConfig = createMemo(() => {
    switch (props.size ?? 'medium') {
      case 'small':
        return { button: 32, icon: 16, fontSize: '12px', padding: '6px' };
      case 'large':
        return { button: 56, icon: 28, fontSize: '16px', padding: '14px' };
      case 'medium':
      default:
        return { button: 44, icon: 22, fontSize: '14px', padding: '10px' };
    }
  });

  // Button styles
  const buttonStyle = createMemo(() => {
    const config = sizeConfig();
    const isListening = voice?.isListening() ?? false;
    const hasError = voice?.error() !== null;

    return {
      display: 'flex',
      'align-items': 'center',
      'justify-content': 'center',
      gap: '8px',
      width: `${config.button}px`,
      height: `${config.button}px`,
      'border-radius': '50%',
      border: 'none',
      cursor: props.disabled ? 'not-allowed' : 'pointer',
      transition: 'all 0.2s ease',
      opacity: props.disabled ? '0.5' : '1',
      background: isListening
        ? tempoDesign.colors.destructive // Red when recording
        : hasError
          ? tempoDesign.colors.amber[600]
          : tempoDesign.colors.card,
      color: isListening ? '#FFFFFF' : tempoDesign.colors.foreground,
      'box-shadow': isListening
        ? `0 0 0 4px ${tempoDesign.colors.destructive}40`
        : tempoDesign.shadows.sm,
    };
  });

  // Recording animation keyframes (pulsing effect)
  const pulseAnimation = `
    @keyframes voice-pulse {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.1); opacity: 0.8; }
    }
  `;

  const handleClick = () => {
    if (props.disabled || !voice) return;
    voice.toggleListening();
  };

  const isListening = () => voice?.isListening() ?? false;
  const error = () => voice?.error() ?? null;
  const interimTranscript = () => voice?.interimTranscript() ?? '';

  return (
    <Show
      when={supported}
      fallback={
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            gap: '8px',
          }}
        >
          <button
            type="button"
            disabled
            title="Voice transcription not supported in this browser"
            aria-label="Voice transcription not available"
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              width: `${sizeConfig().button}px`,
              height: `${sizeConfig().button}px`,
              'border-radius': '50%',
              border: 'none',
              cursor: 'not-allowed',
              opacity: '0.4',
              background: tempoDesign.colors.muted,
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            <MicrophoneOffIcon size={sizeConfig().icon} />
          </button>
          <span
            style={{
              'font-size': '11px',
              color: tempoDesign.colors.mutedForeground,
              'text-align': 'center',
              'max-width': '120px',
            }}
          >
            Voice not supported. Try Chrome or Edge.
          </span>
        </div>
      }
    >
      <div
        style={{ display: 'flex', 'flex-direction': 'column', 'align-items': 'center', gap: '8px' }}
      >
        {/* Inject pulse animation */}
        <style>{pulseAnimation}</style>

        {/* Main button */}
        <button
          type="button"
          onClick={handleClick}
          disabled={props.disabled}
          title={
            isListening()
              ? 'Stop recording'
              : error()
                ? (voice?.getErrorMessage(error()) ?? 'Error')
                : 'Start voice transcription'
          }
          aria-label={
            props.ariaLabel ?? (isListening() ? 'Stop recording' : 'Start voice transcription')
          }
          aria-pressed={isListening()}
          style={{
            ...buttonStyle(),
            animation: isListening() ? 'voice-pulse 1.5s ease-in-out infinite' : 'none',
          }}
        >
          <Show when={isListening()} fallback={<MicrophoneIcon size={sizeConfig().icon} />}>
            <StopIcon size={sizeConfig().icon} color="#FFFFFF" />
          </Show>
        </button>

        {/* Status indicator */}
        <Show when={isListening()}>
          <span
            style={{
              'font-size': '11px',
              color: tempoDesign.colors.destructive,
              'font-weight': '500',
              animation: 'voice-pulse 1.5s ease-in-out infinite',
            }}
          >
            Recording...
          </span>
        </Show>

        {/* Error message */}
        <Show when={error() && !isListening()}>
          <span
            style={{
              'font-size': '11px',
              color: tempoDesign.colors.amber[600],
              'text-align': 'center',
              'max-width': '160px',
            }}
          >
            {voice?.getErrorMessage(error())}
          </span>
        </Show>

        {/* Interim transcript preview */}
        <Show when={props.showInterimTranscript && interimTranscript()}>
          <div
            style={{
              'font-size': '12px',
              color: tempoDesign.colors.mutedForeground,
              'font-style': 'italic',
              'max-width': '200px',
              'text-align': 'center',
              'word-break': 'break-word',
              padding: '4px 8px',
              background: tempoDesign.colors.muted,
              'border-radius': '4px',
            }}
          >
            {interimTranscript()}
          </div>
        </Show>
      </div>
    </Show>
  );
}

// ============================================================================
// INLINE VARIANT (for use within input fields)
// ============================================================================

export interface InlineVoiceButtonProps {
  /** Callback when transcript is available */
  onTranscript: (transcript: string) => void;
  /** Language for recognition */
  language?: string;
  /** Whether the button is disabled */
  disabled?: boolean;
}

/**
 * Smaller inline voice button for embedding within text areas
 */
export function InlineVoiceButton(props: InlineVoiceButtonProps) {
  const supported = isSpeechRecognitionSupported();

  // Props are configuration that does not change during the component lifetime
  const voice = supported
    ? useVoiceTranscription({
        language: untrack(() => props.language ?? navigator.language),
        onResult: (transcript) => untrack(() => props.onTranscript)?.(transcript),
      })
    : null;

  const isListening = () => voice?.isListening() ?? false;

  return (
    <Show when={supported}>
      <button
        type="button"
        onClick={() => voice?.toggleListening()}
        disabled={props.disabled}
        title={isListening() ? 'Stop' : 'Voice input'}
        aria-label={isListening() ? 'Stop voice input' : 'Start voice input'}
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          width: '28px',
          height: '28px',
          'border-radius': '50%',
          border: 'none',
          cursor: props.disabled ? 'not-allowed' : 'pointer',
          background: isListening() ? tempoDesign.colors.destructive : 'transparent',
          color: isListening() ? '#FFFFFF' : tempoDesign.colors.mutedForeground,
          opacity: props.disabled ? '0.5' : '1',
          transition: 'all 0.15s ease',
        }}
      >
        <Show when={isListening()} fallback={<MicrophoneIcon size={16} />}>
          <StopIcon size={14} color="#FFFFFF" />
        </Show>
      </button>
    </Show>
  );
}
