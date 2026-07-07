/**
 * RequirementQualificationView - Wizard step between Gap Analysis and AI Mutation
 *
 * Shows an inline checklist grid where the user qualifies each job requirement gap,
 * confirms what they have, adds missing details, selects a strategy, and triggers the AI tailor.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, For, Show, JSX, createEffect, createMemo } from 'solid-js';
import { ArrowLeft, Check, X, Plus, FileText, FilePlus, Lightning } from 'phosphor-solid';
import { Grid, Col } from '@shared/ui'
import { useMobile } from '../../lib/use-mobile';
import { mobileTokens } from '@/theme/mobile-tokens';
import { wizardStyles, activeTouchStyles } from './wizard/wizard-styles';
import { calmTokens } from '@/theme/calm-tokens';
import StrategyCard from './StrategyCard';
import type {
  EnrichmentGap,
  EnrichmentSession,
  MasterResume,
} from '../../../../schemas/tenure/prepare.schema';
import type { GapAnalysis } from '../services/gap-analyzer.service';
import { getEnrichmentSummary } from '../services/enrichment.service';

interface RequirementQualificationViewProps {
  enrichmentSession: EnrichmentSession;
  gapAnalysis: GapAnalysis;
  masterResume: MasterResume;
  jobTitle?: string;
  companyName?: string;
  onUpdateGap: (
    gapId: string,
    status: EnrichmentGap['status'],
    userAnswer?: string,
    enrichmentTarget?: EnrichmentGap['enrichmentTarget']
  ) => void;
  onSetStrategy: (strategy: 'standard' | 'cv' | 'force') => void;
  onTailor: () => void;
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
    fonts: { body: string; heading: string };
    gradients: { primary: string };
  };
}

export const RequirementQualificationView: Component<RequirementQualificationViewProps> = (
  props
) => {
  const theme = () => props.currentTheme();
  const isMobile = useMobile();
  const summary = () => getEnrichmentSummary(props.enrichmentSession);

  const [expandedGapId, setExpandedGapId] = createSignal<string | null>(null);
  const [draftAnswer, setDraftAnswer] = createSignal<Record<string, string>>({});
  const [selectedStrategy, setSelectedStrategy] = createSignal<'standard' | 'cv' | 'force'>(
    'standard'
  );

  createEffect(() => {
    setSelectedStrategy(props.enrichmentSession.strategy || 'standard');
  });

  const subtitleText = () => {
    if (props.jobTitle && props.companyName) {
      return `${props.jobTitle} at ${props.companyName}`;
    }
    return props.jobTitle || props.companyName || '';
  };

  const gapStatusColor = (status: EnrichmentGap['status']): string => {
    switch (status) {
      case 'confirmed_met':
        return theme().colors.success;
      case 'confirmed_missing':
        return theme().colors.error;
      case 'user_enriched':
        return theme().colors.primary;
      default:
        return theme().colors.textMuted;
    }
  };

  const gapStatusLabel = (status: EnrichmentGap['status']): string => {
    switch (status) {
      case 'confirmed_met':
        return 'Confirmed';
      case 'confirmed_missing':
        return 'Missing';
      case 'user_enriched':
        return 'Enriched';
      default:
        return 'Pending';
    }
  };

  const enrichmentHint = (gap: EnrichmentGap): string => {
    switch (gap.category) {
      case 'experience':
        return 'Describe when and where you did this. Be specific and quantify if possible.';
      case 'skill':
        return 'What projects or roles used this skill? Add a short detail.';
      case 'certification':
        return 'Enter certification name, issuer, and year if applicable.';
      default:
        return 'Add any relevant detail to strengthen your resume for this role.';
    }
  };

  const defaultEnrichmentTarget = (gap: EnrichmentGap): EnrichmentGap['enrichmentTarget'] => {
    const type =
      gap.category === 'experience'
        ? 'experience_bullet'
        : gap.category === 'skill' || gap.category === 'tool'
          ? 'skill'
          : gap.category === 'certification'
            ? 'certification'
            : 'summary';
    return { type };
  };

  const gapCardStyle = (): JSX.CSSProperties => ({
    padding: isMobile() ? mobileTokens.spacing.md : mobileTokens.spacing.lg,
    background: theme().colors.surface,
    border: `1px solid ${theme().colors.border}`,
    'border-radius': mobileTokens.radii.lg,
    transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
  });

  const actionButtonStyle = (variant: 'primary' | 'secondary' | 'ghost'): JSX.CSSProperties => {
    const base: JSX.CSSProperties = {
      display: 'inline-flex',
      'align-items': 'center',
      'justify-content': 'center',
      gap: '6px',
      padding: '8px 12px',
      'border-radius': mobileTokens.radii.md,
      'font-size': mobileTokens.fontSize.sm,
      'font-family': theme().fonts.body,
      'font-weight': mobileTokens.fontWeight.semibold,
      'min-height': mobileTokens.touchTargets.minimum,
      cursor: 'pointer',
      border: 'none',
      transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
    };

    if (variant === 'primary') {
      return {
        ...base,
        background: theme().colors.primary,
        color: theme().colors.textOnPrimary,
      };
    }

    if (variant === 'secondary') {
      return {
        ...base,
        background: theme().colors.background,
        border: `1px solid ${theme().colors.border}`,
        color: theme().colors.text,
      };
    }

    return {
      ...base,
      background: 'transparent',
      border: `1px solid ${theme().colors.border}`,
      color: theme().colors.textMuted,
    };
  };

  const strategyConfigs = createMemo(() => [
    {
      strategy: 'standard' as const,
      icon: FileText,
      iconColor: theme().colors.primary,
      title: 'Standard Resume',
      badge: 'Recommended',
      description:
        'Balanced tailoring that matches your experience to the job without overstatement.',
      pros: ['Honest and defensible', 'Preserves your narrative', 'Best for most applications'],
      cons: ['May miss some keyword matches', 'Less aggressive than competitors'],
      ctaLabel: 'Select Standard',
      ctaVariant: 'primary' as const,
    },
    {
      strategy: 'cv' as const,
      icon: FilePlus,
      iconColor: theme().colors.secondary,
      title: 'Curriculum Vitae',
      description:
        'Comprehensive academic or research-focused format with full publication and project history.',
      pros: ['Showcases full depth', 'Ideal for research roles', 'Includes all credentials'],
      cons: ['Can be lengthy', 'Not suited for brief job posts', 'May overwhelm recruiters'],
      ctaLabel: 'Select CV',
      ctaVariant: 'secondary' as const,
    },
    {
      strategy: 'force' as const,
      icon: Lightning,
      iconColor: theme().colors.error,
      title: 'ForceResume',
      badge: 'Aggressive',
      description:
        'Maximum keyword optimization and re-framing. Prioritizes ATS matching over narrative flow.',
      pros: [
        'Highest ATS match score',
        'Surfaces buried keywords',
        'Competitive for crowded postings',
      ],
      cons: ['May feel overstated', 'Risk of interview gaps', 'Less authentic tone'],
      warning:
        'Use only when the job is highly competitive and you are comfortable defending every claim.',
      ctaLabel: 'Select Force',
      ctaVariant: 'danger' as const,
    },
  ]);

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
        width: '100%',
        'box-sizing': 'border-box',
      }}
    >
      {/* Header */}
      <div>
        <h2
          style={{
            margin: `0 0 ${mobileTokens.spacing.sm}`,
            'font-size': isMobile() ? mobileTokens.fontSize['2xl'] : '24px',
            'font-weight': 700,
            color: theme().colors.text,
            'font-family': theme().fonts.heading,
            'line-height': '1.2',
          }}
        >
          Qualify Requirements
        </h2>

        <Show when={subtitleText()}>
          <p
            style={{
              margin: `0 0 ${mobileTokens.spacing.md}`,
              'font-size': mobileTokens.fontSize.base,
              color: theme().colors.textMuted,
              'font-family': theme().fonts.body,
            }}
          >
            {subtitleText()}
          </p>
        </Show>

        <div
          style={{
            display: 'flex',
            gap: '8px',
            'flex-wrap': 'wrap',
            'align-items': 'center',
          }}
        >
          <span style={wizardStyles.badge(theme(), theme().colors.success)}>
            <Check size={12} weight="bold" />
            {summary().confirmed} Confirmed
          </span>
          <span style={wizardStyles.badge(theme(), theme().colors.primary)}>
            <Plus size={12} weight="bold" />
            {summary().enriched} Enriched
          </span>
          <span style={wizardStyles.badge(theme(), theme().colors.error)}>
            <X size={12} weight="bold" />
            {summary().missing} Missing
          </span>
          <span style={wizardStyles.badge(theme(), theme().colors.textMuted)}>
            {summary().pending} Pending
          </span>
        </div>
      </div>

      {/* Gap Cards Grid */}
      <Show
        when={props.enrichmentSession.gaps.length > 0}
        fallback={
          <div
            style={{
              padding: isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
              background: theme().colors.surface,
              border: `1px solid ${theme().colors.border}`,
              'border-radius': mobileTokens.radii.lg,
              'text-align': 'center',
            }}
          >
            <p
              style={{
                margin: 0,
                'font-size': mobileTokens.fontSize.base,
                color: theme().colors.textMuted,
                'font-family': theme().fonts.body,
              }}
            >
              No requirements to qualify. Either the job description has no explicit requirements,
              or your resume already covers everything.
            </p>
            <p
              style={{
                margin: `${mobileTokens.spacing.sm} 0 0`,
                'font-size': mobileTokens.fontSize.sm,
                color: theme().colors.textMuted,
                'font-family': theme().fonts.body,
              }}
            >
              You can still select a strategy and tailor your resume.
            </p>
          </div>
        }
      >
        <Grid columns={1} columnsMd={2} gap="md">
          <For each={props.enrichmentSession.gaps}>
            {(gap) => (
              <Col>
                <div style={gapCardStyle()}>
                  <div
                    style={{
                      display: 'flex',
                      'justify-content': 'space-between',
                      'align-items': 'start',
                      gap: '8px',
                      'margin-bottom': '12px',
                    }}
                  >
                    <span
                      style={{
                        'font-size': mobileTokens.fontSize.base,
                        'font-weight': 600,
                        color: theme().colors.text,
                        'font-family': theme().fonts.body,
                        'line-height': '1.4',
                      }}
                    >
                      {gap.requirementText}
                    </span>
                    <span style={wizardStyles.badge(theme(), gapStatusColor(gap.status))}>
                      {gapStatusLabel(gap.status)}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', 'flex-wrap': 'wrap' }}>
                    <button
                      type="button"
                      aria-label={`Confirm you meet requirement: ${gap.requirementText}`}
                      aria-pressed={gap.status === 'confirmed_met'}
                      onClick={() => props.onUpdateGap(gap.id, 'confirmed_met')}
                      disabled={props.isLoading}
                      style={actionButtonStyle('primary')}
                      {...activeTouchStyles(theme().colors.primary, `${theme().colors.primary}CC`)}
                    >
                      <Check size={14} weight="bold" />
                      Yes, I have this
                    </button>

                    <button
                      type="button"
                      aria-label={`Mark requirement as missing: ${gap.requirementText}`}
                      aria-pressed={gap.status === 'confirmed_missing'}
                      onClick={() => props.onUpdateGap(gap.id, 'confirmed_missing')}
                      disabled={props.isLoading}
                      style={actionButtonStyle('ghost')}
                      {...activeTouchStyles('transparent', calmTokens.colors.surfaceLight)}
                    >
                      <X size={14} weight="bold" />
                      No / Skip
                    </button>

                    <button
                      type="button"
                      aria-label={`Add detail for requirement: ${gap.requirementText}`}
                      aria-expanded={expandedGapId() === gap.id}
                      onClick={() => {
                        if (expandedGapId() === gap.id) {
                          setExpandedGapId(null);
                        } else {
                          setExpandedGapId(gap.id);
                        }
                      }}
                      disabled={props.isLoading}
                      style={actionButtonStyle('secondary')}
                      {...activeTouchStyles(
                        theme().colors.background,
                        `${theme().colors.primary}10`
                      )}
                    >
                      <Plus size={14} weight="bold" />
                      {expandedGapId() === gap.id ? 'Cancel' : 'Add details'}
                    </button>
                  </div>

                  <Show when={expandedGapId() === gap.id}>
                    <div
                      role="region"
                      aria-label="Enrichment editor"
                      style={{ 'margin-top': '12px' }}
                    >
                      <p
                        style={{
                          margin: '0 0 8px',
                          'font-size': mobileTokens.fontSize.sm,
                          color: theme().colors.textMuted,
                          'font-family': theme().fonts.body,
                          'line-height': '1.5',
                        }}
                      >
                        {enrichmentHint(gap)}
                      </p>

                      <textarea
                        value={draftAnswer()[gap.id] || gap.userAnswer || ''}
                        onInput={(e) =>
                          setDraftAnswer((prev) => ({ ...prev, [gap.id]: e.currentTarget.value }))
                        }
                        style={{
                          width: '100%',
                          'min-height': '80px',
                          padding: '10px 12px',
                          'border-radius': '8px',
                          background: theme().colors.background,
                          border: `1px solid ${theme().colors.border}`,
                          color: theme().colors.text,
                          'font-size': mobileTokens.fontSize.base,
                          'font-family': theme().fonts.body,
                          resize: 'vertical',
                          'box-sizing': 'border-box',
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
                          onClick={() => {
                            setDraftAnswer((prev) => {
                              const next = { ...prev };
                              delete next[gap.id];
                              return next;
                            });
                            setExpandedGapId(null);
                          }}
                          style={{
                            ...wizardStyles.buttonSecondary(theme(), isMobile()),
                            padding: '8px 16px',
                            'font-size': mobileTokens.fontSize.sm,
                          }}
                          {...activeTouchStyles('transparent', theme().colors.surface)}
                        >
                          Cancel
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const answer = draftAnswer()[gap.id];
                            if (answer?.trim()) {
                              props.onUpdateGap(
                                gap.id,
                                'user_enriched',
                                answer.trim(),
                                gap.enrichmentTarget || defaultEnrichmentTarget(gap)
                              );
                            }
                            setExpandedGapId(null);
                          }}
                          style={{
                            ...wizardStyles.buttonPrimary(theme(), isMobile()),
                            padding: '8px 16px',
                            'font-size': mobileTokens.fontSize.sm,
                          }}
                          {...activeTouchStyles(
                            theme().colors.primary,
                            `${theme().colors.primary}CC`
                          )}
                        >
                          Save Detail
                        </button>
                      </div>
                    </div>
                  </Show>
                </div>
              </Col>
            )}
          </For>
        </Grid>
      </Show>

      {/* Strategy Selection */}
      <div style={{ 'margin-top': isMobile() ? mobileTokens.spacing.md : mobileTokens.spacing.lg }}>
        <h3
          style={{
            margin: `0 0 ${mobileTokens.spacing.md}`,
            'font-size': isMobile() ? mobileTokens.fontSize.lg : '20px',
            'font-weight': 700,
            color: theme().colors.text,
            'font-family': theme().fonts.heading,
          }}
        >
          Tailoring Strategy
        </h3>

        <Grid columns={1} columnsMd={3} gap="md">
          <For each={strategyConfigs()}>
            {(config) => (
              <Col>
                <div
                  style={{
                    'border-radius': '14px',
                    border:
                      selectedStrategy() === config.strategy
                        ? `2px solid ${theme().colors.primary}`
                        : '2px solid transparent',
                    overflow: 'hidden',
                    transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
                  }}
                >
                  <StrategyCard
                    icon={config.icon}
                    iconColor={config.iconColor}
                    title={config.title}
                    badge={config.badge}
                    description={config.description}
                    pros={config.pros}
                    cons={config.cons}
                    warning={config.warning}
                    ctaLabel={config.ctaLabel}
                    ctaVariant={config.ctaVariant}
                    onClick={() => {
                      setSelectedStrategy(config.strategy);
                      props.onSetStrategy(config.strategy);
                    }}
                    isLoading={props.isLoading}
                    currentTheme={props.currentTheme}
                  />
                </div>
              </Col>
            )}
          </For>
        </Grid>
      </div>

      {/* Footer Actions */}
      <div
        style={{
          display: 'flex',
          'flex-direction': isMobile() ? 'column' : 'row',
          'justify-content': 'space-between',
          'align-items': 'center',
          gap: isMobile() ? mobileTokens.spacing.md : mobileTokens.spacing.lg,
          'margin-top': isMobile() ? mobileTokens.spacing.md : mobileTokens.spacing.lg,
          'padding-top': mobileTokens.spacing.lg,
          'border-top': `1px solid ${theme().colors.border}`,
        }}
      >
        <button
          type="button"
          aria-label="Go back to gap analysis step"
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
          Back to Gap Analysis
        </button>

        <button
          type="button"
          aria-label="Tailor resume with AI based on confirmed requirements"
          onClick={() => props.onTailor()}
          disabled={props.isLoading}
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            gap: '10px',
            width: isMobile() ? '100%' : 'auto',
            padding: '14px 28px',
            background: theme().gradients.primary,
            border: 'none',
            'border-radius': '10px',
            color: theme().colors.textOnPrimary,
            'font-family': theme().fonts.body,
            'font-size': '15px',
            'font-weight': 600,
            cursor: props.isLoading ? 'not-allowed' : 'pointer',
            opacity: props.isLoading ? 0.6 : 1,
            transition: 'opacity 0.2s',
            'min-height': mobileTokens.touchTargets.minimum,
          }}
          {...activeTouchStyles(theme().gradients.primary, theme().colors.primary)}
        >
          <Lightning size={18} weight="bold" />
          {props.isLoading ? 'Tailoring...' : 'Tailor with AI'}
        </button>
      </div>
    </div>
  );
};

export default RequirementQualificationView;
