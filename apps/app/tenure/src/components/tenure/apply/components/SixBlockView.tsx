/**
 * SixBlockView - Full 6-Block Evaluation Display
 *
 * Displays a complete job evaluation with all 6 blocks (A-F):
 * - Block A: Role Summary
 * - Block B: CV Match
 * - Block C: Level Strategy
 * - Block D: Comp Research
 * - Block E: Personalization Plan
 * - Block F: Interview Prep
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show, createSignal } from 'solid-js';
import type { JobEvaluation, EvaluationBlock } from '../../../../schemas/tenure';
import { FluidCard } from '../../ui/FluidCard';
import { Grid } from '@shared/ui'

interface SixBlockViewProps {
  evaluation: JobEvaluation;
  onClose?: () => void;
  onApply?: () => void;
  onAddToPipeline?: () => void;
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
      warning: string;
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

type ThemeFn = SixBlockViewProps['currentTheme'];

export const SixBlockView: Component<SixBlockViewProps> = (props) => {
  const theme = () => props.currentTheme();
  const [activeBlock, setActiveBlock] = createSignal<EvaluationBlock>('A');

  const blocks: { id: EvaluationBlock; label: string; icon: string }[] = [
    { id: 'A', label: 'Role Summary', icon: '📋' },
    { id: 'B', label: 'CV Match', icon: '✓' },
    { id: 'C', label: 'Level Strategy', icon: '📊' },
    { id: 'D', label: 'Compensation', icon: '💰' },
    { id: 'E', label: 'Personalization', icon: '🎯' },
    { id: 'F', label: 'Interview Prep', icon: '🗣' },
  ];

  const fitScoreColor = () => {
    const score = props.evaluation.fitScore;
    if (score >= 80) return theme().colors.success;
    if (score >= 60) return theme().colors.primary;
    if (score >= 40) return theme().colors.warning;
    return theme().colors.error;
  };

  return (
    <div
      style={{
        'font-family': theme().fonts.body,
        color: theme().colors.text,
        height: '100%',
        display: 'flex',
        'flex-direction': 'column',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '24px',
          'border-bottom': `1px solid ${theme().colors.border}`,
          background: theme().colors.surface,
        }}
      >
        <div
          style={{
            display: 'flex',
            'justify-content': 'space-between',
            'align-items': 'flex-start',
          }}
        >
          <div style={{ flex: 1 }}>
            <h2
              style={{
                margin: '0 0 8px 0',
                'font-size': '24px',
                'font-weight': '700',
                'font-family': theme().fonts.heading,
              }}
            >
              {props.evaluation.jobTitle}
            </h2>
            <p style={{ margin: '0', 'font-size': '16px', color: theme().colors.textMuted }}>
              {props.evaluation.company}
            </p>
          </div>

          {/* Fit Score */}
          <div style={{ 'text-align': 'center' }}>
            <div
              style={{
                width: '80px',
                height: '80px',
                'border-radius': '50%',
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                'font-size': '28px',
                'font-weight': '700',
                background: `${fitScoreColor()}20`,
                border: `3px solid ${fitScoreColor()}`,
                color: fitScoreColor(),
              }}
            >
              {props.evaluation.fitScore}
            </div>
            <span
              style={{
                display: 'block',
                'margin-top': '8px',
                'font-size': '12px',
                color: theme().colors.textMuted,
                'text-transform': 'uppercase',
                'letter-spacing': '0.5px',
              }}
            >
              Fit Score
            </span>
          </div>
        </div>

        {/* Block Navigation */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            'margin-top': '20px',
            'overflow-x': 'auto',
            '-webkit-overflow-scrolling': 'touch',
            'scrollbar-width': 'none',
            'padding-bottom': '4px',
          }}
        >
          <For each={blocks}>
            {(block) => (
              <button
                onClick={() => setActiveBlock(block.id)}
                style={{
                  padding: '10px 16px',
                  'border-radius': '8px',
                  border: `1px solid ${activeBlock() === block.id ? theme().colors.primary : theme().colors.border}`,
                  background:
                    activeBlock() === block.id ? `${theme().colors.primary}20` : 'transparent',
                  color: activeBlock() === block.id ? theme().colors.primary : theme().colors.text,
                  'font-size': '13px',
                  'font-weight': '600',
                  cursor: 'pointer',
                  'white-space': 'nowrap',
                  'font-family': theme().fonts.body,
                  transition: 'all 0.2s ease',
                }}
              >
                <span style={{ 'margin-right': '6px' }}>{block.icon}</span>
                {block.label}
              </button>
            )}
          </For>
        </div>
      </div>

      {/* Block Content */}
      <div style={{ flex: 1, 'overflow-y': 'auto', padding: '24px' }}>
        {/* Block A: Role Summary */}
        <Show when={activeBlock() === 'A'}>
          <BlockA roleSummary={props.evaluation.roleSummary} theme={theme} />
        </Show>

        {/* Block B: CV Match */}
        <Show when={activeBlock() === 'B'}>
          <BlockB cvMatch={props.evaluation.cvMatch} theme={theme} />
        </Show>

        {/* Block C: Level Strategy */}
        <Show when={activeBlock() === 'C'}>
          <BlockC levelStrategy={props.evaluation.levelStrategy} theme={theme} />
        </Show>

        {/* Block D: Comp Research */}
        <Show when={activeBlock() === 'D'}>
          <BlockD compResearch={props.evaluation.compResearch} theme={theme} />
        </Show>

        {/* Block E: Personalization */}
        <Show when={activeBlock() === 'E'}>
          <BlockE personalization={props.evaluation.personalization} theme={theme} />
        </Show>

        {/* Block F: Interview Prep */}
        <Show when={activeBlock() === 'F'}>
          <BlockF interviewPrep={props.evaluation.interviewPrep} theme={theme} />
        </Show>
      </div>

      {/* Footer Actions */}
      <div
        style={{
          padding: '16px 24px',
          'border-top': `1px solid ${theme().colors.border}`,
          background: theme().colors.surface,
          display: 'flex',
          gap: '12px',
        }}
      >
        <button
          onClick={props.onAddToPipeline}
          style={{
            flex: 1,
            padding: '12px 24px',
            'border-radius': '8px',
            border: 'none',
            background: theme().gradients.primary,
            color: theme().colors.textOnPrimary,
            'font-size': '14px',
            'font-weight': '600',
            cursor: 'pointer',
            'font-family': theme().fonts.body,
          }}
        >
          Add to Pipeline
        </button>
        <button
          onClick={props.onClose}
          style={{
            padding: '12px 24px',
            'border-radius': '8px',
            border: `1px solid ${theme().colors.border}`,
            background: 'transparent',
            color: theme().colors.text,
            'font-size': '14px',
            'font-weight': '600',
            cursor: 'pointer',
            'font-family': theme().fonts.body,
          }}
        >
          Close
        </button>
      </div>
    </div>
  );
};

