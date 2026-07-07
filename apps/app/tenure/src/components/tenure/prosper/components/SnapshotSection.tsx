/**
 * SnapshotSection - 360 Snapshot tab for review cycles
 *
 * Features:
 * - Progress timeline showing review cycle completion
 * - Generate/Regenerate snapshot button
 * - Aggregated ratings chart
 * - AI-generated narrative sections
 * - Finalize button to complete the cycle
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createMemo, Show, For } from 'solid-js';
import { prosperStore } from '../store';
import type { Snapshot, ReviewCycle } from '../../../../schemas/tenure';
import { authFetch } from '@shared/auth'
import { canUseFeedbackRequest } from '@shared/auth'
import { Paywall } from '@shared/auth'
import { logger } from '@shared/auth'

const log = logger.create('SnapshotSection');

interface SnapshotSectionProps {
  cycleId: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: () => any;
}

// =============================================================================
// PROGRESS TIMELINE COMPONENT
// =============================================================================

interface ProgressStep {
  id: string;
  label: string;
  weight: number;
  isComplete: () => boolean;
  isPremium?: boolean;
}

const ProgressTimeline: Component<{
  cycle: ReviewCycle;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: () => any;
}> = (props) => {
  const theme = () => props.theme();

  const steps = createMemo<ProgressStep[]>(() => [
    {
      id: 'self-review',
      label: 'Self-Review',
      weight: 30,
      isComplete: () => !!props.cycle.selfReviewId,
    },
    {
      id: 'request-feedback',
      label: 'Request Feedback',
      weight: 10,
      isComplete: () => props.cycle.feedbackRequestsSent > 0,
    },
    {
      id: 'collect-responses',
      label: 'Collect Responses',
      weight: 30,
      isComplete: () => props.cycle.feedbackReceived > 0,
    },
    {
      id: 'generate-snapshot',
      label: 'Generate Snapshot',
      weight: 20,
      isComplete: () => !!props.cycle.snapshot,
      isPremium: true,
    },
    {
      id: 'finalize',
      label: 'Finalize Review',
      weight: 10,
      isComplete: () => props.cycle.status === 'finalized',
      isPremium: true,
    },
  ]);

  const progressPercent = createMemo(() => {
    let completed = 0;
    for (const step of steps()) {
      if (step.isComplete()) {
        completed += step.weight;
      }
    }
    return completed;
  });

  return (
    <div
      style={{
        background: theme().colors.surface,
        border: `1px solid ${theme().colors.border}`,
        'border-radius': '12px',
        padding: '24px',
        'margin-bottom': '24px',
      }}
    >
      <div
        style={{
          display: 'flex',
          'justify-content': 'space-between',
          'align-items': 'center',
          'margin-bottom': '20px',
        }}
      >
        <h3
          style={{
            margin: 0,
            'font-family': "'Playfair Display', Georgia, serif",
            'font-size': '18px',
            color: theme().colors.text,
          }}
        >
          Review Progress
        </h3>
        <span
          style={{
            'font-size': '24px',
            'font-weight': '700',
            color: theme().colors.secondary,
          }}
        >
          {progressPercent()}%
        </span>
      </div>

      {/* Progress bar */}
      <div
        style={{
          height: '8px',
          'border-radius': '4px',
          background: theme().colors.border,
          'margin-bottom': '24px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${progressPercent()}%`,
            background: `linear-gradient(90deg, ${theme().colors.secondary}, ${theme().colors.primary})`,
            'border-radius': '4px',
            transition: 'width 0.3s ease',
          }}
        />
      </div>

      {/* Vertical timeline */}
      <div style={{ position: 'relative', 'padding-left': '32px' }}>
        <For each={steps()}>
          {(step, index) => (
            <div
              style={{
                position: 'relative',
                'padding-bottom': index() === steps().length - 1 ? '0' : '20px',
              }}
            >
              {/* Vertical line */}
              <Show when={index() < steps().length - 1}>
                <div
                  style={{
                    position: 'absolute',
                    left: '-20px',
                    top: '24px',
                    bottom: '0',
                    width: '2px',
                    background: step.isComplete()
                      ? theme().colors.secondary
                      : theme().colors.border,
                  }}
                />
              </Show>

              {/* Circle indicator */}
              <div
                style={{
                  position: 'absolute',
                  left: '-28px',
                  top: '2px',
                  width: '16px',
                  height: '16px',
                  'border-radius': '50%',
                  background: step.isComplete()
                    ? theme().colors.secondary
                    : theme().colors.background,
                  border: `2px solid ${step.isComplete() ? theme().colors.secondary : theme().colors.border}`,
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                }}
              >
                <Show when={step.isComplete()}>
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="white">
                    <polyline
                      points="20 6 9 17 4 12"
                      fill="none"
                      stroke="white"
                      stroke-width="3"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                </Show>
              </div>

              {/* Step content */}
              <div
                style={{
                  display: 'flex',
                  'justify-content': 'space-between',
                  'align-items': 'center',
                }}
              >
                <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                  <span
                    style={{
                      'font-size': '14px',
                      'font-weight': step.isComplete() ? '600' : '400',
                      color: step.isComplete() ? theme().colors.text : theme().colors.textMuted,
                    }}
                  >
                    {step.label}
                  </span>
                  <Show when={step.isPremium}>
                    <span
                      style={{
                        'font-size': '10px',
                        padding: '2px 6px',
                        'border-radius': '4px',
                        background: `${theme().colors.secondary}20`,
                        color: theme().colors.secondary,
                        'font-weight': '600',
                      }}
                    >
                      EXTRAS
                    </span>
                  </Show>
                </div>
                <span
                  style={{
                    'font-size': '12px',
                    color: theme().colors.textMuted,
                  }}
                >
                  {step.weight}%
                </span>
              </div>
            </div>
          )}
        </For>
      </div>
    </div>
  );
};

