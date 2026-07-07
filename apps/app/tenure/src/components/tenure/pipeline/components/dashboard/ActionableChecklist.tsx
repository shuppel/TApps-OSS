/**
 * ActionableChecklist - "Get shit done" engine on the Prospect Dashboard.
 * Auto-generates actionable tasks from the user's pipeline state.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createMemo, For, Show } from 'solid-js';
import { pipelineStore } from '../../store';
import { ApplicationStatus, daysSince } from '@/schemas/tenure';
import { FluidCard, IconCheckCircle } from '../../ui';
import { useMobile } from '../../../lib/use-mobile';
import { calmTokens } from '@/theme/calm-tokens';
import { liquidTenure } from '../../theme/liquid-tenure';

interface TaskItem {
  id: string;
  label: string;
  description: string;
  urgency: 'due-today' | 'this-week' | 'soon';
  actionLabel: string;
  action: () => void;
  count: number;
}

interface ActionableChecklistProps {
  currentTheme: () => Partial<typeof liquidTenure> & typeof liquidTenure;
  onNavigateToPipeline: (filter?: ApplicationStatus) => void;
  onNavigateToPrepare: () => void;
  onAddJob: () => void;
}

export const ActionableChecklist: Component<ActionableChecklistProps> = (props) => {
  const isMobile = useMobile();
  const applications = () => pipelineStore.state.applications;

  const tasks = createMemo(() => {
    const apps = applications();
    const result: TaskItem[] = [];

    // 1. Follow-ups stale
    const followUpsDue = pipelineStore.getFollowUpsDue();
    if (followUpsDue.length > 0) {
      result.push({
        id: 'follow-ups-stale',
        label: 'Follow-ups overdue',
        description: `${followUpsDue.length} application${followUpsDue.length !== 1 ? 's' : ''} need${followUpsDue.length === 1 ? 's' : ''} a follow-up`,
        urgency: 'due-today',
        actionLabel: 'View Pipeline',
        action: () => props.onNavigateToPipeline('applied'),
        count: followUpsDue.length,
      });
    }

    // 2. Saved but not applied
    const saved = apps.filter((app) => app.status === 'saved');
    if (saved.length > 0) {
      result.push({
        id: 'saved-not-applied',
        label: 'Apply to saved jobs',
        description: `${saved.length} job${saved.length !== 1 ? 's' : ''} saved but not yet applied`,
        urgency: 'this-week',
        actionLabel: 'View Saved',
        action: () => props.onNavigateToPipeline('saved'),
        count: saved.length,
      });
    }

    // 3. Interview prep needed
    const interviewing = apps.filter((app) => app.status === 'interviewing');
    const staleInterviewing = interviewing.filter((app) => daysSince(app.lastActivityAt) >= 7);
    if (staleInterviewing.length > 0) {
      result.push({
        id: 'interview-prep',
        label: 'Prepare for upcoming interviews',
        description: `${staleInterviewing.length} interview${staleInterviewing.length !== 1 ? 's' : ''} without recent activity`,
        urgency: 'this-week',
        actionLabel: 'Prepare',
        action: () => props.onNavigateToPrepare(),
        count: staleInterviewing.length,
      });
    }

    // 4. Offer review pending
    const offered = apps.filter((app) => app.status === 'offered');
    if (offered.length > 0) {
      const maxDaysSince = Math.max(...offered.map((app) => daysSince(app.lastActivityAt)));
      const offerUrgency: TaskItem['urgency'] = maxDaysSince > 7 ? 'soon' : 'this-week';

      result.push({
        id: 'offer-review',
        label: 'Review offers',
        description: `${offered.length} offer${offered.length !== 1 ? 's' : ''} awaiting decision`,
        urgency: offerUrgency,
        actionLabel: 'Review',
        action: () => props.onNavigateToPipeline('offered'),
        count: offered.length,
      });
    }

    // 5. Weekly target behind
    const weeklyProgress = pipelineStore.getWeeklyProgress();
    const isActivelyLooking = pipelineStore.state.settings.jobSearchState === 'actively-looking';
    if (weeklyProgress.current < weeklyProgress.target && isActivelyLooking) {
      const remaining = weeklyProgress.target - weeklyProgress.current;
      result.push({
        id: 'weekly-target',
        label: 'Hit weekly application goal',
        description: `${remaining} more to reach your target of ${weeklyProgress.target}`,
        urgency: 'this-week',
        actionLabel: 'Add Job',
        action: () => props.onAddJob(),
        count: remaining,
      });
    }

    // Sort by urgency: due-today first, then this-week, then soon
    const urgencyOrder: Record<TaskItem['urgency'], number> = {
      'due-today': 0,
      'this-week': 1,
      soon: 2,
    };
    return result.sort((a, b) => urgencyOrder[a.urgency] - urgencyOrder[b.urgency]);
  });

  const urgencyConfig: Record<
    TaskItem['urgency'],
    {
      dotColor: string;
      label: string;
      pillBorder: string;
      pillText: string;
    }
  > = {
    'due-today': {
      dotColor: calmTokens.semantic.error,
      label: 'Due Today',
      pillBorder: calmTokens.semantic.errorBorder,
      pillText: calmTokens.semantic.error,
    },
    'this-week': {
      dotColor: calmTokens.semantic.warning,
      label: 'This Week',
      pillBorder: calmTokens.semantic.warningBorder,
      pillText: calmTokens.semantic.warning,
    },
    soon: {
      dotColor: calmTokens.semantic.info,
      label: 'Soon',
      pillBorder: calmTokens.semantic.infoBorder,
      pillText: calmTokens.semantic.info,
    },
  };

  return (
    <FluidCard variant="elevated" style={{ padding: isMobile() ? '16px' : '20px' }}>
      <div
        style={{
          'margin-bottom': '16px',
          display: 'flex',
          'align-items': 'center',
          gap: '8px',
        }}
      >
        <h3
          style={{
            margin: 0,
            'font-size': '18px',
            'font-weight': 600,
            color: calmTokens.colors.text,
            'font-family': "'Space Grotesk', system-ui, sans-serif",
          }}
        >
          Your Action Items
        </h3>
        <Show when={tasks().length > 0}>
          <span
            style={{
              display: 'inline-flex',
              'align-items': 'center',
              'justify-content': 'center',
              'min-width': '20px',
              height: '20px',
              padding: '0 6px',
              'border-radius': '10px',
              'background-color': calmTokens.colors.primary,
              color: '#fff',
              'font-size': '12px',
              'font-weight': 600,
              'font-family': "'Space Grotesk', system-ui, sans-serif",
            }}
          >
            {tasks().length}
          </span>
        </Show>
      </div>

      <Show
        when={tasks().length > 0}
        fallback={
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '12px',
              padding: '12px 0',
              color: calmTokens.colors.textMuted,
              'font-size': '15px',
              'font-family': "'Space Grotesk', system-ui, sans-serif",
            }}
          >
            <IconCheckCircle size={20} color={calmTokens.semantic.success} />
            <span>You are all caught up. Great momentum.</span>
          </div>
        }
      >
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            gap: '12px',
          }}
        >
          <For each={tasks()}>
            {(task) => {
              const config = urgencyConfig[task.urgency];
              const isPrimary = task.urgency === 'due-today';

              return (
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': isMobile() ? 'column' : 'row',
                    'align-items': isMobile() ? 'flex-start' : 'center',
                    gap: isMobile() ? '12px' : '16px',
                    padding: isMobile() ? '12px' : '14px 16px',
                    'border-radius': '8px',
                    background: calmTokens.colors.surfaceElevated,
                    border: `1px solid ${calmTokens.colors.borderSubtle}`,
                  }}
                >
                  {/* Left: urgency indicator */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                      'flex-shrink': 0,
                      width: isMobile() ? '100%' : 'auto',
                    }}
                  >
                    <div
                      style={{
                        width: '8px',
                        height: '8px',
                        'border-radius': '50%',
                        'background-color': config.dotColor,
                        'flex-shrink': 0,
                      }}
                    />
                    <span
                      style={{
                        'font-size': '12px',
                        'font-weight': 600,
                        'text-transform': 'uppercase',
                        'letter-spacing': '0.02em',
                        color: config.pillText,
                        padding: '2px 8px',
                        'border-radius': '6px',
                        border: `1px solid ${config.pillBorder}`,
                        'font-family': "'Space Grotesk', system-ui, sans-serif",
                      }}
                    >
                      {config.label}
                    </span>
                  </div>

                  {/* Middle: task label + description */}
                  <div
                    style={{
                      flex: 1,
                      display: 'flex',
                      'flex-direction': 'column',
                      gap: '2px',
                      'min-width': 0,
                    }}
                  >
                    <span
                      style={{
                        'font-size': '15px',
                        'font-weight': 600,
                        color: calmTokens.colors.text,
                        'font-family': "'Space Grotesk', system-ui, sans-serif",
                      }}
                    >
                      {task.label}
                    </span>
                    <span
                      style={{
                        'font-size': '13px',
                        color: calmTokens.colors.textMuted,
                        'font-family': "'Space Grotesk', system-ui, sans-serif",
                      }}
                    >
                      {task.description}
                    </span>
                  </div>

                  {/* Right: action button */}
                  <button
                    onClick={task.action}
                    style={{
                      'flex-shrink': 0,
                      padding: '6px 14px',
                      'border-radius': '8px',
                      'font-size': '14px',
                      'font-weight': 500,
                      cursor: 'pointer',
                      border: isPrimary ? 'none' : `1px solid ${calmTokens.colors.border}`,
                      background: isPrimary ? calmTokens.colors.primary : calmTokens.colors.surface,
                      color: isPrimary ? '#fff' : calmTokens.colors.text,
                      'font-family': "'Space Grotesk', system-ui, sans-serif",
                      width: isMobile() ? '100%' : 'auto',
                      'text-align': 'center',
                    }}
                  >
                    {task.actionLabel}
                  </button>
                </div>
              );
            }}
          </For>
        </div>
      </Show>
    </FluidCard>
  );
};

export default ActionableChecklist;