// =============================================================================
// BLOCK A: ROLE SUMMARY
// =============================================================================

const BlockA: Component<{ roleSummary: JobEvaluation['roleSummary']; theme: ThemeFn }> = (
  props
) => {
  const theme = () => props.theme();

  return (
    <div>
      <h3 style={{ margin: '0 0 16px 0', 'font-size': '20px', 'font-weight': '600' }}>
        📋 Role Summary
      </h3>

      <FluidCard variant="default">
        <div style={{ 'margin-bottom': '16px' }}>
          <label
            style={{
              'font-size': '12px',
              color: theme().colors.textMuted,
              display: 'block',
              'margin-bottom': '4px',
            }}
          >
            Estimated Level
          </label>
          <div style={{ 'font-size': '18px', 'font-weight': '600' }}>
            {props.roleSummary.levelEstimate}
          </div>
        </div>

        <Show when={props.roleSummary.teamSize}>
          <div style={{ 'margin-bottom': '16px' }}>
            <label style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
              Team Size
            </label>
            <div>{props.roleSummary.teamSize}</div>
          </div>
        </Show>

        <div style={{ 'margin-bottom': '16px' }}>
          <label
            style={{
              'font-size': '12px',
              color: theme().colors.textMuted,
              display: 'block',
              'margin-bottom': '8px',
            }}
          >
            Key Responsibilities
          </label>
          <ul style={{ margin: '0', 'padding-left': '20px' }}>
            <For each={props.roleSummary.keyResponsibilities}>
              {(responsibility) => <li style={{ 'margin-bottom': '6px' }}>{responsibility}</li>}
            </For>
          </ul>
        </div>

        <Show when={props.roleSummary.greenFlags.length > 0}>
          <div style={{ 'margin-bottom': '16px' }}>
            <label
              style={{
                'font-size': '12px',
                color: theme().colors.success,
                'font-weight': '600',
                display: 'block',
                'margin-bottom': '8px',
              }}
            >
              ✓ Green Flags
            </label>
            <ul style={{ margin: '0', 'padding-left': '20px', color: theme().colors.success }}>
              <For each={props.roleSummary.greenFlags}>
                {(flag) => <li style={{ 'margin-bottom': '6px' }}>{flag}</li>}
              </For>
            </ul>
          </div>
        </Show>

        <Show when={props.roleSummary.redFlags.length > 0}>
          <div>
            <label
              style={{
                'font-size': '12px',
                color: theme().colors.error,
                'font-weight': '600',
                display: 'block',
                'margin-bottom': '8px',
              }}
            >
              ⚠ Red Flags
            </label>
            <ul style={{ margin: '0', 'padding-left': '20px', color: theme().colors.error }}>
              <For each={props.roleSummary.redFlags}>
                {(flag) => <li style={{ 'margin-bottom': '6px' }}>{flag}</li>}
              </For>
            </ul>
          </div>
        </Show>
      </FluidCard>
    </div>
  );
};

