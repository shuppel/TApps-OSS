/**
 * Composition Activity Tab
 *
 * Displays aggregated activity feed for a composition using LedgerService.getAggregatedActivity().
 * Features activity items with icons, timestamps, and navigation to related entries.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  For,
  Show,
  createSignal,
  createResource,
  createMemo,
  Switch,
  Match,
} from 'solid-js';
import {
  ChatCircle,
  CheckCircle,
  ArrowsClockwise,
  UserPlus,
  CaretRight,
  PaperPlaneTilt,
  Clock,
  Plus,
  Tag,
  Trash,
  Pencil,
  ListBullets,
} from 'phosphor-solid';
import { tempoDesign } from '../../../theme/tempo-design';
import { type AggregatedActivity } from '@shared/core';
import { LedgerService } from '../../services/ledger.service';
import { logger } from '@shared/auth';

const log = logger.create('CompositionActivityTab');

// Activity type configuration
const ACTIVITY_TYPE_CONFIG: Record<
  AggregatedActivity['type'],
  { icon: typeof ChatCircle; color: string; label: string }
> = {
  // Composition-level
  composition_comment: { icon: ChatCircle, color: '#5E6AD2', label: 'Composition Comment' },
  composition_created: { icon: Plus, color: '#10B981', label: 'Composition Created' },
  composition_updated: { icon: Pencil, color: '#6B7280', label: 'Composition Updated' },

  // Entry-level
  entry_added: { icon: Tag, color: '#3B82F6', label: 'Entry Added' },
  entry_removed: { icon: Trash, color: '#EF4444', label: 'Entry Removed' },
  entry_comment: { icon: ChatCircle, color: '#3B82F6', label: 'Entry Comment' },
  entry_event: { icon: CheckCircle, color: '#10B981', label: 'Entry Event' },
  stage_moved: { icon: ArrowsClockwise, color: '#F59E0B', label: 'Stage Moved' },

  // Task-level
  task_added: { icon: ListBullets, color: '#8B5CF6', label: 'Task Added' },
  task_completed: { icon: CheckCircle, color: '#10B981', label: 'Task Completed' },
  task_discarded: { icon: Trash, color: '#6B7280', label: 'Task Discarded' },

  // Collaboration
  collaborator_added: { icon: UserPlus, color: '#8B5CF6', label: 'Collaborator Added' },
};

export interface CompositionActivityTabProps {
  projectTag: string;
  onEntryClick: (entryId: string) => void;
}

/**
 * Format relative time (e.g., "2 hours ago", "3 days ago")
 */
