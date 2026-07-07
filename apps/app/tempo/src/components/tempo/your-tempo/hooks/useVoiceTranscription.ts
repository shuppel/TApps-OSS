/**
 * Voice Transcription Hook
 *
 * Provides voice-to-text capabilities using the Web Speech API.
 * Handles browser compatibility, error states, and real-time transcription.
 *
 * Features:
 * - Real-time interim results (shows text as user speaks)
 * - Final results on pause/stop
 * - Browser support detection
 * - Graceful error handling
 * - Automatic language detection (defaults to user's browser locale)
 *
 * Browser Support:
 * - Chrome: Full support
 * - Edge: Full support
 * - Safari: Partial support (may require user gesture)
 * - Firefox: NOT SUPPORTED (no SpeechRecognition API)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, onCleanup, onMount } from 'solid-js';
import { logger } from '@shared/auth';

const log = logger.create('VoiceTranscription');

// ============================================================================
// TYPES
// ============================================================================

export interface VoiceTranscriptionState {
  /** Whether voice transcription is currently active */
  isListening: boolean;
  /** Interim transcript (updates in real-time while speaking) */
  interimTranscript: string;
  /** Final confirmed transcript */
  finalTranscript: string;
  /** Whether the browser supports speech recognition */
  isSupported: boolean;
  /** Current error state */
  error: VoiceTranscriptionError | null;
  /** Whether microphone permission has been granted */
  permissionGranted: boolean;
}

export type VoiceTranscriptionError =
  | 'not-supported'
  | 'permission-denied'
  | 'no-speech'
  | 'audio-capture'
  | 'network'
  | 'aborted'
  | 'unknown';

export interface UseVoiceTranscriptionOptions {
  /** Language for recognition (BCP-47 format, e.g., 'en-US'). Defaults to browser locale. */
  language?: string;
  /** Whether to show interim results in real-time */
  continuous?: boolean;
  /** Callback when final transcript is available */
  onResult?: (transcript: string) => void;
  /** Callback when interim transcript updates */
  onInterimResult?: (transcript: string) => void;
  /** Callback on error */
  onError?: (error: VoiceTranscriptionError) => void;
  /** Callback when listening starts */
  onStart?: () => void;
  /** Callback when listening stops */
  onStop?: () => void;
}

// ============================================================================
// BROWSER COMPATIBILITY
// ============================================================================