// =============================================================================
// BLOCK B: CV MATCH
// =============================================================================

const BlockB: Component<{ cvMatch: JobEvaluation['cvMatch']; theme: ThemeFn }> = (props) => {
  const theme = () => props.theme();

  return (
    <div>
      <h3 style={{ margin: '0 0 16px 0', 'font-size': '20px', 'font-weight': '600' }}>
        ✓ CV Match Analysis
      </h3>

      {/* Overall Score */}
      <FluidCard variant="stat" style={{ 'margin-bottom': '16px' }}>
        <div style={{ 'text-align': 'center' }}>
          <div style={{ 'font-size': '36px', 'font-weight': '700', color: theme().colors.primary }}>
            {props.cvMatch.overallScore}%
          </div>
          <div style={{ 'font-size': '14px', color: theme().colors.textMuted }}>
            Overall Match Score
          </div>
        </div>
      </FluidCard>

      {/* Strong Matches */}
      <Show when={props.cvMatch.strongMatches.length > 0}>
        <FluidCard variant="default" style={{ 'margin-bottom': '16px' }}>
          <h4 style={{ margin: '0 0 12px 0', 'font-size': '16px', color: theme().colors.success }}>
            Strong Matches ({props.cvMatch.strongMatches.length})
          </h4>
          <For each={props.cvMatch.strongMatches}>
            {(match) => (
              <div
                style={{
                  'margin-bottom': '12px',
                  'padding-bottom': '12px',
                  'border-bottom': `1px solid ${theme().colors.border}`,
                }}
              >
                <div style={{ 'font-weight': '600', 'margin-bottom': '4px' }}>
                  {match.requirement}
                </div>
                <div
                  style={{
                    'font-size': '13px',
                    color: theme().colors.textMuted,
                    'font-style': 'italic',
                  }}
                >
                  "{match.resumeLine}" (Line {match.lineNumber})
                </div>
                <div
                  style={{
                    'font-size': '12px',
                    color: theme().colors.success,
                    'margin-top': '4px',
                  }}
                >
                  Confidence: {Math.round(match.confidence * 100)}%
                </div>
              </div>
            )}
          </For>
        </FluidCard>
      </Show>

      {/* Gaps */}
      <Show when={props.cvMatch.gaps.length > 0}>
        <FluidCard variant="default" style={{ 'margin-bottom': '16px' }}>
          <h4 style={{ margin: '0 0 12px 0', 'font-size': '16px', color: theme().colors.warning }}>
            Gaps to Address ({props.cvMatch.gaps.length})
          </h4>
          <For each={props.cvMatch.gaps}>
            {(gap) => (
              <div style={{ 'margin-bottom': '12px' }}>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '8px',
                    'margin-bottom': '4px',
                  }}
                >
                  <span
                    style={{
                      padding: '2px 8px',
                      'border-radius': '4px',
                      'font-size': '11px',
                      'font-weight': '600',
                      background:
                        gap.severity === 'critical'
                          ? `${theme().colors.error}20`
                          : `${theme().colors.warning}20`,
                      color:
                        gap.severity === 'critical' ? theme().colors.error : theme().colors.warning,
                    }}
                  >
                    {gap.severity.toUpperCase()}
                  </span>
                  <span style={{ 'font-weight': '600' }}>{gap.requirement}</span>
                </div>
                <Show when={gap.mitigationStrategy}>
                  <div
                    style={{
                      'font-size': '13px',
                      color: theme().colors.textMuted,
                      'margin-left': '8px',
                    }}
                  >
                    💡 {gap.mitigationStrategy}
                  </div>
                </Show>
              </div>
            )}
          </For>
        </FluidCard>
      </Show>

      {/* Transferable Skills */}
      <Show when={props.cvMatch.transferableSkills.length > 0}>
        <FluidCard variant="default">
          <h4 style={{ margin: '0 0 8px 0', 'font-size': '14px', color: theme().colors.textMuted }}>
            Transferable Skills
          </h4>
          <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '8px' }}>
            <For each={props.cvMatch.transferableSkills}>
              {(skill) => (
                <span
                  style={{
                    padding: '4px 12px',
                    'border-radius': '12px',
                    'font-size': '12px',
                    background: `${theme().colors.primary}15`,
                    color: theme().colors.primary,
                  }}
                >
                  {skill}
                </span>
              )}
            </For>
          </div>
        </FluidCard>
      </Show>
    </div>
  );
};

