/**
 * Task Timeline
 *
 * Vertical timeline view of QueueTasks for a project.
 * Shows tasks organized by status with visual timeline connector.
 *
 * Rules:
 * - Tasks can only be completed if linked to a session (scheduledSessionId)
 * - Backlog tasks show "Add to Session" action
 * - Completed tasks show which session they were completed in
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createMemo, createSignal, onCleanup } from 'solid-js';
import { Portal } from 'solid-js/web';
import { useNavigate } from '@tanstack/solid-router';
import {
  CheckCircle,
  Circle,
  Clock,
  CalendarPlus,
  Play,
  CalendarCheck,
  Tray,
  DotsThree,
  PencilSimple,
  Trash,
  Calendar,
  CalendarBlank,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { RichText } from '../../shared';
import { TagChip } from '../../shared/components/TagChip';
import type { QueueTask } from '../../queue/types';
import { formatDuration } from '../../queue/types';
import type { TaskPriority } from '../../lib/types';

// =============================================================================
// TYPES
// =============================================================================

export interface TaskTimelineProps {
  tasks: QueueTask[];
  /** Called when user wants to complete a task (only for session-linked tasks) */
  onTaskComplete: (taskId: string) => void;
  /** Called when user wants to add a task to a session */
  onAddToSession: (taskId: string) => void;
  /** Called when user wants to edit a task */
  onTaskEdit?: (task: QueueTask) => void;
  /** Called when user wants to discard a task */
  onTaskDiscard?: (taskId: string) => void;
  /** Called when user wants to schedule a task */
  onTaskSchedule?: (taskId: string, date: string) => void;
  /** Called when user wants to toggle frog status */
  onTaskToggleFrog?: (taskId: string) => void;
  /** Called when user wants to change priority */
  onTaskPriorityChange?: (taskId: string, priority: TaskPriority) => void;
  /** Show completed tasks */
  showCompleted?: boolean;
}

interface TaskGroup {
  key: 'backlog' | 'scheduled' | 'completed';
  label: string;
  tasks: QueueTask[];
}

// =============================================================================
// HELPERS
// =============================================================================

function groupTasksByStatus(tasks: QueueTask[]): TaskGroup[] {
  const groups: TaskGroup[] = [];

  const backlog = tasks.filter((t) => t.status === 'backlog');
  const scheduled = tasks.filter((t) => t.status === 'scheduled');
  const completed = tasks.filter((t) => t.status === 'completed');

  if (backlog.length > 0) {
    groups.push({ key: 'backlog', label: 'Backlog', tasks: backlog });
  }
  if (scheduled.length > 0) {
    groups.push({ key: 'scheduled', label: 'Scheduled', tasks: scheduled });
  }
  if (completed.length > 0) {
    groups.push({ key: 'completed', label: 'Completed', tasks: completed });
  }

  return groups;
}

