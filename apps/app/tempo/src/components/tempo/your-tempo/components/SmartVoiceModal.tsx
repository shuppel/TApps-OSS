/**
 * Smart Voice Modal Component
 *
 * A premium voice transcription modal that uses AI to automatically
 * route spoken content to the appropriate journal section.
 *
 * Features:
 * - Full-screen voice recording interface
 * - Real-time transcript display
 * - AI-powered section detection (premium)
 * - Manual section override
 * - Preview before adding to debrief
 *
 * Premium Features (Tempo Extras):
 * - AI routing to appropriate section
 * - Higher accuracy section detection
 * - Multi-section support (future)
 *
 * Free Features:
 * - Basic transcription
 * - Keyword-based routing
 * - Manual section selection
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createEffect, Show, For, onCleanup } from 'solid-js';
import { Portal } from 'solid-js/web';
import { X, Microphone, Stop, MagicWand, Check, CaretDown } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { logger } from '@shared/auth';
import {
  useVoiceTranscription,
  isSpeechRecognitionSupported,
} from '../hooks/useVoiceTranscription';
import { VoiceRoutingService } from '../services/voice-routing.service';
import type { JournalSectionType } from '../types';
import { JOURNAL_SECTION_CONFIG } from '../types';

const log = logger.create('SmartVoiceModal');

// ============================================================================
// TYPES
// ============================================================================

export interface SmartVoiceModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal is closed */
  onClose: () => void;
  /** Callback when transcript is ready to add */
  onAddTranscript: (section: JournalSectionType, text: string) => void;
  /** Session context for better AI routing */
  sessionContext?: {
    completedTasks?: number;
    totalTasks?: number;
    focusMinutes?: number;
  };
}

// ============================================================================
// COMPONENT
// ============================================================================