// =============================================================================
// BLOCK C: LEVEL STRATEGY
// =============================================================================

const BlockC: Component<{ levelStrategy: JobEvaluation['levelStrategy']; theme: ThemeFn }> = (
  props
) => {
  const theme = () => props.theme();

  return (
    <div>
      <h3 style={{ margin: '0 0 16px 0', 'font-size': '20px', 'font-weight': '600' }}>
        📊 Level Strategy
      </h3>

      <FluidCard variant="default" style={{ 'margin-bottom': '16px' }}>
        <Grid
          templateColumns="repeat(auto-fit, minmax(140px, 1fr))"
          gap="md"
          style={{ 'margin-bottom': '16px' }}
        >
          <div>
            <label style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
              Current Level (Est.)
            </label>
            <div style={{ 'font-size': '18px', 'font-weight': '600' }}>
              {props.levelStrategy.currentLevelEstimate}
            </div>
          </div>
          <div>
            <label style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
              Target Level
            </label>
            <div
              style={{ 'font-size': '18px', 'font-weight': '600', color: theme().colors.primary }}
            >
              {props.levelStrategy.targetLevel}
            </div>
          </div>
        </Grid>

        <div style={{ 'margin-bottom': '16px' }}>
          <label
            style={{
              'font-size': '14px',
              'font-weight': '600',
              'margin-bottom': '8px',
              display: 'block',
            }}
          >
            Justification
          </label>
          <p style={{ margin: '0', 'line-height': '1.6', color: theme().colors.textMuted }}>
            {props.levelStrategy.levelJustification}
          </p>
        </div>

        <div style={{ 'margin-bottom': '16px' }}>
          <label
            style={{
              'font-size': '14px',
              'font-weight': '600',
              'margin-bottom': '8px',
              display: 'block',
            }}
          >
            Leveling Advice
          </label>
          <p style={{ margin: '0', 'line-height': '1.6', color: theme().colors.textMuted }}>
            {props.levelStrategy.levelingAdvice}
          </p>
        </div>

        <div style={{ 'margin-bottom': '16px' }}>
          <label
            style={{
              'font-size': '14px',
              'font-weight': '600',
              'margin-bottom': '8px',
              display: 'block',
            }}
          >
            Negotiation Levers
          </label>
          <ul style={{ margin: '0', 'padding-left': '20px' }}>
            <For each={props.levelStrategy.negotiationLevers}>
              {(lever) => <li style={{ 'margin-bottom': '6px' }}>{lever}</li>}
            </For>
          </ul>
        </div>

        <div>
          <label
            style={{
              'font-size': '14px',
              'font-weight': '600',
              'margin-bottom': '8px',
              display: 'block',
            }}
          >
            Alternative Titles
          </label>
          <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '8px' }}>
            <For each={props.levelStrategy.titleVariants}>
              {(title) => (
                <span
                  style={{
                    padding: '4px 12px',
                    'border-radius': '12px',
                    'font-size': '12px',
                    background: `${theme().colors.secondary}15`,
                    color: theme().colors.secondary,
                  }}
                >
                  {title}
                </span>
              )}
            </For>
          </div>
        </div>
      </FluidCard>
    </div>
  );
};

// =============================================================================
// BLOCK D: COMP RESEARCH
// =============================================================================

