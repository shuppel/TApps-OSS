/**
 * MutationResultsView - Display Mutation Results with Diff View
 *
 * Shows before/after comparison of resume mutations with accept/reject controls.
 * Fully mobile-friendly with responsive stacking, accessible touch targets,
 * and active touch states on all interactive elements.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, For } from 'solid-js';
import type { MutationResponse } from '../services/mutation.service';
import { IconEdit } from '../../pipeline/ui/Icons';
import { Check, ArrowRight } from 'phosphor-solid';
import { Grid, Col } from '@shared/ui'
import { calmTokens } from '@/theme/calm-tokens';
import { useMobile } from '../../lib/use-mobile';
import { mobileTokens } from '@/theme/mobile-tokens';
import { wizardStyles, activeTouchStyles } from './wizard/wizard-styles';

interface MutationResultsViewProps {
  mutation: MutationResponse;
  onAcceptAll: () => void;
  onSaveAsVariant: (name: string) => void;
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
    fonts: {
      body: string;
      heading: string;
    };
    gradients: {
      primary: string;
    };
  };
}

export const MutationResultsView: Component<MutationResultsViewProps> = (props) => {
  const theme = () => props.currentTheme();
  const mutation = () => props.mutation;
  const isMobile = useMobile();

  const [variantName, setVariantName] = createSignal('');
  const [showSaveModal, setShowSaveModal] = createSignal(false);
  const [acceptedChanges, setAcceptedChanges] = createSignal<Set<string>>(new Set());
  const [editingItems, setEditingItems] = createSignal<Set<string>>(new Set());
  const [editedValues, setEditedValues] = createSignal<Record<string, string>>({});

  const scoreImprovement = () => {
    const before = mutation().analysis.matchScoreBefore;
    const after = mutation().analysis.matchScoreAfter;
    return after - before;
  };

  const toggleAccept = (changeId: string) => {
    setAcceptedChanges((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(changeId)) {
        newSet.delete(changeId);
      } else {
        newSet.add(changeId);
      }
      return newSet;
    });
  };

  const isAccepted = (changeId: string) => acceptedChanges().has(changeId);

  const startEditing = (id: string) => {
    setEditingItems((prev) => new Set([...prev, id]));
    if (!editedValues()[id]) {
      let value = '';
      if (id === 'summary') {
        value = mutation().mutations.summary?.mutated || '';
      } else if (id.startsWith('exp-')) {
        const parts = id.split('-');
        const expIdx = parseInt(parts[1], 10);
        const bulletIdx = parseInt(parts[3], 10);
        value = mutation().mutations.experiences[expIdx]?.bullets[bulletIdx]?.mutated || '';
      }
      setEditedValues((prev) => ({ ...prev, [id]: value }));
    }
  };

  const cancelEditing = (id: string) => {
    setEditingItems((prev) => {
      const newSet = new Set(prev);
      newSet.delete(id);
      return newSet;
    });
    setEditedValues((prev) => {
      const newValues = { ...prev };
      delete newValues[id];
      return newValues;
    });
  };

  const saveEditing = (id: string) => {
    setEditingItems((prev) => {
      const newSet = new Set(prev);
      newSet.delete(id);
      return newSet;
    });
  };

  const handleSaveAsVariant = () => {
    if (variantName().trim()) {
      props.onSaveAsVariant(variantName());
      setShowSaveModal(false);
    }
  };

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
      <div
        style={{
          display: 'flex',
          'flex-direction': isMobile() ? 'column' : 'row',
          'justify-content': isMobile() ? 'flex-start' : 'space-between',
          'align-items': isMobile() ? 'stretch' : 'start',
          gap: isMobile() ? mobileTokens.spacing.md : '0px',
          'margin-bottom': '24px',
        }}
      >
        <div>
          <h3
            style={{
              margin: '0 0 8px',
              'font-size': isMobile() ? mobileTokens.fontSize['2xl'] : '24px',
              color: theme().colors.text,
              'font-family': theme().fonts.heading,
            }}
          >
            Tailored Resume
          </h3>
          <p
            style={{
              margin: 0,
              'font-size': mobileTokens.fontSize.base,
              color: theme().colors.textMuted,
              'font-family': theme().fonts.body,
            }}
          >
            AI-optimized for this role. Review and accept the changes you want.
          </p>
        </div>

        {/* Score Badge */}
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
            'justify-content': isMobile() ? 'center' : 'flex-start',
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
      </div>

      {/* Keywords Added */}
      <div
        style={{
          'margin-bottom': '24px',
          padding: isMobile() ? mobileTokens.spacing.md : mobileTokens.spacing.lg,
          background: calmTokens.colors.surface,
          'border-radius': '12px',
        }}
      >
        <div
          style={{
            'margin-bottom': '8px',
            'font-size': mobileTokens.fontSize.base,
            'font-weight': '600',
            color: theme().colors.text,
            'font-family': theme().fonts.body,
          }}
        >
          New Keywords Added
        </div>
        <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '8px' }}>
          <For each={mutation().mutations.skillsToAdd}>
            {(keyword) => (
              <div
                style={{
                  padding: '6px 12px',
                  background: theme().gradients.primary,
                  'border-radius': '6px',
                  color: theme().colors.textOnPrimary,
                  'font-size': '13px',
                  'font-weight': '600',
                  'font-family': theme().fonts.body,
                }}
              >
                {keyword}
              </div>
            )}
          </For>
          <Show when={mutation().mutations.skillsToAdd.length === 0}>
            <div
              style={{
                'font-size': mobileTokens.fontSize.base,
                color: theme().colors.textMuted,
                'font-family': theme().fonts.body,
              }}
            >
              No new keywords added
            </div>
          </Show>
        </div>
      </div>

      {/* Summary Changes */}
      <Show when={mutation().mutations.summary}>
        <div style={{ 'margin-bottom': '24px' }}>
          <div
            style={{
              display: 'flex',
              'justify-content': 'space-between',
              'align-items': 'center',
              'margin-bottom': '12px',
              'flex-wrap': 'wrap',
              gap: mobileTokens.spacing.sm,
            }}
          >
            <h4
              style={{
                margin: 0,
                'font-size': isMobile() ? mobileTokens.fontSize.lg : '18px',
                color: theme().colors.text,
                'font-family': theme().fonts.heading,
              }}
            >
              Professional Summary
            </h4>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={() => toggleAccept('summary')}
                style={{
                  padding: isMobile()
                    ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                    : '8px 16px',
                  background: isAccepted('summary')
                    ? theme().colors.success
                    : calmTokens.colors.surface,
                  border: `1px solid ${isAccepted('summary') ? theme().colors.success : theme().colors.border}`,
                  'border-radius': '8px',
                  color: isAccepted('summary') ? '#FFFFFF' : theme().colors.text,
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
                  isAccepted('summary') ? theme().colors.success : calmTokens.colors.surface,
                  isAccepted('summary')
                    ? `${theme().colors.success}CC`
                    : calmTokens.colors.surfaceElevated
                )}
              >
                <Show when={isAccepted('summary')}>
                  <Check width={14} height={14} />
                </Show>
                {isAccepted('summary') ? 'Accepted' : 'Accept'}
              </button>
            </div>
          </div>

          <Grid columns={1} columnsMd={2} gap="md">
            {/* Before */}
            <Col
              style={{
                padding: isMobile() ? mobileTokens.spacing.md : mobileTokens.spacing.lg,
                background: calmTokens.colors.surface,
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '10px',
              }}
            >
              <div
                style={{
                  'margin-bottom': '8px',
                  'font-size': '12px',
                  'font-weight': '600',
                  color: theme().colors.textMuted,
                  'text-transform': 'uppercase',
                  'font-family': theme().fonts.body,
                }}
              >
                Before
              </div>
              <div
                style={{
                  'font-size': mobileTokens.fontSize.base,
                  'line-height': '1.6',
                  color: theme().colors.text,
                  'font-family': theme().fonts.body,
                }}
              >
                {mutation().mutations.summary?.original || 'No summary'}
              </div>
            </Col>

            {/* After */}
            <Col
              style={{
                padding: isMobile() ? mobileTokens.spacing.md : mobileTokens.spacing.lg,
                background: `${theme().colors.success}10`,
                border: `1px solid ${theme().colors.success}`,
                'border-radius': '10px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  'justify-content': 'space-between',
                  'align-items': 'center',
                  'margin-bottom': '8px',
                  'flex-wrap': 'wrap',
                  gap: mobileTokens.spacing.xs,
                }}
              >
                <div
                  style={{
                    'font-size': '12px',
                    'font-weight': '600',
                    color: theme().colors.success,
                    'text-transform': 'uppercase',
                    'font-family': theme().fonts.body,
                  }}
                >
                  After
                </div>
                <Show when={!editingItems().has('summary')}>
                  <button
                    onClick={() => startEditing('summary')}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      gap: '4px',
                      padding: isMobile()
                        ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                        : `${mobileTokens.spacing.xs} ${mobileTokens.spacing.sm}`,
                      'min-height': mobileTokens.touchTargets.minimum,
                      'min-width': mobileTokens.touchTargets.minimum,
                      background: calmTokens.colors.surfaceElevated,
                      border: `1px solid ${theme().colors.border}`,
                      'border-radius': mobileTokens.radii.sm,
                      color: theme().colors.text,
                      'font-size': mobileTokens.fontSize.sm,
                      cursor: 'pointer',
                      'font-family': theme().fonts.body,
                    }}
                    {...activeTouchStyles(
                      calmTokens.colors.surfaceElevated,
                      calmTokens.colors.surface
                    )}
                  >
                    <IconEdit size={14} /> Edit
                  </button>
                </Show>
              </div>
              <Show when={!editingItems().has('summary')}>
                <div
                  style={{
                    'font-size': mobileTokens.fontSize.base,
                    'line-height': '1.6',
                    color: theme().colors.text,
                    'font-family': theme().fonts.body,
                  }}
                >
                  {editedValues()['summary'] || mutation().mutations.summary?.mutated}
                </div>
              </Show>
              <Show when={editingItems().has('summary')}>
                <textarea
                  value={editedValues()['summary'] || mutation().mutations.summary?.mutated || ''}
                  onInput={(e) =>
                    setEditedValues((prev) => ({ ...prev, summary: e.currentTarget.value }))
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
                    onClick={() => cancelEditing('summary')}
                    style={{
                      padding: isMobile()
                        ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                        : '6px 12px',
                      background: calmTokens.colors.surface,
                      border: `1px solid ${theme().colors.border}`,
                      'border-radius': '6px',
                      color: theme().colors.text,
                      'font-size': mobileTokens.fontSize.sm,
                      cursor: 'pointer',
                      'min-height': mobileTokens.touchTargets.minimum,
                      'min-width': mobileTokens.touchTargets.minimum,
                      'font-family': theme().fonts.body,
                    }}
                    {...activeTouchStyles(
                      calmTokens.colors.surface,
                      calmTokens.colors.surfaceElevated
                    )}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => saveEditing('summary')}
                    style={{
                      padding: isMobile()
                        ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                        : '6px 12px',
                      background: theme().colors.success,
                      border: 'none',
                      'border-radius': '6px',
                      color: '#FFFFFF',
                      'font-size': mobileTokens.fontSize.sm,
                      cursor: 'pointer',
                      'min-height': mobileTokens.touchTargets.minimum,
                      'min-width': mobileTokens.touchTargets.minimum,
                      'font-family': theme().fonts.body,
                    }}
                    {...activeTouchStyles(theme().colors.success, `${theme().colors.success}CC`)}
                  >
                    Save
                  </button>
                </div>
              </Show>
            </Col>
          </Grid>

          <div
            style={{
              'margin-top': '8px',
              'font-size': '13px',
              color: theme().colors.textMuted,
              'font-style': 'italic',
              'font-family': theme().fonts.body,
            }}
          >
            {mutation().mutations.summary?.reason}
          </div>
        </div>
      </Show>

      {/* Experience Bullets */}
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
          {(experience, idx) => (
            <div style={{ 'margin-bottom': '24px' }}>
              <div
                style={{
                  'margin-bottom': '12px',
                  'font-size': mobileTokens.fontSize.base,
                  'font-weight': '600',
                  color: theme().colors.text,
                  'font-family': theme().fonts.body,
                }}
              >
                Experience {idx() + 1}
              </div>

              <For each={experience.bullets}>
                {(bullet, bulletIdx) => {
                  const changeId = `exp-${idx()}-bullet-${bulletIdx()}`;
                  return (
                    <div style={{ 'margin-bottom': '16px' }}>
                      <div
                        style={{
                          display: 'flex',
                          'justify-content': 'space-between',
                          'align-items': 'center',
                          'margin-bottom': '8px',
                          'flex-wrap': 'wrap',
                          gap: mobileTokens.spacing.xs,
                        }}
                      >
                        <div
                          style={{
                            'font-size': '13px',
                            color: theme().colors.textMuted,
                            'font-family': theme().fonts.body,
                          }}
                        >
                          Bullet {bulletIdx() + 1}
                        </div>
                        <button
                          onClick={() => toggleAccept(changeId)}
                          style={{
                            padding: isMobile()
                              ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                              : '6px 12px',
                            background: isAccepted(changeId)
                              ? theme().colors.success
                              : calmTokens.colors.surface,
                            border: `1px solid ${isAccepted(changeId) ? theme().colors.success : theme().colors.border}`,
                            'border-radius': '6px',
                            color: isAccepted(changeId) ? '#FFFFFF' : theme().colors.text,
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
                            isAccepted(changeId)
                              ? theme().colors.success
                              : calmTokens.colors.surface,
                            isAccepted(changeId)
                              ? `${theme().colors.success}CC`
                              : calmTokens.colors.surfaceElevated
                          )}
                        >
                          <Show when={isAccepted(changeId)}>
                            <Check width={14} height={14} />
                          </Show>
                          {isAccepted(changeId) ? '' : 'Accept'}
                        </button>
                      </div>

                      <Grid columns={1} columnsMd={2} gap="sm">
                        {/* Before */}
                        <Col
                          style={{
                            padding: isMobile() ? mobileTokens.spacing.md : mobileTokens.spacing.lg,
                            background: calmTokens.colors.surface,
                            border: `1px solid ${theme().colors.border}`,
                            'border-radius': '8px',
                            'font-size': '13px',
                            'line-height': '1.5',
                            color: theme().colors.text,
                            'font-family': theme().fonts.body,
                          }}
                        >
                          &bull; {bullet.original}
                        </Col>

                        {/* After */}
                        <Col
                          style={{
                            padding: isMobile() ? mobileTokens.spacing.md : mobileTokens.spacing.lg,
                            background: `${theme().colors.success}10`,
                            border: `1px solid ${theme().colors.success}`,
                            'border-radius': '8px',
                            'font-size': '13px',
                            'line-height': '1.5',
                            color: theme().colors.text,
                            'font-family': theme().fonts.body,
                          }}
                        >
                          <Show when={!editingItems().has(changeId)}>
                            <div
                              style={{
                                display: 'flex',
                                'justify-content': 'space-between',
                                'align-items': 'flex-start',
                              }}
                            >
                              <span>&bull; {editedValues()[changeId] || bullet.mutated}</span>
                              <button
                                onClick={() => startEditing(changeId)}
                                style={{
                                  display: 'flex',
                                  'align-items': 'center',
                                  'justify-content': 'center',
                                  gap: '4px',
                                  padding: isMobile()
                                    ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                                    : `${mobileTokens.spacing.xs} ${mobileTokens.spacing.sm}`,
                                  'min-height': mobileTokens.touchTargets.minimum,
                                  'min-width': mobileTokens.touchTargets.minimum,
                                  background: calmTokens.colors.surfaceElevated,
                                  border: `1px solid ${theme().colors.border}`,
                                  'border-radius': mobileTokens.radii.sm,
                                  color: theme().colors.text,
                                  'font-size': mobileTokens.fontSize.xs,
                                  cursor: 'pointer',
                                  'flex-shrink': 0,
                                  'margin-left': '8px',
                                  'font-family': theme().fonts.body,
                                }}
                                {...activeTouchStyles(
                                  calmTokens.colors.surfaceElevated,
                                  calmTokens.colors.surface
                                )}
                              >
                                <IconEdit size={12} />
                              </button>
                            </div>
                          </Show>
                          <Show when={editingItems().has(changeId)}>
                            <textarea
                              value={editedValues()[changeId] || bullet.mutated || ''}
                              onInput={(e) =>
                                setEditedValues((prev) => ({
                                  ...prev,
                                  [changeId]: e.currentTarget.value,
                                }))
                              }
                              style={{
                                ...wizardStyles.textarea(theme(), isMobile(), 60),
                              }}
                            />
                            <div
                              style={{
                                display: 'flex',
                                gap: '6px',
                                'justify-content': 'flex-end',
                                'margin-top': '6px',
                              }}
                            >
                              <button
                                onClick={() => cancelEditing(changeId)}
                                style={{
                                  padding: isMobile()
                                    ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                                    : '4px 8px',
                                  background: calmTokens.colors.surface,
                                  border: `1px solid ${theme().colors.border}`,
                                  'border-radius': '4px',
                                  color: theme().colors.text,
                                  'font-size': mobileTokens.fontSize.xs,
                                  cursor: 'pointer',
                                  'min-height': mobileTokens.touchTargets.minimum,
                                  'min-width': mobileTokens.touchTargets.minimum,
                                  'font-family': theme().fonts.body,
                                }}
                                {...activeTouchStyles(
                                  calmTokens.colors.surface,
                                  calmTokens.colors.surfaceElevated
                                )}
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => saveEditing(changeId)}
                                style={{
                                  padding: isMobile()
                                    ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                                    : '4px 8px',
                                  background: theme().colors.success,
                                  border: 'none',
                                  'border-radius': '4px',
                                  color: '#FFFFFF',
                                  'font-size': mobileTokens.fontSize.xs,
                                  cursor: 'pointer',
                                  'min-height': mobileTokens.touchTargets.minimum,
                                  'min-width': mobileTokens.touchTargets.minimum,
                                  'font-family': theme().fonts.body,
                                }}
                                {...activeTouchStyles(
                                  theme().colors.success,
                                  `${theme().colors.success}CC`
                                )}
                              >
                                Save
                              </button>
                            </div>
                          </Show>
                        </Col>
                      </Grid>

                      <Show when={bullet.keywordsAdded.length > 0}>
                        <div
                          style={{
                            'margin-top': '6px',
                            display: 'flex',
                            gap: '6px',
                            'flex-wrap': 'wrap',
                          }}
                        >
                          <span
                            style={{
                              'font-size': '12px',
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

      {/* Actions */}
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
          onClick={props.onClose}
          style={{
            padding: '12px 24px',
            background: calmTokens.colors.surface,
            border: `1px solid ${theme().colors.border}`,
            'border-radius': '10px',
            color: theme().colors.text,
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
          {...activeTouchStyles(calmTokens.colors.surface, calmTokens.colors.surfaceElevated)}
        >
          Close
        </button>

        <button
          onClick={props.onAcceptAll}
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
          Accept All Changes
        </button>

        <button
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
