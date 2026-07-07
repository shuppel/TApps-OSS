/**
 * EvaluationModal - Deep Job Analysis Modal
 *
 * Displays comprehensive AI-powered job fit analysis.
 * Premium feature requiring TENURE_EXTRAS subscription.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, For, onMount } from 'solid-js';
import { X, TrendUp, Warning, Check, Lightbulb, Brain, Target } from 'phosphor-solid';
import { JobResult } from '../ApplyView';
import { authFetch } from '@shared/auth'
import { logger } from '@shared/auth'
import { MatchScoreBar } from './MatchBadge';
import { canUseMutation } from '@shared/auth'
import { Paywall } from '@shared/auth'

// JobAnalysis type (mirrors the backend type)
interface JobAnalysis {
  overallScore: number;
  breakdown: {
    skillsMatch: number;
    experienceMatch: number;
    cultureFit: number;
    careerGrowth: number;
    compensationFit: number;
  };
  summary: string;
  strengths: string[];
  gaps: string[];
  recommendations: string[];
  keySkills: {
    matched: string[];
    missing: string[];
    suggested: string[];
  };
  redFlags?: string[];
}

interface EvaluationModalProps {
  job: JobResult | null;
  isOpen: boolean;
  onClose: () => void;
  theme?: {
    colors: {
      background: string;
      surface: string;
      surfaceHover: string;
      border: string;
      text: string;
      textMuted: string;
      primary: string;
    };
  };
}

export const EvaluationModal: Component<EvaluationModalProps> = (props) => {
  const log = logger.create('EvaluationModal');
  const [analysis, setAnalysis] = createSignal<JobAnalysis | null>(null);
  const [isLoading, setIsLoading] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [showPaywall, setShowPaywall] = createSignal(false);

  const theme = () =>
    props.theme || {
      colors: {
        background: '#0A0A0F',
        surface: 'rgba(255, 255, 255, 0.03)',
        surfaceHover: 'rgba(255, 255, 255, 0.06)',
        border: 'rgba(255, 255, 255, 0.1)',
        text: '#FFFFFF',
        textMuted: 'rgba(255, 255, 255, 0.6)',
        primary: '#EC4899',
      },
    };

  onMount(() => {
    if (props.isOpen && props.job) {
      loadAnalysis();
    }
  });

  const loadAnalysis = async () => {
    if (!props.job) return;

    // Check if user has premium access
    const access = canUseMutation();
    if (!access.allowed) {
      setShowPaywall(true);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await authFetch('/api/apply/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job: props.job }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(err.error || `Analysis failed: ${response.status}`);
      }

      const data = await response.json();
      if (data.success && data.analysis) {
        setAnalysis(data.analysis);
      } else {
        throw new Error('Invalid response from analysis service');
      }
    } catch (err) {
      log.error('Failed to load analysis', err);
      setError(err instanceof Error ? err.message : 'Failed to load analysis');
    } finally {
      setIsLoading(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return '#10B981';
    if (score >= 60) return '#3B82F6';
    if (score >= 40) return '#F59E0B';
    return '#6B7280';
  };

  return (
    <Show when={props.isOpen && props.job}>
      <>
        {/* Backdrop */}
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.8)',
            'backdrop-filter': 'blur(4px)',
            'z-index': 1000,
          }}
          onClick={props.onClose}
        />

        {/* Modal */}
        <div
          style={{
            position: 'fixed',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: '90%',
            'max-width': '700px',
            'max-height': '85vh',
            background: theme().colors.background,
            border: `1px solid ${theme().colors.border}`,
            'border-radius': '16px',
            'z-index': 1001,
            display: 'flex',
            'flex-direction': 'column',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '20px 24px',
              'border-bottom': `1px solid ${theme().colors.border}`,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  'font-size': '18px',
                  'font-weight': 600,
                  color: theme().colors.text,
                }}
              >
                Job Analysis
              </h2>
              <p
                style={{
                  margin: '4px 0 0 0',
                  'font-size': '13px',
                  color: theme().colors.textMuted,
                }}
              >
                {props.job?.title} at {props.job?.company}
              </p>
            </div>
            <button
              onClick={props.onClose}
              style={{
                padding: '8px',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                'border-radius': '8px',
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                transition: 'background 0.2s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = theme().colors.surfaceHover;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
              }}
            >
              <X size={20} color={theme().colors.textMuted} />
            </button>
          </div>

          {/* Content */}
          <div
            style={{
              flex: 1,
              overflow: 'auto',
              padding: '24px',
            }}
          >
            <Show
              when={!isLoading() && !error()}
              fallback={
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    'align-items': 'center',
                    'justify-content': 'center',
                    padding: '48px 24px',
                    gap: '16px',
                  }}
                >
                  <Show when={isLoading()}>
                    <div
                      style={{
                        width: '40px',
                        height: '40px',
                        border: `3px solid ${theme().colors.border}`,
                        'border-top-color': theme().colors.primary,
                        'border-radius': '50%',
                        animation: 'spin 1s linear infinite',
                      }}
                    />
                    <style>{`
                    @keyframes spin {
                      to { transform: rotate(360deg); }
                    }
                  `}</style>
                    <p style={{ margin: 0, color: theme().colors.textMuted }}>
                      Analyzing job fit with AI...
                    </p>
                    <p style={{ margin: 0, 'font-size': '12px', color: theme().colors.textMuted }}>
                      This takes ~2-3 seconds
                    </p>
                  </Show>

                  <Show when={error()}>
                    <Warning size={40} color="#EF4444" />
                    <p style={{ margin: 0, color: '#EF4444' }}>{error()}</p>
                    <button
                      onClick={loadAnalysis}
                      style={{
                        padding: '10px 20px',
                        background: theme().colors.primary,
                        color: '#FFFFFF',
                        border: 'none',
                        'border-radius': '8px',
                        cursor: 'pointer',
                        'font-size': '14px',
                        'font-weight': 500,
                      }}
                    >
                      Try Again
                    </button>
                  </Show>
                </div>
              }
            >
              <Show when={analysis()}>
                {(data) => (
                  <div style={{ display: 'flex', 'flex-direction': 'column', gap: '24px' }}>
                    {/* Overall Score */}
                    <div
                      style={{
                        padding: '20px',
                        background: theme().colors.surface,
                        'border-radius': '12px',
                        border: `1px solid ${theme().colors.border}`,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '12px',
                          'margin-bottom': '16px',
                        }}
                      >
                        <Brain size={24} color={theme().colors.primary} />
                        <h3
                          style={{
                            margin: 0,
                            'font-size': '16px',
                            'font-weight': 600,
                            color: theme().colors.text,
                          }}
                        >
                          Overall Match
                        </h3>
                        <span
                          style={{
                            'margin-left': 'auto',
                            'font-size': '32px',
                            'font-weight': 700,
                            color: getScoreColor(data().overallScore),
                          }}
                        >
                          {data().overallScore}%
                        </span>
                      </div>
                      <MatchScoreBar
                        score={data().overallScore}
                        height={8}
                        showLabel={false}
                        theme={theme()}
                      />
                      <p
                        style={{
                          margin: '12px 0 0 0',
                          'font-size': '14px',
                          color: theme().colors.textMuted,
                          'line-height': '1.5',
                        }}
                      >
                        {data().summary}
                      </p>
                    </div>

                    {/* Score Breakdown */}
                    <div>
                      <h3
                        style={{
                          margin: '0 0 16px 0',
                          'font-size': '14px',
                          'font-weight': 600,
                          color: theme().colors.text,
                          display: 'flex',
                          'align-items': 'center',
                          gap: '8px',
                        }}
                      >
                        <Target size={18} color={theme().colors.primary} />
                        Detailed Breakdown
                      </h3>
                      <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
                        <ScoreRow
                          label="Skills Match"
                          score={data().breakdown.skillsMatch}
                          theme={theme()}
                        />
                        <ScoreRow
                          label="Experience Match"
                          score={data().breakdown.experienceMatch}
                          theme={theme()}
                        />
                        <ScoreRow
                          label="Culture Fit"
                          score={data().breakdown.cultureFit}
                          theme={theme()}
                        />
                        <ScoreRow
                          label="Career Growth"
                          score={data().breakdown.careerGrowth}
                          theme={theme()}
                        />
                        <ScoreRow
                          label="Compensation Fit"
                          score={data().breakdown.compensationFit}
                          theme={theme()}
                        />
                      </div>
                    </div>

                    {/* Strengths */}
                    <Show when={data().strengths.length > 0}>
                      <div>
                        <h3
                          style={{
                            margin: '0 0 12px 0',
                            'font-size': '14px',
                            'font-weight': 600,
                            color: '#10B981',
                            display: 'flex',
                            'align-items': 'center',
                            gap: '8px',
                          }}
                        >
                          <Check size={18} weight="bold" />
                          Your Strengths
                        </h3>
                        <ul
                          style={{
                            margin: 0,
                            padding: '0 0 0 20px',
                            color: theme().colors.text,
                            'font-size': '14px',
                            'line-height': '1.6',
                          }}
                        >
                          <For each={data().strengths}>
                            {(strength) => <li style={{ 'margin-bottom': '4px' }}>{strength}</li>}
                          </For>
                        </ul>
                      </div>
                    </Show>

                    {/* Gaps */}
                    <Show when={data().gaps.length > 0}>
                      <div>
                        <h3
                          style={{
                            margin: '0 0 12px 0',
                            'font-size': '14px',
                            'font-weight': 600,
                            color: '#F59E0B',
                            display: 'flex',
                            'align-items': 'center',
                            gap: '8px',
                          }}
                        >
                          <TrendUp size={18} />
                          Areas to Improve
                        </h3>
                        <ul
                          style={{
                            margin: 0,
                            padding: '0 0 0 20px',
                            color: theme().colors.text,
                            'font-size': '14px',
                            'line-height': '1.6',
                          }}
                        >
                          <For each={data().gaps}>
                            {(gap) => <li style={{ 'margin-bottom': '4px' }}>{gap}</li>}
                          </For>
                        </ul>
                      </div>
                    </Show>

                    {/* Key Skills */}
                    <div
                      style={{
                        padding: '16px',
                        background: theme().colors.surface,
                        'border-radius': '12px',
                      }}
                    >
                      <h3
                        style={{
                          margin: '0 0 12px 0',
                          'font-size': '14px',
                          'font-weight': 600,
                          color: theme().colors.text,
                        }}
                      >
                        Key Skills Analysis
                      </h3>
                      <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
                        <Show when={data().keySkills.matched.length > 0}>
                          <div>
                            <span
                              style={{
                                'font-size': '12px',
                                color: '#10B981',
                                'font-weight': 500,
                              }}
                            >
                              Matched ({data().keySkills.matched.length})
                            </span>
                            <div
                              style={{
                                display: 'flex',
                                'flex-wrap': 'wrap',
                                gap: '6px',
                                'margin-top': '6px',
                              }}
                            >
                              <For each={data().keySkills.matched}>
                                {(skill) => (
                                  <span
                                    style={{
                                      padding: '4px 10px',
                                      background: '#10B98120',
                                      color: '#10B981',
                                      'border-radius': '4px',
                                      'font-size': '12px',
                                    }}
                                  >
                                    {skill}
                                  </span>
                                )}
                              </For>
                            </div>
                          </div>
                        </Show>
                        <Show when={data().keySkills.missing.length > 0}>
                          <div>
                            <span
                              style={{
                                'font-size': '12px',
                                color: '#EF4444',
                                'font-weight': 500,
                              }}
                            >
                              Missing ({data().keySkills.missing.length})
                            </span>
                            <div
                              style={{
                                display: 'flex',
                                'flex-wrap': 'wrap',
                                gap: '6px',
                                'margin-top': '6px',
                              }}
                            >
                              <For each={data().keySkills.missing}>
                                {(skill) => (
                                  <span
                                    style={{
                                      padding: '4px 10px',
                                      background: '#EF444420',
                                      color: '#EF4444',
                                      'border-radius': '4px',
                                      'font-size': '12px',
                                    }}
                                  >
                                    {skill}
                                  </span>
                                )}
                              </For>
                            </div>
                          </div>
                        </Show>
                      </div>
                    </div>

                    {/* Recommendations */}
                    <Show when={data().recommendations.length > 0}>
                      <div>
                        <h3
                          style={{
                            margin: '0 0 12px 0',
                            'font-size': '14px',
                            'font-weight': 600,
                            color: theme().colors.primary,
                            display: 'flex',
                            'align-items': 'center',
                            gap: '8px',
                          }}
                        >
                          <Lightbulb size={18} />
                          Recommendations
                        </h3>
                        <ul
                          style={{
                            margin: 0,
                            padding: '0 0 0 20px',
                            color: theme().colors.text,
                            'font-size': '14px',
                            'line-height': '1.6',
                          }}
                        >
                          <For each={data().recommendations}>
                            {(rec) => <li style={{ 'margin-bottom': '4px' }}>{rec}</li>}
                          </For>
                        </ul>
                      </div>
                    </Show>

                    {/* Red Flags */}
                    <Show when={(data().redFlags?.length || 0) > 0}>
                      <div
                        style={{
                          padding: '16px',
                          background: '#EF444410',
                          border: '1px solid #EF444440',
                          'border-radius': '12px',
                        }}
                      >
                        <h3
                          style={{
                            margin: '0 0 12px 0',
                            'font-size': '14px',
                            'font-weight': 600,
                            color: '#EF4444',
                            display: 'flex',
                            'align-items': 'center',
                            gap: '8px',
                          }}
                        >
                          <Warning size={18} />
                          Considerations
                        </h3>
                        <ul
                          style={{
                            margin: 0,
                            padding: '0 0 0 20px',
                            color: theme().colors.text,
                            'font-size': '14px',
                            'line-height': '1.6',
                          }}
                        >
                          <For each={data().redFlags || []}>
                            {(flag) => <li style={{ 'margin-bottom': '4px' }}>{flag}</li>}
                          </For>
                        </ul>
                      </div>
                    </Show>
                  </div>
                )}
              </Show>
            </Show>
          </div>

          {/* Footer */}
          <div
            style={{
              padding: '16px 24px',
              'border-top': `1px solid ${theme().colors.border}`,
              display: 'flex',
              'justify-content': 'space-between',
              'align-items': 'center',
            }}
          >
            <span style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
              Powered by MiniMax M2.7 via Fireworks.ai
            </span>
            <button
              onClick={props.onClose}
              style={{
                padding: '10px 20px',
                background: theme().colors.surfaceHover,
                color: theme().colors.text,
                border: 'none',
                'border-radius': '8px',
                cursor: 'pointer',
                'font-size': '14px',
                'font-weight': 500,
              }}
            >
              Close
            </button>
          </div>
        </div>

        {/* Paywall Modal */}
        <Paywall
          isOpen={showPaywall()}
          onClose={() => {
            setShowPaywall(false);
            props.onClose();
          }}
          feature="tenure_extras"
        />
      </>
    </Show>
  );
};

// Helper component for score rows
interface ScoreRowProps {
  label: string;
  score: number;
  theme?: EvaluationModalProps['theme'];
}

const ScoreRow: Component<ScoreRowProps> = (props) => {
  const getScoreColor = (score: number) => {
    if (score >= 80) return '#10B981';
    if (score >= 60) return '#3B82F6';
    if (score >= 40) return '#F59E0B';
    return '#6B7280';
  };

  return (
    <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
      <span
        style={{
          width: '120px',
          'font-size': '13px',
          color: props.theme?.colors.textMuted,
        }}
      >
        {props.label}
      </span>
      <div
        style={{
          flex: 1,
          height: '6px',
          background: props.theme?.colors.surface,
          'border-radius': '3px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${props.score}%`,
            height: '100%',
            background: getScoreColor(props.score),
            'border-radius': '3px',
            transition: 'width 0.3s ease',
          }}
        />
      </div>
      <span
        style={{
          width: '40px',
          'text-align': 'right',
          'font-size': '13px',
          'font-weight': 600,
          color: getScoreColor(props.score),
        }}
      >
        {props.score}%
      </span>
    </div>
  );
};

export default EvaluationModal;
