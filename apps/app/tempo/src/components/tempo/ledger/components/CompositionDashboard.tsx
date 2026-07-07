/**
 * Composition Dashboard
 *
 * Main dashboard component for composition-type tags (Phase 6a).
 * Provides a tabbed interface for managing compositions with:
 * - Overview: Stats, stage distribution, activity summary
 * - Plan: Unified composition plan view with stages, entries, and tasks
 * - Activity: Timeline of composition events
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal, createMemo, Switch, Match, onMount } from 'solid-js';
import {
  ArrowLeft,
  Pencil,
  Stack,
  ListBullets,
  ChartPieSlice,
  ClockCounterClockwise,
  Clock,
  CheckCircle,
  Target,
  CalendarBlank,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { useMobile } from '../../../tenure/lib/use-mobile';
import { Grid } from '@shared/ui';
import { CompositionPlanView } from './CompositionPlanView';
import { CompositionActivityTab } from './tabs/CompositionActivityTab';
import type {
  LedgerEntry,
  TagMetadata,
  CompositionStage,
  EntryCompositionPosition,
  AggregatedActivity,
} from '@shared/core';
import { TAG_STATUS_CONFIG } from '@shared/core';
import type { QueueTask } from '../../queue/types';
import { formatDuration } from '../../queue/types';
import type { TagUsageStats } from '../../shared';
import { ActivityService } from '../services/activity.service';
import { logger } from '@shared/auth';

const log = logger.create('CompositionDashboard');

// =============================================================================
// TYPES
// =============================================================================

type ProjectTab = 'overview' | 'plan' | 'activity';

export interface CompositionDashboardProps {
  tagName: string;
  metadata: TagMetadata;
  entries: LedgerEntry[];
  tasks: QueueTask[];
  stages: CompositionStage[];
  positions: Map<string, EntryCompositionPosition[]>;
  unpositioned: LedgerEntry[];
  tagStats: TagUsageStats;
  onBack: () => void;
  onEntryClick: (entryId: string) => void;
  onEditTag: () => void;
  onMoveToStage: (entryId: string, stageId: string) => Promise<void>;
  onTasksChange?: () => void; // Called when tasks are modified to refresh data
}

interface TabConfig {
  id: ProjectTab;
  label: string;
  icon: typeof Clock;
}

// =============================================================================
// TAB CONFIGURATION
// =============================================================================

const TAB_CONFIG: TabConfig[] = [
  { id: 'overview', label: 'Overview', icon: ChartPieSlice },
  { id: 'plan', label: 'Plan', icon: ListBullets },
  { id: 'activity', label: 'Activity', icon: ClockCounterClockwise },
];

// =============================================================================
// RECENT ACTIVITY PREVIEW
// =============================================================================

/**
 * Recent activity preview for the Overview tab
 */
const RecentActivityPreview: Component<{
  projectTag: string;
  onEntryClick?: (entryId: string) => void;
}> = (previewProps) => {
  const [activities, setActivities] = createSignal<AggregatedActivity[]>([]);
  const [loading, setLoading] = createSignal(true);

  onMount(async () => {
    try {
      const recent = await ActivityService.getProjectActivities(previewProps.projectTag, 5);
      setActivities(recent);
    } catch (error) {
      log.error('Failed to load recent activities', error);
    } finally {
      setLoading(false);
    }
  });

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleDateString();
  };

  return (
    <Show
      when={!loading()}
      fallback={
        <p
          style={{
            margin: 0,
            'font-size': tempoDesign.typography.sizes.sm,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          Loading...
        </p>
      }
    >
      <Show
        when={activities().length > 0}
        fallback={
          <p
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            No recent activity
          </p>
        }
      >
        <div style={{ display: 'flex', 'flex-direction': 'column', gap: tempoDesign.spacing.sm }}>
          <For each={activities()}>
            {(activity) => (
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  padding: tempoDesign.spacing.xs,
                }}
              >
                <div
                  style={{
                    width: '6px',
                    height: '6px',
                    'border-radius': '50%',
                    background: activity.isMajor
                      ? tempoDesign.colors.frog
                      : tempoDesign.colors.mutedForeground,
                  }}
                />
                <span
                  style={{
                    flex: 1,
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.foreground,
                    overflow: 'hidden',
                    'text-overflow': 'ellipsis',
                    'white-space': 'nowrap',
                  }}
                >
                  {activity.content}
                </span>
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                    'flex-shrink': 0,
                  }}
                >
                  {formatTime(activity.createdAt)}
                </span>
              </div>
            )}
          </For>
        </div>
      </Show>
    </Show>
  );
};

