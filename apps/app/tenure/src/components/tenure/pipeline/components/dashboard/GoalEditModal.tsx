/**
 * GoalEditModal - Premium modal for editing job search goals
 *
 * Uses RIASEC dynamic colors and custom Tenure-styled inputs.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  Show,
  createSignal,
  createEffect,
  createMemo,
  onMount,
  onCleanup,
} from 'solid-js';
import { Portal } from 'solid-js/web';
import { liquidTenure } from '../../theme/liquid-tenure';
import { calmTokens } from '@/theme/calm-tokens';
import { useMobile } from '../../../lib/use-mobile';
import { pipelineStore } from '../../store';
import { IconTarget, IconTrendingUp, IconClock, IconX } from '../../ui/Icons';

interface GoalEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (target: number, deadline: number | null) => void;
  initialTarget: number;
  initialDeadline: number | null;
  accentColor: string;
  secondaryColor?: string;
  currentTheme: () => Partial<typeof liquidTenure> & typeof liquidTenure;
}

export const GoalEditModal: Component<GoalEditModalProps> = (props) => {
  const isMobile = useMobile();
  const theme = createMemo(() => props.currentTheme());
  const accent = () => props.accentColor;
  const secondary = () => props.secondaryColor || props.accentColor;

  const [draftTarget, setDraftTarget] = createSignal(props.initialTarget);
  const [draftDeadline, setDraftDeadline] = createSignal<number | ''>(props.initialDeadline ?? '');

  // Reset drafts whenever the modal opens
  createEffect(() => {
    if (props.isOpen) {
      setDraftTarget(props.initialTarget);
      setDraftDeadline(props.initialDeadline ?? '');
    }
  });

  // Escape key handler
  const handleKeyDown = (e: globalThis.KeyboardEvent) => {
    if (e.key === 'Escape' && props.isOpen) {
      props.onClose();
    }
  };

  onMount(() => {
    window.addEventListener('keydown', handleKeyDown);
  });

  onCleanup(() => {
    window.removeEventListener('keydown', handleKeyDown);
  });

  const handleSave = () => {
    const target = draftTarget();
    const deadlineRaw = draftDeadline();
    const deadline = deadlineRaw === '' ? null : deadlineRaw;

    const isValidTarget = typeof target === 'number' && target >= 1 && target <= 100;
    const isValidDeadline =
      deadline === null || (typeof deadline === 'number' && deadline >= 1 && deadline <= 52);

    if (!isValidTarget || !isValidDeadline) {
      return;
    }

    props.onSave(target, deadline);
  };

  // Progress preview data
  const weeklyProgress = () => pipelineStore.getWeeklyProgress();
  const progressPercent = () => {
    const target = draftTarget();
    if (!target || target <= 0) return 0;
    return Math.min(100, Math.round((weeklyProgress().current / target) * 100));
  };

  return (
    <Show when={props.isOpen}>
      <Portal>
        {/* Backdrop */}
        <div
          style={{
            position: 'fixed',
            inset: '0',
            background: 'rgba(0, 0, 0, 0.6)',
            'backdrop-filter': 'blur(8px)',
            'z-index': '10000',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            padding: isMobile() ? '16px' : '24px',
          }}
          onClick={() => props.onClose()}
          role="dialog"
          aria-modal="true"
          aria-label="Edit job search goals"
        >
          {/* Modal Card */}
          <div
            style={{
              background: theme().colors.surface || calmTokens.colors.surface,
              border: `1px solid ${calmTokens.colors.border}`,
              'border-radius': '16px',
              'max-width': '520px',
              width: '100%',
              padding: isMobile() ? '24px' : '32px',
              'box-shadow': '0 24px 80px rgba(0, 0, 0, 0.5)',
              animation: 'fadeInScale 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'space-between',
              }}
            >
              <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    width: '40px',
                    height: '40px',
                    'border-radius': '10px',
                    background: `${accent()}15`,
                  }}
                >
                  <IconTarget size={22} color={accent()} />
                </div>
                <div>
                  <h2
                    style={{
                      margin: '0',
                      'font-size': '20px',
                      'font-family': theme().fonts.heading,
                      'font-weight': '600',
                      color: calmTokens.colors.text,
                    }}
                  >
                    Edit Your Goals
                  </h2>
                </div>
              </div>

              <button
                onClick={() => props.onClose()}
                aria-label="Close modal"
                style={{
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  color: calmTokens.colors.textMuted,
                  transition: 'color 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = calmTokens.colors.text;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = calmTokens.colors.textMuted;
                }}
              >
                <IconX size={24} />
              </button>
            </div>

            <p
              style={{
                margin: '4px 0 0',
                'font-size': '13px',
                'font-family': theme().fonts.body,
                color: calmTokens.colors.textMuted,
                'line-height': '1.5',
              }}
            >
              Adjust your targets to stay on track.
            </p>

            {/* Indent Line - Gradient accent bar separator */}
            <div
              style={{
                height: '2px',
                'border-radius': '1px',
                background: `linear-gradient(90deg, ${accent()}80, ${secondary()}40, transparent)`,
                margin: '16px 0 24px',
              }}
            />

            {/* Form Sections */}
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '28px' }}>
              {/* Weekly Application Target */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '8px',
                    'margin-bottom': '6px',
                  }}
                >
                  <IconTrendingUp size={20} color={accent()} />
                  <label
                    style={{
                      'font-size': '14px',
                      'font-family': theme().fonts.body,
                      'font-weight': '500',
                      color: calmTokens.colors.text,
                    }}
                  >
                    Weekly Application Target
                  </label>
                </div>
                <p
                  style={{
                    margin: '0 0 12px',
                    'font-size': '13px',
                    'font-family': theme().fonts.body,
                    color: calmTokens.colors.textMuted,
                    'line-height': '1.4',
                  }}
                >
                  How many jobs you aim to apply for each week.
                </p>
                <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
                  {/* Custom Tenure Input */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '0',
                      position: 'relative',
                      'border-radius': '10px',
                      border: `2px solid ${accent()}50`,
                      background: `${accent()}08`,
                      overflow: 'hidden',
                      transition: 'border-color 0.2s ease, background 0.2s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = `${accent()}80`;
                      e.currentTarget.style.background = `${accent()}10`;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = `${accent()}50`;
                      e.currentTarget.style.background = `${accent()}08`;
                    }}
                  >
                    {/* Left accent indent bar */}
                    <div
                      style={{
                        width: '4px',
                        'align-self': 'stretch',
                        background: accent(),
                        opacity: 0.6,
                      }}
                    />
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={draftTarget()}
                      onInput={(e) => {
                        const val = parseInt(e.currentTarget.value, 10);
                        setDraftTarget(Number.isNaN(val) ? 0 : val);
                      }}
                      aria-label="Weekly application target"
                      style={{
                        width: '100px',
                        padding: '12px 16px',
                        border: 'none',
                        'font-size': '16px',
                        'font-weight': '600',
                        'font-family': theme().fonts.body,
                        color: calmTokens.colors.text,
                        background: 'transparent',
                        outline: 'none',
                      }}
                    />
                  </div>
                  <span
                    style={{
                      'font-size': '14px',
                      'font-family': theme().fonts.body,
                      color: calmTokens.colors.textMuted,
                    }}
                  >
                    applications per week
                  </span>
                </div>
              </div>

              {/* Offer Deadline */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '8px',
                    'margin-bottom': '6px',
                  }}
                >
                  <IconClock size={20} color={accent()} />
                  <label
                    style={{
                      'font-size': '14px',
                      'font-family': theme().fonts.body,
                      'font-weight': '500',
                      color: calmTokens.colors.text,
                    }}
                  >
                    Offer Deadline
                  </label>
                </div>
                <p
                  style={{
                    margin: '0 0 12px',
                    'font-size': '13px',
                    'font-family': theme().fonts.body,
                    color: calmTokens.colors.textMuted,
                    'line-height': '1.4',
                  }}
                >
                  How many weeks you have to land an offer.
                </p>
                <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
                  {/* Custom Tenure Input */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '0',
                      position: 'relative',
                      'border-radius': '10px',
                      border: `2px solid ${accent()}50`,
                      background: `${accent()}08`,
                      overflow: 'hidden',
                      transition: 'border-color 0.2s ease, background 0.2s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = `${accent()}80`;
                      e.currentTarget.style.background = `${accent()}10`;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = `${accent()}50`;
                      e.currentTarget.style.background = `${accent()}08`;
                    }}
                  >
                    {/* Left accent indent bar */}
                    <div
                      style={{
                        width: '4px',
                        'align-self': 'stretch',
                        background: accent(),
                        opacity: 0.6,
                      }}
                    />
                    <input
                      type="number"
                      min={1}
                      max={52}
                      value={draftDeadline()}
                      onInput={(e) => {
                        const raw = e.currentTarget.value;
                        if (raw === '') {
                          setDraftDeadline('');
                          return;
                        }
                        const val = parseInt(raw, 10);
                        setDraftDeadline(Number.isNaN(val) ? '' : val);
                      }}
                      aria-label="Offer deadline in weeks"
                      style={{
                        width: '100px',
                        padding: '12px 16px',
                        border: 'none',
                        'font-size': '16px',
                        'font-weight': '600',
                        'font-family': theme().fonts.body,
                        color: calmTokens.colors.text,
                        background: 'transparent',
                        outline: 'none',
                      }}
                    />
                  </div>
                  <span
                    style={{
                      'font-size': '14px',
                      'font-family': theme().fonts.body,
                      color: calmTokens.colors.textMuted,
                    }}
                  >
                    weeks from start
                  </span>
                </div>
              </div>
            </div>

            {/* Progress Preview */}
            <div style={{ margin: '28px 0 0' }}>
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
                    'font-size': '13px',
                    'font-family': theme().fonts.body,
                    color: calmTokens.colors.textMuted,
                  }}
                >
                  Your weekly progress:{' '}
                  <span style={{ color: calmTokens.colors.text, 'font-weight': '500' }}>
                    {weeklyProgress().current} of {draftTarget()}
                  </span>
                </span>
                <span
                  style={{
                    'font-size': '13px',
                    'font-family': theme().fonts.body,
                    'font-weight': '500',
                    color: accent(),
                  }}
                >
                  {progressPercent()}%
                </span>
              </div>
              <div
                style={{
                  width: '100%',
                  height: '4px',
                  'border-radius': '2px',
                  background: calmTokens.colors.border,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${progressPercent()}%`,
                    height: '100%',
                    'border-radius': '2px',
                    background: `linear-gradient(90deg, ${accent()}, ${secondary()})`,
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
            </div>

            {/* Footer Buttons */}
            <div
              style={{
                display: 'flex',
                'justify-content': 'flex-end',
                gap: '12px',
                'margin-top': '32px',
              }}
            >
              <button
                onClick={() => props.onClose()}
                style={{
                  padding: '10px 20px',
                  'border-radius': '10px',
                  border: `1px solid ${calmTokens.colors.border}`,
                  background: 'transparent',
                  color: calmTokens.colors.textMuted,
                  'font-family': theme().fonts.body,
                  'font-size': '14px',
                  'font-weight': '500',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = calmTokens.colors.surfaceElevated;
                  e.currentTarget.style.color = calmTokens.colors.text;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = calmTokens.colors.textMuted;
                }}
              >
                Cancel
              </button>

              <button
                onClick={handleSave}
                style={{
                  padding: '10px 20px',
                  'border-radius': '10px',
                  border: 'none',
                  background: accent(),
                  color: '#FFFFFF',
                  'font-family': theme().fonts.body,
                  'font-size': '14px',
                  'font-weight': '600',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.filter = 'brightness(1.1)';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.filter = 'none';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>

        <style>{`
          @keyframes fadeInScale {
            from {
              opacity: 0;
              transform: scale(0.95);
            }
            to {
              opacity: 1;
              transform: scale(1);
            }
          }
        `}</style>
      </Portal>
    </Show>
  );
};

export default GoalEditModal;