const BlockD: Component<{ compResearch: JobEvaluation['compResearch']; theme: ThemeFn }> = (
  props
) => {
  const theme = () => props.theme();

  const formatSalary = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: props.compResearch.currency,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div>
      <h3 style={{ margin: '0 0 16px 0', 'font-size': '20px', 'font-weight': '600' }}>
        💰 Compensation Research
      </h3>

      {/* Salary Ranges */}
      <FluidCard variant="stat" style={{ 'margin-bottom': '16px' }}>
        <div style={{ 'margin-bottom': '16px' }}>
          <label
            style={{
              'font-size': '14px',
              'font-weight': '600',
              'margin-bottom': '8px',
              display: 'block',
            }}
          >
            Base Salary Range
          </label>
          <div
            style={{
              display: 'flex',
              'justify-content': 'space-between',
              'flex-wrap': 'wrap',
              gap: '8px',
              'font-size': '16px',
              'min-width': 0,
            }}
          >
            <div style={{ 'min-width': '60px' }}>
              <div style={{ 'font-size': '12px', color: theme().colors.textMuted }}>Low</div>
              <div style={{ 'font-weight': '600' }}>
                {formatSalary(props.compResearch.baseSalaryRange.low)}
              </div>
            </div>
            <div style={{ 'min-width': '60px', 'text-align': 'center' }}>
              <div style={{ 'font-size': '12px', color: theme().colors.textMuted }}>Mid</div>
              <div
                style={{ 'font-weight': '700', 'font-size': '20px', color: theme().colors.primary }}
              >
                {formatSalary(props.compResearch.baseSalaryRange.mid)}
              </div>
            </div>
            <div style={{ 'min-width': '60px', 'text-align': 'right' }}>
              <div style={{ 'font-size': '12px', color: theme().colors.textMuted }}>High</div>
              <div style={{ 'font-weight': '600' }}>
                {formatSalary(props.compResearch.baseSalaryRange.high)}
              </div>
            </div>
          </div>
        </div>

        <div>
          <label
            style={{
              'font-size': '14px',
              'font-weight': '600',
              'margin-bottom': '8px',
              display: 'block',
            }}
          >
            Total Comp Range
          </label>
          <div
            style={{
              display: 'flex',
              'justify-content': 'space-between',
              'flex-wrap': 'wrap',
              gap: '8px',
              'font-size': '16px',
              'min-width': 0,
            }}
          >
            <div style={{ 'min-width': '60px' }}>
              <div style={{ 'font-size': '12px', color: theme().colors.textMuted }}>Low</div>
              <div style={{ 'font-weight': '600' }}>
                {formatSalary(props.compResearch.totalCompRange.low)}
              </div>
            </div>
            <div style={{ 'min-width': '60px', 'text-align': 'center' }}>
              <div style={{ 'font-size': '12px', color: theme().colors.textMuted }}>Mid</div>
              <div
                style={{ 'font-weight': '700', 'font-size': '20px', color: theme().colors.success }}
              >
                {formatSalary(props.compResearch.totalCompRange.mid)}
              </div>
            </div>
            <div style={{ 'min-width': '60px', 'text-align': 'right' }}>
              <div style={{ 'font-size': '12px', color: theme().colors.textMuted }}>High</div>
              <div style={{ 'font-weight': '600' }}>
                {formatSalary(props.compResearch.totalCompRange.high)}
              </div>
            </div>
          </div>
        </div>
      </FluidCard>

      {/* Negotiation Range */}
      <FluidCard variant="default" style={{ 'margin-bottom': '16px' }}>
        <label
          style={{
            'font-size': '14px',
            'font-weight': '600',
            'margin-bottom': '8px',
            display: 'block',
          }}
        >
          Your Negotiation Range
        </label>
        <div
          style={{
            display: 'flex',
            'justify-content': 'space-between',
            'flex-wrap': 'wrap',
            gap: '8px',
            'min-width': 0,
          }}
        >
          <div style={{ 'min-width': '60px' }}>
            <div style={{ 'font-size': '11px', color: theme().colors.textMuted }}>Floor</div>
            <div style={{ 'font-weight': '600' }}>
              {formatSalary(props.compResearch.negotiationRange.floor)}
            </div>
          </div>
          <div style={{ 'min-width': '60px', 'text-align': 'center' }}>
            <div style={{ 'font-size': '11px', color: theme().colors.textMuted }}>Target</div>
            <div style={{ 'font-weight': '700', color: theme().colors.primary }}>
              {formatSalary(props.compResearch.negotiationRange.target)}
            </div>
          </div>
          <div style={{ 'min-width': '60px', 'text-align': 'right' }}>
            <div style={{ 'font-size': '11px', color: theme().colors.textMuted }}>Stretch</div>
            <div style={{ 'font-weight': '600' }}>
              {formatSalary(props.compResearch.negotiationRange.stretch)}
            </div>
          </div>
        </div>
        <div
          style={{
            'margin-top': '12px',
            'padding-top': '12px',
            'border-top': `1px solid ${theme().colors.border}`,
          }}
        >
          <span
            style={{
              padding: '4px 12px',
              'border-radius': '12px',
              'font-size': '12px',
              background:
                props.compResearch.marketPosition === 'above'
                  ? `${theme().colors.success}20`
                  : props.compResearch.marketPosition === 'below'
                    ? `${theme().colors.error}20`
                    : `${theme().colors.warning}20`,
              color:
                props.compResearch.marketPosition === 'above'
                  ? theme().colors.success
                  : props.compResearch.marketPosition === 'below'
                    ? theme().colors.error
                    : theme().colors.warning,
            }}
          >
            Market Position: {props.compResearch.marketPosition.toUpperCase()}
          </span>
        </div>
      </FluidCard>

      {/* Sources */}
      <FluidCard variant="default" style={{ 'margin-bottom': '16px' }}>
        <label
          style={{
            'font-size': '14px',
            'font-weight': '600',
            'margin-bottom': '8px',
            display: 'block',
          }}
        >
          Data Sources
        </label>
        <For each={props.compResearch.sources}>
          {(source) => (
            <div style={{ 'margin-bottom': '6px', 'font-size': '13px' }}>
              <strong>{source.name}:</strong> {source.dataPoint}
            </div>
          )}
        </For>
      </FluidCard>

      <Show
        when={
          props.compResearch.equityNotes ||
          (props.compResearch.benefitsHighlights &&
            props.compResearch.benefitsHighlights.length > 0)
        }
      >
        <FluidCard variant="default">
          <Show when={props.compResearch.equityNotes}>
            <div style={{ 'margin-bottom': '12px' }}>
              <label
                style={{
                  'font-size': '14px',
                  'font-weight': '600',
                  'margin-bottom': '4px',
                  display: 'block',
                }}
              >
                Equity Notes
              </label>
              <p style={{ margin: '0', 'font-size': '13px', color: theme().colors.textMuted }}>
                {props.compResearch.equityNotes}
              </p>
            </div>
          </Show>
          <Show
            when={
              props.compResearch.benefitsHighlights &&
              props.compResearch.benefitsHighlights.length > 0
            }
          >
            <div>
              <label
                style={{
                  'font-size': '14px',
                  'font-weight': '600',
                  'margin-bottom': '4px',
                  display: 'block',
                }}
              >
                Benefits Highlights
              </label>
              <ul style={{ margin: '0', 'padding-left': '20px' }}>
                <For each={props.compResearch.benefitsHighlights}>
                  {(benefit) => (
                    <li style={{ 'margin-bottom': '4px', 'font-size': '13px' }}>{benefit}</li>
                  )}
                </For>
              </ul>
            </div>
          </Show>
        </FluidCard>
      </Show>
    </div>
  );
};