// =============================================================================
// COMPONENT
// =============================================================================

export const CompositionDashboard: Component<CompositionDashboardProps> = (props) => {
  const isMobile = useMobile();
  const [activeTab, setActiveTab] = createSignal<ProjectTab>('overview');

  // Computed stats
  const completedTasks = createMemo(() => props.tasks.filter((t) => t.status === 'completed'));

  const totalTimeTracked = createMemo(() => {
    return completedTasks().reduce((sum, t) => sum + t.duration, 0);
  });

  const stageDistribution = createMemo(() => {
    const distribution: Array<{ stage: CompositionStage; count: number; percent: number }> = [];
    const totalPositioned = props.entries.length - props.unpositioned.length;

    for (const stage of props.stages) {
      const stagePositions = props.positions.get(stage.id) || [];
      const count = stagePositions.length;
      const percent = totalPositioned > 0 ? (count / totalPositioned) * 100 : 0;
      distribution.push({ stage, count, percent });
    }

    return distribution;
  });

  const tagColor = () => props.metadata.color || '#8B5CF6';

  // ==========================================================================
  // RENDER HELPERS
  // ==========================================================================

  const renderHeader = () => (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: tempoDesign.spacing.md,
        padding: tempoDesign.spacing.lg,
        'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
        background: tempoDesign.colors.card,
      }}
    >
      {/* Top row: back, icon, title, edit */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: tempoDesign.spacing.md,
        }}
      >
        <button
          onClick={props.onBack}
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            width: '36px',
            height: '36px',
            background: tempoDesign.colors.secondary,
            border: 'none',
            'border-radius': tempoDesign.radius.md,
            cursor: 'pointer',
            color: tempoDesign.colors.foreground,
          }}
          aria-label="Go back"
        >
          <ArrowLeft size={20} />
        </button>

        <div
          style={{
            width: '40px',
            height: '40px',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            background: `${tagColor()}20`,
            'border-radius': tempoDesign.radius.md,
          }}
        >
          <Stack size={22} color={tagColor()} weight="duotone" />
        </div>

        <div style={{ flex: 1 }}>
          <h1
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes.xl,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.foreground,
            }}
          >
            {props.tagName}
          </h1>
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: tempoDesign.spacing.sm,
              'flex-wrap': 'wrap',
            }}
          >
            <span
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              {props.entries.length} {props.entries.length === 1 ? 'entry' : 'entries'}
              <Show when={props.tasks.length > 0}>
                {' '}
                &middot; {props.tasks.length} {props.tasks.length === 1 ? 'task' : 'tasks'}
              </Show>
            </span>
            <Show when={props.metadata.status}>
              {(status) => {
                const config = TAG_STATUS_CONFIG[status()];
                return (
                  <span
                    style={{
                      padding: `2px ${tempoDesign.spacing.sm}`,
                      background: config.bgColor,
                      color: config.color,
                      'border-radius': tempoDesign.radius.full,
                      'font-size': tempoDesign.typography.sizes.xs,
                      'font-weight': tempoDesign.typography.weights.medium,
                    }}
                  >
                    {config.label}
                  </span>
                );
              }}
            </Show>
          </div>
        </div>

        <Button variant="ghost" onClick={props.onEditTag}>
          <Pencil size={16} />
          <span style={{ display: isMobile() ? 'none' : 'inline' }}>Edit</span>
        </Button>
      </div>

      {/* Description */}
      <Show when={props.metadata.description}>
        <p
          style={{
            margin: 0,
            'font-size': tempoDesign.typography.sizes.sm,
            color: tempoDesign.colors.mutedForeground,
            'line-height': tempoDesign.typography.lineHeights.relaxed,
          }}
        >
          {props.metadata.description}
        </p>
      </Show>
    </div>
  );

  const renderDesktopTabs = () => (
    <div
      data-onboarding-id="tempo-composition-tabs"
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: tempoDesign.spacing.xs,
        padding: `0 ${tempoDesign.spacing.lg}`,
        'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
        background: tempoDesign.colors.card,
      }}
    >
      <For each={TAB_CONFIG}>
        {(tab) => {
          const isActive = () => activeTab() === tab.id;
          const Icon = tab.icon;

          return (
            <button
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: tempoDesign.spacing.sm,
                padding: `${tempoDesign.spacing.md} ${tempoDesign.spacing.lg}`,
                background: 'transparent',
                border: 'none',
                'border-bottom': isActive()
                  ? `2px solid ${tempoDesign.colors.primary}`
                  : '2px solid transparent',
                cursor: 'pointer',
                color: isActive()
                  ? tempoDesign.colors.foreground
                  : tempoDesign.colors.mutedForeground,
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': isActive()
                  ? tempoDesign.typography.weights.semibold
                  : tempoDesign.typography.weights.medium,
                transition: `all ${tempoDesign.transitions.fast}`,
                'margin-bottom': '-1px',
              }}
            >
              <Icon size={16} weight={isActive() ? 'fill' : 'regular'} />
              {tab.label}
            </button>
          );
        }}
      </For>
    </div>
  );

  const renderMobileBottomNav = () => (
    <>
      {/* Fixed bottom nav */}
      <nav
        role="navigation"
        aria-label="Project tabs"
        style={{
          position: 'fixed',
          bottom: '0',
          left: '0',
          right: '0',
          'z-index': '100',
          // Glassomorphic styling
          background: 'rgba(26, 26, 36, 0.85)',
          'backdrop-filter': 'blur(20px) saturate(180%)',
          '-webkit-backdrop-filter': 'blur(20px) saturate(180%)',
          'border-top': `1px solid rgba(255, 255, 255, 0.08)`,
          'box-shadow': '0 -4px 20px rgba(0, 0, 0, 0.15)',
          'padding-bottom': 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: '0',
            left: '0',
            right: '0',
            height: '1px',
            background: `linear-gradient(90deg, transparent 10%, ${tagColor()}30 50%, transparent 90%)`,
          }}
        />

        <div
          style={{
            display: 'flex',
            'align-items': 'stretch',
            'justify-content': 'space-around',
            height: '68px',
            'max-width': '500px',
            margin: '0 auto',
            padding: '0 4px',
          }}
        >
          <For each={TAB_CONFIG}>
            {(tab) => {
              const isActive = () => activeTab() === tab.id;
              const Icon = tab.icon;

              return (
                <button
                  onClick={() => setActiveTab(tab.id)}
                  aria-label={tab.label}
                  aria-current={isActive() ? 'page' : undefined}
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    'align-items': 'center',
                    'justify-content': 'center',
                    gap: '6px',
                    flex: '1',
                    'min-width': '56px',
                    'max-width': '80px',
                    padding: '10px 4px 8px',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    position: 'relative',
                    transition: `all ${tempoDesign.transitions.fast}`,
                    '-webkit-tap-highlight-color': 'transparent',
                  }}
                >
                  <Show when={isActive()}>
                    <div
                      style={{
                        position: 'absolute',
                        top: '8px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: '40px',
                        height: '28px',
                        'border-radius': '14px',
                        background: `radial-gradient(ellipse at center, ${tagColor()}25 0%, ${tagColor()}08 50%, transparent 70%)`,
                        'box-shadow': `0 0 20px ${tagColor()}30`,
                        filter: 'blur(1px)',
                      }}
                    />
                  </Show>

                  <div
                    style={{
                      position: 'relative',
                      'z-index': 1,
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      transition: `transform ${tempoDesign.transitions.fast}`,
                      transform: isActive() ? 'scale(1.1)' : 'scale(1)',
                    }}
                  >
                    <Icon
                      size={24}
                      color={isActive() ? tagColor() : tempoDesign.colors.mutedForeground}
                      weight={isActive() ? 'fill' : 'regular'}
                    />
                  </div>

                  <span
                    style={{
                      position: 'relative',
                      'z-index': 1,
                      'font-size': '10px',
                      'font-weight': isActive() ? '600' : '500',
                      color: isActive() ? tagColor() : tempoDesign.colors.mutedForeground,
                      'letter-spacing': '0.02em',
                    }}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            }}
          </For>
        </div>
      </nav>

      {/* Spacer */}
      <div
        aria-hidden="true"
        style={{
          height: 'calc(68px + env(safe-area-inset-bottom, 0px))',
          'flex-shrink': '0',
        }}
      />
    </>
  );

  // ==========================================================================
  // TAB CONTENT
  // ==========================================================================

  const renderOverviewTab = () => (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: tempoDesign.spacing.xl,
        padding: tempoDesign.spacing.lg,
      }}
    >
      {/* Goal / Definition of Done */}
      <Show when={props.metadata.goal || props.metadata.startDate || props.metadata.endDate}>
        <div
          style={{
            padding: tempoDesign.spacing.lg,
            background: `linear-gradient(135deg, ${tagColor()}15, ${tagColor()}05)`,
            border: `1px solid ${tagColor()}30`,
            'border-radius': tempoDesign.radius.lg,
          }}
        >
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: tempoDesign.spacing.sm,
              'margin-bottom': tempoDesign.spacing.sm,
            }}
          >
            <Target size={18} color={tagColor()} />
            <span
              style={{
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.mutedForeground,
                'text-transform': 'uppercase',
                'letter-spacing': '0.05em',
              }}
            >
              Goal
            </span>
          </div>

          <Show when={props.metadata.goal}>
            <p
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.md,
                color: tempoDesign.colors.foreground,
                'font-weight': tempoDesign.typography.weights.medium,
                'line-height': tempoDesign.typography.lineHeights.relaxed,
              }}
            >
              {props.metadata.goal}
            </p>
          </Show>

          <Show when={props.metadata.startDate || props.metadata.endDate}>
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: tempoDesign.spacing.lg,
                'margin-top': props.metadata.goal ? tempoDesign.spacing.md : '0',
              }}
            >
              <Show when={props.metadata.startDate}>
                {(startDate) => (
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.xs,
                    }}
                  >
                    <CalendarBlank size={14} color={tempoDesign.colors.mutedForeground} />
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.sm,
                        color: tempoDesign.colors.mutedForeground,
                      }}
                    >
                      Start: {new Date(startDate()).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </Show>
              <Show when={props.metadata.endDate}>
                {(endDate) => (
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.xs,
                    }}
                  >
                    <Target size={14} color={tempoDesign.colors.mutedForeground} />
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.sm,
                        color: tempoDesign.colors.mutedForeground,
                      }}
                    >
                      Target: {new Date(endDate()).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </Show>
            </div>
          </Show>
        </div>
      </Show>

      {/* Stats Cards */}
      <Grid data-onboarding-id="tempo-composition-stats" columns={2} columnsMd={4} gap="md">
        {/* Total Entries */}
        <div
          style={{
            padding: tempoDesign.spacing.lg,
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.lg,
          }}
        >
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: tempoDesign.spacing.sm,
              'margin-bottom': tempoDesign.spacing.sm,
            }}
          >
            <Stack size={16} color={tempoDesign.colors.mutedForeground} />
            <span
              style={{
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.mutedForeground,
                'text-transform': 'uppercase',
                'letter-spacing': '0.05em',
              }}
            >
              Entries
            </span>
          </div>
          <p
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes['2xl'],
              'font-weight': tempoDesign.typography.weights.bold,
              color: tempoDesign.colors.foreground,
            }}
          >
            {props.entries.length}
          </p>
        </div>

        {/* Total Tasks */}
        <div
          style={{
            padding: tempoDesign.spacing.lg,
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.lg,
          }}
        >
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: tempoDesign.spacing.sm,
              'margin-bottom': tempoDesign.spacing.sm,
            }}
          >
            <ListBullets size={16} color={tempoDesign.colors.mutedForeground} />
            <span
              style={{
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.mutedForeground,
                'text-transform': 'uppercase',
                'letter-spacing': '0.05em',
              }}
            >
              Tasks
            </span>
          </div>
          <p
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes['2xl'],
              'font-weight': tempoDesign.typography.weights.bold,
              color: tempoDesign.colors.foreground,
            }}
          >
            {props.tasks.length}
          </p>
        </div>

        {/* Completed Tasks */}
        <div
          style={{
            padding: tempoDesign.spacing.lg,
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.lg,
          }}
        >
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: tempoDesign.spacing.sm,
              'margin-bottom': tempoDesign.spacing.sm,
            }}
          >
            <CheckCircle size={16} color={tempoDesign.colors.frog} />
            <span
              style={{
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.mutedForeground,
                'text-transform': 'uppercase',
                'letter-spacing': '0.05em',
              }}
            >
              Completed
            </span>
          </div>
          <p
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes['2xl'],
              'font-weight': tempoDesign.typography.weights.bold,
              color: tempoDesign.colors.frog,
            }}
          >
            {completedTasks().length}
          </p>
        </div>

        {/* Time Tracked */}
        <div
          style={{
            padding: tempoDesign.spacing.lg,
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.lg,
          }}
        >
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: tempoDesign.spacing.sm,
              'margin-bottom': tempoDesign.spacing.sm,
            }}
          >
            <Clock size={16} color={tempoDesign.colors.mutedForeground} />
            <span
              style={{
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.mutedForeground,
                'text-transform': 'uppercase',
                'letter-spacing': '0.05em',
              }}
            >
              Time Tracked
            </span>
          </div>
          <p
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes['2xl'],
              'font-weight': tempoDesign.typography.weights.bold,
              color: tempoDesign.colors.foreground,
            }}
          >
            {formatDuration(totalTimeTracked())}
          </p>
        </div>
      </Grid>

      {/* Stage Distribution */}
      <Show when={props.stages.length > 0}>
        <div
          data-onboarding-id="tempo-composition-stages"
          style={{
            padding: tempoDesign.spacing.lg,
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.lg,
          }}
        >
          <h3
            style={{
              margin: `0 0 ${tempoDesign.spacing.md}`,
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.foreground,
            }}
          >
            Stage Distribution
          </h3>

          {/* Horizontal bar chart */}
          <div
            style={{
              display: 'flex',
              height: '24px',
              'border-radius': tempoDesign.radius.md,
              overflow: 'hidden',
              background: tempoDesign.colors.secondary,
            }}
          >
            <For each={stageDistribution()}>
              {(item) => (
                <Show when={item.percent > 0}>
                  <div
                    style={{
                      width: `${item.percent}%`,
                      height: '100%',
                      background: item.stage.color || '#6B7280',
                      transition: `width ${tempoDesign.transitions.normal}`,
                    }}
                    title={`${item.stage.name}: ${item.count} entries (${Math.round(item.percent)}%)`}
                  />
                </Show>
              )}
            </For>
          </div>

          {/* Legend */}
          <div
            style={{
              display: 'flex',
              'flex-wrap': 'wrap',
              gap: tempoDesign.spacing.md,
              'margin-top': tempoDesign.spacing.md,
            }}
          >
            <For each={stageDistribution()}>
              {(item) => (
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.xs,
                  }}
                >
                  <div
                    style={{
                      width: '12px',
                      height: '12px',
                      'border-radius': '3px',
                      background: item.stage.color || '#6B7280',
                    }}
                  />
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    {item.stage.name} ({item.count})
                  </span>
                </div>
              )}
            </For>

            <Show when={props.unpositioned.length > 0}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.xs,
                }}
              >
                <div
                  style={{
                    width: '12px',
                    height: '12px',
                    'border-radius': '3px',
                    background: tempoDesign.colors.secondary,
                    border: `1px dashed ${tempoDesign.colors.mutedForeground}`,
                  }}
                />
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  Inbox ({props.unpositioned.length})
                </span>
              </div>
            </Show>
          </div>
        </div>
      </Show>

      {/* Recent Activity */}
      <div
        style={{
          padding: tempoDesign.spacing.lg,
          background: tempoDesign.colors.card,
          border: `1px solid ${tempoDesign.colors.cardBorder}`,
          'border-radius': tempoDesign.radius.lg,
        }}
      >
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'space-between',
            'margin-bottom': tempoDesign.spacing.md,
          }}
        >
          <h3
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.foreground,
            }}
          >
            Recent Activity
          </h3>
          <button
            onClick={() => setActiveTab('activity')}
            style={{
              padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
              background: 'transparent',
              border: 'none',
              color: tempoDesign.colors.primary,
              'font-size': tempoDesign.typography.sizes.xs,
              cursor: 'pointer',
            }}
          >
            View all
          </button>
        </div>

        <RecentActivityPreview projectTag={props.tagName} onEntryClick={props.onEntryClick} />
      </div>
    </div>
  );

  const renderPlanTab = () => (
    <div
      data-onboarding-id="tempo-composition-plan"
      style={{
        padding: tempoDesign.spacing.lg,
        flex: 1,
        overflow: 'auto',
      }}
    >
      <CompositionPlanView
        projectTag={props.tagName}
        metadata={props.metadata}
        entries={props.entries}
        tasks={props.tasks}
        stages={props.stages}
        positions={props.positions}
        unpositioned={props.unpositioned}
        onEntryClick={props.onEntryClick}
        onTaskUpdate={props.onTasksChange || (() => {})}
      />
    </div>
  );

  const renderActivityTab = () => (
    <div data-onboarding-id="tempo-composition-activity">
      <CompositionActivityTab projectTag={props.tagName} onEntryClick={props.onEntryClick} />
    </div>
  );

  // ==========================================================================
  // MAIN RENDER
  // ==========================================================================

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        height: '100%',
        background: tempoDesign.colors.background,
      }}
    >
      {/* Header */}
      {renderHeader()}

      {/* Desktop Tabs */}
      <Show when={!isMobile()}>{renderDesktopTabs()}</Show>

      {/* Tab Content */}
      <div
        style={{
          flex: 1,
          overflow: 'auto',
          display: 'flex',
          'flex-direction': 'column',
        }}
      >
        <Switch>
          <Match when={activeTab() === 'overview'}>{renderOverviewTab()}</Match>
          <Match when={activeTab() === 'plan'}>{renderPlanTab()}</Match>
          <Match when={activeTab() === 'activity'}>{renderActivityTab()}</Match>
        </Switch>
      </div>

      {/* Mobile Bottom Nav */}
      <Show when={isMobile()}>{renderMobileBottomNav()}</Show>
    </div>
  );
};

export default CompositionDashboard;
