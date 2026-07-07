/**
 * Project Tasks
 *
 * Displays tasks associated with a project, with filtering and quick-add form.
 * Part of the Project Dashboard (Phase 6a).
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal, createMemo } from 'solid-js';
import { useNavigate } from '@tanstack/solid-router';
import {
  Plus,
  Clock,
  CheckCircle,
  Trash,
  PencilSimple,
  CalendarBlank,
  CalendarCheck,
  Play,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { QueueService } from '../../queue/services/queue.service';
import { RichText } from '../../shared';
import { TagChip } from '../../shared/components/TagChip';
import type { QueueTask } from '../../queue/types';
import { PRIORITY_CONFIG, formatDuration, formatDueDate } from '../../queue/types';

import { logger } from '@shared/auth';
import { ActivityService } from '../services/activity.service';
import { parseTagMentions } from '@shared/core';

const log = logger.create('ProjectTasks');

// =============================================================================
// TYPES
// =============================================================================

type TaskFilter = 'all' | 'backlog' | 'scheduled' | 'completed';

export interface ProjectTasksProps {
  projectTag: string;
  tasks: QueueTask[];
  onTaskUpdate: () => void; // Called after any task change to refresh parent
}

interface FilterConfig {
  id: TaskFilter;
  label: string;
}

// =============================================================================
// FILTER CONFIGURATION
// =============================================================================

const FILTER_CONFIG: FilterConfig[] = [
  { id: 'all', label: 'All' },
  { id: 'backlog', label: 'Backlog' },
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'completed', label: 'Completed' },
];

// =============================================================================
// COMPONENT
// =============================================================================

export const ProjectTasks: Component<ProjectTasksProps> = (props) => {
  const navigate = useNavigate();
  const [activeFilter, setActiveFilter] = createSignal<TaskFilter>('all');
  const [isAddingTask, setIsAddingTask] = createSignal(false);
  const [newTaskTitle, setNewTaskTitle] = createSignal('');
  const [newTaskDuration, setNewTaskDuration] = createSignal(25);
  const [isSubmitting, setIsSubmitting] = createSignal(false);

  // Navigation handlers
  const handleMentionClick = (entryId: string) => {
    navigate({ to: `/tempo/ledger/${entryId}` });
  };

  const handleTagClick = (tagName: string) => {
    navigate({ to: `/tempo/ledger/tag/${encodeURIComponent(tagName)}` });
  };

  // ==========================================================================
  // COMPUTED VALUES
  // ==========================================================================

  const filteredTasks = createMemo(() => {
    const filter = activeFilter();
    switch (filter) {
      case 'backlog':
        return props.tasks.filter((t) => t.status === 'backlog');
      case 'scheduled':
        return props.tasks.filter((t) => t.status === 'scheduled');
      case 'completed':
        return props.tasks.filter((t) => t.status === 'completed');
      default:
        return props.tasks;
    }
  });

  const taskStats = createMemo(() => {
    const tasks = filteredTasks();
    return {
      count: tasks.length,
      totalDuration: tasks.reduce((sum, t) => sum + t.duration, 0),
    };
  });

  const backlogCount = createMemo(() => props.tasks.filter((t) => t.status === 'backlog').length);

  const scheduledCount = createMemo(
    () => props.tasks.filter((t) => t.status === 'scheduled').length
  );

  const completedCount = createMemo(
    () => props.tasks.filter((t) => t.status === 'completed').length
  );

  // ==========================================================================
  // TASK OPERATIONS
  // ==========================================================================

  const handleAddTask = async (e: Event) => {
    e.preventDefault();
    if (!newTaskTitle().trim() || isSubmitting()) return;

    setIsSubmitting(true);
    try {
      await QueueService.createTask({
        title: newTaskTitle().trim(),
        duration: newTaskDuration(),
        priority: 'medium',
        isFrog: false,
        tags: [props.projectTag],
      });

      // Log activity
      ActivityService.logTaskActivity(
        props.projectTag,
        'task_added',
        `Added task: "${newTaskTitle().trim()}"`,
        { taskDuration: newTaskDuration() }
      );

      log.info(`Created task for project: ${props.projectTag}`);

      // Reset form
      setNewTaskTitle('');
      setNewTaskDuration(25);
      setIsAddingTask(false);

      // Notify parent to refresh
      props.onTaskUpdate();
    } catch (error) {
      log.error('Failed to create task', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteTask = async (taskId: string) => {
    try {
      const task = props.tasks.find((t) => t.id === taskId);
      await QueueService.completeTask(taskId);

      // Log activity
      if (task) {
        ActivityService.logTaskActivity(
          props.projectTag,
          'task_completed',
          `Completed task: "${task.title}"`,
          { taskId, taskDuration: task.duration }
        );
      }

      log.info(`Completed task: ${taskId}`);
      props.onTaskUpdate();
    } catch (error) {
      log.error('Failed to complete task', error);
    }
  };

  const handleDiscardTask = async (taskId: string) => {
    try {
      const task = props.tasks.find((t) => t.id === taskId);
      await QueueService.discardTask(taskId);

      // Log activity
      if (task) {
        ActivityService.logTaskActivity(
          props.projectTag,
          'task_discarded',
          `Discarded task: "${task.title}"`,
          { taskId }
        );
      }

      log.info(`Discarded task: ${taskId}`);
      props.onTaskUpdate();
    } catch (error) {
      log.error('Failed to discard task', error);
    }
  };

  const handleEditTask = (task: QueueTask) => {
    // For now, just log - will wire up edit modal later
    log.info(`Edit task requested: ${task.id} - ${task.title}`);
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAddTask(e);
    }
    if (e.key === 'Escape') {
      setIsAddingTask(false);
      setNewTaskTitle('');
    }
  };

  // ==========================================================================
  // RENDER HELPERS
  // ==========================================================================

  const renderFilterTabs = () => (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: tempoDesign.spacing.xs,
        padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`,
        background: tempoDesign.colors.secondary,
        'border-radius': tempoDesign.radius.md,
      }}
    >
      <For each={FILTER_CONFIG}>
        {(filter) => {
          const isActive = () => activeFilter() === filter.id;
          const count = () => {
            switch (filter.id) {
              case 'backlog':
                return backlogCount();
              case 'scheduled':
                return scheduledCount();
              case 'completed':
                return completedCount();
              default:
                return props.tasks.length;
            }
          };

          return (
            <button
              onClick={() => setActiveFilter(filter.id)}
              style={{
                padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
                'border-radius': tempoDesign.radius.sm,
                border: 'none',
                background: isActive() ? tempoDesign.colors.card : 'transparent',
                color: isActive()
                  ? tempoDesign.colors.foreground
                  : tempoDesign.colors.mutedForeground,
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': isActive()
                  ? tempoDesign.typography.weights.semibold
                  : tempoDesign.typography.weights.medium,
                cursor: 'pointer',
                transition: `all ${tempoDesign.transitions.fast}`,
              }}
            >
              {filter.label} ({count()})
            </button>
          );
        }}
      </For>
    </div>
  );

  const renderTaskCard = (task: QueueTask) => {
    const priorityConfig = PRIORITY_CONFIG[task.priority];
    const dueInfo = task.dueDate ? formatDueDate(task.dueDate) : null;
    const isCompleted = task.status === 'completed';
    const isDiscarded = task.status === 'discarded';

    return (
      <div
        style={{
          display: 'flex',
          'align-items': 'stretch',
          background: tempoDesign.colors.card,
          'border-radius': tempoDesign.radius.md,
          border: `1px solid ${tempoDesign.colors.cardBorder}`,
          overflow: 'hidden',
          opacity: isCompleted || isDiscarded ? 0.6 : 1,
        }}
      >
        {/* Priority indicator bar */}
        <div
          style={{
            width: '4px',
            'flex-shrink': 0,
            background: priorityConfig.color,
          }}
        />

        {/* Content */}
        <div
          style={{
            flex: 1,
            padding: '12px',
            display: 'flex',
            'flex-direction': 'column',
            gap: '8px',
          }}
        >
          {/* Title row */}
          <div
            style={{
              display: 'flex',
              'align-items': 'flex-start',
              gap: tempoDesign.spacing.md,
            }}
          >
            <span
              style={{
                flex: 1,
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': tempoDesign.typography.weights.medium,
                color: tempoDesign.colors.foreground,
                'text-decoration': isCompleted ? 'line-through' : 'none',
                'line-height': '1.4',
              }}
            >
              <RichText
                content={task.title}
                tagMentions={parseTagMentions(task.title)}
                onMentionClick={handleMentionClick}
                onTagClick={handleTagClick}
                showIcons={true}
              />
            </span>

            {/* Frog badge */}
            <Show when={task.isFrog}>
              <span
                style={{
                  padding: '2px 8px',
                  'border-radius': tempoDesign.radius.full,
                  background: tempoDesign.colors.frogBg,
                  color: tempoDesign.colors.frog,
                  'font-size': tempoDesign.typography.sizes.xs,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  'flex-shrink': 0,
                }}
              >
                FROG
              </span>
            </Show>
          </div>

          {/* Metadata row */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'flex-wrap': 'wrap',
              gap: '8px',
            }}
          >
            {/* Duration */}
            <span
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '4px',
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              <Clock size={12} />
              {formatDuration(task.duration)}
            </span>

            {/* Priority badge */}
            <span
              style={{
                padding: '2px 6px',
                'border-radius': tempoDesign.radius.sm,
                background: priorityConfig.bg,
                'font-size': '10px',
                'font-weight': '500',
                color: priorityConfig.color,
                'text-transform': 'uppercase',
                'letter-spacing': '0.025em',
              }}
            >
              {priorityConfig.label}
            </span>

            {/* Due date badge */}
            <Show when={dueInfo}>
              <span
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '4px',
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: dueInfo!.isOverdue
                    ? tempoDesign.colors.destructive
                    : dueInfo!.isDueSoon
                      ? tempoDesign.colors.amber[600]
                      : tempoDesign.colors.mutedForeground,
                  'font-weight': dueInfo!.isOverdue || dueInfo!.isDueSoon ? '500' : '400',
                }}
              >
                <CalendarBlank size={12} />
                {dueInfo!.text}
              </span>
            </Show>

            {/* Status badge */}
            <Show when={isCompleted}>
              <span
                style={{
                  padding: '2px 6px',
                  'border-radius': tempoDesign.radius.sm,
                  background: `${tempoDesign.colors.frog}20`,
                  'font-size': '10px',
                  'font-weight': '500',
                  color: tempoDesign.colors.frog,
                  'text-transform': 'uppercase',
                }}
              >
                Completed
              </span>
            </Show>

            <Show when={isDiscarded}>
              <span
                style={{
                  padding: '2px 6px',
                  'border-radius': tempoDesign.radius.sm,
                  background: `${tempoDesign.colors.destructive}20`,
                  'font-size': '10px',
                  'font-weight': '500',
                  color: tempoDesign.colors.destructive,
                  'text-transform': 'uppercase',
                }}
              >
                Discarded
              </span>
            </Show>

            {/* Session Status */}
            <Show when={task.status === 'scheduled'}>
              <Show
                when={task.scheduledSessionId}
                fallback={
                  <Show when={task.scheduledFor}>
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '4px',
                        padding: '2px 8px',
                        background: 'rgba(59, 130, 246, 0.15)',
                        'border-radius': tempoDesign.radius.full,
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: '#3B82F6',
                      }}
                    >
                      <CalendarCheck size={12} />
                      <span>Scheduled</span>
                    </div>
                  </Show>
                }
              >
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '4px',
                    padding: '2px 8px',
                    background: 'rgba(16, 185, 129, 0.15)',
                    'border-radius': tempoDesign.radius.full,
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: '#10B981',
                  }}
                >
                  <Play size={12} weight="fill" />
                  <span>In Session</span>
                </div>
              </Show>
            </Show>

            {/* Tags */}
            <Show when={task.tags && task.tags.length > 0}>
              <For each={task.tags}>
                {(tag) => <TagChip tag={tag} onClick={() => handleTagClick(tag)} size="sm" />}
              </For>
            </Show>

            {/* Spacer */}
            <div style={{ flex: 1 }} />

            {/* Action buttons */}
            <Show when={!isCompleted && !isDiscarded}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '4px',
                }}
              >
                <button
                  type="button"
                  onClick={() => handleEditTask(task)}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    width: '28px',
                    height: '28px',
                    'border-radius': tempoDesign.radius.sm,
                    border: 'none',
                    background: 'transparent',
                    color: tempoDesign.colors.mutedForeground,
                    cursor: 'pointer',
                    transition: `all ${tempoDesign.transitions.fast}`,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = tempoDesign.colors.secondary;
                    e.currentTarget.style.color = tempoDesign.colors.foreground;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
                  }}
                  aria-label="Edit task"
                >
                  <PencilSimple size={14} />
                </button>

                <button
                  type="button"
                  onClick={() => handleCompleteTask(task.id)}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    width: '28px',
                    height: '28px',
                    'border-radius': tempoDesign.radius.sm,
                    border: 'none',
                    background: 'transparent',
                    color: tempoDesign.colors.mutedForeground,
                    cursor: 'pointer',
                    transition: `all ${tempoDesign.transitions.fast}`,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = `${tempoDesign.colors.frog}20`;
                    e.currentTarget.style.color = tempoDesign.colors.frog;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
                  }}
                  aria-label="Complete task"
                >
                  <CheckCircle size={14} />
                </button>

                <button
                  type="button"
                  onClick={() => handleDiscardTask(task.id)}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    width: '28px',
                    height: '28px',
                    'border-radius': tempoDesign.radius.sm,
                    border: 'none',
                    background: 'transparent',
                    color: tempoDesign.colors.mutedForeground,
                    cursor: 'pointer',
                    transition: `all ${tempoDesign.transitions.fast}`,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = `${tempoDesign.colors.destructive}20`;
                    e.currentTarget.style.color = tempoDesign.colors.destructive;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
                  }}
                  aria-label="Discard task"
                >
                  <Trash size={14} />
                </button>
              </div>
            </Show>
          </div>
        </div>
      </div>
    );
  };

  const renderEmptyState = () => (
    <div
      style={{
        padding: tempoDesign.spacing.xl,
        'text-align': 'center',
        color: tempoDesign.colors.mutedForeground,
      }}
    >
      <p
        style={{
          margin: 0,
          'font-size': tempoDesign.typography.sizes.sm,
        }}
      >
        {activeFilter() === 'completed'
          ? 'No completed tasks yet'
          : activeFilter() === 'scheduled'
            ? 'No scheduled tasks'
            : activeFilter() === 'backlog'
              ? 'No tasks in backlog'
              : 'No tasks for this project'}
      </p>
    </div>
  );

  const renderQuickAdd = () => (
    <div
      style={{
        background: tempoDesign.colors.card,
        'border-radius': tempoDesign.radius.lg,
        border: `1px solid ${tempoDesign.colors.cardBorder}`,
        overflow: 'hidden',
      }}
    >
      <Show
        when={isAddingTask()}
        fallback={
          <button
            type="button"
            onClick={() => setIsAddingTask(true)}
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
              width: '100%',
              padding: '14px 16px',
              background: 'transparent',
              border: 'none',
              color: tempoDesign.colors.mutedForeground,
              'font-size': tempoDesign.typography.sizes.sm,
              cursor: 'pointer',
              transition: `all ${tempoDesign.transitions.fast}`,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = tempoDesign.colors.secondary;
              e.currentTarget.style.color = tempoDesign.colors.foreground;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
            }}
          >
            <Plus size={18} weight="bold" />
            Add task to {props.projectTag}...
          </button>
        }
      >
        <form onSubmit={handleAddTask} style={{ padding: '16px' }}>
          {/* Title input */}
          <input
            type="text"
            placeholder="What needs to be done?"
            value={newTaskTitle()}
            onInput={(e) => setNewTaskTitle(e.currentTarget.value)}
            onKeyDown={handleKeyDown}
            disabled={isSubmitting()}
            autofocus
            style={{
              width: '100%',
              padding: '10px 12px',
              'border-radius': tempoDesign.radius.md,
              border: `1px solid ${tempoDesign.colors.input}`,
              background: tempoDesign.colors.background,
              color: tempoDesign.colors.foreground,
              'font-size': tempoDesign.typography.sizes.sm,
              'font-family': tempoDesign.typography.fontFamily,
              outline: 'none',
              'margin-bottom': '12px',
            }}
          />

          {/* Duration row */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '12px',
              'margin-bottom': '12px',
            }}
          >
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '6px',
              }}
            >
              <Clock size={14} color={tempoDesign.colors.mutedForeground} />
              <input
                type="number"
                value={newTaskDuration()}
                onInput={(e) => setNewTaskDuration(parseInt(e.currentTarget.value) || 25)}
                min={1}
                max={480}
                disabled={isSubmitting()}
                style={{
                  width: '60px',
                  padding: '6px 8px',
                  'border-radius': tempoDesign.radius.sm,
                  border: `1px solid ${tempoDesign.colors.input}`,
                  background: tempoDesign.colors.background,
                  color: tempoDesign.colors.foreground,
                  'font-size': tempoDesign.typography.sizes.xs,
                  'font-family': tempoDesign.typography.fontFamily,
                  outline: 'none',
                  'text-align': 'center',
                }}
              />
              <span
                style={{
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                min
              </span>
            </div>

            {/* Project tag indicator */}
            <span
              style={{
                padding: '4px 10px',
                'border-radius': tempoDesign.radius.full,
                background: `${tempoDesign.colors.primary}15`,
                color: tempoDesign.colors.primary,
                'font-size': tempoDesign.typography.sizes.xs,
                'font-weight': tempoDesign.typography.weights.medium,
              }}
            >
              #{props.projectTag}
            </span>
          </div>

          {/* Action buttons */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
            }}
          >
            <Button type="submit" disabled={!newTaskTitle().trim() || isSubmitting()}>
              <Plus size={16} weight="bold" />
              {isSubmitting() ? 'Adding...' : 'Add Task'}
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsAddingTask(false);
                setNewTaskTitle('');
              }}
              disabled={isSubmitting()}
            >
              Cancel
            </Button>
          </div>
        </form>
      </Show>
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
        gap: tempoDesign.spacing.lg,
        padding: tempoDesign.spacing.lg,
        height: '100%',
        overflow: 'auto',
      }}
    >
      {/* Header with filters */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          'flex-wrap': 'wrap',
          gap: tempoDesign.spacing.md,
        }}
      >
        {renderFilterTabs()}

        {/* Stats */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: tempoDesign.spacing.md,
            'font-size': tempoDesign.typography.sizes.sm,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          <span>{taskStats().count} tasks</span>
          <span
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '4px',
            }}
          >
            <Clock size={14} />
            {formatDuration(taskStats().totalDuration)}
          </span>
        </div>
      </div>

      {/* Task list */}
      <div
        style={{
          display: 'flex',
          'flex-direction': 'column',
          gap: tempoDesign.spacing.sm,
          flex: 1,
          'min-height': 0,
          overflow: 'auto',
        }}
      >
        <Show when={filteredTasks().length > 0} fallback={renderEmptyState()}>
          <For each={filteredTasks()}>{(task) => renderTaskCard(task)}</For>
        </Show>
      </div>

      {/* Quick add section */}
      {renderQuickAdd()}
    </div>
  );
};

export default ProjectTasks;