// =============================================================================
// BLOCK E: PERSONALIZATION
// =============================================================================

const BlockE: Component<{ personalization: JobEvaluation['personalization']; theme: ThemeFn }> = (
  props
) => {
  const theme = () => props.theme();

  return (
    <div>
      <h3 style={{ margin: '0 0 16px 0', 'font-size': '20px', 'font-weight': '600' }}>
        🎯 Personalization Plan
      </h3>

      <FluidCard variant="default" style={{ 'margin-bottom': '16px' }}>
        <h4 style={{ margin: '0 0 12px 0', 'font-size': '16px' }}>Company Intel</h4>

        <Show when={props.personalization.companyIntel.recentNews.length > 0}>
          <div style={{ 'margin-bottom': '12px' }}>
            <label
              style={{
                'font-size': '13px',
                'font-weight': '600',
                'margin-bottom': '6px',
                display: 'block',
              }}
            >
              Recent News
            </label>
            <ul style={{ margin: '0', 'padding-left': '20px' }}>
              <For each={props.personalization.companyIntel.recentNews}>
                {(news) => <li style={{ 'margin-bottom': '4px', 'font-size': '13px' }}>{news}</li>}
              </For>
            </ul>
          </div>
        </Show>

        <Show
          when={
            props.personalization.companyIntel.techStack &&
            props.personalization.companyIntel.techStack.length > 0
          }
        >
          <div style={{ 'margin-bottom': '12px' }}>
            <label
              style={{
                'font-size': '13px',
                'font-weight': '600',
                'margin-bottom': '6px',
                display: 'block',
              }}
            >
              Tech Stack
            </label>
            <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '6px' }}>
              <For each={props.personalization.companyIntel.techStack}>
                {(tech) => (
                  <span
                    style={{
                      padding: '3px 10px',
                      'border-radius': '10px',
                      'font-size': '11px',
                      background: `${theme().colors.primary}15`,
                      color: theme().colors.primary,
                    }}
                  >
                    {tech}
                  </span>
                )}
              </For>
            </div>
          </div>
        </Show>

        <Show when={props.personalization.companyIntel.culture}>
          <div style={{ 'margin-bottom': '12px' }}>
            <label style={{ 'font-size': '13px', 'font-weight': '600' }}>Culture:</label>{' '}
            <span style={{ 'font-size': '13px' }}>
              {props.personalization.companyIntel.culture}
            </span>
          </div>
        </Show>

        <Show when={props.personalization.companyIntel.growthStage}>
          <div>
            <label style={{ 'font-size': '13px', 'font-weight': '600' }}>Growth Stage:</label>{' '}
            <span style={{ 'font-size': '13px' }}>
              {props.personalization.companyIntel.growthStage}
            </span>
          </div>
        </Show>
      </FluidCard>

      <FluidCard variant="default" style={{ 'margin-bottom': '16px' }}>
        <h4 style={{ margin: '0 0 12px 0', 'font-size': '16px' }}>Tailoring Recommendations</h4>

        <div style={{ 'margin-bottom': '12px' }}>
          <label
            style={{
              'font-size': '13px',
              'font-weight': '600',
              'margin-bottom': '6px',
              display: 'block',
            }}
          >
            Summary Hook
          </label>
          <p
            style={{
              margin: '0',
              'font-size': '13px',
              'font-style': 'italic',
              color: theme().colors.textMuted,
            }}
          >
            "{props.personalization.tailoringRecommendations.summaryHook}"
          </p>
        </div>

        <div style={{ 'margin-bottom': '12px' }}>
          <label
            style={{
              'font-size': '13px',
              'font-weight': '600',
              'margin-bottom': '6px',
              display: 'block',
            }}
          >
            Keywords to Emphasize
          </label>
          <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '6px' }}>
            <For each={props.personalization.tailoringRecommendations.keywordsToEmphasize}>
              {(keyword) => (
                <span
                  style={{
                    padding: '3px 10px',
                    'border-radius': '10px',
                    'font-size': '11px',
                    background: `${theme().colors.success}15`,
                    color: theme().colors.success,
                  }}
                >
                  {keyword}
                </span>
              )}
            </For>
          </div>
        </div>

        <div style={{ 'margin-bottom': '12px' }}>
          <label
            style={{
              'font-size': '13px',
              'font-weight': '600',
              'margin-bottom': '6px',
              display: 'block',
            }}
          >
            Experiences to Highlight
          </label>
          <ul style={{ margin: '0', 'padding-left': '20px' }}>
            <For each={props.personalization.tailoringRecommendations.experiencesToHighlight}>
              {(exp) => <li style={{ 'margin-bottom': '4px', 'font-size': '13px' }}>{exp}</li>}
            </For>
          </ul>
        </div>

        <div>
          <label style={{ 'font-size': '13px', 'font-weight': '600' }}>Tone Suggestion:</label>{' '}
          <span style={{ 'font-size': '13px' }}>
            {props.personalization.tailoringRecommendations.toneSuggestion}
          </span>
        </div>
      </FluidCard>

      <FluidCard variant="default">
        <h4 style={{ margin: '0 0 12px 0', 'font-size': '16px' }}>Connection Opportunities</h4>

        <div style={{ 'margin-bottom': '12px' }}>
          <label
            style={{
              'font-size': '13px',
              'font-weight': '600',
              'margin-bottom': '6px',
              display: 'block',
            }}
          >
            LinkedIn Search
          </label>
          <code
            style={{
              padding: '8px 12px',
              'border-radius': '6px',
              background: `${theme().colors.border}40`,
              'font-size': '12px',
              display: 'block',
              'overflow-x': 'auto',
            }}
          >
            {props.personalization.connectionOpportunities.linkedInSearch}
          </code>
        </div>

        <Show when={props.personalization.connectionOpportunities.potentialReferrers.length > 0}>
          <div>
            <label
              style={{
                'font-size': '13px',
                'font-weight': '600',
                'margin-bottom': '6px',
                display: 'block',
              }}
            >
              Potential Referrers
            </label>
            <ul style={{ margin: '0', 'padding-left': '20px' }}>
              <For each={props.personalization.connectionOpportunities.potentialReferrers}>
                {(referrer) => (
                  <li style={{ 'margin-bottom': '4px', 'font-size': '13px' }}>{referrer}</li>
                )}
              </For>
            </ul>
          </div>
        </Show>
      </FluidCard>
    </div>
  );
};

