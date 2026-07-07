/**
 * Composition Overview Tab
 *
 * Dashboard view for composition tags showing:
 * - Composition description and status
 * - Start/end dates with visual timeline
 * - Quick stats (entries, by stage, comments)
 * - Recent activity preview
 * - Collaborators summary
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal, createEffect, createMemo } from 'solid-js';
import {
  CalendarBlank,
  ChatCircle,
  Users,
  ArrowRight,
  CheckCircle,
  Note,
  User,
  Buildings,
  MapPin,
  Cube,
} from 'phosphor-solid';
import { tempoDesign } from '../../../theme/tempo-design';
import { LedgerService } from '../../services/ledger.service';
import {
  type TagMetadata,
  type LedgerEntry,
  type AggregatedActivity,
  type CompositionCollaborator,
  type LedgerEntryType,
  TAG_STATUS_CONFIG,
} from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('CompositionOverviewTab');

export interface CompositionOverviewTabProps {
  metadata: TagMetadata | null;
  entries: LedgerEntry[];
  onEntryClick: (entryId: string) => void;
  onNavigateToActivity: () => void;
}

/** Entry type icon components */
const ENTRY_TYPE_ICONS: Record<LedgerEntryType, typeof User> = {
  person: User,
  organization: Buildings,
  event: CalendarBlank,
  place: MapPin,
  thing: Cube,
};

/** Entry type colors */
const ENTRY_TYPE_COLORS: Record<LedgerEntryType, string> = {
  person: '#3B82F6',
  organization: '#8B5CF6',
  event: '#EC4899',
  place: '#10B981',
  thing: '#F59E0B',
};

/**
 * Format date for display
 */
const formatDate = (dateString: string | undefined): string => {
  if (!dateString) return 'Not set';
  try {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Invalid date';
  }
};

/**
 * Format relative time for activity items
 */
const formatRelativeTime = (dateString: string): string => {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(dateString);
};

/**
 * Calculate timeline progress percentage
 */
const calculateTimelineProgress = (
  startDate: string | undefined,
  endDate: string | undefined
): number => {
  if (!startDate || !endDate) return 0;

  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();
  const now = Date.now();

  if (now <= start) return 0;
  if (now >= end) return 100;

  return Math.round(((now - start) / (end - start)) * 100);
};

/**
 * Get initials from email or name
 */
const getInitials = (email: string, displayName?: string): string => {
  if (displayName) {
    const parts = displayName.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return displayName.slice(0, 2).toUpperCase();
  }
  return email.slice(0, 2).toUpperCase();
};

/**
 * Generate a consistent color from a string (for avatar backgrounds)
 */
const stringToColor = (str: string): string => {
  const colors = [
    '#3B82F6', // blue
    '#8B5CF6', // purple
    '#EC4899', // pink
    '#10B981', // green
    '#F59E0B', // amber
    '#EF4444', // red
    '#06B6D4', // cyan
  ];
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
};

/**
 * Stat Card Component
 */