function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);
  const diffWeeks = Math.floor(diffDays / 7);
  const diffMonths = Math.floor(diffDays / 30);

  if (diffSeconds < 60) {
    return 'Just now';
  }
  if (diffMinutes < 60) {
    return `${diffMinutes} ${diffMinutes === 1 ? 'minute' : 'minutes'} ago`;
  }
  if (diffHours < 24) {
    return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
  }
  if (diffDays === 1) {
    return 'Yesterday';
  }
  if (diffDays < 7) {
    return `${diffDays} days ago`;
  }
  if (diffWeeks < 4) {
    return `${diffWeeks} ${diffWeeks === 1 ? 'week' : 'weeks'} ago`;
  }
  if (diffMonths < 12) {
    return `${diffMonths} ${diffMonths === 1 ? 'month' : 'months'} ago`;
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * Truncate content for display
 */
function truncateContent(content: string, maxLength: number = 150): string {
  if (content.length <= maxLength) return content;
  return content.slice(0, maxLength).trim() + '...';
}

/**
 * Comment input component for adding project comments
 */
const CommentInput: Component<{
  projectTag: string;
  onCommentAdded: () => void;
}> = (props) => {
  const [content, setContent] = createSignal('');
  const [isSubmitting, setIsSubmitting] = createSignal(false);

  const handleSubmit = async () => {
    const trimmedContent = content().trim();
    if (!trimmedContent || isSubmitting()) return;

    setIsSubmitting(true);
    try {
      await LedgerService.addCompositionComment({
        compositionTag: props.projectTag,
        content: trimmedContent,
      });
      setContent('');
      props.onCommentAdded();
      log.info('Project comment added', { projectTag: props.projectTag });
    } catch (error) {
      log.error('Failed to add project comment', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: globalThis.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        gap: tempoDesign.spacing.sm,
        padding: tempoDesign.spacing.md,
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.cardBorder}`,
        'border-radius': tempoDesign.radius.lg,
        'margin-bottom': tempoDesign.spacing.lg,
      }}
    >
      <textarea
        value={content()}
        onInput={(e) => setContent(e.currentTarget.value)}
        onKeyDown={handleKeyDown}
        placeholder="Add a project update..."
        style={{
          flex: 1,
          padding: tempoDesign.spacing.sm,
          background: tempoDesign.colors.background,
          border: `1px solid ${tempoDesign.colors.input}`,
          'border-radius': tempoDesign.radius.md,
          'font-size': tempoDesign.typography.sizes.sm,
          'font-family': tempoDesign.typography.fontFamily,
          color: tempoDesign.colors.foreground,
          resize: 'vertical',
          'min-height': '60px',
          outline: 'none',
        }}
        onFocus={(e) => {
          e.currentTarget.style.borderColor = tempoDesign.colors.ring;
        }}
        onBlur={(e) => {
          e.currentTarget.style.borderColor = tempoDesign.colors.input;
        }}
      />
      <button
        onClick={handleSubmit}
        disabled={!content().trim() || isSubmitting()}
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          width: '40px',
          height: '40px',
          background: content().trim() ? tempoDesign.colors.primary : tempoDesign.colors.secondary,
          color: content().trim()
            ? tempoDesign.colors.primaryForeground
            : tempoDesign.colors.mutedForeground,
          border: 'none',
          'border-radius': tempoDesign.radius.md,
          cursor: content().trim() && !isSubmitting() ? 'pointer' : 'not-allowed',
          transition: `all ${tempoDesign.transitions.fast}`,
          'align-self': 'flex-end',
          opacity: isSubmitting() ? 0.6 : 1,
        }}
        title="Post update (Cmd+Enter)"
      >
        <PaperPlaneTilt size={18} weight="bold" />
      </button>
    </div>
  );
};

/**
 * Individual activity item component
 */
const ActivityItem: Component<{
  activity: AggregatedActivity;
  onEntryClick: (entryId: string) => void;
}> = (props) => {
  const [isHovered, setIsHovered] = createSignal(false);

  const config = () => ACTIVITY_TYPE_CONFIG[props.activity.type];

  // Entry-related activities are clickable to navigate
  const isClickable = createMemo(() => !!props.activity.entryId);

  const handleClick = () => {
    if (props.activity.entryId) {
      props.onEntryClick(props.activity.entryId);
    }
  };

  const IconComponent = () => {
    const cfg = config();
    return (
      <Switch fallback={<ChatCircle size={18} color={cfg.color} weight="bold" />}>
        <Match when={props.activity.type === 'composition_comment'}>
          <ChatCircle size={18} color={cfg.color} weight="bold" />
        </Match>
        <Match when={props.activity.type === 'entry_comment'}>
          <ChatCircle size={18} color={cfg.color} weight="bold" />
        </Match>
        <Match when={props.activity.type === 'entry_event'}>
          <CheckCircle size={18} color={cfg.color} weight="bold" />
        </Match>
        <Match when={props.activity.type === 'collaborator_added'}>
          <UserPlus size={18} color={cfg.color} weight="bold" />
        </Match>
        <Match when={props.activity.type === 'stage_moved'}>
          <ArrowsClockwise size={18} color={cfg.color} weight="bold" />
        </Match>
      </Switch>
    );
  };

  return (
    <div
      role={isClickable() ? 'button' : 'article'}
      tabIndex={isClickable() ? 0 : undefined}
      onClick={() => {
        if (isClickable()) {
          handleClick();
        }
      }}
      onKeyDown={(e) => {
        if (isClickable() && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          handleClick();
        }
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        display: 'flex',
        gap: tempoDesign.spacing.md,
        padding: tempoDesign.spacing.md,
        background: isHovered() && isClickable() ? tempoDesign.colors.secondary : 'transparent',
        'border-radius': tempoDesign.radius.md,
        cursor: isClickable() ? 'pointer' : 'default',
        transition: `background ${tempoDesign.transitions.fast}`,
        outline: 'none',
      }}
    >
      {/* Icon */}
      <div
        style={{
          width: '36px',
          height: '36px',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          background: `${config().color}20`,
          'border-radius': tempoDesign.radius.md,
          'flex-shrink': 0,
        }}
      >
        <IconComponent />
      </div>

      {/* Content */}
      <div
        style={{
          flex: 1,
          'min-width': 0,
          display: 'flex',
          'flex-direction': 'column',
          gap: '4px',
        }}
      >
        {/* Actor and entry info */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: tempoDesign.spacing.xs,
            'flex-wrap': 'wrap',
          }}
        >
          <Show when={props.activity.actorName || props.activity.actorEmail}>
            <span
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': tempoDesign.typography.weights.medium,
                color: tempoDesign.colors.foreground,
              }}
            >
              {props.activity.actorName || props.activity.actorEmail}
            </span>
          </Show>
          <Show when={props.activity.entryName}>
            <span
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              on
            </span>
            <span
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': tempoDesign.typography.weights.medium,
                color: tempoDesign.colors.primary,
              }}
            >
              {props.activity.entryName}
            </span>
          </Show>
        </div>

        {/* Content summary */}
        <p
          style={{
            margin: 0,
            'font-size': tempoDesign.typography.sizes.sm,
            color: tempoDesign.colors.foreground,
            'line-height': tempoDesign.typography.lineHeights.normal,
            overflow: 'hidden',
            'text-overflow': 'ellipsis',
            display: '-webkit-box',
            '-webkit-line-clamp': '2',
            '-webkit-box-orient': 'vertical',
          }}
        >
          {truncateContent(props.activity.content)}
        </p>

        {/* Timestamp and type */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: tempoDesign.spacing.sm,
          }}
        >
          <span
            style={{
              'font-size': tempoDesign.typography.sizes.xs,
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            {formatRelativeTime(props.activity.createdAt)}
          </span>
          <span
            style={{
              'font-size': tempoDesign.typography.sizes.xs,
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            -
          </span>
          <span
            style={{
              'font-size': tempoDesign.typography.sizes.xs,
              color: config().color,
            }}
          >
            {config().label}
          </span>
        </div>
      </div>

      {/* Navigation arrow for entry-related activities */}
      <Show when={isClickable()}>
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            width: '24px',
            'flex-shrink': 0,
            color: isHovered() ? tempoDesign.colors.foreground : tempoDesign.colors.mutedForeground,
            transition: `color ${tempoDesign.transitions.fast}`,
          }}
        >
          <CaretRight size={16} weight="bold" />
        </div>
      </Show>
    </div>
  );
};

/**
 * Empty state component
 */
const EmptyState: Component = () => {
  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        'align-items': 'center',
        'justify-content': 'center',
        padding: tempoDesign.spacing['3xl'],
        gap: tempoDesign.spacing.md,
      }}
    >
      <Clock size={32} color={tempoDesign.colors.mutedForeground} weight="duotone" />
      <p
        style={{
          margin: 0,
          'font-size': tempoDesign.typography.sizes.sm,
          color: tempoDesign.colors.mutedForeground,
          'text-align': 'center',
        }}
      >
        No activity yet
      </p>
      <p
        style={{
          margin: 0,
          'font-size': tempoDesign.typography.sizes.xs,
          color: tempoDesign.colors.mutedForeground,
          'text-align': 'center',
        }}
      >
        Add a comment above to start the conversation
      </p>
    </div>
  );
};

/**
 * Loading state component
 */
const LoadingState: Component = () => {
  return (
    <div
      style={{
        padding: tempoDesign.spacing.xl,
        'text-align': 'center',
        color: tempoDesign.colors.mutedForeground,
        'font-size': tempoDesign.typography.sizes.sm,
      }}
      aria-busy="true"
      aria-live="polite"
    >
      Loading activity...
    </div>
  );
};

/**
 * Main ProjectActivityTab component
 */
export const CompositionActivityTab: Component<CompositionActivityTabProps> = (props) => {
  const PAGE_SIZE = 50;
  const [displayLimit, setDisplayLimit] = createSignal(PAGE_SIZE);
  const [refreshTrigger, setRefreshTrigger] = createSignal(0);

  // Fetch aggregated activity with refresh capability
  const [activities] = createResource(
    () => ({ projectTag: props.projectTag, trigger: refreshTrigger(), limit: displayLimit() }),
    async ({ projectTag, limit }) => {
      try {
        const result = await LedgerService.getAggregatedActivity(projectTag, limit);
        log.debug('Fetched aggregated activity', { projectTag, count: result.length });
        return result;
      } catch (error) {
        log.error('Failed to fetch aggregated activity', error);
        return [];
      }
    }
  );

  // Sort activities by date (newest first)
  const sortedActivities = createMemo(() => {
    const items = activities() || [];
    return [...items].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  });

  // Check if there might be more activities
  const hasMore = createMemo(() => {
    const items = activities();
    return items && items.length >= displayLimit();
  });

  const handleLoadMore = () => {
    setDisplayLimit((prev) => prev + PAGE_SIZE);
  };

  const handleCommentAdded = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        height: '100%',
      }}
    >
      {/* Comment input at the top */}
      <CommentInput projectTag={props.projectTag} onCommentAdded={handleCommentAdded} />

      {/* Activity list */}
      <div
        style={{
          flex: 1,
          overflow: 'auto',
        }}
      >
        {/* Loading State */}
        <Show when={activities.loading}>
          <LoadingState />
        </Show>

        {/* Empty State */}
        <Show when={!activities.loading && sortedActivities().length === 0}>
          <EmptyState />
        </Show>

        {/* Activity Items */}
        <Show when={!activities.loading && sortedActivities().length > 0}>
          <div
            style={{
              display: 'flex',
              'flex-direction': 'column',
              gap: tempoDesign.spacing.xs,
            }}
          >
            <For each={sortedActivities()}>
              {(activity) => <ActivityItem activity={activity} onEntryClick={props.onEntryClick} />}
            </For>
          </div>

          {/* Load More Button */}
          <Show when={hasMore()}>
            <div
              style={{
                display: 'flex',
                'justify-content': 'center',
                padding: tempoDesign.spacing.lg,
              }}
            >
              <button
                onClick={handleLoadMore}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.lg}`,
                  background: tempoDesign.colors.secondary,
                  color: tempoDesign.colors.foreground,
                  border: 'none',
                  'border-radius': tempoDesign.radius.md,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  'font-family': tempoDesign.typography.fontFamily,
                  cursor: 'pointer',
                  transition: `background ${tempoDesign.transitions.fast}`,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = tempoDesign.colors.secondaryHover;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = tempoDesign.colors.secondary;
                }}
              >
                <Plus size={16} />
                Load more activity
              </button>
            </div>
          </Show>
        </Show>
      </div>
    </div>
  );
};
