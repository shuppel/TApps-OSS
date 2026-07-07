/**
 * GoalConfigPanel - Hero goal-tracking widget for the Prospect Dashboard
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, createMemo } from 'solid-js';
import { pipelineStore } from '../../store';
import { FluidCard } from '../../ui';
import { liquidTenure } from '../../theme/liquid-tenure';
import { calmTokens } from '@/theme/calm-tokens';
import { useMobile } from '../../../lib/use-mobile';
import { IconPlus } from '../../ui/Icons';
import { JobSearchState } from '../../../../../schemas/tenure';
import { GoalEditModal } from './GoalEditModal';
import { getCurrentDuotone } from '../../theme/riasec-colors';

interface GoalConfigPanelProps {
  currentTheme: () => Partial<typeof liquidTenure> & typeof liquidTenure;
  onAddJob: () => void;
}

export const GoalConfigPanel: Component<GoalConfigPanelProps> = (props) => {
  const isMobile = useMobile();
  const theme = createMemo(() => props.currentTheme());

  const [isModalOpen, setIsModalOpen] = createSignal(false);

  const progress = () => pipelineStore.getWeeklyProgress();
  const settings = () => pipelineStore.state.settings;

  const isPaused = () => settings().jobSearchState === 'paused';

  const ringColor = () => {
    if (isPaused()) return calmTokens.colors.textMuted;
    const p = progress().percent;
    if (p >= 100) return calmTokens.semantic.success;
    if (p >= 50) return calmTokens.semantic.warning;
    return calmTokens.semantic.error;
  };

  const ringSize = () => (isMobile() ? 56 : 72);
  const ringRadius = () => (ringSize() - 6) / 2;
  const circumference = () => 2 * Math.PI * ringRadius();
  const strokeOffset = () =>
    circumference() - (Math.min(100, progress().percent) / 100) * circumference();

  const weeksActive = () => {
    const start = settings().activeSearchStartDate;
    if (!start) return 0;
    const msPerWeek = 7 * 24 * 60 * 60 * 1000;
    const elapsed = Date.now() - new Date(start).getTime();
    return Math.max(1, Math.floor(elapsed / msPerWeek) + 1);
  };

  const handleStartSearch = () => {
    pipelineStore.setJobSearchState('actively-looking' as JobSearchState);
  };

  const handlePauseSearch = () => {
    pipelineStore.setJobSearchState('paused' as JobSearchState);
  };

  const handleResumeSearch = () => {
    pipelineStore.setJobSearchState('actively-looking' as JobSearchState);
  };

  const handleSaveGoals = (target: number, deadline: number | null) => {
    if (target >= 1 && target <= 100) {
      pipelineStore.setWeeklyAppTarget(target);
    }
    if (deadline === null || (deadline >= 1 && deadline <= 52)) {
      pipelineStore.setOfferDeadline(deadline);
    }
    setIsModalOpen(false);
  };

  return (
    <FluidCard variant="elevated" style={{ width: '100%' }}>
      <Show
        when={settings().jobSearchState === 'not-looking'}
        fallback={
          <div
            style={{
              display: 'flex',
              'flex-direction': 'column',
              gap: '16px',
              width: '100%',
            }}
          >
            {/* Top row: Ring + Deadline */}
            <div
              style={{
                display: 'flex',
                'flex-direction': isMobile() ? 'column' : 'row',
                gap: isMobile() ? '16px' : '24px',
                'align-items': isMobile() ? 'center' : 'flex-start',
                'justify-content': 'space-between',
                width: '100%',
              }}
            >
              {/* Weekly Target Ring */}
              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  'align-items': 'center',
                  gap: '6px',
                }}
              >
                <svg
                  width={ringSize()}
                  height={ringSize()}
                  viewBox={`0 0 ${ringSize()} ${ringSize()}`}
                >
                  <circle
                    cx={ringSize() / 2}
                    cy={ringSize() / 2}
                    r={ringRadius()}
                    fill="none"
                    stroke={calmTokens.colors.border}
                    stroke-width="6"
                  />
                  <circle
                    cx={ringSize() / 2}
                    cy={ringSize() / 2}
                    r={ringRadius()}
                    fill="none"
                    stroke={ringColor()}
                    stroke-width="6"
                    stroke-linecap="round"
                    transform={`rotate(-90 ${ringSize() / 2} ${ringSize() / 2})`}
                    style={{
                      'stroke-dasharray': circumference(),
                      'stroke-dashoffset': strokeOffset(),
                      transition: 'stroke-dashoffset 250ms ease-out',
                    }}
                  />
                  <text
                    x="50%"
                    y="50%"
                    dy=".3em"
                    text-anchor="middle"
                    fill={calmTokens.colors.text}
                    font-size="18"
                    font-weight="bold"
                    font-family={theme().fonts.body}
                  >
                    {progress().percent}%
                  </text>
                </svg>
                <span
                  style={{
                    color: calmTokens.colors.textMuted,
                    'font-size': '13px',
                    'font-family': theme().fonts.body,
                  }}
                >
                  This Week
                </span>
              </div>

              {/* Offer Deadline Countdown */}
              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: '4px',
                  'align-items': isMobile() ? 'center' : 'flex-end',
                  flex: 1,
                }}
              >
                <Show
                  when={settings().offerDeadlineWeeks}
                  fallback={
                    <button
                      onClick={() => setIsModalOpen(true)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: calmTokens.semantic.info,
                        cursor: 'pointer',
                        'font-size': '13px',
                        'font-family': theme().fonts.body,
                        padding: 0,
                        'text-decoration': 'underline',
                      }}
                    >
                      Set a deadline
                    </button>
                  }
                >
                  <span
                    style={{
                      color: calmTokens.colors.text,
                      'font-size': '14px',
                      'font-family': theme().fonts.body,
                      'font-weight': 600,
                    }}
                  >
                    Week {weeksActive()} of {settings().offerDeadlineWeeks}
                  </span>
                  <div
                    style={{
                      width: '100%',
                      'max-width': '200px',
                      height: '4px',
                      background: calmTokens.colors.border,
                      'border-radius': '2px',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.min(
                          100,
                          (weeksActive() / (settings().offerDeadlineWeeks || 1)) * 100
                        )}%`,
                        height: '100%',
                        background: isPaused()
                          ? calmTokens.colors.textMuted
                          : calmTokens.semantic.info,
                        'border-radius': '2px',
                        transition: 'width 250ms ease-out',
                      }}
                    />
                  </div>
                </Show>

                {/* Paused badge */}
                <Show when={isPaused()}>
                  <div
                    style={{
                      display: 'inline-flex',
                      'align-items': 'center',
                      gap: '6px',
                      padding: '4px 12px',
                      'border-radius': '20px',
                      background: calmTokens.colors.surfaceElevated,
                      border: `1px solid ${calmTokens.colors.border}`,
                      'font-size': '12px',
                      'font-weight': 600,
                      color: calmTokens.colors.textMuted,
                      'text-transform': 'uppercase',
                      'letter-spacing': '0.05em',
                    }}
                  >
                    <span
                      style={{
                        width: '8px',
                        height: '8px',
                        'border-radius': '50%',
                        background: calmTokens.colors.textMuted,
                      }}
                    />
                    Paused
                  </div>
                </Show>
              </div>
            </div>

            {/* This Week's Progress Bar */}
            <div
              style={{
                display: 'flex',
                'flex-direction': 'column',
                gap: '8px',
                width: '100%',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  'justify-content': 'space-between',
                  'align-items': 'center',
                  width: '100%',
                }}
              >
                <span
                  style={{
                    color: calmTokens.colors.textMuted,
                    'font-size': '14px',
                    'font-family': theme().fonts.body,
                  }}
                >
                  {progress().current} of {progress().target} applications this week
                </span>
                <button
                  onClick={props.onAddJob}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '4px',
                    background: 'none',
                    border: `1px solid ${calmTokens.colors.border}`,
                    'border-radius': '6px',
                    padding: '4px 10px',
                    cursor: 'pointer',
                    color: calmTokens.colors.text,
                    'font-size': '13px',
                    'font-family': theme().fonts.body,
                  }}
                >
                  <IconPlus size={14} />
                  Add
                </button>
              </div>
              <div
                style={{
                  width: '100%',
                  height: '8px',
                  background: calmTokens.colors.border,
                  'border-radius': '4px',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${progress().percent}%`,
                    height: '100%',
                    background: ringColor(),
                    'border-radius': '4px',
                    transition: 'width 250ms ease-out',
                  }}
                />
              </div>
            </div>

            {/* Action row */}
            <div
              style={{
                display: 'flex',
                'justify-content': 'flex-end',
                gap: '10px',
                width: '100%',
              }}
            >
              <button
                onClick={() => setIsModalOpen(true)}
                style={{
                  padding: '6px 14px',
                  'border-radius': '8px',
                  border: `1px solid ${calmTokens.colors.border}`,
                  background: calmTokens.colors.surfaceElevated,
                  color: calmTokens.colors.textMuted,
                  'font-size': '13px',
                  'font-family': theme().fonts.body,
                  'font-weight': 500,
                  cursor: 'pointer',
                }}
              >
                Edit Goals
              </button>
              <Show
                when={settings().jobSearchState === 'actively-looking'}
                fallback={
                  <button
                    onClick={handleResumeSearch}
                    style={{
                      padding: '6px 14px',
                      'border-radius': '8px',
                      border: 'none',
                      background: calmTokens.semantic.success,
                      color: '#fff',
                      'font-size': '13px',
                      'font-family': theme().fonts.body,
                      'font-weight': 600,
                      cursor: 'pointer',
                    }}
                  >
                    Resume Search
                  </button>
                }
              >
                <button
                  onClick={handlePauseSearch}
                  style={{
                    padding: '6px 14px',
                    'border-radius': '8px',
                    border: 'none',
                    background: calmTokens.semantic.warning,
                    color: '#fff',
                    'font-size': '13px',
                    'font-family': theme().fonts.body,
                    'font-weight': 600,
                    cursor: 'pointer',
                  }}
                >
                  Pause Search
                </button>
              </Show>
            </div>
          </div>
        }
      >
        {/* Inactive State */}
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            'text-align': 'center',
            gap: '16px',
            padding: isMobile() ? '16px' : '24px',
          }}
        >
          <h2
            style={{
              color: calmTokens.colors.text,
              'font-family': theme().fonts.heading,
              'font-size': '20px',
              margin: 0,
              'font-weight': 600,
            }}
          >
            Ready to find your next role?
          </h2>
          <p
            style={{
              color: calmTokens.colors.textMuted,
              'font-family': theme().fonts.body,
              'font-size': '15px',
              margin: 0,
              'max-width': '400px',
            }}
          >
            Set your targets and we will track your progress.
          </p>
          <button
            onClick={handleStartSearch}
            style={{
              background: calmTokens.semantic.success,
              color: '#fff',
              border: 'none',
              padding: '12px 24px',
              'border-radius': '8px',
              'font-size': '16px',
              'font-family': theme().fonts.body,
              'font-weight': 600,
              cursor: 'pointer',
              'margin-top': '8px',
            }}
          >
            Start Job Search
          </button>
          <p
            style={{
              color: calmTokens.colors.textSubtle,
              'font-family': theme().fonts.body,
              'font-size': '12px',
              margin: 0,
              'margin-top': '4px',
            }}
          >
            We recommend 10 tailored applications per week based on industry benchmarks.
          </p>
        </div>
      </Show>
      <GoalEditModal
        isOpen={isModalOpen()}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveGoals}
        initialTarget={pipelineStore.state.settings.weeklyAppTarget}
        initialDeadline={pipelineStore.state.settings.offerDeadlineWeeks}
        accentColor={getCurrentDuotone().primary}
        secondaryColor={getCurrentDuotone().secondary}
        currentTheme={props.currentTheme}
      />
    </FluidCard>
  );
};