// =============================================================================
// RATINGS CHART COMPONENT
// =============================================================================

const RatingsChart: Component<{
  ratings: Snapshot['aggregatedRatings'];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: () => any;
}> = (props) => {
  const theme = () => props.theme();

  const ratingLabels: Record<string, string> = {
    technicalSkills: 'Technical Skills',
    communication: 'Communication',
    leadership: 'Leadership',
    problemSolving: 'Problem Solving',
    collaboration: 'Collaboration',
    initiative: 'Initiative',
  };

  const ratingEntries = createMemo(() =>
    Object.entries(props.ratings || {}).filter(([_, val]) => val && val.count > 0)
  );

  return (
    <div
      style={{
        background: theme().colors.surface,
        border: `1px solid ${theme().colors.border}`,
        'border-radius': '12px',
        padding: '24px',
        'margin-bottom': '24px',
      }}
    >
      <h3
        style={{
          margin: '0 0 20px 0',
          'font-family': "'Playfair Display', Georgia, serif",
          'font-size': '18px',
          color: theme().colors.text,
        }}
      >
        Aggregated Ratings
      </h3>

      <Show
        when={ratingEntries().length > 0}
        fallback={
          <p style={{ color: theme().colors.textMuted, 'font-size': '14px' }}>
            No ratings available yet.
          </p>
        }
      >
        <div style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}>
          <For each={ratingEntries()}>
            {([key, val]) => (
              <div>
                <div
                  style={{
                    display: 'flex',
                    'justify-content': 'space-between',
                    'margin-bottom': '6px',
                  }}
                >
                  <span style={{ 'font-size': '14px', color: theme().colors.text }}>
                    {ratingLabels[key] || key}
                  </span>
                  <span
                    style={{
                      'font-size': '14px',
                      'font-weight': '600',
                      color: theme().colors.text,
                    }}
                  >
                    {val.average.toFixed(1)}/5
                    <span style={{ 'font-weight': '400', color: theme().colors.textMuted }}>
                      {' '}
                      ({val.count} {val.count === 1 ? 'rating' : 'ratings'})
                    </span>
                  </span>
                </div>
                <div
                  style={{
                    height: '8px',
                    'border-radius': '4px',
                    background: theme().colors.border,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${(val.average / 5) * 100}%`,
                      background: `linear-gradient(90deg, ${theme().colors.secondary}, ${theme().colors.primary})`,
                      'border-radius': '4px',
                    }}
                  />
                </div>
                <Show when={val.selfRating !== undefined && val.externalAverage !== undefined}>
                  <div
                    style={{
                      display: 'flex',
                      gap: '16px',
                      'margin-top': '4px',
                      'font-size': '12px',
                      color: theme().colors.textMuted,
                    }}
                  >
                    <span>Self: {val.selfRating?.toFixed(1)}</span>
                    <span>External avg: {val.externalAverage?.toFixed(1)}</span>
                  </div>
                </Show>
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
};

// =============================================================================
// NARRATIVE SECTION COMPONENT
// =============================================================================

const NarrativeSection: Component<{
  title: string;
  content: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: () => any;
  onCopy?: () => void;
}> = (props) => {
  const theme = () => props.theme();
  const [copied, setCopied] = createSignal(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(props.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    props.onCopy?.();
  };

  return (
    <div
      style={{
        background: theme().colors.surface,
        border: `1px solid ${theme().colors.border}`,
        'border-radius': '12px',
        padding: '24px',
        'margin-bottom': '16px',
      }}
    >
      <div
        style={{
          display: 'flex',
          'justify-content': 'space-between',
          'align-items': 'center',
          'margin-bottom': '12px',
        }}
      >
        <h4
          style={{
            margin: 0,
            'font-family': "'Playfair Display', Georgia, serif",
            'font-size': '16px',
            color: theme().colors.text,
          }}
        >
          {props.title}
        </h4>
        <button
          onClick={handleCopy}
          style={{
            background: 'transparent',
            border: `1px solid ${theme().colors.border}`,
            'border-radius': '6px',
            padding: '6px 12px',
            'font-size': '12px',
            color: theme().colors.textMuted,
            cursor: 'pointer',
            display: 'flex',
            'align-items': 'center',
            gap: '4px',
          }}
        >
          {copied() ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <p
        style={{
          margin: 0,
          'font-size': '14px',
          'line-height': '1.6',
          color: theme().colors.text,
          'white-space': 'pre-wrap',
        }}
      >
        {props.content}
      </p>
    </div>
  );
};

// =============================================================================
// MAIN SNAPSHOT SECTION COMPONENT
// =============================================================================

export const SnapshotSection: Component<SnapshotSectionProps> = (props) => {
  const theme = () => props.theme();

  const [isGenerating, setIsGenerating] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [showPaywall, setShowPaywall] = createSignal(false);

  const cycle = createMemo(() =>
    prosperStore.state.reviewCycles.find((c) => c.id === props.cycleId)
  );

  const selfReview = createMemo(() => {
    const c = cycle();
    if (!c?.selfReviewId) return null;
    return prosperStore.state.selfReviews.find((sr) => sr.id === c.selfReviewId);
  });

  const canGenerate = createMemo(() => {
    const c = cycle();
    if (!c) return false;
    // Need at least self-review OR 1 external feedback
    return !!c.selfReviewId || c.feedbackReceived > 0;
  });

  const handleGenerateSnapshot = async () => {
    // Check premium access
    const access = canUseFeedbackRequest();
    if (!access.allowed) {
      setShowPaywall(true);
      return;
    }

    const c = cycle();
    if (!c) return;

    setIsGenerating(true);
    setError(null);

    try {
      const sr = selfReview();

      // Build request body with local-first data
      const requestBody = {
        cycleName: c.name,
        periodStart: c.periodStart instanceof Date ? c.periodStart.toISOString() : c.periodStart,
        periodEnd: c.periodEnd instanceof Date ? c.periodEnd.toISOString() : c.periodEnd,
        company: c.company,
        title: c.title,
        selfReview: sr
          ? {
              ratings: sr.ratings,
              accomplishments: sr.accomplishments,
              challenges: sr.challenges,
              goalsForNext: sr.goalsForNext,
              areasForGrowth: sr.areasForGrowth,
              responses: sr.responses,
            }
          : undefined,
        // TODO: Pull accomplishments and accolades from prosperStore
        accomplishments: [],
        accolades: prosperStore.state.accolades || [],
      };

      const response = await authFetch(`/api/prosper/snapshot/${c.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to generate snapshot');
      }

      const snapshot = await response.json();

      // Save snapshot to local store (local-first)
      prosperStore.updateReviewCycle(c.id, {
        snapshot,
        updatedAt: new Date(),
      });

      log.info('360 Snapshot generated', { cycleId: c.id });
    } catch (err) {
      log.error('Failed to generate snapshot', err);
      setError(err instanceof Error ? err.message : 'Failed to generate snapshot');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleFinalize = async () => {
    const access = canUseFeedbackRequest();
    if (!access.allowed) {
      setShowPaywall(true);
      return;
    }

    const c = cycle();
    if (!c || !c.snapshot) return;

    prosperStore.updateReviewCycle(c.id, {
      status: 'finalized',
      finalizedAt: new Date(),
      completedAt: new Date(),
      updatedAt: new Date(),
    });

    log.info('Review cycle finalized', { cycleId: c.id });
  };

  return (
    <div>
      <Show when={cycle()}>
        {(c) => (
          <>
            {/* Progress Timeline */}
            <ProgressTimeline cycle={c()} theme={theme} />

            {/* Snapshot Content */}
            <Show
              when={c().snapshot}
              fallback={
                <div
                  style={{
                    background: theme().colors.surface,
                    border: `1px solid ${theme().colors.border}`,
                    'border-radius': '12px',
                    padding: '40px',
                    'text-align': 'center',
                  }}
                >
                  <h3
                    style={{
                      margin: '0 0 12px 0',
                      'font-family': "'Playfair Display', Georgia, serif",
                      'font-size': '20px',
                      color: theme().colors.text,
                    }}
                  >
                    Generate Your 360 Snapshot
                  </h3>
                  <p
                    style={{
                      margin: '0 0 24px 0',
                      color: theme().colors.textMuted,
                      'font-size': '14px',
                      'max-width': '400px',
                      'margin-left': 'auto',
                      'margin-right': 'auto',
                    }}
                  >
                    AI-powered synthesis of your self-review and external feedback into actionable
                    insights.
                  </p>

                  <Show when={error()}>
                    <p
                      style={{
                        color: '#EF4444',
                        'font-size': '14px',
                        'margin-bottom': '16px',
                      }}
                    >
                      {error()}
                    </p>
                  </Show>

                  <button
                    onClick={handleGenerateSnapshot}
                    disabled={!canGenerate() || isGenerating()}
                    style={{
                      background:
                        canGenerate() && !isGenerating()
                          ? theme().colors.secondary
                          : theme().colors.border,
                      color: canGenerate() && !isGenerating() ? '#FFF' : theme().colors.textMuted,
                      border: 'none',
                      padding: '14px 32px',
                      'border-radius': '8px',
                      'font-size': '16px',
                      'font-weight': '600',
                      cursor: canGenerate() && !isGenerating() ? 'pointer' : 'not-allowed',
                    }}
                  >
                    {isGenerating() ? 'Generating...' : 'Generate 360 Snapshot'}
                  </button>

                  <Show when={!canGenerate()}>
                    <p
                      style={{
                        'margin-top': '16px',
                        color: theme().colors.textMuted,
                        'font-size': '12px',
                      }}
                    >
                      Complete your self-review or collect at least one feedback response to
                      generate a snapshot.
                    </p>
                  </Show>
                </div>
              }
            >
              {/* Ratings Chart */}
              <RatingsChart ratings={c().snapshot!.aggregatedRatings} theme={theme} />

              {/* AI Narrative Sections */}
              <NarrativeSection
                title="Strengths"
                content={c().snapshot!.aiNarrative.strengths}
                theme={theme}
              />
              <NarrativeSection
                title="Growth Areas"
                content={c().snapshot!.aiNarrative.growthAreas}
                theme={theme}
              />
              <NarrativeSection
                title="Overall Themes"
                content={c().snapshot!.aiNarrative.overallThemes}
                theme={theme}
              />

              {/* Metadata */}
              <div
                style={{
                  display: 'flex',
                  'justify-content': 'space-between',
                  'align-items': 'center',
                  padding: '16px',
                  background: theme().colors.background,
                  'border-radius': '8px',
                  'margin-bottom': '24px',
                }}
              >
                <span style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
                  Generated {new Date(c().snapshot!.generatedAt).toLocaleDateString()} from{' '}
                  {c().snapshot!.feedbackCount} source(s)
                  {c().snapshot!.anonymousCount > 0 &&
                    ` (${c().snapshot!.anonymousCount} anonymous)`}
                </span>
                <button
                  onClick={handleGenerateSnapshot}
                  disabled={isGenerating()}
                  style={{
                    background: 'transparent',
                    border: `1px solid ${theme().colors.border}`,
                    'border-radius': '6px',
                    padding: '8px 16px',
                    'font-size': '13px',
                    color: theme().colors.textMuted,
                    cursor: isGenerating() ? 'not-allowed' : 'pointer',
                  }}
                >
                  {isGenerating() ? 'Regenerating...' : 'Regenerate'}
                </button>
              </div>

              {/* Finalize Button */}
              <Show when={c().status !== 'finalized'}>
                <div
                  style={{
                    background: `linear-gradient(135deg, ${theme().colors.secondary}15, ${theme().colors.primary}15)`,
                    border: `1px solid ${theme().colors.secondary}40`,
                    'border-radius': '12px',
                    padding: '24px',
                    'text-align': 'center',
                  }}
                >
                  <h4
                    style={{
                      margin: '0 0 8px 0',
                      'font-family': "'Playfair Display', Georgia, serif",
                      'font-size': '18px',
                      color: theme().colors.text,
                    }}
                  >
                    Ready to Finalize?
                  </h4>
                  <p
                    style={{
                      margin: '0 0 16px 0',
                      color: theme().colors.textMuted,
                      'font-size': '14px',
                    }}
                  >
                    Finalizing locks this review cycle and marks it as complete.
                  </p>
                  <button
                    onClick={handleFinalize}
                    style={{
                      background: theme().colors.secondary,
                      color: '#FFF',
                      border: 'none',
                      padding: '12px 32px',
                      'border-radius': '8px',
                      'font-size': '15px',
                      'font-weight': '600',
                      cursor: 'pointer',
                    }}
                  >
                    Finalize Review
                  </button>
                </div>
              </Show>

              {/* Finalized State */}
              <Show when={c().status === 'finalized'}>
                <div
                  style={{
                    background: '#10B98115',
                    border: '1px solid #10B98140',
                    'border-radius': '12px',
                    padding: '24px',
                    'text-align': 'center',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-block',
                      width: '48px',
                      height: '48px',
                      'border-radius': '50%',
                      background: '#10B981',
                      'margin-bottom': '12px',
                      'line-height': '48px',
                      color: '#FFF',
                      'font-size': '24px',
                    }}
                  >
                    ✓
                  </span>
                  <h4
                    style={{
                      margin: '0 0 8px 0',
                      'font-family': "'Playfair Display', Georgia, serif",
                      'font-size': '18px',
                      color: '#10B981',
                    }}
                  >
                    Review Finalized
                  </h4>
                  <p
                    style={{
                      margin: 0,
                      color: theme().colors.textMuted,
                      'font-size': '14px',
                    }}
                  >
                    Completed on{' '}
                    {c().finalizedAt
                      ? new Date(c().finalizedAt as Date).toLocaleDateString()
                      : 'N/A'}
                  </p>
                </div>
              </Show>
            </Show>
          </>
        )}
      </Show>

      {/* Paywall */}
      <Paywall
        isOpen={showPaywall()}
        onClose={() => setShowPaywall(false)}
        feature="tenure_extras"
      />
    </div>
  );
};

export default SnapshotSection;
