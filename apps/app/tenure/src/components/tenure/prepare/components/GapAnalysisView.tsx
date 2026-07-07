/**
 * GapAnalysisView - Compares job requirements against resume
 *
 * Displays a detailed comparison table between a job description's requirements
 * and what the user's resume currently has. Shown after JD input and before
 * mutation strategy selection.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For } from 'solid-js';
import { ArrowLeft } from 'phosphor-solid';
import { Grid, Col } from '@shared/ui'
import { useMobile } from '../../lib/use-mobile';
import { mobileTokens } from '@/theme/mobile-tokens';
import { wizardStyles, activeTouchStyles } from './wizard/wizard-styles';
import type { GapAnalysis, Suggestion } from '../services/gap-analyzer.service';
import type { StructuredRequirement } from '../services/keyword-extraction.service';
import type { ParsedRequirement } from '../services/requirement-parser.service';

interface GapAnalysisViewProps {
  gapAnalysis: GapAnalysis;
  jobDescription: string;
  jobTitle?: string;
  companyName?: string;
  mustHaves: StructuredRequirement[];
  shouldHaves: StructuredRequirement[];
  parsedRequirements?: ParsedRequirement[];
  onContinue: () => void;
  onBack: () => void;
  isLoading: boolean;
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
      warning?: string;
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

export const GapAnalysisView: Component<GapAnalysisViewProps> = (props) => {
  const theme = () => props.currentTheme();
  const analysis = () => props.gapAnalysis;
  const isMobile = useMobile();

  const scoreColor = (score: number): string => {
    if (score < 50) return theme().colors.error;
    if (score < 70) return theme().colors.warning || '#F59E0B';
    if (score < 90) return theme().colors.success;
    return '#10B981';
  };

  const scoreLabel = (score: number): string => {
    if (score < 50) return 'Low Match';
    if (score < 70) return 'Fair Match';
    if (score < 90) return 'Good Match';
    return 'Excellent Match';
  };

  const priorityBadgeColor = (priority: string): string => {
    if (priority === 'critical') return theme().colors.error;
    if (priority === 'important') return theme().colors.warning || '#F59E0B';
    return theme().colors.textMuted;
  };

  const priorityBgColor = (priority: string): string => {
    if (priority === 'critical') return `${theme().colors.error}15`;
    if (priority === 'important') return `${theme().colors.warning || '#F59E0B'}15`;
    return 'rgba(255, 255, 255, 0.05)';
  };

  const MiniProgressBar = (score: number) => (
    <div
      style={{
        width: '100%',
        height: '6px',
        'border-radius': '3px',
        background: 'rgba(255, 255, 255, 0.08)',
        overflow: 'hidden',
        'margin-top': '10px',
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          'border-radius': '3px',
          background: scoreColor(score),
          'transform-origin': 'left',
          transform: `scaleX(${score / 100})`,
          transition: `transform 0.4s ${mobileTokens.easing.flow}`,
        }}
      />
    </div>
  );

  const SuggestionCard = (suggestion: Suggestion) => (
    <div
      style={{
        padding: '14px',
        background: priorityBgColor(suggestion.priority),
        border: `1px solid ${priorityBadgeColor(suggestion.priority)}25`,
        'border-radius': '10px',
      }}
    >
      <div
        style={{
          ...wizardStyles.flexRow('8px'),
          'margin-bottom': '6px',
        }}
      >
        <span
          style={{
            'font-size': mobileTokens.fontSize.sm,
            'font-weight': 700,
            'text-transform': 'uppercase',
            'letter-spacing': '0.5px',
            padding: '10px 14px',
            'border-radius': '4px',
            background: priorityBadgeColor(suggestion.priority),
            color: '#fff',
            'font-family': theme().fonts.body,
            'min-height': mobileTokens.touchTargets.minimum,
            display: 'inline-flex',
            'align-items': 'center',
          }}
        >
          {suggestion.priority}
        </span>
        <Show when={suggestion.section}>
          <span
            style={{
              'font-size': mobileTokens.fontSize.sm,
              color: theme().colors.textMuted,
              'font-family': theme().fonts.body,
            }}
          >
            {suggestion.section}
          </span>
        </Show>
      </div>
      <p
        style={{
          margin: 0,
          'font-size': mobileTokens.fontSize.base,
          color: theme().colors.text,
          'font-family': theme().fonts.body,
          'line-height': '1.5',
        }}
      >
        {suggestion.description}
      </p>
    </div>
  );

  const sectionTitleStyle = () => ({
    margin: '0 0 16px',
    'font-size': isMobile()
      ? mobileTokens.fontSize.sectionTitle.mobile
      : mobileTokens.fontSize.sectionTitle.desktop,
    'font-weight': 600,
    color: theme().colors.text,
    'font-family': theme().fonts.heading,
  });

  return (
    <div
      style={{
        padding: isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
        background: theme().colors.background,
        color: theme().colors.text,
        'font-family': theme().fonts.body,
        'min-height': '100%',
      }}
    >
      {/* Header */}
      <div style={{ 'margin-bottom': '28px' }}>
        <div
          style={{
            ...wizardStyles.flexRow('12px', true),
            'margin-bottom': '8px',
          }}
        >
          <h2
            style={{
              margin: 0,
              'font-size': '28px',
              'font-weight': 700,
              color: theme().colors.text,
              'font-family': theme().fonts.heading,
            }}
          >
            Gap Analysis
          </h2>
          <div
            style={{
              ...wizardStyles.flexRow('8px'),
              padding: '6px 14px',
              'border-radius': '999px',
              background: `${scoreColor(analysis().overallMatchScore)}20`,
              border: `1px solid ${scoreColor(analysis().overallMatchScore)}40`,
            }}
          >
            <span
              style={{
                'font-size': mobileTokens.fontSize.lg,
                'font-weight': 700,
                color: scoreColor(analysis().overallMatchScore),
                'font-family': theme().fonts.heading,
              }}
            >
              {analysis().overallMatchScore}
            </span>
            <span
              style={{
                'font-size': mobileTokens.fontSize.sm,
                'font-weight': 600,
                color: scoreColor(analysis().overallMatchScore),
                'font-family': theme().fonts.body,
              }}
            >
              {scoreLabel(analysis().overallMatchScore)}
            </span>
          </div>
        </div>
        <p
          style={{
            margin: '0 0 6px',
            'font-size': mobileTokens.fontSize.base,
            color: theme().colors.textMuted,
            'font-family': theme().fonts.body,
          }}
        >
          Comparing job requirements against your resume
        </p>
        <Show when={props.jobTitle || props.companyName}>
          <p
            style={{
              margin: 0,
              'font-size': mobileTokens.fontSize.base,
              color: theme().colors.secondary,
              'font-weight': 500,
              'font-family': theme().fonts.body,
            }}
          >
            {props.jobTitle}
            <Show when={props.jobTitle && props.companyName}> at </Show>
            {props.companyName}
          </p>
        </Show>
      </div>

      {/* Score Cards */}
      <Grid columns={2} columnsMd={4} gap="md" style={{ 'margin-bottom': '32px' }}>
        <For
          each={[
            { label: 'Overall Score', score: analysis().overallMatchScore },
            { label: 'Skills Match', score: analysis().skillsMatchScore },
            { label: 'Knowledge Match', score: analysis().knowledgeMatchScore },
            { label: 'Tools Match', score: analysis().toolsMatchScore },
          ]}
        >
          {(item) => (
            <Col>
              <div
                style={{
                  padding: '16px',
                  background: theme().colors.surface,
                  border: `1px solid ${theme().colors.border}`,
                  'border-radius': '12px',
                  'text-align': 'center',
                }}
              >
                <div
                  style={{
                    'font-size': isMobile() ? mobileTokens.fontSize['3xl'] : '32px',
                    'font-weight': 700,
                    color: scoreColor(item.score),
                    'font-family': theme().fonts.heading,
                    'line-height': '1.1',
                  }}
                >
                  {item.score}
                </div>
                <div
                  style={{
                    'font-size': mobileTokens.fontSize.sm,
                    'font-weight': 600,
                    color: theme().colors.textMuted,
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.5px',
                    'margin-top': '6px',
                    'font-family': theme().fonts.body,
                  }}
                >
                  {item.label}
                </div>
                {MiniProgressBar(item.score)}
              </div>
            </Col>
          )}
        </For>
      </Grid>

      {/* Requirements Checklist */}
      <Show when={props.mustHaves.length > 0 || props.shouldHaves.length > 0}>
        <div style={{ 'margin-bottom': '32px' }}>
          <h3 style={sectionTitleStyle()}>Requirements Checklist</h3>
          <div
            style={{
              background: theme().colors.surface,
              border: `1px solid ${theme().colors.border}`,
              'border-radius': '12px',
              overflow: 'hidden',
            }}
          >
            {/* Must Haves */}
            <Show when={props.mustHaves.length > 0}>
              <div
                style={{
                  padding: '12px 16px',
                  background: `${theme().colors.error}08`,
                  'border-bottom': `1px solid ${theme().colors.border}`,
                }}
              >
                <div
                  style={{
                    'font-size': mobileTokens.fontSize.sm,
                    'font-weight': 700,
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.5px',
                    color: theme().colors.error,
                    'margin-bottom': '8px',
                    'font-family': theme().fonts.body,
                  }}
                >
                  Must Haves
                </div>
                <div style={wizardStyles.flexColumn('6px')}>
                  <For each={props.mustHaves}>
                    {(req) => (
                      <div style={wizardStyles.flexRow('8px')}>
                        <span
                          style={{
                            'font-size': mobileTokens.fontSize.base,
                            'font-weight': 600,
                            padding: '2px 8px',
                            'border-radius': '4px',
                            background: `${theme().colors.error}15`,
                            color: theme().colors.error,
                            'text-transform': 'uppercase',
                            'font-family': theme().fonts.body,
                          }}
                        >
                          {req.type}
                        </span>
                        <span
                          style={{
                            'font-size': mobileTokens.fontSize.base,
                            color: theme().colors.text,
                            'font-family': theme().fonts.body,
                          }}
                        >
                          {req.type === 'years' && req.yearsMin != null
                            ? req.yearsMax != null
                              ? `${req.yearsMin}–${req.yearsMax} years`
                              : `${req.yearsMin}+ years`
                            : req.type === 'degree' && req.degreeType
                              ? `${req.degreeType} degree`
                              : req.text}
                        </span>
                      </div>
                    )}
                  </For>
                </div>
              </div>
            </Show>

            {/* Should Haves */}
            <Show when={props.shouldHaves.length > 0}>
              <div
                style={{
                  padding: '12px 16px',
                  background: `${theme().colors.warning || '#F59E0B'}06`,
                }}
              >
                <div
                  style={{
                    'font-size': mobileTokens.fontSize.sm,
                    'font-weight': 700,
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.5px',
                    color: theme().colors.warning || '#F59E0B',
                    'margin-bottom': '8px',
                    'font-family': theme().fonts.body,
                  }}
                >
                  Should Haves
                </div>
                <div style={wizardStyles.flexColumn('6px')}>
                  <For each={props.shouldHaves}>
                    {(req) => (
                      <div style={wizardStyles.flexRow('8px')}>
                        <span
                          style={{
                            'font-size': mobileTokens.fontSize.base,
                            'font-weight': 600,
                            padding: '2px 8px',
                            'border-radius': '4px',
                            background: `${theme().colors.warning || '#F59E0B'}15`,
                            color: theme().colors.warning || '#F59E0B',
                            'text-transform': 'uppercase',
                            'font-family': theme().fonts.body,
                          }}
                        >
                          {req.type}
                        </span>
                        <span
                          style={{
                            'font-size': mobileTokens.fontSize.base,
                            color: theme().colors.text,
                            'font-family': theme().fonts.body,
                          }}
                        >
                          {req.type === 'years' && req.yearsMin != null
                            ? req.yearsMax != null
                              ? `${req.yearsMin}–${req.yearsMax} years`
                              : `${req.yearsMin}+ years`
                            : req.type === 'degree' && req.degreeType
                              ? `${req.degreeType} degree`
                              : req.text}
                        </span>
                      </div>
                    )}
                  </For>
                </div>
              </div>
            </Show>
          </div>
        </div>
      </Show>

      {/* Requirement Sentences — What It Means */}
      <Show when={props.parsedRequirements && props.parsedRequirements.length > 0}>
        <div style={{ 'margin-bottom': '32px' }}>
          <h3 style={sectionTitleStyle()}>Requirement Breakdown</h3>
          <div
            style={{
              background: theme().colors.surface,
              border: `1px solid ${theme().colors.border}`,
              'border-radius': '12px',
              overflow: 'hidden',
            }}
          >
            {/* Table header */}
            <div
              style={{
                display: 'grid',
                'grid-template-columns': isMobile() ? '1fr' : '2fr 1.5fr 1fr',
                padding: '10px 16px',
                background: 'rgba(255, 255, 255, 0.03)',
                'border-bottom': `1px solid ${theme().colors.border}`,
                gap: '12px',
              }}
            >
              <span
                style={{
                  'font-size': mobileTokens.fontSize.sm,
                  'font-weight': 700,
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.5px',
                  color: theme().colors.textMuted,
                  'font-family': theme().fonts.body,
                }}
              >
                What They Ask
              </span>
              <span
                style={{
                  'font-size': mobileTokens.fontSize.sm,
                  'font-weight': 700,
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.5px',
                  color: theme().colors.textMuted,
                  'font-family': theme().fonts.body,
                }}
              >
                What It Means For You
              </span>
              <span
                style={{
                  'font-size': mobileTokens.fontSize.sm,
                  'font-weight': 700,
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.5px',
                  color: theme().colors.textMuted,
                  'font-family': theme().fonts.body,
                }}
              >
                Match
              </span>
            </div>

            <For each={props.parsedRequirements}>
              {(req) => (
                <div
                  style={{
                    display: 'grid',
                    'grid-template-columns': isMobile() ? '1fr' : '2fr 1.5fr 1fr',
                    padding: '12px 16px',
                    'border-bottom': `1px solid ${theme().colors.border}40`,
                    gap: '12px',
                    'align-items': 'start',
                  }}
                >
                  {/* Requirement text */}
                  <div>
                    <div
                      style={{
                        'font-size': mobileTokens.fontSize.base,
                        color: theme().colors.text,
                        'font-family': theme().fonts.body,
                        'line-height': '1.5',
                      }}
                    >
                      {req.rawText}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        'flex-wrap': 'wrap',
                        gap: '4px',
                        'margin-top': '6px',
                      }}
                    >
                      <For each={req.impliedSkills.slice(0, 4)}>
                        {(skill) => (
                          <span
                            style={{
                              'font-size': mobileTokens.fontSize.sm,
                              padding: '2px 6px',
                              'border-radius': '3px',
                              background: `${theme().colors.primary}10`,
                              color: theme().colors.primary,
                              'font-family': theme().fonts.body,
                            }}
                          >
                            {skill}
                          </span>
                        )}
                      </For>
                    </div>
                  </div>

                  {/* Guidance */}
                  <div
                    style={{
                      'font-size': mobileTokens.fontSize.base,
                      color: theme().colors.textMuted,
                      'font-family': theme().fonts.body,
                      'line-height': '1.5',
                    }}
                  >
                    {req.guidance}
                  </div>

                  {/* Match badge */}
                  <div style={wizardStyles.flexColumn('4px')}>
                    <span
                      style={{
                        'font-size': mobileTokens.fontSize.sm,
                        'font-weight': 700,
                        padding: '4px 10px',
                        'border-radius': '6px',
                        background:
                          req.actionBadge === 'strong-match'
                            ? `${theme().colors.success}15`
                            : req.actionBadge === 'partial-match'
                              ? `${theme().colors.warning || '#F59E0B'}15`
                              : `${theme().colors.error}15`,
                        color:
                          req.actionBadge === 'strong-match'
                            ? theme().colors.success
                            : req.actionBadge === 'partial-match'
                              ? theme().colors.warning || '#F59E0B'
                              : theme().colors.error,
                        'text-transform': 'uppercase',
                        'text-align': 'center',
                        'font-family': theme().fonts.body,
                      }}
                    >
                      {req.actionBadge === 'strong-match'
                        ? 'Strong'
                        : req.actionBadge === 'partial-match'
                          ? 'Partial'
                          : 'Missing'}
                    </span>
                    <span
                      style={{
                        'font-size': mobileTokens.fontSize.sm,
                        color: theme().colors.textMuted,
                        'text-align': 'center',
                        'font-family': theme().fonts.body,
                      }}
                    >
                      {req.resumeMatchScore}%
                    </span>
                    <Show when={req.resumeMatchEvidence.length > 0}>
                      <div
                        style={{
                          display: 'flex',
                          'flex-wrap': 'wrap',
                          gap: '2px',
                          'margin-top': '2px',
                        }}
                      >
                        <For each={req.resumeMatchEvidence.slice(0, 3)}>
                          {(ev) => (
                            <span
                              style={{
                                'font-size': mobileTokens.fontSize.sm,
                                padding: '1px 4px',
                                'border-radius': '2px',
                                background: `${theme().colors.success}10`,
                                color: theme().colors.success,
                                'font-family': theme().fonts.body,
                              }}
                            >
                              {ev}
                            </span>
                          )}
                        </For>
                      </div>
                    </Show>
                    <Show when={req.resumeGapSkills.length > 0}>
                      <div
                        style={{
                          display: 'flex',
                          'flex-wrap': 'wrap',
                          gap: '2px',
                          'margin-top': '2px',
                        }}
                      >
                        <For each={req.resumeGapSkills.slice(0, 3)}>
                          {(gap) => (
                            <span
                              style={{
                                'font-size': mobileTokens.fontSize.sm,
                                padding: '1px 4px',
                                'border-radius': '2px',
                                background: `${theme().colors.error}10`,
                                color: theme().colors.error,
                                'font-family': theme().fonts.body,
                              }}
                            >
                              {gap}
                            </span>
                          )}
                        </For>
                      </div>
                    </Show>
                  </div>
                </div>
              )}
            </For>
          </div>
        </div>
      </Show>

      {/* Suggestions */}
      <div style={{ 'margin-bottom': '32px' }}>
        <h3 style={sectionTitleStyle()}>Suggestions</h3>
        <div style={wizardStyles.flexColumn('10px')}>
          <For each={analysis().suggestions.slice(0, 5)}>
            {(suggestion) => SuggestionCard(suggestion)}
          </For>
        </div>
      </div>

      {/* Next Step CTA */}
      <div
        style={{
          'margin-bottom': '32px',
          padding: isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
          background: theme().colors.surface,
          border: `1px solid ${theme().colors.border}`,
          'border-radius': '12px',
        }}
      >
        <h3 style={sectionTitleStyle()}>Next: Qualify Requirements</h3>
        <p
          style={{
            margin: '0 0 16px',
            'font-size': mobileTokens.fontSize.base,
            color: theme().colors.textMuted,
            'font-family': theme().fonts.body,
            'line-height': '1.5',
          }}
        >
          Review each job requirement, confirm what you have, and add missing details so the AI can
          tailor your resume accurately — without hallucinating.
        </p>
        <button
          onClick={() => props.onContinue?.()}
          disabled={props.isLoading}
          style={{
            padding: '12px 24px',
            background: theme().gradients.primary,
            border: 'none',
            'border-radius': '10px',
            color: theme().colors.textOnPrimary,
            'font-size': '15px',
            'font-weight': 600,
            cursor: props.isLoading ? 'not-allowed' : 'pointer',
            opacity: props.isLoading ? 0.6 : 1,
            transition: 'opacity 0.2s',
            'min-height': mobileTokens.touchTargets.minimum,
            'font-family': theme().fonts.body,
          }}
          {...activeTouchStyles(theme().gradients.primary, theme().colors.primary)}
        >
          Qualify Requirements & Enrich Resume
        </button>
      </div>

      {/* Footer */}
      <div>
        <button
          onClick={() => props.onBack()}
          disabled={props.isLoading}
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
            padding: '10px 20px',
            background: 'transparent',
            border: `1px solid ${theme().colors.border}`,
            'border-radius': '8px',
            color: theme().colors.textMuted,
            'font-family': theme().fonts.body,
            'font-size': mobileTokens.fontSize.base,
            'font-weight': 600,
            cursor: props.isLoading ? 'not-allowed' : 'pointer',
            opacity: props.isLoading ? 0.6 : 1,
            transition: 'opacity 0.2s',
            'min-height': mobileTokens.touchTargets.minimum,
            'box-sizing': 'border-box',
          }}
          {...(props.isLoading
            ? {}
            : activeTouchStyles('transparent', 'rgba(255, 255, 255, 0.06)'))}
        >
          <ArrowLeft size={16} />
          Back to Job Description
        </button>
      </div>
    </div>
  );
};

export default GapAnalysisView;