// =============================================================================
// BLOCK F: INTERVIEW PREP
// =============================================================================

const BlockF: Component<{ interviewPrep: JobEvaluation['interviewPrep']; theme: ThemeFn }> = (
  props
) => {
  const theme = () => props.theme();

  return (
    <div>
      <h3 style={{ margin: '0 0 16px 0', 'font-size': '20px', 'font-weight': '600' }}>
        🗣 Interview Preparation
      </h3>

      {/* STAR Stories */}
      <Show when={props.interviewPrep.starStories.length > 0}>
        <div style={{ 'margin-bottom': '24px' }}>
          <h4 style={{ margin: '0 0 12px 0', 'font-size': '16px' }}>STAR Stories</h4>
          <For each={props.interviewPrep.starStories}>
            {(story, index) => (
              <FluidCard variant="default" style={{ 'margin-bottom': '12px' }}>
                <div
                  style={{
                    'font-weight': '600',
                    'margin-bottom': '8px',
                    color: theme().colors.primary,
                  }}
                >
                  Story {index() + 1}
                </div>
                <div style={{ 'margin-bottom': '6px' }}>
                  <strong style={{ color: theme().colors.success }}>S:</strong> {story.situation}
                </div>
                <div style={{ 'margin-bottom': '6px' }}>
                  <strong style={{ color: theme().colors.primary }}>T:</strong> {story.task}
                </div>
                <div style={{ 'margin-bottom': '6px' }}>
                  <strong style={{ color: theme().colors.warning }}>A:</strong> {story.action}
                </div>
                <div style={{ 'margin-bottom': '6px' }}>
                  <strong style={{ color: theme().colors.secondary }}>R:</strong> {story.result}
                </div>
                <div
                  style={{
                    'margin-top': '8px',
                    'padding-top': '8px',
                    'border-top': `1px solid ${theme().colors.border}`,
                  }}
                >
                  <label style={{ 'font-size': '11px', color: theme().colors.textMuted }}>
                    Relevant to:
                  </label>
                  <div
                    style={{
                      display: 'flex',
                      'flex-wrap': 'wrap',
                      gap: '4px',
                      'margin-top': '4px',
                    }}
                  >
                    <For each={story.relevantTo}>
                      {(req) => (
                        <span
                          style={{
                            padding: '2px 8px',
                            'border-radius': '8px',
                            'font-size': '10px',
                            background: `${theme().colors.primary}15`,
                            color: theme().colors.primary,
                          }}
                        >
                          {req}
                        </span>
                      )}
                    </For>
                  </div>
                </div>
              </FluidCard>
            )}
          </For>
        </div>
      </Show>

      {/* Likely Questions */}
      <Show when={props.interviewPrep.likelyQuestions.length > 0}>
        <div style={{ 'margin-bottom': '24px' }}>
          <h4 style={{ margin: '0 0 12px 0', 'font-size': '16px' }}>Likely Interview Questions</h4>
          <For each={props.interviewPrep.likelyQuestions}>
            {(q) => (
              <FluidCard variant="default" style={{ 'margin-bottom': '12px' }}>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'flex-start',
                    gap: '8px',
                    'margin-bottom': '6px',
                  }}
                >
                  <span
                    style={{
                      padding: '2px 8px',
                      'border-radius': '8px',
                      'font-size': '10px',
                      'font-weight': '600',
                      background: `${theme().colors.secondary}20`,
                      color: theme().colors.secondary,
                      'text-transform': 'uppercase',
                    }}
                  >
                    {q.category}
                  </span>
                  <div style={{ flex: 1, 'font-weight': '600' }}>{q.question}</div>
                </div>
                <div
                  style={{
                    'font-size': '13px',
                    color: theme().colors.textMuted,
                    'margin-left': '8px',
                  }}
                >
                  💡 {q.suggestedApproach}
                </div>
              </FluidCard>
            )}
          </For>
        </div>
      </Show>

      {/* Questions to Ask */}
      <Show when={props.interviewPrep.questionsToAsk.length > 0}>
        <div style={{ 'margin-bottom': '24px' }}>
          <h4 style={{ margin: '0 0 12px 0', 'font-size': '16px' }}>Questions to Ask Them</h4>
          <FluidCard variant="default">
            <ul style={{ margin: '0', 'padding-left': '20px' }}>
              <For each={props.interviewPrep.questionsToAsk}>
                {(question) => (
                  <li style={{ 'margin-bottom': '8px', 'line-height': '1.5' }}>{question}</li>
                )}
              </For>
            </ul>
          </FluidCard>
        </div>
      </Show>

      {/* Reflection Prompts */}
      <Show when={props.interviewPrep.reflectionPrompts.length > 0}>
        <div>
          <h4 style={{ margin: '0 0 12px 0', 'font-size': '16px' }}>Reflection Prompts</h4>
          <FluidCard variant="default">
            <For each={props.interviewPrep.reflectionPrompts}>
              {(prompt) => (
                <div
                  style={{
                    padding: '8px 12px',
                    'margin-bottom': '8px',
                    'border-left': `3px solid ${theme().colors.primary}`,
                    background: `${theme().colors.primary}08`,
                    'font-size': '13px',
                    'font-style': 'italic',
                  }}
                >
                  {prompt}
                </div>
              )}
            </For>
          </FluidCard>
        </div>
      </Show>
    </div>
  );
};