const StatCard: Component<{
  icon: typeof CheckCircle;
  label: string;
  value: number | string;
  color?: string;
}> = (props) => {
  const IconComponent = () => props.icon;
  const color = () => props.color || tempoDesign.colors.primary;

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: tempoDesign.spacing.md,
        padding: tempoDesign.spacing.lg,
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.cardBorder}`,
        'border-radius': tempoDesign.radius.lg,
        'min-width': '140px',
      }}
    >
      <div
        style={{
          width: '40px',
          height: '40px',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          background: `${color()}20`,
          'border-radius': tempoDesign.radius.md,
          'flex-shrink': 0,
        }}
      >
        {(() => {
          const Icon = IconComponent();
          return <Icon size={20} color={color()} weight="duotone" />;
        })()}
      </div>
      <div style={{ 'min-width': 0 }}>
        <p
          style={{
            margin: 0,
            'font-size': tempoDesign.typography.sizes['2xl'],
            'font-weight': tempoDesign.typography.weights.bold,
            color: tempoDesign.colors.foreground,
            'line-height': '1',
          }}
        >
          {props.value}
        </p>
        <p
          style={{
            margin: `${tempoDesign.spacing.xs} 0 0`,
            'font-size': tempoDesign.typography.sizes.xs,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          {props.label}
        </p>
      </div>
    </div>
  );
};

/**
 * Activity Item Component
 */
const ActivityItem: Component<{
  activity: AggregatedActivity;
  onEntryClick?: (entryId: string) => void;
}> = (props) => {
  const truncatedContent = () => {
    const content = props.activity.content || '';
    return content.length > 80 ? content.slice(0, 80) + '...' : content;
  };

  return (
    <button
      onClick={() => {
        if (props.activity.entryId && props.onEntryClick) {
          props.onEntryClick(props.activity.entryId);
        }
      }}
      disabled={!props.activity.entryId}
      style={{
        display: 'flex',
        'align-items': 'flex-start',
        gap: tempoDesign.spacing.md,
        padding: tempoDesign.spacing.md,
        background: 'transparent',
        border: 'none',
        'border-radius': tempoDesign.radius.md,
        cursor: props.activity.entryId ? 'pointer' : 'default',
        'text-align': 'left',
        width: '100%',
        transition: `background ${tempoDesign.transitions.fast}`,
      }}
      onMouseEnter={(e) => {
        if (props.activity.entryId) {
          e.currentTarget.style.background = tempoDesign.colors.secondary;
        }
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent';
      }}
    >
      <div
        style={{
          width: '32px',
          height: '32px',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          background: `${tempoDesign.colors.primary}20`,
          'border-radius': tempoDesign.radius.sm,
          'flex-shrink': 0,
        }}
      >
        <Show
          when={
            props.activity.type === 'entry_comment' || props.activity.type === 'composition_comment'
          }
        >
          <ChatCircle size={16} color={tempoDesign.colors.primary} />
        </Show>
        <Show when={props.activity.type === 'entry_event'}>
          <CheckCircle size={16} color="#10B981" />
        </Show>
        <Show when={props.activity.type === 'collaborator_added'}>
          <Users size={16} color="#8B5CF6" />
        </Show>
        <Show when={props.activity.type === 'stage_moved'}>
          <ArrowRight size={16} color="#F59E0B" />
        </Show>
      </div>
      <div style={{ flex: 1, 'min-width': 0 }}>
        <Show when={props.activity.entryName}>
          <p
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes.xs,
              'font-weight': tempoDesign.typography.weights.medium,
              color: tempoDesign.colors.primary,
              'margin-bottom': '2px',
            }}
          >
            {props.activity.entryName}
          </p>
        </Show>
        <p
          style={{
            margin: 0,
            'font-size': tempoDesign.typography.sizes.sm,
            color: tempoDesign.colors.foreground,
            'line-height': tempoDesign.typography.lineHeights.normal,
            'white-space': 'nowrap',
            overflow: 'hidden',
            'text-overflow': 'ellipsis',
          }}
        >
          {truncatedContent()}
        </p>
        <p
          style={{
            margin: `${tempoDesign.spacing.xs} 0 0`,
            'font-size': tempoDesign.typography.sizes.xs,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          {formatRelativeTime(props.activity.createdAt)}
        </p>
      </div>
    </button>
  );
};

/**
 * Collaborator Avatar Component
 */
const CollaboratorAvatar: Component<{
  collaborator: CompositionCollaborator;
  size?: number;
}> = (props) => {
  const size = () => props.size || 32;
  const initials = () => getInitials(props.collaborator.email, props.collaborator.displayName);
  const bgColor = () => stringToColor(props.collaborator.email);

  return (
    <div
      title={props.collaborator.displayName || props.collaborator.email}
      style={{
        width: `${size()}px`,
        height: `${size()}px`,
        'border-radius': '50%',
        background: bgColor(),
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'center',
        'font-size': `${size() * 0.4}px`,
        'font-weight': tempoDesign.typography.weights.semibold,
        color: '#FFFFFF',
        'flex-shrink': 0,
        border: `2px solid ${tempoDesign.colors.card}`,
      }}
    >
      {initials()}
    </div>
  );
};

/**
 * Empty State Component
 */
const EmptyState: Component<{ message: string }> = (props) => {
  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        'align-items': 'center',
        'justify-content': 'center',
        padding: tempoDesign.spacing.xl,
        color: tempoDesign.colors.mutedForeground,
      }}
    >
      <Note size={32} weight="duotone" />
      <p
        style={{
          margin: `${tempoDesign.spacing.md} 0 0`,
          'font-size': tempoDesign.typography.sizes.sm,
          'text-align': 'center',
        }}
      >
        {props.message}
      </p>
    </div>
  );
};

/**
 * Loading State Component
 */
const LoadingState: Component = () => {
  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'center',
        padding: tempoDesign.spacing.xl,
        color: tempoDesign.colors.mutedForeground,
        'font-size': tempoDesign.typography.sizes.sm,
      }}
    >
      Loading...
    </div>
  );
};

/**
 * Project Overview Tab Component
 */
export const CompositionOverviewTab: Component<CompositionOverviewTabProps> = (props) => {
  const [recentActivity, setRecentActivity] = createSignal<AggregatedActivity[]>([]);
  const [collaborators, setCollaborators] = createSignal<CompositionCollaborator[]>([]);
  const [commentCount, setCommentCount] = createSignal(0);
  const [isLoading, setIsLoading] = createSignal(true);
  const [error, setError] = createSignal<string | null>(null);

  // Load additional data when metadata changes
  createEffect(() => {
    const meta = props.metadata;
    if (!meta?.name) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    const loadData = async () => {
      try {
        const [activity, collabs, projectComments] = await Promise.all([
          LedgerService.getAggregatedActivity(meta.name, 5),
          LedgerService.getCompositionCollaborators(meta.name),
          LedgerService.getCompositionComments(meta.name),
        ]);

        setRecentActivity(activity);
        setCollaborators(collabs.filter((c) => c.status === 'accepted'));
        setCommentCount(projectComments.length);
      } catch (err) {
        log.error('Failed to load project overview data', err);
        setError('Failed to load project data');
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  });

  // Compute stage counts from entries
  const stageCounts = createMemo(() => {
    const meta = props.metadata;
    if (!meta?.stages) return new Map<string, number>();

    const counts = new Map<string, number>();
    meta.stages.forEach((stage) => counts.set(stage.id, 0));

    // This would need position data - for now return empty
    // In production, this should get positions from props or fetch them
    return counts;
  });

  // Compute entry type breakdown
  const entryTypeBreakdown = createMemo(() => {
    const breakdown = new Map<LedgerEntryType, number>();
    for (const entry of props.entries) {
      const count = breakdown.get(entry.type) || 0;
      breakdown.set(entry.type, count + 1);
    }
    return breakdown;
  });

  // Timeline progress
  const timelineProgress = createMemo(() => {
    const meta = props.metadata;
    return calculateTimelineProgress(meta?.startDate, meta?.endDate);
  });

  // Status config for badge
  const statusConfig = createMemo(() => {
    const status = props.metadata?.status;
    return status ? TAG_STATUS_CONFIG[status] : null;
  });

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: tempoDesign.spacing.xl,
        padding: tempoDesign.spacing.lg,
      }}
    >
      {/* Error State */}
      <Show when={error()}>
        <div
          style={{
            padding: tempoDesign.spacing.lg,
            background: 'rgba(220, 38, 38, 0.1)',
            border: '1px solid rgba(220, 38, 38, 0.3)',
            'border-radius': tempoDesign.radius.md,
            color: '#DC2626',
            'font-size': tempoDesign.typography.sizes.sm,
          }}
        >
          {error()}
        </div>
      </Show>

      {/* Description & Status Section */}
      <Show when={props.metadata?.description || props.metadata?.status}>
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
              'align-items': 'flex-start',
              'justify-content': 'space-between',
              gap: tempoDesign.spacing.md,
            }}
          >
            <Show when={props.metadata?.description}>
              <p
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.base,
                  color: tempoDesign.colors.foreground,
                  'line-height': tempoDesign.typography.lineHeights.relaxed,
                  flex: 1,
                }}
              >
                {props.metadata?.description}
              </p>
            </Show>
            <Show when={statusConfig()}>
              {(config) => (
                <span
                  style={{
                    padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
                    background: config().bgColor,
                    color: config().color,
                    'border-radius': tempoDesign.radius.full,
                    'font-size': tempoDesign.typography.sizes.xs,
                    'font-weight': tempoDesign.typography.weights.medium,
                    'white-space': 'nowrap',
                    'flex-shrink': 0,
                  }}
                >
                  {config().label}
                </span>
              )}
            </Show>
          </div>
        </div>
      </Show>

      {/* Timeline Section */}
      <Show when={props.metadata?.startDate || props.metadata?.endDate}>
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
              'margin-bottom': tempoDesign.spacing.md,
            }}
          >
            <CalendarBlank size={16} color={tempoDesign.colors.mutedForeground} />
            <span
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': tempoDesign.typography.weights.medium,
                color: tempoDesign.colors.foreground,
              }}
            >
              Timeline
            </span>
          </div>

          {/* Date Range */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              'margin-bottom': tempoDesign.spacing.md,
            }}
          >
            <div>
              <p
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                Start
              </p>
              <p
                style={{
                  margin: `${tempoDesign.spacing.xs} 0 0`,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                }}
              >
                {formatDate(props.metadata?.startDate)}
              </p>
            </div>
            <div style={{ 'text-align': 'right' }}>
              <p
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                End
              </p>
              <p
                style={{
                  margin: `${tempoDesign.spacing.xs} 0 0`,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                }}
              >
                {formatDate(props.metadata?.endDate)}
              </p>
            </div>
          </div>

          {/* Progress Bar */}
          <div
            style={{
              position: 'relative',
              height: '8px',
              background: tempoDesign.colors.secondary,
              'border-radius': tempoDesign.radius.full,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                height: '100%',
                width: `${timelineProgress()}%`,
                background: tempoDesign.colors.primary,
                'border-radius': tempoDesign.radius.full,
                transition: `width ${tempoDesign.transitions.normal}`,
              }}
            />
          </div>
          <p
            style={{
              margin: `${tempoDesign.spacing.sm} 0 0`,
              'font-size': tempoDesign.typography.sizes.xs,
              color: tempoDesign.colors.mutedForeground,
              'text-align': 'center',
            }}
          >
            {timelineProgress()}% complete
          </p>
        </div>
      </Show>

      {/* Quick Stats */}
      <div>
        <h3
          style={{
            margin: `0 0 ${tempoDesign.spacing.md}`,
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.semibold,
            color: tempoDesign.colors.foreground,
          }}
        >
          Quick Stats
        </h3>
        <div
          style={{
            display: 'flex',
            gap: tempoDesign.spacing.md,
            'flex-wrap': 'wrap',
          }}
        >
          <StatCard
            icon={Cube}
            label="Total Entries"
            value={props.entries.length}
            color={tempoDesign.colors.primary}
          />
          <StatCard icon={ChatCircle} label="Comments" value={commentCount()} color="#3B82F6" />
          <StatCard
            icon={Users}
            label="Collaborators"
            value={collaborators().length || 1}
            color="#8B5CF6"
          />
        </div>
      </div>

      {/* Entry Type Breakdown */}
      <Show when={props.entries.length > 0}>
        <div>
          <h3
            style={{
              margin: `0 0 ${tempoDesign.spacing.md}`,
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.foreground,
            }}
          >
            By Entry Type
          </h3>
          <div
            style={{
              display: 'flex',
              gap: tempoDesign.spacing.sm,
              'flex-wrap': 'wrap',
            }}
          >
            <For each={Array.from(entryTypeBreakdown().entries())}>
              {([type, count]) => {
                const Icon = ENTRY_TYPE_ICONS[type];
                const color = ENTRY_TYPE_COLORS[type];
                return (
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.sm,
                      padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`,
                      background: `${color}15`,
                      border: `1px solid ${color}30`,
                      'border-radius': tempoDesign.radius.md,
                    }}
                  >
                    <Icon size={14} color={color} weight="duotone" />
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        'font-weight': tempoDesign.typography.weights.medium,
                        color: color,
                      }}
                    >
                      {count} {type}
                      {count !== 1 ? 's' : ''}
                    </span>
                  </div>
                );
              }}
            </For>
          </div>
        </div>
      </Show>

      {/* Recent Activity */}
      <div>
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
            onClick={() => props.onNavigateToActivity()}
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: tempoDesign.spacing.xs,
              padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
              background: 'transparent',
              border: 'none',
              'border-radius': tempoDesign.radius.sm,
              cursor: 'pointer',
              'font-size': tempoDesign.typography.sizes.xs,
              color: tempoDesign.colors.primary,
              transition: `background ${tempoDesign.transitions.fast}`,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = tempoDesign.colors.secondary;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
            }}
          >
            View all
            <ArrowRight size={12} />
          </button>
        </div>

        <div
          style={{
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.lg,
            overflow: 'hidden',
          }}
        >
          <Show when={isLoading()}>
            <LoadingState />
          </Show>
          <Show when={!isLoading() && recentActivity().length === 0}>
            <EmptyState message="No recent activity" />
          </Show>
          <Show when={!isLoading() && recentActivity().length > 0}>
            <div
              style={{
                display: 'flex',
                'flex-direction': 'column',
              }}
            >
              <For each={recentActivity()}>
                {(activity, index) => (
                  <>
                    <ActivityItem activity={activity} onEntryClick={props.onEntryClick} />
                    <Show when={index() < recentActivity().length - 1}>
                      <div
                        style={{
                          height: '1px',
                          background: tempoDesign.colors.cardBorder,
                          'margin-left': tempoDesign.spacing.lg,
                          'margin-right': tempoDesign.spacing.md,
                        }}
                      />
                    </Show>
                  </>
                )}
              </For>
            </div>
          </Show>
        </div>
      </div>

      {/* Collaborators */}
      <Show when={collaborators().length > 0}>
        <div>
          <h3
            style={{
              margin: `0 0 ${tempoDesign.spacing.md}`,
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.foreground,
            }}
          >
            Collaborators
          </h3>
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: tempoDesign.spacing.xs,
            }}
          >
            {/* Show first 5 avatars */}
            <For each={collaborators().slice(0, 5)}>
              {(collaborator) => <CollaboratorAvatar collaborator={collaborator} size={36} />}
            </For>

            {/* Overflow count */}
            <Show when={collaborators().length > 5}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  'border-radius': '50%',
                  background: tempoDesign.colors.secondary,
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  'font-size': tempoDesign.typography.sizes.xs,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.mutedForeground,
                  border: `2px solid ${tempoDesign.colors.card}`,
                }}
              >
                +{collaborators().length - 5}
              </div>
            </Show>
          </div>
        </div>
      </Show>

      {/* Stage Breakdown (if project has stages) */}
      <Show when={props.metadata?.stages && props.metadata.stages.length > 0}>
        <div>
          <h3
            style={{
              margin: `0 0 ${tempoDesign.spacing.md}`,
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.foreground,
            }}
          >
            Stages
          </h3>
          <div
            style={{
              display: 'flex',
              gap: tempoDesign.spacing.sm,
              'flex-wrap': 'wrap',
            }}
          >
            <For each={props.metadata?.stages || []}>
              {(stage) => {
                const count = stageCounts().get(stage.id) || 0;
                const stageColor = stage.color || '#6B7280';
                return (
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.sm,
                      padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`,
                      background: tempoDesign.colors.card,
                      border: `1px solid ${tempoDesign.colors.cardBorder}`,
                      'border-left': `3px solid ${stageColor}`,
                      'border-radius': tempoDesign.radius.md,
                    }}
                  >
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.sm,
                        'font-weight': tempoDesign.typography.weights.medium,
                        color: tempoDesign.colors.foreground,
                      }}
                    >
                      {stage.name}
                    </span>
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.mutedForeground,
                        background: tempoDesign.colors.secondary,
                        padding: `2px ${tempoDesign.spacing.sm}`,
                        'border-radius': tempoDesign.radius.full,
                      }}
                    >
                      {count}
                    </span>
                  </div>
                );
              }}
            </For>
          </div>
        </div>
      </Show>
    </div>
  );
};
