/**
 * Composition Plan View
 *
 * The main "Plan" view for a composition (project) - redesigned to focus on:
 * 1. Project Health (progress, momentum, runway)
 * 2. Entity Pipeline (Kanban for moving entries through stages)
 * 3. Tasks (vertical timeline, collapsible)
 * 4. Notes (collapsed, secondary)
 *
 * Tasks shown are QueueTasks that have this project's tag in their tags array.
 * Tasks can only be completed if linked to a session.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  Show,
  For,
  createSignal,
  createMemo,
  createEffect,
  onCleanup,
  JSX,
} from 'solid-js';
import { Portal } from 'solid-js/web';
import {
  CaretDown,
  CaretRight,
  Plus,
  Clock,
  NotePencil,
  Timer,
  CalendarBlank,
  Tag,
  At,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { CompositionNotes } from './CompositionNotes';
import { CompositionHealthBar } from './CompositionHealthBar';
import { EntityPipelineKanban } from './EntityPipelineKanban';
import { TaskTimeline } from './TaskTimeline';
import { AddToSessionModal } from './AddToSessionModal';
import { QueueService } from '../../queue/services/queue.service';
import { EditTaskModal } from '../../queue/components/EditTaskModal';
import { LedgerService } from '../services/ledger.service';
import { ActivityService } from '../services/activity.service';
import { NeoCheckbox } from '../../ui/neo-checkbox';
import { NeoNumberInput } from '../../ui/neo-number-input';
import { TagAutocomplete, TagChipGroup, MentionChipGroup, LedgerMentionInput } from '../../shared';
import { parseMentions, parseTagMentions } from '@shared/core';
import type {
  LedgerEntry,
  TagMetadata,
  ProjectStage,
  EntryProjectPosition,
} from '@shared/core';
import type { QueueTask } from '../../queue/types';
import { formatDuration, PRIORITY_CONFIG, PRIORITY_ORDER } from '../../queue/types';
import type { TaskPriority } from '../../lib/types';
import { logger } from '@shared/auth';

const log = logger.create('CompositionPlanView');

// =============================================================================
// TYPES
// =============================================================================

export interface CompositionPlanViewProps {
  projectTag: string;
  metadata: TagMetadata;
  entries: LedgerEntry[];
  tasks: QueueTask[];
  stages: ProjectStage[];
  positions: Map<string, EntryProjectPosition[]>;
  unpositioned: LedgerEntry[];
  onEntryClick: (entryId: string) => void;
  onTaskUpdate: () => void;
}

// =============================================================================
// COLLAPSIBLE SECTION COMPONENT (ENHANCED)
// =============================================================================

interface CollapsibleSectionProps {
  title: string;
  icon: typeof Timer;
  count?: number;
  subtitle?: string;
  defaultCollapsed?: boolean;
  accentColor?: string;
  children: JSX.Element;
}

const CollapsibleSection: Component<CollapsibleSectionProps> = (props) => {
  const [isCollapsed, setIsCollapsed] = createSignal(props.defaultCollapsed ?? false);
  const [isHovered, setIsHovered] = createSignal(false);

  const accentColor = () => props.accentColor || tempoDesign.colors.primary;

  // Dynamic styles based on state
  const containerStyle = () => ({
    position: 'relative' as const,
    background: tempoDesign.colors.card,
    border: `1px solid ${isHovered() || !isCollapsed() ? `rgba(255, 255, 255, 0.08)` : tempoDesign.colors.cardBorder}`,
    'border-radius': tempoDesign.radius.lg,
    overflow: 'hidden',
    transition: `all ${tempoDesign.transitions.normal}`,
    // Subtle left accent when expanded
    'box-shadow': !isCollapsed() ? `inset 3px 0 0 ${accentColor()}` : 'none',
  });

  const headerStyle = () => ({
    display: 'flex',
    'align-items': 'center',
    gap: tempoDesign.spacing.sm,
    width: '100%',
    padding: `${tempoDesign.spacing.md} ${tempoDesign.spacing.lg}`,
    background: isHovered() ? 'rgba(255, 255, 255, 0.02)' : 'transparent',
    border: 'none',
    cursor: 'pointer',
    'text-align': 'left' as const,
    transition: `background ${tempoDesign.transitions.fast}`,
  });

  return (
    <div style={containerStyle()}>
      {/* Header */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed())}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={headerStyle()}
      >
        {/* Animated Caret */}
        <div
          style={{
            color: isHovered() ? tempoDesign.colors.foreground : tempoDesign.colors.mutedForeground,
            'flex-shrink': 0,
            transform: isCollapsed() ? 'rotate(0deg)' : 'rotate(90deg)',
            transition: `transform ${tempoDesign.transitions.fast}, color ${tempoDesign.transitions.fast}`,
          }}
        >
          <CaretRight size={14} weight="bold" />
        </div>

        {/* Icon */}
        <div
          style={{
            color: !isCollapsed() ? accentColor() : tempoDesign.colors.mutedForeground,
            transition: `color ${tempoDesign.transitions.fast}`,
          }}
        >
          <props.icon size={16} weight={!isCollapsed() ? 'fill' : 'regular'} />
        </div>

        {/* Title */}
        <span
          style={{
            flex: 1,
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.semibold,
            color: tempoDesign.colors.foreground,
            'letter-spacing': '0.01em',
          }}
        >
          {props.title}
        </span>

        {/* Subtitle (time estimate, etc.) */}
        <Show when={props.subtitle}>
          <span
            style={{
              'font-size': tempoDesign.typography.sizes.xs,
              color: tempoDesign.colors.mutedForeground,
              'font-family': tempoDesign.typography.monoFamily,
              padding: `2px ${tempoDesign.spacing.sm}`,
              background: 'rgba(255, 255, 255, 0.03)',
              'border-radius': tempoDesign.radius.sm,
            }}
          >
            {props.subtitle}
          </span>
        </Show>

        {/* Count badge */}
        <Show when={props.count !== undefined}>
          <span
            style={{
              'min-width': '22px',
              'text-align': 'center',
              padding: `3px ${tempoDesign.spacing.sm}`,
              background:
                props.count && props.count > 0
                  ? `rgba(${accentColor() === tempoDesign.colors.primary ? '94, 106, 210' : '16, 185, 129'}, 0.15)`
                  : tempoDesign.colors.secondary,
              'border-radius': tempoDesign.radius.full,
              'font-size': '11px',
              'font-weight': tempoDesign.typography.weights.semibold,
              color:
                props.count && props.count > 0 ? accentColor() : tempoDesign.colors.mutedForeground,
              transition: `all ${tempoDesign.transitions.fast}`,
            }}
          >
            {props.count}
          </span>
        </Show>
      </button>

      {/* Content with smooth height transition */}
      <div
        style={{
          display: 'grid',
          'grid-template-rows': isCollapsed() ? '0fr' : '1fr',
          transition: `grid-template-rows ${tempoDesign.transitions.slow}`,
        }}
      >
        <div style={{ overflow: 'hidden' }}>
          <div
            style={{
              padding: `0 ${tempoDesign.spacing.lg} ${tempoDesign.spacing.lg}`,
              'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
              'margin-top': tempoDesign.spacing.xs,
            }}
          >
            <div style={{ 'padding-top': tempoDesign.spacing.md }}>{props.children}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export const CompositionPlanView: Component<CompositionPlanViewProps> = (props) => {
  // Inline task creation state
  const [showAddTask, setShowAddTask] = createSignal(false);
  const [newTaskTitle, setNewTaskTitle] = createSignal('');
  const [newTaskDuration, setNewTaskDuration] = createSignal(25);
  const [newTaskPriority, setNewTaskPriority] = createSignal<TaskPriority>('medium');
  const [newTaskIsFrog, setNewTaskIsFrog] = createSignal(false);
  const [newTaskDueDate, setNewTaskDueDate] = createSignal('');
  const [manualTags, setManualTags] = createSignal<string[]>([]);
  const [tagInput, setTagInput] = createSignal('');
  const [showTagInput, setShowTagInput] = createSignal(false);
  const [showPriorityDropdown, setShowPriorityDropdown] = createSignal(false);
  const [dropdownPos, setDropdownPos] = createSignal({ x: 0, y: 0 });
  const [isSubmitting, setIsSubmitting] = createSignal(false);
  let priorityButtonRef: HTMLButtonElement | undefined;

  // Add to Session modal state
  const [showAddToSessionModal, setShowAddToSessionModal] = createSignal(false);
  const [selectedTaskForSession, setSelectedTaskForSession] = createSignal<QueueTask | null>(null);

  // Edit task modal state
  const [editingTask, setEditingTask] = createSignal<QueueTask | null>(null);

  // Auto-extract tags from title (# syntax) - note: project tag is always included
  const autoExtractedTags = createMemo(() => {
    const titleText = newTaskTitle();
    if (!titleText) return [];
    const tagMentions = parseTagMentions(titleText);
    return tagMentions.map((tm) => tm.tagName.toLowerCase());
  });

  // Combined tags: manual + auto-extracted + project tag (deduplicated, case-insensitive)
  const allTags = createMemo(() => {
    const manual = manualTags().map((t) => t.toLowerCase());
    const auto = autoExtractedTags();
    // Always include the project tag
    const combined = [props.projectTag.toLowerCase(), ...manual, ...auto];
    return Array.from(new Set(combined));
  });

  // Auto-extracted mentions from title (@ syntax) - for display
  const [displayMentions, setDisplayMentions] = createSignal<
    Array<{ entryId: string; entryName: string }>
  >([]);

  // Update mentions when title changes
  createEffect(() => {
    const titleText = newTaskTitle();
    if (!titleText) {
      setDisplayMentions([]);
      return;
    }

    LedgerService.getAllEntries()
      .then((entries) => {
        const parsed = parseMentions(titleText, entries);
        setDisplayMentions(parsed.map((m) => ({ entryId: m.entryId, entryName: m.entryName })));
      })
      .catch(() => {
        setDisplayMentions([]);
      });
  });

  // Close dropdown on outside click
  const handleClickOutside = (e: MouseEvent) => {
    if (
      showPriorityDropdown() &&
      priorityButtonRef &&
      !priorityButtonRef.contains(e.target as Node)
    ) {
      setShowPriorityDropdown(false);
    }
  };

  // Attach/detach click listener
  const setupClickOutside = () => {
    document.addEventListener('click', handleClickOutside);
    onCleanup(() => document.removeEventListener('click', handleClickOutside));
  };
  setupClickOutside();

  const openPriorityDropdown = () => {
    if (priorityButtonRef) {
      const rect = priorityButtonRef.getBoundingClientRect();
      setDropdownPos({ x: rect.left, y: rect.bottom + 4 });
    }
    setShowPriorityDropdown(true);
  };

  const resetTaskForm = () => {
    setNewTaskTitle('');
    setNewTaskDuration(25);
    setNewTaskPriority('medium');
    setNewTaskIsFrog(false);
    setNewTaskDueDate('');
    setManualTags([]);
    setTagInput('');
    setShowTagInput(false);
    setShowPriorityDropdown(false);
  };

  const handleAddTag = (tag: string) => {
    const trimmed = tag.trim().toLowerCase();
    const currentManual = manualTags();
    const currentAuto = autoExtractedTags();
    // Only add if not already in manual or auto-extracted
    if (trimmed && !currentManual.includes(trimmed) && !currentAuto.includes(trimmed)) {
      setManualTags([...currentManual, trimmed]);
    }
    setTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    // Only allow removal of manually added tags, not project tag or auto-extracted
    if (tag.toLowerCase() !== props.projectTag.toLowerCase()) {
      setManualTags(manualTags().filter((t) => t !== tag));
    }
  };

  // ==========================================================================
  // COMPUTED VALUES
  // ==========================================================================

  /** Pending tasks (not completed) */
  const pendingTasks = createMemo(() =>
    props.tasks.filter((t) => t.status !== 'completed' && t.status !== 'discarded')
  );

  /** Completed tasks */
  const completedTasks = createMemo(() => props.tasks.filter((t) => t.status === 'completed'));

  /** Total time for pending tasks */
  const pendingTasksTime = createMemo(() => pendingTasks().reduce((sum, t) => sum + t.duration, 0));

  // ==========================================================================
  // ACTIONS
  // ==========================================================================

  /**
   * Complete a task. Only works if task is linked to a session.
   */
  const handleCompleteTask = async (taskId: string) => {
    try {
      const task = props.tasks.find((t) => t.id === taskId);
      if (!task) return;

      // QueueService.completeTask now enforces session linkage
      const result = await QueueService.completeTask(taskId);

      if (result) {
        ActivityService.logTaskActivity(
          props.projectTag,
          'task_completed',
          `Completed task: "${task.title}"`,
          { taskId, taskDuration: task.duration }
        );
        log.info(`Completed task: ${taskId}`);
        props.onTaskUpdate();
      } else {
        log.warn(`Cannot complete task ${taskId} - not linked to session`);
      }
    } catch (error) {
      log.error('Failed to complete task', error);
    }
  };

  /**
   * Open the Add to Session modal for a task
   */
  const handleAddToSession = (taskId: string) => {
    const task = props.tasks.find((t) => t.id === taskId);
    if (task) {
      setSelectedTaskForSession(task);
      setShowAddToSessionModal(true);
    }
  };

  /**
   * Called when task is successfully added to session
   */
  const handleAddToSessionSuccess = () => {
    setShowAddToSessionModal(false);
    setSelectedTaskForSession(null);
    props.onTaskUpdate();
  };

  /**
   * Edit a task - opens the edit modal
   */
  const handleEditTask = (task: QueueTask) => {
    setEditingTask(task);
  };

  /**
   * Discard a task
   */
  const handleDiscardTask = async (taskId: string) => {
    try {
      const task = props.tasks.find((t) => t.id === taskId);
      if (!task) return;

      await QueueService.discardTask(taskId);

      ActivityService.logTaskActivity(
        props.projectTag,
        'task_discarded',
        `Discarded task: "${task.title}"`,
        { taskId }
      );
      log.info(`Discarded task: ${taskId}`);
      props.onTaskUpdate();
    } catch (error) {
      log.error('Failed to discard task', error);
    }
  };

  /**
   * Schedule a task for a specific date
   */
  const handleScheduleTask = async (taskId: string, date: string) => {
    try {
      const task = props.tasks.find((t) => t.id === taskId);
      if (!task) return;

      await QueueService.scheduleTask(taskId, date);
      log.info(`Scheduled task ${taskId} for ${date}`);
      props.onTaskUpdate();
    } catch (error) {
      log.error('Failed to schedule task', error);
    }
  };

  /**
   * Toggle frog status for a task
   */
  const handleToggleFrog = async (taskId: string) => {
    try {
      const task = props.tasks.find((t) => t.id === taskId);
      if (!task) return;

      await QueueService.toggleFrog(taskId);
      const newStatus = !task.isFrog ? 'marked as frog' : 'unmarked as frog';
      log.info(`Toggled frog for task ${taskId}: ${newStatus}`);
      props.onTaskUpdate();
    } catch (error) {
      log.error('Failed to toggle frog', error);
    }
  };

  const handleAddTask = async () => {
    const taskTitle = newTaskTitle().trim();
    if (!taskTitle || isSubmitting()) return;

    setIsSubmitting(true);
    try {
      // Parse mentions from title text
      const entries = await LedgerService.getAllEntries();
      const parsedMentions = parseMentions(taskTitle, entries);
      const mentionsData =
        parsedMentions.length > 0
          ? parsedMentions.map((m) => ({ entryId: m.entryId, entryName: m.entryName }))
          : undefined;

      // Use combined tags (always includes project tag + manual + auto-extracted)
      const combinedTags = allTags();

      await QueueService.createTask({
        title: taskTitle,
        duration: newTaskDuration(),
        priority: newTaskPriority(),
        isFrog: newTaskIsFrog(),
        dueDate: newTaskDueDate() || undefined,
        tags: combinedTags.length > 0 ? combinedTags : undefined,
        mentions: mentionsData,
      });

      ActivityService.logTaskActivity(
        props.projectTag,
        'task_added',
        `Added task: "${taskTitle}"`,
        { taskDuration: newTaskDuration() }
      );

      log.info('Added task to project');

      // Reset form
      resetTaskForm();
      setShowAddTask(false);

      props.onTaskUpdate();
    } catch (error) {
      log.error('Failed to add task', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMoveEntryToStage = async (entryId: string, stageId: string) => {
    try {
      // Get current stage entries count for ordering
      const stagePositions = props.positions.get(stageId) || [];
      const newOrder = stagePositions.length;

      await LedgerService.moveEntryInProject(entryId, props.projectTag, stageId, newOrder);

      // Log activity
      const entry = props.entries.find((e) => e.id === entryId);
      const stage = props.stages.find((s) => s.id === stageId);
      if (entry && stage) {
        ActivityService.logStageMoved(props.projectTag, entryId, entry.name, 'Inbox', stage.name);
      }

      log.info('Moved entry to stage', { entryId, stageId });
      props.onTaskUpdate(); // Triggers refresh
    } catch (error) {
      log.error('Failed to move entry', error);
    }
  };

  // ==========================================================================
  // MAIN RENDER
  // ==========================================================================

  return (
    <>
      <div
        style={{
          display: 'flex',
          'flex-direction': 'column',
          gap: tempoDesign.spacing.lg,
          height: '100%',
          overflow: 'auto',
        }}
      >
        {/* HEALTH BAR */}
        <CompositionHealthBar
          metadata={props.metadata}
          entries={props.entries}
          tasks={props.tasks}
          stages={props.stages}
          positions={props.positions}
          unpositioned={props.unpositioned}
          recentActivityCount={completedTasks().length}
          previousActivityCount={0}
        />

        {/* ENTITY PIPELINE (Hero) */}
        <section>
          <h3
            style={{
              margin: `0 0 ${tempoDesign.spacing.md} 0`,
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.mutedForeground,
              'text-transform': 'uppercase',
              'letter-spacing': '0.05em',
            }}
          >
            Pipeline ({props.entries.length} entries)
          </h3>

          <Show
            when={props.entries.length > 0 || props.stages.length > 0}
            fallback={
              <div
                style={{
                  padding: tempoDesign.spacing.xl,
                  'text-align': 'center',
                  background: tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.lg,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                <p style={{ margin: 0, 'font-size': tempoDesign.typography.sizes.sm }}>
                  No entries in this project yet.
                </p>
                <p
                  style={{
                    margin: `${tempoDesign.spacing.xs} 0 0`,
                    'font-size': tempoDesign.typography.sizes.xs,
                  }}
                >
                  Tag entries with #{props.projectTag} to add them to the pipeline.
                </p>
              </div>
            }
          >
            <EntityPipelineKanban
              entries={props.entries}
              stages={props.stages}
              positions={props.positions}
              unpositioned={props.unpositioned}
              onEntryClick={props.onEntryClick}
              onMoveToStage={handleMoveEntryToStage}
              compactLimit={4}
              offrampExpanded={props.metadata.offrampExpanded}
              onOfframpExpandedChange={async (expanded) => {
                try {
                  await LedgerService.updateTagMetadata(props.projectTag, {
                    offrampExpanded: expanded,
                  });
                  log.debug('Saved offramp expanded state', { expanded });
                } catch (error) {
                  log.error('Failed to save offramp expanded state', error);
                }
              }}
            />
          </Show>
        </section>

        {/* TASKS (Collapsible Timeline) */}
        <CollapsibleSection
          title="Tasks"
          icon={Timer}
          count={pendingTasks().length}
          subtitle={pendingTasksTime() > 0 ? formatDuration(pendingTasksTime()) : undefined}
          defaultCollapsed={false}
        >
          <div
            style={{
              display: 'flex',
              'flex-direction': 'column',
              gap: tempoDesign.spacing.md,
            }}
          >
            {/* Task Timeline */}
            <TaskTimeline
              tasks={props.tasks}
              onTaskComplete={handleCompleteTask}
              onAddToSession={handleAddToSession}
              onTaskEdit={handleEditTask}
              onTaskDiscard={handleDiscardTask}
              onTaskSchedule={handleScheduleTask}
              onTaskToggleFrog={handleToggleFrog}
              showCompleted={true}
            />

            {/* Add task button / form */}
            <Show
              when={showAddTask()}
              fallback={
                <button
                  onClick={() => setShowAddTask(true)}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.xs,
                    padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`,
                    background: 'transparent',
                    border: `1px dashed ${tempoDesign.colors.cardBorder}`,
                    'border-radius': tempoDesign.radius.md,
                    color: tempoDesign.colors.mutedForeground,
                    'font-size': tempoDesign.typography.sizes.sm,
                    cursor: 'pointer',
                    width: '100%',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = tempoDesign.colors.primary;
                    e.currentTarget.style.color = tempoDesign.colors.primary;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = tempoDesign.colors.cardBorder;
                    e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
                  }}
                >
                  <Plus size={14} />
                  Add task to this project
                </button>
              }
            >
              {/* Full task creation form - POLISHED */}
              <div
                style={{
                  padding: tempoDesign.spacing.lg,
                  background: `linear-gradient(135deg, ${tempoDesign.colors.secondary} 0%, rgba(26, 26, 36, 0.8) 100%)`,
                  'border-radius': tempoDesign.radius.lg,
                  border: `1px solid rgba(255, 255, 255, 0.06)`,
                  'box-shadow': `inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 4px 12px rgba(0, 0, 0, 0.2)`,
                }}
              >
                {/* Title input with mentions - HERO INPUT */}
                <div style={{ 'margin-bottom': tempoDesign.spacing.lg }}>
                  <LedgerMentionInput
                    value={newTaskTitle()}
                    onChange={setNewTaskTitle}
                    placeholder="What needs to be done? Use @ for mentions, # for tags"
                    disabled={isSubmitting()}
                    usePortal={true}
                    enableTagMentions={true}
                  />
                </div>

                {/* Primary options row - Duration, Priority, Due Date */}
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.lg,
                    'flex-wrap': 'wrap',
                    'margin-bottom': tempoDesign.spacing.lg,
                    padding: tempoDesign.spacing.md,
                    background: 'rgba(0, 0, 0, 0.2)',
                    'border-radius': tempoDesign.radius.md,
                  }}
                >
                  {/* Duration */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.sm,
                    }}
                  >
                    <Clock size={16} color={tempoDesign.colors.mutedForeground} />
                    <NeoNumberInput
                      value={newTaskDuration()}
                      onChange={setNewTaskDuration}
                      min={1}
                      max={480}
                      disabled={isSubmitting()}
                      width="55px"
                      suffix="min"
                      aria-label="Duration in minutes"
                    />
                  </div>

                  {/* Vertical divider */}
                  <div
                    style={{
                      width: '1px',
                      height: '24px',
                      background: 'rgba(255, 255, 255, 0.1)',
                    }}
                  />

                  {/* Priority dropdown */}
                  <div>
                    <button
                      ref={priorityButtonRef}
                      type="button"
                      onClick={openPriorityDropdown}
                      disabled={isSubmitting()}
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: tempoDesign.spacing.sm,
                        padding: `8px 12px`,
                        'border-radius': tempoDesign.radius.md,
                        border: `1px solid ${PRIORITY_CONFIG[newTaskPriority()].color}30`,
                        background: PRIORITY_CONFIG[newTaskPriority()].bg,
                        color: PRIORITY_CONFIG[newTaskPriority()].color,
                        'font-size': tempoDesign.typography.sizes.sm,
                        'font-weight': tempoDesign.typography.weights.medium,
                        cursor: isSubmitting() ? 'not-allowed' : 'pointer',
                        transition: `all ${tempoDesign.transitions.fast}`,
                      }}
                    >
                      <div
                        style={{
                          width: '8px',
                          height: '8px',
                          'border-radius': '50%',
                          background: PRIORITY_CONFIG[newTaskPriority()].color,
                        }}
                      />
                      {PRIORITY_CONFIG[newTaskPriority()].label}
                      <CaretDown size={12} />
                    </button>

                    <Show when={showPriorityDropdown()}>
                      <Portal>
                        <div
                          style={{
                            position: 'fixed',
                            top: `${dropdownPos().y}px`,
                            left: `${dropdownPos().x}px`,
                            background: tempoDesign.colors.card,
                            border: `1px solid ${tempoDesign.colors.border}`,
                            'border-radius': tempoDesign.radius.md,
                            'box-shadow': tempoDesign.shadows.lg,
                            'z-index': '10000',
                            'min-width': '120px',
                            overflow: 'hidden',
                          }}
                        >
                          <For each={PRIORITY_ORDER}>
                            {(p) => (
                              <button
                                type="button"
                                onClick={() => {
                                  setNewTaskPriority(p);
                                  setShowPriorityDropdown(false);
                                }}
                                style={{
                                  display: 'flex',
                                  'align-items': 'center',
                                  gap: '10px',
                                  width: '100%',
                                  padding: '10px 14px',
                                  background:
                                    newTaskPriority() === p
                                      ? tempoDesign.colors.secondary
                                      : 'transparent',
                                  border: 'none',
                                  color: PRIORITY_CONFIG[p].color,
                                  'font-size': tempoDesign.typography.sizes.sm,
                                  'font-weight': tempoDesign.typography.weights.medium,
                                  cursor: 'pointer',
                                  'text-align': 'left' as const,
                                  transition: `background ${tempoDesign.transitions.fast}`,
                                }}
                                onMouseEnter={(e) =>
                                  (e.currentTarget.style.background = tempoDesign.colors.secondary)
                                }
                                onMouseLeave={(e) =>
                                  (e.currentTarget.style.background =
                                    newTaskPriority() === p
                                      ? tempoDesign.colors.secondary
                                      : 'transparent')
                                }
                              >
                                <div
                                  style={{
                                    width: '8px',
                                    height: '8px',
                                    'border-radius': '50%',
                                    background: PRIORITY_CONFIG[p].color,
                                  }}
                                />
                                {PRIORITY_CONFIG[p].label}
                              </button>
                            )}
                          </For>
                        </div>
                      </Portal>
                    </Show>
                  </div>

                  {/* Vertical divider */}
                  <div
                    style={{
                      width: '1px',
                      height: '24px',
                      background: 'rgba(255, 255, 255, 0.1)',
                    }}
                  />

                  {/* Due date */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.sm,
                    }}
                  >
                    <CalendarBlank size={16} color={tempoDesign.colors.mutedForeground} />
                    <input
                      type="date"
                      value={newTaskDueDate()}
                      onInput={(e) => setNewTaskDueDate(e.currentTarget.value)}
                      disabled={isSubmitting()}
                      style={{
                        padding: '8px 10px',
                        'border-radius': tempoDesign.radius.md,
                        border: `1px solid ${tempoDesign.colors.input}`,
                        background: tempoDesign.colors.background,
                        color: newTaskDueDate()
                          ? tempoDesign.colors.foreground
                          : tempoDesign.colors.mutedForeground,
                        'font-size': tempoDesign.typography.sizes.sm,
                        'font-family': tempoDesign.typography.fontFamily,
                        outline: 'none',
                      }}
                    />
                  </div>

                  {/* Vertical divider */}
                  <div
                    style={{
                      width: '1px',
                      height: '24px',
                      background: 'rgba(255, 255, 255, 0.1)',
                    }}
                  />

                  {/* Frog toggle - PROMINENT */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '10px',
                      padding: `6px 12px`,
                      'border-radius': tempoDesign.radius.md,
                      background: newTaskIsFrog() ? tempoDesign.colors.frogBg : 'transparent',
                      border: `1px solid ${newTaskIsFrog() ? tempoDesign.colors.frog + '40' : 'transparent'}`,
                      cursor: isSubmitting() ? 'not-allowed' : 'pointer',
                      transition: `all ${tempoDesign.transitions.fast}`,
                    }}
                    onClick={() => !isSubmitting() && setNewTaskIsFrog(!newTaskIsFrog())}
                  >
                    <NeoCheckbox
                      checked={newTaskIsFrog()}
                      onChange={setNewTaskIsFrog}
                      disabled={isSubmitting()}
                      size="sm"
                      variant="frog"
                      aria-label="Mark as frog task"
                    />
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.sm,
                        color: newTaskIsFrog()
                          ? tempoDesign.colors.frog
                          : tempoDesign.colors.secondaryForeground,
                        'font-weight': newTaskIsFrog() ? '600' : '500',
                        'user-select': 'none',
                      }}
                    >
                      Frog
                    </span>
                  </div>
                </div>

                {/* Secondary options row - Tags & Mentions */}
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.md,
                    'margin-bottom': tempoDesign.spacing.md,
                  }}
                >
                  {/* Tags toggle button */}
                  <button
                    type="button"
                    onClick={() => setShowTagInput(!showTagInput())}
                    disabled={isSubmitting()}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.sm,
                      padding: '8px 12px',
                      'border-radius': tempoDesign.radius.md,
                      border: `1px solid ${showTagInput() || allTags().length > 1 ? tempoDesign.colors.primary + '50' : tempoDesign.colors.input}`,
                      background:
                        showTagInput() || allTags().length > 1
                          ? `${tempoDesign.colors.primary}15`
                          : 'transparent',
                      color:
                        showTagInput() || allTags().length > 1
                          ? tempoDesign.colors.primary
                          : tempoDesign.colors.mutedForeground,
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-weight': tempoDesign.typography.weights.medium,
                      cursor: isSubmitting() ? 'not-allowed' : 'pointer',
                      transition: `all ${tempoDesign.transitions.fast}`,
                    }}
                  >
                    <Tag size={14} />
                    Tags{allTags().length > 1 ? ` (${allTags().length})` : ''}
                  </button>

                  {/* Mentions info (read-only display) */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.sm,
                      padding: '8px 12px',
                      'border-radius': tempoDesign.radius.md,
                      border: `1px solid ${displayMentions().length > 0 ? tempoDesign.colors.primary + '50' : tempoDesign.colors.input}`,
                      background:
                        displayMentions().length > 0
                          ? `${tempoDesign.colors.primary}15`
                          : 'transparent',
                      color:
                        displayMentions().length > 0
                          ? tempoDesign.colors.primary
                          : tempoDesign.colors.mutedForeground,
                      'font-size': tempoDesign.typography.sizes.sm,
                      opacity: displayMentions().length > 0 ? 1 : 0.6,
                    }}
                  >
                    <At size={14} />
                    Mentions{displayMentions().length > 0 ? ` (${displayMentions().length})` : ''}
                  </div>
                </div>

                {/* Tags display section (always shows project tag + any auto-extracted + manual) */}
                <Show when={allTags().length > 0}>
                  <div
                    style={{
                      'margin-bottom': tempoDesign.spacing.md,
                      padding: tempoDesign.spacing.md,
                      background: 'rgba(0, 0, 0, 0.15)',
                      'border-radius': tempoDesign.radius.md,
                      border: `1px solid rgba(255, 255, 255, 0.04)`,
                    }}
                  >
                    <div
                      style={{
                        'font-size': '11px',
                        color: tempoDesign.colors.mutedForeground,
                        'margin-bottom': tempoDesign.spacing.sm,
                        'font-weight': tempoDesign.typography.weights.medium,
                        'text-transform': 'uppercase',
                        'letter-spacing': '0.05em',
                      }}
                    >
                      Tags {autoExtractedTags().length > 0 && '(includes # from title)'}
                    </div>
                    <TagChipGroup
                      tags={allTags()}
                      onRemove={(tag) => {
                        // Only allow removing manual tags, not project tag or auto-extracted
                        if (
                          tag.toLowerCase() !== props.projectTag.toLowerCase() &&
                          !autoExtractedTags().includes(tag)
                        ) {
                          handleRemoveTag(tag);
                        }
                      }}
                      size="sm"
                    />
                  </div>
                </Show>

                {/* Manual tag input section */}
                <Show when={showTagInput()}>
                  <div
                    style={{
                      'margin-bottom': tempoDesign.spacing.md,
                      padding: tempoDesign.spacing.md,
                      background: 'rgba(0, 0, 0, 0.15)',
                      'border-radius': tempoDesign.radius.md,
                      border: `1px solid rgba(255, 255, 255, 0.04)`,
                    }}
                  >
                    <TagAutocomplete
                      value={tagInput()}
                      onInput={setTagInput}
                      onSelect={handleAddTag}
                      onSubmit={() => {
                        if (tagInput().trim()) {
                          handleAddTag(tagInput());
                        }
                      }}
                      existingTags={allTags()}
                      placeholder="Add a tag..."
                      disabled={isSubmitting()}
                    />
                  </div>
                </Show>

                {/* Mentions display section (auto-extracted from title) */}
                <Show when={displayMentions().length > 0}>
                  <div
                    style={{
                      'margin-bottom': tempoDesign.spacing.md,
                      padding: tempoDesign.spacing.md,
                      background: 'rgba(0, 0, 0, 0.15)',
                      'border-radius': tempoDesign.radius.md,
                      border: `1px solid rgba(255, 255, 255, 0.04)`,
                    }}
                  >
                    <div
                      style={{
                        'font-size': '11px',
                        color: tempoDesign.colors.mutedForeground,
                        'margin-bottom': tempoDesign.spacing.sm,
                        'font-weight': tempoDesign.typography.weights.medium,
                        'text-transform': 'uppercase',
                        'letter-spacing': '0.05em',
                      }}
                    >
                      Mentions (from @ in title)
                    </div>
                    <MentionChipGroup mentions={displayMentions()} size="sm" />
                  </div>
                </Show>

                {/* Action buttons - HERO CTA */}
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.md,
                    'padding-top': tempoDesign.spacing.md,
                    'border-top': `1px solid rgba(255, 255, 255, 0.05)`,
                  }}
                >
                  <button
                    type="button"
                    onClick={handleAddTask}
                    disabled={!newTaskTitle().trim() || isSubmitting()}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      gap: tempoDesign.spacing.sm,
                      padding: `10px ${tempoDesign.spacing.xl}`,
                      'border-radius': tempoDesign.radius.md,
                      border: 'none',
                      background:
                        !newTaskTitle().trim() || isSubmitting()
                          ? tempoDesign.colors.secondary
                          : `linear-gradient(135deg, ${tempoDesign.colors.primary} 0%, ${tempoDesign.colors.primaryHover} 100%)`,
                      color: tempoDesign.colors.primaryForeground,
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-weight': tempoDesign.typography.weights.semibold,
                      cursor: !newTaskTitle().trim() || isSubmitting() ? 'not-allowed' : 'pointer',
                      opacity: !newTaskTitle().trim() || isSubmitting() ? 0.5 : 1,
                      transition: `all ${tempoDesign.transitions.fast}`,
                      'box-shadow':
                        !newTaskTitle().trim() || isSubmitting()
                          ? 'none'
                          : `0 4px 12px rgba(94, 106, 210, 0.3)`,
                    }}
                  >
                    <Plus size={16} weight="bold" />
                    {isSubmitting() ? 'Adding...' : 'Add Task'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowAddTask(false);
                      resetTaskForm();
                    }}
                    disabled={isSubmitting()}
                    style={{
                      padding: `10px ${tempoDesign.spacing.lg}`,
                      'border-radius': tempoDesign.radius.md,
                      border: `1px solid rgba(255, 255, 255, 0.1)`,
                      background: 'transparent',
                      color: tempoDesign.colors.mutedForeground,
                      'font-size': tempoDesign.typography.sizes.sm,
                      cursor: 'pointer',
                      transition: `all ${tempoDesign.transitions.fast}`,
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </Show>
          </div>
        </CollapsibleSection>

        {/* NOTES (Collapsible) */}
        <CollapsibleSection title="Notes" icon={NotePencil} defaultCollapsed={true}>
          <CompositionNotes projectTag={props.projectTag} onCommentAdded={props.onTaskUpdate} />
        </CollapsibleSection>
      </div>

      {/* Add to Session Modal */}
      <AddToSessionModal
        isOpen={showAddToSessionModal()}
        task={selectedTaskForSession()}
        onClose={() => {
          setShowAddToSessionModal(false);
          setSelectedTaskForSession(null);
        }}
        onSuccess={handleAddToSessionSuccess}
      />

      {/* Edit Task Modal */}
      <EditTaskModal
        isOpen={!!editingTask()}
        task={editingTask()}
        onClose={() => setEditingTask(null)}
        onUpdated={() => {
          setEditingTask(null);
          props.onTaskUpdate();
        }}
        onDeleted={() => {
          setEditingTask(null);
          props.onTaskUpdate();
        }}
      />
    </>
  );
};

export default CompositionPlanView;