export const SmartVoiceModal: Component<SmartVoiceModalProps> = (props) => {
  // State
  const [isRecording, setIsRecording] = createSignal(false);
  const [transcript, setTranscript] = createSignal('');
  const [selectedSection, setSelectedSection] = createSignal<JournalSectionType>('freeform');
  const [isRouting, setIsRouting] = createSignal(false);
  const [routingConfidence, setRoutingConfidence] = createSignal<number | null>(null);
  const [showSectionPicker, setShowSectionPicker] = createSignal(false);
  const [usedAI, setUsedAI] = createSignal(false);

  // Check support
  const isSupported = isSpeechRecognitionSupported();

  // Voice transcription hook
  const voice = isSupported
    ? useVoiceTranscription({
        continuous: true,
        onResult: (text) => {
          setTranscript((prev) => prev + (prev ? ' ' : '') + text);
        },
        onStart: () => setIsRecording(true),
        onStop: () => setIsRecording(false),
      })
    : null;

  // Get feature status
  const featureStatus = VoiceRoutingService.getFeatureStatus();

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

  // Auto-route when recording stops
  createEffect(() => {
    if (!isRecording() && transcript().length > 10) {
      routeTranscript();
    }
  });

  const handleClose = () => {
    if (voice?.isListening()) {
      voice.abortListening();
    }
    setTranscript('');
    setSelectedSection('freeform');
    setRoutingConfidence(null);
    setUsedAI(false);
    props.onClose();
  };

  const toggleRecording = () => {
    if (!voice) return;

    if (isRecording()) {
      voice.stopListening();
    } else {
      setTranscript('');
      setRoutingConfidence(null);
      voice.startListening();
    }
  };

  const routeTranscript = async () => {
    const text = transcript();
    if (!text || text.length < 5) return;

    setIsRouting(true);

    try {
      const result = await VoiceRoutingService.routeTranscript(text, {
        useAI: featureStatus.aiRoutingAvailable,
        sessionContext: props.sessionContext,
      });

      setSelectedSection(result.section);
      setRoutingConfidence(result.confidence);
      setUsedAI(result.usedAI);

      log.info('Transcript routed', {
        section: result.section,
        confidence: result.confidence,
        method: result.method,
      });
    } catch (error) {
      log.error('Routing failed', error);
      setSelectedSection('freeform');
      setRoutingConfidence(null);
    } finally {
      setIsRouting(false);
    }
  };

  const handleAdd = () => {
    const text = transcript().trim();
    if (!text) return;

    props.onAddTranscript(selectedSection(), text);
    handleClose();
  };

  // Available sections
  const sections: JournalSectionType[] = [
    'learnings',
    'wins',
    'painPoints',
    'blockers',
    'gratitude',
    'nextSteps',
    'freeform',
  ];

  return (
    <Show when={props.isOpen}>
      <Portal>
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.85)',
            'z-index': 1100,
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            'justify-content': 'center',
            padding: '20px',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          {/* Close button */}
          <button
            type="button"
            onClick={handleClose}
            style={{
              position: 'absolute',
              top: '20px',
              right: '20px',
              background: 'transparent',
              border: 'none',
              color: tempoDesign.colors.mutedForeground,
              cursor: 'pointer',
              padding: '8px',
            }}
            aria-label="Close"
          >
            <X size={24} />
          </button>

          {/* Main content */}
          <div
            style={{
              display: 'flex',
              'flex-direction': 'column',
              'align-items': 'center',
              'max-width': '500px',
              width: '100%',
            }}
          >
            {/* Title */}
            <h2
              style={{
                'font-size': tempoDesign.typography.sizes['2xl'],
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.foreground,
                'margin-bottom': '8px',
                'text-align': 'center',
              }}
            >
              Voice Debrief
            </h2>

            {/* Premium badge */}
            <Show when={featureStatus.aiRoutingAvailable}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '6px',
                  padding: '4px 12px',
                  background: `${tempoDesign.colors.primary}20`,
                  'border-radius': tempoDesign.radius.full,
                  'margin-bottom': '24px',
                }}
              >
                <MagicWand size={14} color={tempoDesign.colors.primary} />
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.primary,
                  }}
                >
                  AI Routing Enabled
                </span>
              </div>
            </Show>

            <Show when={!featureStatus.aiRoutingAvailable && featureStatus.reason}>
              <p
                style={{
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                  'margin-bottom': '24px',
                  'text-align': 'center',
                }}
              >
                {featureStatus.reason}
              </p>
            </Show>

            {/* Browser support check */}
            <Show when={!isSupported}>
              <div
                style={{
                  padding: '24px',
                  background: tempoDesign.colors.card,
                  'border-radius': tempoDesign.radius.lg,
                  'text-align': 'center',
                }}
              >
                <p style={{ color: tempoDesign.colors.foreground, 'margin-bottom': '8px' }}>
                  Voice transcription is not supported in this browser.
                </p>
                <p
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  Please use Chrome, Edge, or Safari for voice features.
                </p>
              </div>
            </Show>

            <Show when={isSupported}>
              {/* Recording button */}
              <button
                type="button"
                onClick={toggleRecording}
                style={{
                  width: '120px',
                  height: '120px',
                  'border-radius': '50%',
                  border: 'none',
                  background: isRecording()
                    ? tempoDesign.colors.destructive
                    : tempoDesign.colors.primary,
                  color: '#FFFFFF',
                  cursor: 'pointer',
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  transition: 'all 0.2s ease',
                  'box-shadow': isRecording()
                    ? `0 0 0 8px ${tempoDesign.colors.destructive}30`
                    : tempoDesign.shadows.lg,
                  animation: isRecording() ? 'pulse 1.5s ease-in-out infinite' : 'none',
                }}
                aria-label={isRecording() ? 'Stop recording' : 'Start recording'}
              >
                <Show when={isRecording()} fallback={<Microphone size={48} />}>
                  <Stop size={48} weight="fill" />
                </Show>
              </button>

              {/* Recording status */}
              <p
                style={{
                  'margin-top': '16px',
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: isRecording()
                    ? tempoDesign.colors.destructive
                    : tempoDesign.colors.mutedForeground,
                }}
              >
                {isRecording() ? 'Recording... Tap to stop' : 'Tap to start recording'}
              </p>

              {/* Transcript area */}
              <Show when={transcript()}>
                <div
                  style={{
                    'margin-top': '32px',
                    width: '100%',
                    padding: '16px',
                    background: tempoDesign.colors.card,
                    'border-radius': tempoDesign.radius.lg,
                    border: `1px solid ${tempoDesign.colors.border}`,
                  }}
                >
                  {/* Section selector */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'space-between',
                      'margin-bottom': '12px',
                    }}
                  >
                    <div style={{ position: 'relative' }}>
                      <button
                        type="button"
                        onClick={() => setShowSectionPicker(!showSectionPicker())}
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '8px',
                          padding: '6px 12px',
                          background: tempoDesign.colors.secondary,
                          border: 'none',
                          'border-radius': tempoDesign.radius.md,
                          cursor: 'pointer',
                          color: tempoDesign.colors.foreground,
                          'font-size': tempoDesign.typography.sizes.sm,
                        }}
                      >
                        <span>
                          {JOURNAL_SECTION_CONFIG[selectedSection()].label.replace('?', '')}
                        </span>
                        <CaretDown size={14} />
                      </button>

                      {/* Section dropdown */}
                      <Show when={showSectionPicker()}>
                        <div
                          style={{
                            position: 'absolute',
                            top: '100%',
                            left: 0,
                            'margin-top': '4px',
                            background: tempoDesign.colors.card,
                            border: `1px solid ${tempoDesign.colors.border}`,
                            'border-radius': tempoDesign.radius.md,
                            'box-shadow': tempoDesign.shadows.lg,
                            'z-index': 10,
                            'min-width': '200px',
                          }}
                        >
                          <For each={sections}>
                            {(section) => (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedSection(section);
                                  setShowSectionPicker(false);
                                }}
                                style={{
                                  display: 'block',
                                  width: '100%',
                                  padding: '10px 16px',
                                  background:
                                    section === selectedSection()
                                      ? tempoDesign.colors.secondary
                                      : 'transparent',
                                  border: 'none',
                                  'text-align': 'left',
                                  cursor: 'pointer',
                                  color: tempoDesign.colors.foreground,
                                  'font-size': tempoDesign.typography.sizes.sm,
                                }}
                              >
                                {JOURNAL_SECTION_CONFIG[section].label.replace('?', '')}
                              </button>
                            )}
                          </For>
                        </div>
                      </Show>
                    </div>

                    {/* Confidence indicator */}
                    <Show when={routingConfidence() !== null}>
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '6px',
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.mutedForeground,
                        }}
                      >
                        <Show when={usedAI()}>
                          <MagicWand size={12} />
                        </Show>
                        <span>{Math.round((routingConfidence() || 0) * 100)}% confident</span>
                      </div>
                    </Show>

                    <Show when={isRouting()}>
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.mutedForeground,
                        }}
                      >
                        Analyzing...
                      </span>
                    </Show>
                  </div>

                  {/* Transcript text */}
                  <p
                    style={{
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.foreground,
                      'line-height': tempoDesign.typography.lineHeights.relaxed,
                      'white-space': 'pre-wrap',
                    }}
                  >
                    {transcript()}
                  </p>

                  {/* Interim transcript */}
                  <Show when={voice?.interimTranscript()}>
                    <span
                      style={{
                        color: tempoDesign.colors.mutedForeground,
                        'font-style': 'italic',
                      }}
                    >
                      {voice?.interimTranscript()}
                    </span>
                  </Show>
                </div>

                {/* Action buttons */}
                <div
                  style={{
                    display: 'flex',
                    gap: '12px',
                    'margin-top': '16px',
                    'justify-content': 'center',
                  }}
                >
                  <Button variant="outline" onClick={() => setTranscript('')}>
                    Clear
                  </Button>
                  <Button onClick={handleAdd} disabled={!transcript().trim()}>
                    <Check size={16} style={{ 'margin-right': '6px' }} />
                    Add to {JOURNAL_SECTION_CONFIG[selectedSection()].label.replace('?', '')}
                  </Button>
                </div>
              </Show>
            </Show>
          </div>

          {/* Pulse animation */}
          <style>{`
            @keyframes pulse {
              0%, 100% { transform: scale(1); }
              50% { transform: scale(1.05); }
            }
          `}</style>
        </div>
      </Portal>
    </Show>
  );
};

export default SmartVoiceModal;