function formatSessionDate(sessionId: string | undefined): string {
  if (!sessionId) return '';
  // Session IDs are like "session-2026-01-26" - extract the date
  const match = sessionId.match(/session-(\d{4}-\d{2}-\d{2})/);
  if (match) {
    const date = new Date(match[1] + 'T00:00:00');
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  return sessionId;
}

// =============================================================================
// TASK ITEM COMPONENT
// =============================================================================

const TimelineTaskItem: Component<{
  task: QueueTask;
  onComplete: (taskId: string) => void;
  onAddToSession: (taskId: string) => void;
  onEdit?: (task: QueueTask) => void;
  onDiscard?: (taskId: string) => void;
  onSchedule?: (taskId: string, date: string) => void;
  onToggleFrog?: (taskId: string) => void;
  isLast: boolean;
}> = (props) => {
  const navigate = useNavigate();
  const [showActions, setShowActions] = createSignal(false);
  const [isHovered, setIsHovered] = createSignal(false);
  const [dropdownPos, setDropdownPos] = createSignal({ x: 0, y: 0 });
  let actionsButtonRef: HTMLButtonElement | undefined;

  const isCompleted = () => props.task.status === 'completed';
  const isScheduled = () => props.task.status === 'scheduled';
  const isBacklog = () => props.task.status === 'backlog';
  const hasSession = () => !!props.task.scheduledSessionId;

  // Can only complete if linked to a session
  const canComplete = () => hasSession() && !isCompleted();

  // Has any action handlers available
  const hasActionHandlers = () =>
    props.onEdit || props.onDiscard || props.onSchedule || props.onToggleFrog;

  // Close dropdown on outside click
  const handleClickOutside = (e: MouseEvent) => {
    if (showActions() && actionsButtonRef && !actionsButtonRef.contains(e.target as Node)) {
      setShowActions(false);
    }
  };

  document.addEventListener('click', handleClickOutside);
  onCleanup(() => document.removeEventListener('click', handleClickOutside));

  const openActionsMenu = (e: MouseEvent) => {
    e.stopPropagation();
    if (actionsButtonRef) {
      const rect = actionsButtonRef.getBoundingClientRect();
      const menuWidth = 170;
      const menuHeight = 220;
      const offset = 4;
      const edgePadding = 10;

      let x = rect.right - menuWidth;
      let y = rect.bottom + offset;

      // Keep on screen
      if (x < edgePadding) x = edgePadding;
      if (y + menuHeight > window.innerHeight - edgePadding) {
        y = rect.top - menuHeight - offset;
      }
      if (y < edgePadding) y = edgePadding;

      setDropdownPos({ x, y });
    }
    setShowActions(true);
  };

  const handleScheduleToday = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    props.onSchedule?.(props.task.id, `${year}-${month}-${day}`);
    setShowActions(false);
  };

  const handleScheduleTomorrow = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const year = tomorrow.getFullYear();
    const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
    const day = String(tomorrow.getDate()).padStart(2, '0');
    props.onSchedule?.(props.task.id, `${year}-${month}-${day}`);
    setShowActions(false);
  };

  const handleClick = (e: MouseEvent) => {
    e.stopPropagation();
    if (canComplete()) {
      props.onComplete(props.task.id);
    }
  };

  const handleAddToSession = (e: MouseEvent) => {
    e.stopPropagation();
    props.onAddToSession(props.task.id);
  };

  const handleMentionClick = (entryId: string) => {
    navigate({ to: `/tempo/ledger/${entryId}` });
  };

  const handleTagClick = (tagName: string) => {
    navigate({ to: `/tempo/ledger/tag/${encodeURIComponent(tagName)}` });
  };

  // Status-based color for indicator bar and accents
  const getStatusColor = () => {
    if (isCompleted()) return tempoDesign.colors.frog;
    if (props.task.isFrog) return tempoDesign.colors.frog;
    if (isScheduled()) return '#3B82F6';
    return tempoDesign.colors.primary;
  };

  const getNodeIcon = () => {
    if (isCompleted()) {
      return <CheckCircle size={14} color={getStatusColor()} weight="fill" />;
    }
    if (isScheduled()) {
      return <Play size={12} color={getStatusColor()} weight="fill" />;
    }
    return <Circle size={12} color={getStatusColor()} weight="fill" />;
  };

  return (
    <div
      style={{
        display: 'flex',
        gap: tempoDesign.spacing.md,
        position: 'relative',
      }}
    >
      {/* Timeline connector */}
      <div
        style={{
          display: 'flex',
          'flex-direction': 'column',
          'align-items': 'center',
          width: '24px',
          'flex-shrink': 0,
        }}
      >
        {/* Node */}
        <div
          style={{
            width: '24px',
            height: '24px',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            background: `${getStatusColor()}20`,
            'border-radius': '50%',
          }}
        >
          {getNodeIcon()}
        </div>

        {/* Connector line */}
        <Show when={!props.isLast}>
          <div
            style={{
              flex: 1,
              width: '2px',
              background: tempoDesign.colors.cardBorder,
              'margin-top': tempoDesign.spacing.xs,
              'margin-bottom': tempoDesign.spacing.xs,
            }}
          />
        </Show>
      </div>

      {/* Task card */}
      <div
        style={{
          flex: 1,
          'padding-bottom': props.isLast ? '0' : tempoDesign.spacing.md,
          'min-width': 0,
        }}
      >
        <div
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          style={{
            display: 'flex',
            'align-items': 'stretch',
            background: tempoDesign.colors.card,
            border: `1px solid ${isHovered() && !isCompleted() ? getStatusColor() : tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.lg,
            overflow: 'hidden',
            opacity: isCompleted() ? 0.7 : 1,
            transition: `all ${tempoDesign.transitions.fast}`,
            cursor: 'default',
            transform: isHovered() && !isCompleted() ? 'translateY(-1px)' : 'none',
            'box-shadow': isHovered() && !isCompleted() ? tempoDesign.shadows.md : 'none',
          }}
        >
          {/* Colored indicator bar */}
          <div
            style={{
              width: '4px',
              'flex-shrink': 0,
              background: getStatusColor(),
            }}
          />

          {/* Card content */}
          <div
            style={{
              flex: 1,
              display: 'flex',
              'flex-direction': 'column',
              gap: tempoDesign.spacing.sm,
              padding: tempoDesign.spacing.md,
            }}
          >
            {/* Main content: Two-column layout */}
            <div
              style={{
                display: 'flex',
                'align-items': 'flex-start',
                gap: tempoDesign.spacing.lg,
              }}
            >
              {/* Left column: Title */}
              <div
                style={{
                  flex: 1,
                  'min-width': 0,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                  'text-decoration': isCompleted() ? 'line-through' : 'none',
                  'line-height': tempoDesign.typography.lineHeights.relaxed,
                }}
              >
                <RichText
                  content={props.task.title}
                  onMentionClick={handleMentionClick}
                  onTagClick={handleTagClick}
                  showIcons={true}
                />
              </div>

              {/* Right column: Actions menu + Badges and metadata */}
              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  'align-items': 'flex-end',
                  gap: '6px',
                  'flex-shrink': 0,
                }}
              >
                {/* Actions menu button (top right) */}
                <Show when={hasActionHandlers() && !isCompleted()}>
                  <button
                    ref={actionsButtonRef}
                    type="button"
                    onClick={openActionsMenu}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      width: '26px',
                      height: '26px',
                      'border-radius': tempoDesign.radius.sm,
                      border: 'none',
                      background: showActions() ? tempoDesign.colors.secondary : 'transparent',
                      color: tempoDesign.colors.mutedForeground,
                      cursor: 'pointer',
                      opacity: isHovered() || showActions() ? 1 : 0,
                      transition: `all ${tempoDesign.transitions.fast}`,
                    }}
                    aria-label="Task actions"
                  >
                    <DotsThree size={18} weight="bold" />
                  </button>
                </Show>

                {/* Duration badge */}
                <span
                  style={{
                    display: 'inline-flex',
                    'align-items': 'center',
                    gap: '4px',
                    padding: '3px 10px',
                    background: tempoDesign.colors.secondary,
                    'border-radius': tempoDesign.radius.full,
                    'font-size': tempoDesign.typography.sizes.xs,
                    'font-weight': tempoDesign.typography.weights.medium,
                    color: tempoDesign.colors.secondaryForeground,
                    'white-space': 'nowrap',
                  }}
                >
                  <Clock size={12} />
                  {formatDuration(props.task.duration)}
                </span>

                {/* Frog badge */}
                <Show when={props.task.isFrog}>
                  <span
                    style={{
                      padding: '3px 10px',
                      'border-radius': tempoDesign.radius.full,
                      background: tempoDesign.colors.frogBg,
                      color: tempoDesign.colors.frog,
                      'font-size': tempoDesign.typography.sizes.xs,
                      'font-weight': tempoDesign.typography.weights.semibold,
                      'text-transform': 'uppercase',
                      'letter-spacing': '0.03em',
                    }}
                  >
                    Frog
                  </span>
                </Show>

                {/* Session info for completed tasks */}
                <Show when={isCompleted() && props.task.scheduledSessionId}>
                  <span
                    style={{
                      display: 'inline-flex',
                      'align-items': 'center',
                      gap: '4px',
                      padding: '3px 10px',
                      background: `${tempoDesign.colors.frog}15`,
                      'border-radius': tempoDesign.radius.full,
                      'font-size': tempoDesign.typography.sizes.xs,
                      'font-weight': tempoDesign.typography.weights.medium,
                      color: tempoDesign.colors.frog,
                      'white-space': 'nowrap',
                    }}
                  >
                    <CalendarCheck size={12} />
                    {formatSessionDate(props.task.scheduledSessionId)}
                  </span>
                </Show>

                {/* Scheduled indicator */}
                <Show when={isScheduled() && props.task.scheduledFor}>
                  <span
                    style={{
                      display: 'inline-flex',
                      'align-items': 'center',
                      gap: '4px',
                      padding: '3px 10px',
                      background: 'rgba(59, 130, 246, 0.15)',
                      'border-radius': tempoDesign.radius.full,
                      'font-size': tempoDesign.typography.sizes.xs,
                      'font-weight': tempoDesign.typography.weights.medium,
                      color: '#3B82F6',
                      'white-space': 'nowrap',
                    }}
                  >
                    <CalendarCheck size={12} />
                    {props.task.scheduledFor}
                  </span>
                </Show>

                {/* Tags */}
                <Show when={props.task.tags && props.task.tags.length > 0}>
                  <div
                    style={{
                      display: 'flex',
                      'flex-wrap': 'wrap',
                      'justify-content': 'flex-end',
                      gap: '4px',
                    }}
                  >
                    <For each={props.task.tags}>
                      {(tag) => <TagChip tag={tag} onClick={() => handleTagClick(tag)} size="sm" />}
                    </For>
                  </div>
                </Show>
              </div>
            </div>

            {/* Action row for backlog tasks */}
            <Show when={isBacklog()}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  'padding-top': tempoDesign.spacing.sm,
                  'margin-top': tempoDesign.spacing.xs,
                  'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
                }}
              >
                <button
                  onClick={handleAddToSession}
                  style={{
                    display: 'inline-flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.xs,
                    padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
                    background: tempoDesign.colors.primary,
                    color: tempoDesign.colors.primaryForeground,
                    border: 'none',
                    'border-radius': tempoDesign.radius.md,
                    'font-size': tempoDesign.typography.sizes.xs,
                    'font-weight': tempoDesign.typography.weights.medium,
                    cursor: 'pointer',
                    transition: `all ${tempoDesign.transitions.fast}`,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = tempoDesign.colors.primaryHover;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = tempoDesign.colors.primary;
                  }}
                >
                  <CalendarPlus size={12} />
                  Add to Session
                </button>
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  Required to complete
                </span>
              </div>
            </Show>

            {/* Complete button for scheduled tasks */}
            <Show when={canComplete()}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  'padding-top': tempoDesign.spacing.sm,
                  'margin-top': tempoDesign.spacing.xs,
                  'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
                }}
              >
                <button
                  onClick={handleClick}
                  style={{
                    display: 'inline-flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.xs,
                    padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
                    background: tempoDesign.colors.frog,
                    color: '#FFFFFF',
                    border: 'none',
                    'border-radius': tempoDesign.radius.md,
                    'font-size': tempoDesign.typography.sizes.xs,
                    'font-weight': tempoDesign.typography.weights.medium,
                    cursor: 'pointer',
                    transition: `all ${tempoDesign.transitions.fast}`,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.opacity = '0.9';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.opacity = '1';
                  }}
                >
                  <CheckCircle size={12} weight="fill" />
                  Mark Complete
                </button>
              </div>
            </Show>
          </div>
        </div>
      </div>

      {/* Actions dropdown menu */}
      <Show when={showActions()}>
        <Portal>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: `${dropdownPos().y}px`,
              left: `${dropdownPos().x}px`,
              background: tempoDesign.colors.card,
              border: `1px solid ${tempoDesign.colors.border}`,
              'border-radius': tempoDesign.radius.md,
              'box-shadow': tempoDesign.shadows.lg,
              'z-index': '10000',
              'min-width': '170px',
              overflow: 'hidden',
            }}
          >
            {/* Edit */}
            <Show when={props.onEdit}>
              <button
                type="button"
                onClick={() => {
                  props.onEdit?.(props.task);
                  setShowActions(false);
                }}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '10px',
                  width: '100%',
                  padding: '10px 14px',
                  background: 'transparent',
                  border: 'none',
                  color: tempoDesign.colors.foreground,
                  'font-size': tempoDesign.typography.sizes.sm,
                  cursor: 'pointer',
                  'text-align': 'left' as const,
                  transition: `background ${tempoDesign.transitions.fast}`,
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = tempoDesign.colors.secondary)
                }
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                <PencilSimple size={16} />
                Edit
              </button>
            </Show>

            {/* Discard */}
            <Show when={props.onDiscard}>
              <button
                type="button"
                onClick={() => {
                  props.onDiscard?.(props.task.id);
                  setShowActions(false);
                }}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '10px',
                  width: '100%',
                  padding: '10px 14px',
                  background: 'transparent',
                  border: 'none',
                  color: tempoDesign.colors.destructive,
                  'font-size': tempoDesign.typography.sizes.sm,
                  cursor: 'pointer',
                  'text-align': 'left' as const,
                  transition: `background ${tempoDesign.transitions.fast}`,
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = tempoDesign.colors.secondary)
                }
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                <Trash size={16} />
                Discard
              </button>
            </Show>

            {/* Divider */}
            <Show when={props.onSchedule}>
              <div
                style={{
                  height: '1px',
                  background: tempoDesign.colors.border,
                  margin: '4px 0',
                }}
              />

              {/* Schedule Today */}
              <button
                type="button"
                onClick={handleScheduleToday}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '10px',
                  width: '100%',
                  padding: '10px 14px',
                  background: 'transparent',
                  border: 'none',
                  color: tempoDesign.colors.foreground,
                  'font-size': tempoDesign.typography.sizes.sm,
                  cursor: 'pointer',
                  'text-align': 'left' as const,
                  transition: `background ${tempoDesign.transitions.fast}`,
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = tempoDesign.colors.secondary)
                }
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                <Calendar size={16} />
                Schedule Today
              </button>

              {/* Schedule Tomorrow */}
              <button
                type="button"
                onClick={handleScheduleTomorrow}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '10px',
                  width: '100%',
                  padding: '10px 14px',
                  background: 'transparent',
                  border: 'none',
                  color: tempoDesign.colors.foreground,
                  'font-size': tempoDesign.typography.sizes.sm,
                  cursor: 'pointer',
                  'text-align': 'left' as const,
                  transition: `background ${tempoDesign.transitions.fast}`,
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = tempoDesign.colors.secondary)
                }
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                <CalendarBlank size={16} />
                Schedule Tomorrow
              </button>
            </Show>

            {/* Divider */}
            <Show when={props.onToggleFrog}>
              <div
                style={{
                  height: '1px',
                  background: tempoDesign.colors.border,
                  margin: '4px 0',
                }}
              />

              {/* Toggle Frog */}
              <button
                type="button"
                onClick={() => {
                  props.onToggleFrog?.(props.task.id);
                  setShowActions(false);
                }}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '10px',
                  width: '100%',
                  padding: '10px 14px',
                  background: 'transparent',
                  border: 'none',
                  color: props.task.isFrog
                    ? tempoDesign.colors.frog
                    : tempoDesign.colors.foreground,
                  'font-size': tempoDesign.typography.sizes.sm,
                  cursor: 'pointer',
                  'text-align': 'left' as const,
                  transition: `background ${tempoDesign.transitions.fast}`,
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = tempoDesign.colors.secondary)
                }
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                {props.task.isFrog ? 'Remove Frog' : 'Mark as Frog'}
              </button>
            </Show>
          </div>
        </Portal>
      </Show>
    </div>
  );
};

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export const TaskTimeline: Component<TaskTimelineProps> = (props) => {
  const showCompleted = () => props.showCompleted ?? true;

  // Filter and group tasks
  const filteredTasks = createMemo(() => {
    let tasks = props.tasks.filter((t) => t.status !== 'discarded');
    if (!showCompleted()) {
      tasks = tasks.filter((t) => t.status !== 'completed');
    }
    return tasks;
  });

  const taskGroups = createMemo(() => groupTasksByStatus(filteredTasks()));

  const pendingCount = createMemo(
    () => props.tasks.filter((t) => t.status !== 'completed' && t.status !== 'discarded').length
  );

  const completedCount = createMemo(
    () => props.tasks.filter((t) => t.status === 'completed').length
  );

  const totalTime = createMemo(() => filteredTasks().reduce((sum, t) => sum + t.duration, 0));

  const getGroupIcon = (key: string) => {
    switch (key) {
      case 'backlog':
        return Tray;
      case 'scheduled':
        return CalendarCheck;
      case 'completed':
        return CheckCircle;
      default:
        return Circle;
    }
  };

  const getGroupColor = (key: string) => {
    switch (key) {
      case 'backlog':
        return tempoDesign.colors.mutedForeground;
      case 'scheduled':
        return '#3B82F6';
      case 'completed':
        return tempoDesign.colors.frog;
      default:
        return tempoDesign.colors.mutedForeground;
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: tempoDesign.spacing.md,
      }}
    >
      {/* Summary bar */}
      <Show when={props.tasks.length > 0}>
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: tempoDesign.spacing.lg,
            padding: tempoDesign.spacing.sm,
            background: tempoDesign.colors.secondary,
            'border-radius': tempoDesign.radius.md,
            'font-size': tempoDesign.typography.sizes.xs,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          <span>{pendingCount()} pending</span>
          <span>{completedCount()} completed</span>
          <span>{formatDuration(totalTime())} total</span>
        </div>
      </Show>

      {/* Timeline groups */}
      <Show
        when={taskGroups().length > 0}
        fallback={
          <div
            style={{
              padding: tempoDesign.spacing.lg,
              'text-align': 'center',
              color: tempoDesign.colors.mutedForeground,
              'font-size': tempoDesign.typography.sizes.sm,
            }}
          >
            No tasks yet
          </div>
        }
      >
        <For each={taskGroups()}>
          {(group) => {
            const Icon = getGroupIcon(group.key);
            const color = getGroupColor(group.key);

            return (
              <div>
                {/* Group header */}
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.sm,
                    'margin-bottom': tempoDesign.spacing.sm,
                  }}
                >
                  <Icon size={14} color={color} weight="duotone" />
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.xs,
                      'font-weight': tempoDesign.typography.weights.semibold,
                      color: color,
                      'text-transform': 'uppercase',
                      'letter-spacing': '0.05em',
                    }}
                  >
                    {group.label}
                  </span>
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    ({group.tasks.length})
                  </span>
                </div>

                {/* Tasks */}
                <For each={group.tasks}>
                  {(task, index) => (
                    <TimelineTaskItem
                      task={task}
                      onComplete={props.onTaskComplete}
                      onAddToSession={props.onAddToSession}
                      onEdit={props.onTaskEdit}
                      onDiscard={props.onTaskDiscard}
                      onSchedule={props.onTaskSchedule}
                      onToggleFrog={props.onTaskToggleFrog}
                      isLast={index() === group.tasks.length - 1}
                    />
                  )}
                </For>
              </div>
            );
          }}
        </For>
      </Show>
    </div>
  );
};

export default TaskTimeline;
