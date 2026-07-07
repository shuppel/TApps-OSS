/**
 * TrackChangesDiffView - Human-readable redline diff for AI resume mutations.
 *
 * Replaces MutationResultsView as the final step of the resume wizard.
 * Renders deletions in red strikethrough and insertions in green highlight.
 * Users can accept, reject, or edit each change individually before applying.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createMemo, For, Show, onMount, onCleanup } from 'solid-js';
import { Check, X, ArrowRight } from 'phosphor-solid';
import { IconEdit } from '../../pipeline/ui/Icons';
import { Grid, Col } from '@shared/ui'
import { useMobile } from '../../lib/use-mobile';
import { mobileTokens } from '@/theme/mobile-tokens';
import { wizardStyles, activeTouchStyles } from './wizard/wizard-styles';
import { calmTokens } from '@/theme/calm-tokens';
import type { MutationResponse } from '../services/mutation.service';
import { computeWordDiff, DiffSegment } from '../lib/diff-engine';

interface TrackChangesDiffViewProps {
  mutation: MutationResponse;
  onApply: (filteredMutation: MutationResponse) => void;
  onSaveAsVariant: (name: string, filteredMutation: MutationResponse) => void;
  onClose: () => void;
  currentTheme: () => {
    colors: {
      primary: string;
      secondary: string;
      text: string;
      textMuted: string;
      textOnPrimary: string;
      background: string;
      surface: string;
      border: string;
      success: string;
      error: string;
    };
    fonts: { body: string; heading: string };
    gradients: { primary: string };
  };
}

export const TrackChangesDiffView: Component<TrackChangesDiffViewProps> = (props) => {
  const theme = () => props.currentTheme();
  const mutation = () => props.mutation;
  const isMobile = useMobile();

  const [decisions, setDecisions] = createSignal<
    Record<string, { status: 'accepted' | 'rejected' | 'edited'; text?: string }>
  >({});
  const [editedValues, setEditedValues] = createSignal<Record<string, string>>({});
  const [editingId, setEditingId] = createSignal<string | null>(null);
  const [showSaveModal, setShowSaveModal] = createSignal(false);
  const [variantName, setVariantName] = createSignal('');

  onMount(() => {
    const handleKeydown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSaveModal()) setShowSaveModal(false);
        if (editingId()) setEditingId(null);
      }
    };
    document.addEventListener('keydown', handleKeydown);
    onCleanup(() => document.removeEventListener('keydown', handleKeydown));
  });

  const scoreImprovement = () => {
    const before = mutation().analysis.matchScoreBefore;
    const after = mutation().analysis.matchScoreAfter;
    return after - before;
  };

  const getChangeId = (type: 'summary' | 'exp', expIdx?: number, bulletIdx?: number): string => {
    if (type === 'summary') return 'summary';
    return `exp-${expIdx}-bullet-${bulletIdx}`;
  };

  const getDecision = (id: string) => decisions()[id] ?? { status: 'accepted' as const };

  const getDisplayText = (id: string, mutated: string, original: string): string => {
    if (editingId() === id) {
      return editedValues()[id] ?? mutated;
    }
    const d = decisions()[id];
    if (d?.status === 'edited') return d.text ?? mutated;
    if (d?.status === 'rejected') return original;
    return mutated;
  };

  const setDecision = (id: string, status: 'accepted' | 'rejected') => {
    setDecisions((prev) => ({ ...prev, [id]: { status } }));
  };

  const startEditing = (id: string, defaultText: string) => {
    setEditingId(id);
    setEditedValues((prev) => ({ ...prev, [id]: prev[id] ?? defaultText }));
  };

  const saveEditing = (id: string) => {
    const text = editedValues()[id] ?? '';
    setDecisions((prev) => ({ ...prev, [id]: { status: 'edited', text } }));
    setEditingId(null);
  };

  const cancelEditing = (_id: string) => {
    setEditingId(null);
  };

  const acceptAll = () => {
    const next: Record<string, { status: 'accepted' }> = {};
    if (mutation().mutations.summary) {
      next[getChangeId('summary')] = { status: 'accepted' };
    }
    mutation().mutations.experiences.forEach((exp, expIdx) => {
      exp.bullets.forEach((_, bulletIdx) => {
        next[getChangeId('exp', expIdx, bulletIdx)] = { status: 'accepted' };
      });
    });
    setDecisions(next);
    setEditingId(null);
  };

  const rejectAll = () => {
    const next: Record<string, { status: 'rejected' }> = {};
    if (mutation().mutations.summary) {
      next[getChangeId('summary')] = { status: 'rejected' };
    }
    mutation().mutations.experiences.forEach((exp, expIdx) => {
      exp.bullets.forEach((_, bulletIdx) => {
        next[getChangeId('exp', expIdx, bulletIdx)] = { status: 'rejected' };
      });
    });
    setDecisions(next);
    setEditingId(null);
  };

  const buildFilteredMutation = (
    original: MutationResponse,
    currentDecisions: Record<string, { status: 'accepted' | 'rejected' | 'edited'; text?: string }>
  ): MutationResponse => {
    return {
      ...original,
      mutations: {
        ...original.mutations,
        summary: original.mutations.summary
          ? {
              ...original.mutations.summary,
              mutated:
                currentDecisions['summary']?.status === 'rejected'
                  ? original.mutations.summary.original || ''
                  : currentDecisions['summary']?.status === 'edited'
                    ? currentDecisions['summary'].text || original.mutations.summary.mutated
                    : original.mutations.summary.mutated,
            }
          : null,
        experiences: original.mutations.experiences.map((exp, expIdx) => ({
          ...exp,
          bullets: exp.bullets.map((bullet, bulletIdx) => {
            const id = getChangeId('exp', expIdx, bulletIdx);
            const d = currentDecisions[id];
            if (d?.status === 'rejected') {
              return { ...bullet, mutated: bullet.original };
            }
            if (d?.status === 'edited') {
              return { ...bullet, mutated: d.text ?? bullet.mutated };
            }
            return { ...bullet };
          }),
        })),
        skillsReordered: [...original.mutations.skillsReordered],
        skillsToAdd: [...original.mutations.skillsToAdd],
      },
    };
  };

  const filteredMutation = createMemo(() => buildFilteredMutation(mutation(), decisions()));

  const handleApply = () => {
    props.onApply(filteredMutation());
  };

  const handleSaveAsVariant = () => {
    const name = variantName().trim();
    if (!name) return;
    props.onSaveAsVariant(name, filteredMutation());
    setShowSaveModal(false);
    setVariantName('');
  };

  const renderDiffSegments = (segments: DiffSegment[]) => (
    <For each={segments}>
      {(seg) => (
        <span
          style={{
            ...(seg.type === 'delete' && {
              'text-decoration': 'line-through',
              background: `${theme().colors.error}18`,
              color: theme().colors.error,
            }),
            ...(seg.type === 'insert' && {
              background: `${theme().colors.success}18`,
              color: theme().colors.success,
            }),
            ...(seg.type === 'equal' && {
              color: theme().colors.text,
            }),
          }}
        >
          {seg.text}
        </span>
      )}
    </For>
  );

  // --------------------------------------------------------------------------
  // Summary Section
  // --------------------------------------------------------------------------
  const renderSummary = () => {
    const id = getChangeId('summary');
    const decision = () => getDecision(id);
    const isEditing = () => editingId() === id;

    return (
      <Show when={mutation().mutations.summary}>
        <div style={{ 'margin-bottom': '24px' }}>
          <h4
            style={{
              margin: '0 0 12px',
              'font-size': isMobile() ? mobileTokens.fontSize.lg : '18px',
              color: theme().colors.text,
              'font-family': theme().fonts.heading,
            }}
          >
            Professional Summary
          </h4>

          <div
            style={{
              padding: isMobile() ? mobileTokens.spacing.md : mobileTokens.spacing.lg,
              background: calmTokens.colors.surface,
              border: `1px solid ${theme().colors.border}`,
              'border-radius': '10px',
              opacity: decision().status === 'rejected' ? '0.6' : '1',
              transition: 'opacity 150ms ease',
            }}
          >
            <Show when={decision().status === 'rejected'}>
              <div
                style={{
                  'margin-bottom': '8px',
                  'font-size': mobileTokens.fontSize.sm,
                  color: theme().colors.textMuted,
                  'font-family': theme().fonts.body,
                  'font-style': 'italic',
                }}
              >
                Reverted to original
              </div>
            </Show>

            <Show when={decision().status !== 'rejected'}>
              <p
                aria-live="polite"
                style={{
                  margin: 0,
                  'line-height': '1.6',
                  'font-family': theme().fonts.body,
                  'white-space': 'pre-wrap',
                }}
              >
                {(() => {
                  const summary = mutation().mutations.summary!;
                  const text = getDisplayText(id, summary.mutated, summary.original || '');
                  const segs = computeWordDiff(summary.original || '', text);
                  return renderDiffSegments(segs);
                })()}
              </p>
            </Show>

            <Show when={decision().status === 'rejected'}>
              <p
                style={{
                  margin: 0,
                  'line-height': '1.6',
                  color: theme().colors.text,
                  'font-family': theme().fonts.body,
                  'white-space': 'pre-wrap',
                }}
              >
                {mutation().mutations.summary!.original}
              </p>
            </Show>

            <Show when={isEditing()}>
              <div style={{ 'margin-top': '12px' }}>
                <textarea
                  value={editedValues()[id] ?? mutation().mutations.summary!.mutated}
                  onInput={(e) =>
                    setEditedValues((prev) => ({ ...prev, [id]: e.currentTarget.value }))
                  }
                  style={{
                    ...wizardStyles.textarea(theme(), isMobile(), 100),
                  }}
                />
                <div
                  style={{
                    display: 'flex',
                    gap: '8px',
                    'justify-content': 'flex-end',
                    'margin-top': '8px',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => cancelEditing(id)}
                    style={{
                      ...wizardStyles.buttonSecondary(theme(), isMobile()),
                      'min-width': mobileTokens.touchTargets.minimum,
                    }}
                    {...activeTouchStyles(
                      calmTokens.colors.surface,
                      calmTokens.colors.surfaceElevated
                    )}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => saveEditing(id)}
                    style={{
                      ...wizardStyles.buttonPrimary(theme(), isMobile()),
                      background: theme().colors.success,
                      'min-width': mobileTokens.touchTargets.minimum,
                    }}
                    {...activeTouchStyles(theme().colors.success, `${theme().colors.success}CC`)}
                  >
                    Save
                  </button>
                </div>
              </div>
            </Show>

            <div
              style={{
                display: 'flex',
                gap: '8px',
                'margin-top': '12px',
                'flex-wrap': 'wrap',
              }}
            >
              <button
                type="button"
                aria-label="Accept AI change to Professional Summary"
                aria-pressed={decision().status === 'accepted'}
                onClick={() => setDecision(id, 'accepted')}
                style={{
                  padding: isMobile()
                    ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                    : '8px 16px',
                  background:
                    decision().status === 'accepted'
                      ? theme().colors.success
                      : calmTokens.colors.surface,
                  border: `1px solid ${decision().status === 'accepted' ? theme().colors.success : theme().colors.border}`,
                  'border-radius': '8px',
                  color: decision().status === 'accepted' ? '#FFFFFF' : theme().colors.text,
                  'font-size': mobileTokens.fontSize.base,
                  'font-weight': '600',
                  cursor: 'pointer',
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  gap: '4px',
                  'min-height': mobileTokens.touchTargets.minimum,
                  'min-width': mobileTokens.touchTargets.minimum,
                  'font-family': theme().fonts.body,
                }}
                {...activeTouchStyles(
                  decision().status === 'accepted'
                    ? theme().colors.success
                    : calmTokens.colors.surface,
                  decision().status === 'accepted'
                    ? `${theme().colors.success}CC`
                    : calmTokens.colors.surfaceElevated
                )}
              >
                <Show when={decision().status === 'accepted'}>
                  <Check size={14} />
                </Show>
                {decision().status === 'accepted' ? 'Accepted' : 'Accept'}
              </button>

              <button
                type="button"
                aria-label="Reject AI change to Professional Summary"
                aria-pressed={decision().status === 'rejected'}
                onClick={() => setDecision(id, 'rejected')}
                style={{
                  padding: isMobile()
                    ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                    : '8px 16px',
                  background:
                    decision().status === 'rejected'
                      ? theme().colors.error
                      : calmTokens.colors.surface,
                  border: `1px solid ${decision().status === 'rejected' ? theme().colors.error : theme().colors.border}`,
                  'border-radius': '8px',
                  color: decision().status === 'rejected' ? '#FFFFFF' : theme().colors.text,
                  'font-size': mobileTokens.fontSize.base,
                  'font-weight': '600',
                  cursor: 'pointer',
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  gap: '4px',
                  'min-height': mobileTokens.touchTargets.minimum,
                  'min-width': mobileTokens.touchTargets.minimum,
                  'font-family': theme().fonts.body,
                }}
                {...activeTouchStyles(
                  decision().status === 'rejected'
                    ? theme().colors.error
                    : calmTokens.colors.surface,
                  decision().status === 'rejected'
                    ? `${theme().colors.error}CC`
                    : calmTokens.colors.surfaceElevated
                )}
              >
                <Show when={decision().status === 'rejected'}>
                  <X size={14} />
                </Show>
                {decision().status === 'rejected' ? 'Rejected' : 'Reject'}
              </button>

              <Show when={!isEditing()}>
                <button
                  type="button"
                  aria-label="Edit AI change to Professional Summary"
                  onClick={() => startEditing(id, mutation().mutations.summary!.mutated)}
                  style={{
                    padding: isMobile()
                      ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                      : '8px 16px',
                    background: calmTokens.colors.surface,
                    border: `1px solid ${theme().colors.border}`,
                    'border-radius': '8px',
                    color: theme().colors.text,
                    'font-size': mobileTokens.fontSize.base,
                    'font-weight': '600',
                    cursor: 'pointer',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    gap: '4px',
                    'min-height': mobileTokens.touchTargets.minimum,
                    'min-width': mobileTokens.touchTargets.minimum,
                    'font-family': theme().fonts.body,
                  }}
                  {...activeTouchStyles(
                    calmTokens.colors.surface,
                    calmTokens.colors.surfaceElevated
                  )}
                >
                  <IconEdit size={14} /> Edit
                </button>
              </Show>
            </div>

            <Show when={mutation().mutations.summary!.reason}>
              <div
                style={{
                  'margin-top': '8px',
                  'font-size': mobileTokens.fontSize.sm,
                  color: theme().colors.textMuted,
                  'font-style': 'italic',
                  'font-family': theme().fonts.body,
                }}
              >
                {mutation().mutations.summary!.reason}
              </div>
            </Show>
          </div>
        </div>
      </Show>
    );
  };

  // --------------------------------------------------------------------------
  // Experience Bullets Section
  // --------------------------------------------------------------------------
  const renderExperience = () => (
    <div style={{ 'margin-bottom': '24px' }}>
      <h4
        style={{
          margin: '0 0 16px',
          'font-size': isMobile() ? mobileTokens.fontSize.lg : '18px',
          color: theme().colors.text,
          'font-family': theme().fonts.heading,
        }}
      >
        Experience Bullets
      </h4>

      <For each={mutation().mutations.experiences}>
        {(experience, expIdx) => (
          <div
            style={{
              'margin-bottom': '24px',
              padding: isMobile() ? mobileTokens.spacing.md : mobileTokens.spacing.lg,
              background: calmTokens.colors.surface,
              border: `1px solid ${theme().colors.border}`,
              'border-radius': '12px',
            }}
          >
            <div
              style={{
                'margin-bottom': '12px',
                'font-size': mobileTokens.fontSize.base,
                'font-weight': '600',
                color: theme().colors.text,
                'font-family': theme().fonts.body,
              }}
            >
              Experience {expIdx() + 1}
            </div>

            <For each={experience.bullets}>
              {(bullet, bulletIdx) => {
                const id = getChangeId('exp', expIdx(), bulletIdx());
                const decision = () => getDecision(id);
                const isEditing = () => editingId() === id;

                return (
                  <div
                    style={{
                      'margin-bottom': '16px',
                      padding: isMobile() ? mobileTokens.spacing.md : mobileTokens.spacing.lg,
                      background: theme().colors.background,
                      border: `1px solid ${theme().colors.border}`,
                      'border-radius': '8px',
                      opacity: decision().status === 'rejected' ? '0.6' : '1',
                      transition: 'opacity 150ms ease',
                    }}
                  >
                    <Show when={decision().status === 'rejected'}>
                      <div
                        style={{
                          'margin-bottom': '8px',
                          'font-size': mobileTokens.fontSize.sm,
                          color: theme().colors.textMuted,
                          'font-family': theme().fonts.body,
                          'font-style': 'italic',
                        }}
                      >
                        Reverted to original
                      </div>
                    </Show>

                    <Show when={decision().status !== 'rejected'}>
                      <p
                        aria-live="polite"
                        style={{
                          margin: 0,
                          'line-height': '1.5',
                          'font-family': theme().fonts.body,
                          'white-space': 'pre-wrap',
                        }}
                      >
                        {(() => {
                          const text = getDisplayText(id, bullet.mutated, bullet.original);
                          const segs = computeWordDiff(bullet.original, text);
                          return renderDiffSegments(segs);
                        })()}
                      </p>
                    </Show>

                    <Show when={decision().status === 'rejected'}>
                      <p
                        style={{
                          margin: 0,
                          'line-height': '1.5',
                          color: theme().colors.text,
                          'font-family': theme().fonts.body,
                          'white-space': 'pre-wrap',
                        }}
                      >
                        &bull; {bullet.original}
                      </p>
                    </Show>

                    <Show when={isEditing()}>
                      <div style={{ 'margin-top': '12px' }}>
                        <textarea
                          value={editedValues()[id] ?? bullet.mutated}
                          onInput={(e) =>
                            setEditedValues((prev) => ({ ...prev, [id]: e.currentTarget.value }))
                          }
                          style={{
                            ...wizardStyles.textarea(theme(), isMobile(), 60),
                          }}
                        />
                        <div
                          style={{
                            display: 'flex',
                            gap: '8px',
                            'justify-content': 'flex-end',
                            'margin-top': '8px',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => cancelEditing(id)}
                            style={{
                              ...wizardStyles.buttonSecondary(theme(), isMobile()),
                              'min-width': mobileTokens.touchTargets.minimum,
                            }}
                            {...activeTouchStyles(
                              calmTokens.colors.surface,
                              calmTokens.colors.surfaceElevated
                            )}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEditing(id)}
                            style={{
                              ...wizardStyles.buttonPrimary(theme(), isMobile()),
                              background: theme().colors.success,
                              'min-width': mobileTokens.touchTargets.minimum,
                            }}
                            {...activeTouchStyles(
                              theme().colors.success,
                              `${theme().colors.success}CC`
                            )}
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    </Show>

                    <div
                      style={{
                        display: 'flex',
                        gap: '8px',
                        'margin-top': '12px',
                        'flex-wrap': 'wrap',
                      }}
                    >
                      <button
                        type="button"
                        aria-label={`Accept AI change to experience ${expIdx() + 1} bullet ${bulletIdx() + 1}`}
                        aria-pressed={decision().status === 'accepted'}
                        onClick={() => setDecision(id, 'accepted')}
                        style={{
                          padding: isMobile()
                            ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                            : '6px 12px',
                          background:
                            decision().status === 'accepted'
                              ? theme().colors.success
                              : calmTokens.colors.surface,
                          border: `1px solid ${decision().status === 'accepted' ? theme().colors.success : theme().colors.border}`,
                          'border-radius': '6px',
                          color: decision().status === 'accepted' ? '#FFFFFF' : theme().colors.text,
                          'font-size': mobileTokens.fontSize.sm,
                          'font-weight': '600',
                          cursor: 'pointer',
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'center',
                          gap: '4px',
                          'min-height': mobileTokens.touchTargets.minimum,
                          'min-width': mobileTokens.touchTargets.minimum,
                          'font-family': theme().fonts.body,
                        }}
                        {...activeTouchStyles(
                          decision().status === 'accepted'
                            ? theme().colors.success
                            : calmTokens.colors.surface,
                          decision().status === 'accepted'
                            ? `${theme().colors.success}CC`
                            : calmTokens.colors.surfaceElevated
                        )}
                      >
                        <Show when={decision().status === 'accepted'}>
                          <Check size={14} />
                        </Show>
                        {decision().status === 'accepted' ? 'Accepted' : 'Accept'}
                      </button>

                      <button
                        type="button"
                        aria-label={`Reject AI change to experience ${expIdx() + 1} bullet ${bulletIdx() + 1}`}
                        aria-pressed={decision().status === 'rejected'}
                        onClick={() => setDecision(id, 'rejected')}
                        style={{
                          padding: isMobile()
                            ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                            : '6px 12px',
                          background:
                            decision().status === 'rejected'
                              ? theme().colors.error
                              : calmTokens.colors.surface,
                          border: `1px solid ${decision().status === 'rejected' ? theme().colors.error : theme().colors.border}`,
                          'border-radius': '6px',
                          color: decision().status === 'rejected' ? '#FFFFFF' : theme().colors.text,
                          'font-size': mobileTokens.fontSize.sm,
                          'font-weight': '600',
                          cursor: 'pointer',
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'center',
                          gap: '4px',
                          'min-height': mobileTokens.touchTargets.minimum,
                          'min-width': mobileTokens.touchTargets.minimum,
                          'font-family': theme().fonts.body,
                        }}
                        {...activeTouchStyles(
                          decision().status === 'rejected'
                            ? theme().colors.error
                            : calmTokens.colors.surface,
                          decision().status === 'rejected'
                            ? `${theme().colors.error}CC`
                            : calmTokens.colors.surfaceElevated
                        )}
                      >
                        <Show when={decision().status === 'rejected'}>
                          <X size={14} />
                        </Show>
                        {decision().status === 'rejected' ? 'Rejected' : 'Reject'}
                      </button>

                      <Show when={!isEditing()}>
                        <button
                          type="button"
                          aria-label={`Edit AI change to experience ${expIdx() + 1} bullet ${bulletIdx() + 1}`}
                          onClick={() => startEditing(id, bullet.mutated)}
                          style={{
                            padding: isMobile()
                              ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                              : '6px 12px',
                            background: calmTokens.colors.surface,
                            border: `1px solid ${theme().colors.border}`,
                            'border-radius': '6px',
                            color: theme().colors.text,
                            'font-size': mobileTokens.fontSize.sm,
                            'font-weight': '600',
                            cursor: 'pointer',
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'center',
                            gap: '4px',
                            'min-height': mobileTokens.touchTargets.minimum,
                            'min-width': mobileTokens.touchTargets.minimum,
                            'font-family': theme().fonts.body,
                          }}
                          {...activeTouchStyles(
                            calmTokens.colors.surface,
                            calmTokens.colors.surfaceElevated
                          )}
                        >
                          <IconEdit size={12} /> Edit
                        </button>
                      </Show>
                    </div>

                    <Show when={bullet.keywordsAdded.length > 0}>
                      <div
                        style={{
                          'margin-top': '8px',
                          display: 'flex',
                          gap: '6px',
                          'flex-wrap': 'wrap',
                          'align-items': 'center',
                        }}
                      >
                        <span
                          style={{
                            'font-size': mobileTokens.fontSize.sm,
                            color: theme().colors.textMuted,
                            'font-family': theme().fonts.body,
                          }}
                        >
                          Added:
                        </span>
                        <For each={bullet.keywordsAdded}>
                          {(keyword) => (
                            <span
                              style={{
                                padding: '2px 8px',
                                background: theme().colors.success,
                                'border-radius': '4px',
                                'font-size': mobileTokens.fontSize.sm,
                                color: '#FFFFFF',
                                'font-weight': '600',
                                'font-family': theme().fonts.body,
                              }}
                            >
                              {keyword}
                            </span>
                          )}
                        </For>
                      </div>
                    </Show>
                  </div>
                );
              }}
            </For>
          </div>
        )}
      </For>
    </div>
  );

  return (
    <div
      style={{
        position: 'relative',
        padding: isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
        background: calmTokens.colors.surfaceLight,
        border: `1px solid ${theme().colors.border}`,
        'border-radius': '16px',
      }}
    >
      {/* Header with Score */}
      <Grid columns={1} columnsMd={2} gap="md" style={{ 'margin-bottom': '24px' }}>
        <Col>
          <div>
            <h3
              style={{
                margin: '0 0 8px',
                'font-size': isMobile() ? mobileTokens.fontSize['2xl'] : '24px',
                color: theme().colors.text,
                'font-family': theme().fonts.heading,
              }}
            >
              Review AI Changes
            </h3>
            <p
              style={{
                margin: 0,
                'font-size': mobileTokens.fontSize.base,
                color: theme().colors.textMuted,
                'font-family': theme().fonts.body,
              }}
            >
              Accept, reject, or edit each change. Only accepted changes will be applied.
            </p>
          </div>
        </Col>
        <Col
          style={{
            display: 'flex',
            'justify-content': isMobile() ? 'center' : 'flex-end',
            'align-items': 'start',
          }}
        >
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '16px',
              padding: isMobile()
                ? `${mobileTokens.spacing.md} ${mobileTokens.spacing.lg}`
                : '16px 24px',
              background: `${theme().colors.success}15`,
              border: `1px solid ${theme().colors.success}`,
              'border-radius': '12px',
              'flex-wrap': 'wrap',
              'justify-content': 'center',
            }}
          >
            <div style={{ 'text-align': 'center' }}>
              <div
                style={{
                  'font-size': mobileTokens.fontSize.sm,
                  'font-weight': '600',
                  color: theme().colors.textMuted,
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.5px',
                  'font-family': theme().fonts.body,
                }}
              >
                Before
              </div>
              <div
                style={{
                  'font-size': '20px',
                  'font-weight': '700',
                  color: theme().colors.textMuted,
                  'font-family': theme().fonts.heading,
                }}
              >
                {mutation().analysis.matchScoreBefore}%
              </div>
            </div>
            <ArrowRight size={20} color={theme().colors.success} />
            <div style={{ 'text-align': 'center' }}>
              <div
                style={{
                  'font-size': mobileTokens.fontSize.sm,
                  'font-weight': '600',
                  color: theme().colors.success,
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.5px',
                  'font-family': theme().fonts.body,
                }}
              >
                After
              </div>
              <div
                style={{
                  'font-size': '24px',
                  'font-weight': '800',
                  color: theme().colors.success,
                  'font-family': theme().fonts.heading,
                }}
              >
                {mutation().analysis.matchScoreAfter}%
              </div>
            </div>
            <div
              style={{
                padding: '4px 10px',
                background: theme().colors.success,
                'border-radius': '6px',
                color: '#FFFFFF',
                'font-size': '13px',
                'font-weight': '700',
                'font-family': theme().fonts.body,
              }}
            >
              +{scoreImprovement()}%
            </div>
          </div>
        </Col>
      </Grid>

      {/* Skills Changes */}
      <Show
        when={
          mutation().mutations.skillsReordered.length > 0 ||
          mutation().mutations.skillsToAdd.length > 0
        }
      >
        <div style={{ 'margin-bottom': '24px' }}>
          <h4
            style={{
              margin: '0 0 12px',
              'font-size': isMobile() ? mobileTokens.fontSize.lg : '18px',
              color: theme().colors.text,
              'font-family': theme().fonts.heading,
            }}
          >
            Skills
          </h4>
          <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '8px' }}>
            <For each={mutation().mutations.skillsReordered}>
              {(skill) => (
                <span
                  style={{
                    padding: '6px 12px',
                    background: calmTokens.colors.surface,
                    border: `1px solid ${theme().colors.border}`,
                    'border-radius': '6px',
                    'font-size': '13px',
                    color: theme().colors.text,
                    'font-family': theme().fonts.body,
                  }}
                >
                  {skill}
                </span>
              )}
            </For>
            <For each={mutation().mutations.skillsToAdd}>
              {(skill) => (
                <span
                  style={{
                    padding: '6px 12px',
                    background: `${theme().colors.success}18`,
                    border: `1px solid ${theme().colors.success}`,
                    'border-radius': '6px',
                    'font-size': '13px',
                    color: theme().colors.success,
                    'font-family': theme().fonts.body,
                    'font-weight': '600',
                  }}
                >
                  {skill}
                </span>
              )}
            </For>
          </div>
        </div>
      </Show>

      {/* Summary Redline */}
      {renderSummary()}

      {/* Experience Bullets Redline */}
      {renderExperience()}

      {/* Global Actions Footer */}
      <div
        style={{
          display: 'flex',
          gap: '12px',
          'justify-content': 'flex-end',
          'padding-top': '16px',
          'border-top': `1px solid ${theme().colors.border}`,
          'flex-wrap': isMobile() ? 'wrap' : 'nowrap',
        }}
      >
        <button
          type="button"
          aria-label="Close review panel"
          onClick={props.onClose}
          style={{
            padding: '12px 24px',
            background: 'transparent',
            border: 'none',
            'border-radius': '10px',
            color: theme().colors.textMuted,
            'font-size': '15px',
            'font-weight': '600',
            cursor: 'pointer',
            'min-height': isMobile() ? mobileTokens.touchTargets.minimum : 'auto',
            'min-width': isMobile() ? mobileTokens.touchTargets.minimum : 'auto',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'font-family': theme().fonts.body,
            flex: isMobile() ? '1 1 0' : 'none',
          }}
          {...activeTouchStyles('transparent', calmTokens.colors.surfaceElevated)}
        >
          Close
        </button>

        <button
          type="button"
          aria-label="Reject all AI changes"
          onClick={rejectAll}
          style={{
            padding: '12px 24px',
            background: 'transparent',
            border: `1px solid ${theme().colors.error}`,
            'border-radius': '10px',
            color: theme().colors.error,
            'font-size': '15px',
            'font-weight': '600',
            cursor: 'pointer',
            'min-height': isMobile() ? mobileTokens.touchTargets.minimum : 'auto',
            'min-width': isMobile() ? mobileTokens.touchTargets.minimum : 'auto',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'font-family': theme().fonts.body,
            flex: isMobile() ? '1 1 0' : 'none',
          }}
          {...activeTouchStyles('transparent', `${theme().colors.error}15`)}
        >
          Reject All
        </button>

        <button
          type="button"
          aria-label="Accept all AI changes"
          onClick={acceptAll}
          style={{
            padding: '12px 24px',
            background: theme().colors.primary,
            border: 'none',
            'border-radius': '10px',
            color: theme().colors.textOnPrimary,
            'font-size': '15px',
            'font-weight': '600',
            cursor: 'pointer',
            'min-height': isMobile() ? mobileTokens.touchTargets.minimum : 'auto',
            'min-width': isMobile() ? mobileTokens.touchTargets.minimum : 'auto',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'font-family': theme().fonts.body,
            flex: isMobile() ? '1 1 0' : 'none',
          }}
          {...activeTouchStyles(theme().colors.primary, `${theme().colors.primary}CC`)}
        >
          Accept All
        </button>

        <button
          type="button"
          aria-label="Apply accepted changes to resume"
          onClick={handleApply}
          style={{
            padding: '12px 24px',
            background: theme().gradients.primary,
            border: 'none',
            'border-radius': '10px',
            color: theme().colors.textOnPrimary,
            'font-size': '15px',
            'font-weight': '600',
            cursor: 'pointer',
            'min-height': isMobile() ? mobileTokens.touchTargets.minimum : 'auto',
            'min-width': isMobile() ? mobileTokens.touchTargets.minimum : 'auto',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'font-family': theme().fonts.body,
            flex: isMobile() ? '1 1 0' : 'none',
          }}
          {...activeTouchStyles(theme().gradients.primary, theme().colors.primary)}
        >
          Apply Accepted Changes
        </button>

        <button
          type="button"
          aria-label="Save tailored resume as a new variant"
          onClick={() => setShowSaveModal(true)}
          style={{
            padding: '12px 24px',
            background: theme().colors.success,
            border: 'none',
            'border-radius': '10px',
            color: '#FFFFFF',
            'font-size': '15px',
            'font-weight': '600',
            cursor: 'pointer',
            'min-height': isMobile() ? mobileTokens.touchTargets.minimum : 'auto',
            'min-width': isMobile() ? mobileTokens.touchTargets.minimum : 'auto',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'font-family': theme().fonts.body,
            flex: isMobile() ? '1 1 0' : 'none',
          }}
          {...activeTouchStyles(theme().colors.success, `${theme().colors.success}CC`)}
        >
          Save as New Variant
        </button>
      </div>

      {/* Save Modal */}
      <Show when={showSaveModal()}>
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.7)',
            display: 'flex',
            'align-items': isMobile() ? 'stretch' : 'center',
            'justify-content': 'center',
            'z-index': 1000,
            padding: isMobile()
              ? `${mobileTokens.safeArea.padding.top} ${mobileTokens.safeArea.padding.right} ${mobileTokens.safeArea.padding.bottom} ${mobileTokens.safeArea.padding.left}`
              : '20px',
          }}
          onClick={() => setShowSaveModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Save as new variant"
            style={{
              background: theme().colors.background,
              border: `1px solid ${theme().colors.border}`,
              'border-radius': isMobile() ? '0' : '16px',
              padding: isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
              'max-width': isMobile() ? '100%' : '400px',
              width: '100%',
              'max-height': isMobile() ? '100%' : '90vh',
              display: 'flex',
              'flex-direction': 'column',
              'justify-content': 'center',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h4
              style={{
                margin: '0 0 16px',
                'font-size': '20px',
                color: theme().colors.text,
                'font-family': theme().fonts.heading,
              }}
            >
              Save as Variant
            </h4>
            <input
              type="text"
              value={variantName()}
              onInput={(e) => setVariantName(e.currentTarget.value)}
              placeholder="e.g., For City Hospital RN Position"
              style={{
                ...wizardStyles.input(theme(), isMobile()),
                'margin-bottom': '16px',
              }}
            />
            <div
              style={{
                display: 'flex',
                gap: '12px',
                'justify-content': 'flex-end',
                'flex-wrap': isMobile() ? 'wrap' : 'nowrap',
              }}
            >
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                style={{
                  ...wizardStyles.buttonSecondary(theme(), isMobile()),
                  flex: isMobile() ? '1 1 0' : 'none',
                }}
                {...activeTouchStyles(calmTokens.colors.surface, calmTokens.colors.surfaceElevated)}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAsVariant}
                disabled={!variantName().trim()}
                style={{
                  ...wizardStyles.buttonPrimary(theme(), isMobile()),
                  background: variantName().trim() ? theme().colors.success : theme().colors.border,
                  flex: isMobile() ? '1 1 0' : 'none',
                }}
                {...activeTouchStyles(
                  variantName().trim() ? theme().colors.success : theme().colors.border,
                  variantName().trim() ? `${theme().colors.success}CC` : theme().colors.border
                )}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      </Show>
    </div>
  );
};