// Type definitions for Web Speech API (not fully typed in TypeScript by default)
interface SpeechRecognitionEvent {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionResultList {
  length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionErrorEvent {
  error: string;
  message: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
  onnomatch: (() => void) | null;
  onaudiostart: (() => void) | null;
  onaudioend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

/**
 * Check if the browser supports Speech Recognition API
 */
export function isSpeechRecognitionSupported(): boolean {
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/**
 * Get the SpeechRecognition constructor (handles vendor prefixes)
 */
function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionInstance) | null {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

// ============================================================================
// HOOK
// ============================================================================

export function useVoiceTranscription(options: UseVoiceTranscriptionOptions = {}) {
  const {
    language = navigator.language || 'en-US',
    continuous = true,
    onResult,
    onInterimResult,
    onError,
    onStart,
    onStop,
  } = options;

  // State signals
  const [isListening, setIsListening] = createSignal(false);
  const [interimTranscript, setInterimTranscript] = createSignal('');
  const [finalTranscript, setFinalTranscript] = createSignal('');
  const [isSupported, setIsSupported] = createSignal(false);
  const [error, setError] = createSignal<VoiceTranscriptionError | null>(null);
  const [permissionGranted, setPermissionGranted] = createSignal(false);

  // Guard to prevent race conditions during start/stop
  // This tracks if we're in the process of starting (between start() call and onstart)
  let isStarting = false;

  // Recognition instance (non-reactive)
  let recognition: SpeechRecognitionInstance | null = null;

  // Initialize on mount
  onMount(() => {
    const supported = isSpeechRecognitionSupported();
    setIsSupported(supported);

    if (!supported) {
      log.warn('Speech Recognition not supported in this browser');
      setError('not-supported');
      return;
    }

    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionCtor) {
      log.error('SpeechRecognition constructor not found');
      setError('not-supported');
      return;
    }

    // Create recognition instance
    recognition = new SpeechRecognitionCtor();
    recognition.continuous = continuous;
    recognition.interimResults = true;
    recognition.lang = language;
    recognition.maxAlternatives = 1;

    // Event handlers
    recognition.onstart = () => {
      log.info('Speech recognition started', { language });
      isStarting = false;
      setIsListening(true);
      setError(null);
      setPermissionGranted(true);
      onStart?.();
    };

    recognition.onend = () => {
      log.info('Speech recognition ended');
      isStarting = false; // Reset guard in case onstart never fired
      setIsListening(false);
      onStop?.();
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interimText = '';
      let finalText = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0].transcript;

        if (result.isFinal) {
          finalText += transcript;
        } else {
          interimText += transcript;
        }
      }

      // Update interim transcript
      if (interimText) {
        setInterimTranscript(interimText);
        onInterimResult?.(interimText);
      }

      // Accumulate final transcript
      if (finalText) {
        const newFinalTranscript = finalTranscript() + finalText;
        setFinalTranscript(newFinalTranscript);
        setInterimTranscript(''); // Clear interim when we get final
        onResult?.(finalText);
        log.debug('Final transcript segment', {
          segment: finalText,
          total: newFinalTranscript,
        });
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      log.error('Speech recognition error', {
        error: event.error,
        message: event.message,
      });

      // Reset guard - handle case where error occurs before onstart fires
      isStarting = false;

      // Map error types
      let errorType: VoiceTranscriptionError;
      switch (event.error) {
        case 'not-allowed':
          errorType = 'permission-denied';
          setPermissionGranted(false);
          break;
        case 'no-speech':
          errorType = 'no-speech';
          break;
        case 'audio-capture':
          errorType = 'audio-capture';
          break;
        case 'network':
          errorType = 'network';
          break;
        case 'aborted':
          errorType = 'aborted';
          break;
        default:
          errorType = 'unknown';
      }

      setError(errorType);
      setIsListening(false);
      onError?.(errorType);
    };

    recognition.onnomatch = () => {
      log.warn('No speech match found');
    };

    log.info('Voice transcription initialized', {
      language,
      continuous,
      supported: true,
    });
  });

  // Cleanup on unmount
  onCleanup(() => {
    if (recognition && isListening()) {
      recognition.abort();
    }
    recognition = null;
  });

  /**
   * Start listening for speech
   */
  const startListening = () => {
    if (!recognition) {
      log.warn('Cannot start - recognition not initialized');
      return;
    }

    if (isListening()) {
      log.debug('Already listening, ignoring start');
      return;
    }

    // Guard against concurrent start attempts (race condition fix)
    // This handles the window between start() call and onstart callback
    if (isStarting) {
      log.debug('Already starting, ignoring duplicate start request');
      return;
    }

    // Clear previous state
    setFinalTranscript('');
    setInterimTranscript('');
    setError(null);

    try {
      isStarting = true; // Set guard BEFORE calling start
      recognition.start();
      log.info('Starting speech recognition');
    } catch (err) {
      isStarting = false; // Reset guard on error
      log.error('Failed to start speech recognition', err);
      setError('unknown');
    }
  };

  /**
   * Stop listening (will trigger onend with final results)
   */
  const stopListening = () => {
    if (!recognition) {
      log.warn('Cannot stop - recognition not initialized');
      return;
    }

    if (!isListening()) {
      log.debug('Not listening, ignoring stop');
      return;
    }

    try {
      recognition.stop();
      log.info('Stopping speech recognition');
    } catch (err) {
      log.error('Failed to stop speech recognition', err);
    }
  };

  /**
   * Abort listening (cancels without final results)
   */
  const abortListening = () => {
    if (!recognition) {
      log.warn('Cannot abort - recognition not initialized');
      return;
    }

    try {
      recognition.abort();
      setIsListening(false);
      log.info('Aborted speech recognition');
    } catch (err) {
      log.error('Failed to abort speech recognition', err);
    }
  };

  /**
   * Toggle listening state
   */
  const toggleListening = () => {
    if (isListening()) {
      stopListening();
    } else {
      startListening();
    }
  };

  /**
   * Reset all transcript state
   */
  const resetTranscript = () => {
    setFinalTranscript('');
    setInterimTranscript('');
    log.debug('Transcript reset');
  };

  /**
   * Get combined transcript (final + interim)
   */
  const getFullTranscript = () => {
    const final = finalTranscript();
    const interim = interimTranscript();
    return interim ? `${final}${interim}` : final;
  };

  /**
   * Get human-readable error message
   */
  const getErrorMessage = (err: VoiceTranscriptionError | null): string => {
    if (!err) return '';

    switch (err) {
      case 'not-supported':
        return 'Voice transcription is not supported in this browser. Try Chrome or Edge.';
      case 'permission-denied':
        return 'Microphone access was denied. Please allow microphone access in your browser settings.';
      case 'no-speech':
        return 'No speech was detected. Please try again.';
      case 'audio-capture':
        return 'Could not capture audio. Please check your microphone.';
      case 'network':
        return 'Network error occurred. Please check your connection.';
      case 'aborted':
        return 'Voice transcription was stopped.';
      case 'unknown':
      default:
        return 'An unexpected error occurred with voice transcription.';
    }
  };

  return {
    // State
    isListening,
    interimTranscript,
    finalTranscript,
    isSupported,
    error,
    permissionGranted,

    // Actions
    startListening,
    stopListening,
    abortListening,
    toggleListening,
    resetTranscript,

    // Utilities
    getFullTranscript,
    getErrorMessage,

    // Computed state object (for convenience)
    state: (): VoiceTranscriptionState => ({
      isListening: isListening(),
      interimTranscript: interimTranscript(),
      finalTranscript: finalTranscript(),
      isSupported: isSupported(),
      error: error(),
      permissionGranted: permissionGranted(),
    }),
  };
}
