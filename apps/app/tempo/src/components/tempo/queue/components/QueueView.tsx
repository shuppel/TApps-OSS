/**
 * QueueView - Main page component for The Queue tab
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  createSignal,
  createEffect,
  createMemo,
  createSelector,
  For,
  Show,
  onMount,
  onCleanup,
} from 'solid-js';
import { useMobile } from '../../../tenure/lib/use-mobile';
import { VirtualList } from '../../../common/VirtualList';
import { Portal } from 'solid-js/web';
import { subscribeToTempoSync } from '@shared/sync';
import {
  Tray,
  Upload,
  CalendarBlank,
  Funnel,
  ListBullets,
  SquaresFour,
  Tag,
  X,
  CaretDown,
  Lightning,
  Clock,
  Rocket,
  ArrowsDownUp,
  Calendar,
  Trash,
  Rows,
  Columns,
  Plus,
} from 'phosphor-solid';
import { Button } from '../../ui/button';
import { NeoCheckbox } from '../../ui/neo-checkbox';
import {
  DragDropProvider,
  DragDropSensors,
  createDroppable,
  closestCenter,
} from '@thisbeyond/solid-dnd';
import { tempoDesign } from '../../theme/tempo-design';
import { FrogIcon } from '../../ui/icons';
import { logger } from '@shared/auth';
import type { TaskPriority } from '../../lib/types';
import {
  type QueueTask,
  type QueueViewMode,
  type QueueSortMode,
  type SmartBucket,
  PRIORITY_CONFIG,
  PRIORITY_ORDER,
  SMART_BUCKET_CONFIG,
  SMART_BUCKET_ORDER,
  SORT_MODE_CONFIG,
  formatDuration,
  getSmartBucket,
  compareTasksBySort,
} from '../types';
import { QueueService } from '../services/queue.service';
import { QueueTaskCard } from './QueueTaskCard';
import { FrogTaskCard } from './FrogTaskCard';
import { QuickAddTask } from './QuickAddTask';
import { BulkImportModal } from './BulkImportModal';
import { PlanSessionPanel } from './PlanSessionPanel';
import { EditTaskModal } from './EditTaskModal';
import { MobileAddTaskForm } from './MobileAddTaskForm';
import { FrogConfirmModal } from './FrogConfirmModal';
import { DiscardConfirmModal } from './DiscardConfirmModal';
import { BatchDiscardConfirmModal } from './BatchDiscardConfirmModal';
import { tempoToast } from '../../ui/toast-store';
import {
  injectAuroraStyles,
  auroraBackgroundStyle,
  floatingOrbStyle,
  contentWrapperStyle,
} from '../../ui/aurora-effects';
import { TagChipGroup } from '../../shared';
import { getLocalToday, getLocalTomorrow } from '../../lib/date-utils';
import { Grid } from '@shared/ui';
import { haptics } from '@/lib/haptics';
import {
  MobileQueueToolbar,
  MobileQueueTaskCard,
  MobileQueueSortSheet,
  MobileQueueFilterSheet,
  MobileQueueSelectionBar,
  type QueueGroupBy,
} from './mobile';

/** Grouping mode for the queue view */
type GroupByMode = 'priority' | 'tag' | 'smart';

/** localStorage keys for persisting view preferences */
const STORAGE_KEYS = {
  sortMode: 'tempo_queue_sort_mode',
  groupBy: 'tempo_queue_group_by',
  columnCount: 'tempo_queue_column_count',
} as const;

/** Get persisted sort mode from localStorage */
function getPersistedSortMode(): QueueSortMode {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.sortMode);
    if (stored && ['smart', 'newest', 'oldest', 'quick-wins', 'deep-work'].includes(stored)) {
      return stored as QueueSortMode;
    }
  } catch {
    // localStorage not available
  }
  return 'smart';
}

/** Get persisted group mode from localStorage */
function getPersistedGroupBy(): GroupByMode {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.groupBy);
    if (stored && ['priority', 'tag', 'smart'].includes(stored)) {
      return stored as GroupByMode;
    }
  } catch {
    // localStorage not available
  }
  return 'priority';
}

/** Get persisted column count from localStorage (1 or 2) */
function getPersistedColumnCount(): 1 | 2 {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.columnCount);
    if (stored === '1' || stored === '2') {
      return parseInt(stored, 10) as 1 | 2;
    }
  } catch {
    // localStorage not available
  }
  return 2; // Default to 2 columns
}

const log = logger.create('QueueView');

export const QueueView: Component = () => {
  const isMobile = useMobile();

  // Data state
  const [tasks, setTasks] = createSignal<QueueTask[]>([]);
  const [isLoading, setIsLoading] = createSignal(true);

  // UI state - Force list view on mobile (board view is not usable on mobile)
  const [viewMode, setViewMode] = createSignal<QueueViewMode>(isMobile() ? 'list' : 'list');

  // Reset to list view when switching to mobile
  createEffect(() => {
    if (isMobile() && viewMode() === 'kanban') {
      setViewMode('list');
    }
  });
  const [filterTags, setFilterTags] = createSignal<string[]>([]);
  const [groupBy, setGroupBy] = createSignal<GroupByMode>(getPersistedGroupBy());
  const [sortMode, setSortMode] = createSignal<QueueSortMode>(getPersistedSortMode());
  const [columnCount, setColumnCount] = createSignal<1 | 2>(getPersistedColumnCount());
  const [showTagFilter, setShowTagFilter] = createSignal(false);
  const [showSortDropdown, setShowSortDropdown] = createSignal(false);
  const [sortDropdownPos, setSortDropdownPos] = createSignal({ x: 0, y: 0 });
  const [showBulkImport, setShowBulkImport] = createSignal(false);
  const [showPlanSession, setShowPlanSession] = createSignal(false);
  const [editingTask, setEditingTask] = createSignal<QueueTask | null>(null);
  const [showMobileAddTask, setShowMobileAddTask] = createSignal(false);
  let sortButtonRef: HTMLButtonElement | undefined;

  // Drag state
  const [draggedTaskId, setDraggedTaskId] = createSignal<string | null>(null);

  // Collapsed columns state for kanban view (stores column keys that are collapsed)
  const [collapsedColumns, setCollapsedColumns] = createSignal<Set<string>>(new Set());

  // Frog confirmation modal state
  const [pendingFrogTask, setPendingFrogTask] = createSignal<QueueTask | null>(null);
  const [showFrogConfirm, setShowFrogConfirm] = createSignal(false);

  // Discard confirmation modal state
  const [pendingDiscardTask, setPendingDiscardTask] = createSignal<QueueTask | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = createSignal(false);

  // Batch selection state
  const [selectedTaskIds, setSelectedTaskIds] = createSignal<Set<string>>(new Set());
  const [showBatchDiscardConfirm, setShowBatchDiscardConfirm] = createSignal(false);
  const [batchDiscardCount, setBatchDiscardCount] = createSignal(0);

  // Mobile-specific UI state
  const [showMobileSortSheet, setShowMobileSortSheet] = createSignal(false);
  const [showMobileFilterSheet, setShowMobileFilterSheet] = createSignal(false);
  const [selectionMode, setSelectionMode] = createSignal(false);

  // Selection helper functions - use createSelector for efficient reactivity
  const isTaskSelected = createSelector(selectedTaskIds, (taskId: string, selectedIds) =>
    selectedIds.has(taskId)
  );

  const handleSelectTask = (taskId: string, selected: boolean) => {
    setSelectedTaskIds((prev) => {
      const newSet = new Set(prev);
      if (selected) {
        newSet.add(taskId);
      } else {
        newSet.delete(taskId);
      }
      return newSet;
    });
  };

  const handleSelectAll = (selected: boolean) => {
    if (selected) {
      // Select all visible (filtered) tasks
      const allIds = new Set<string>(filteredTasks().map((t) => t.id));
      setSelectedTaskIds(allIds);
    } else {
      setSelectedTaskIds(new Set<string>());
    }
  };

  const handleClearSelection = () => {
    setSelectedTaskIds(new Set<string>());
  };

  const toggleColumnCollapse = (columnKey: string) => {
    setCollapsedColumns((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(columnKey)) {
        newSet.delete(columnKey);
      } else {
        newSet.add(columnKey);
      }
      return newSet;
    });
  };

  const isColumnCollapsed = (columnKey: string) => collapsedColumns().has(columnKey);

  // =========================================================================
  // DATA LOADING
  // =========================================================================

  const loadTasks = async () => {
    try {
      const loaded = await QueueService.getBacklogTasks();
      setTasks(loaded);
    } catch (error) {
      log.error('Failed to load tasks', error);
    } finally {
      setIsLoading(false);
    }
  };

  onMount(async () => {
    // Try to migrate from old storage
    await QueueService.migrateFromOldStorage();
    await loadTasks();

    // Listen for sync updates from other tabs/devices (centralized via StorageEventBus)
    const unsubscribeSync = subscribeToTempoSync(() => {
      log.debug('Sync update detected, reloading tasks');
      void loadTasks();
    });
    onCleanup(() => unsubscribeSync());
  });

  // Inject aurora animation styles
  createEffect(() => {
    injectAuroraStyles();
  });

  // Persist sort mode changes
  createEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.sortMode, sortMode());
    } catch {
      // localStorage not available
    }
  });

  // Persist group mode changes
  createEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.groupBy, groupBy());
    } catch {
      // localStorage not available
    }
  });

  // Persist column count changes
  createEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.columnCount, columnCount().toString());
    } catch {
      // localStorage not available
    }
  });

  // Computed grid template columns based on mobile state and user column preference
  // Mobile: always 1 column for touch-friendly layout
  // Desktop: respects user's 1 or 2 column preference with auto-fit
  const taskGridColumns = () => {
    if (isMobile()) return '1fr';
    if (columnCount() === 1) return '1fr';
    return 'repeat(auto-fit, minmax(min(100%, 480px), 1fr))';
  };

  // Close sort dropdown when clicking outside
  createEffect(() => {
    if (showSortDropdown()) {
      const handleClickOutside = (e: MouseEvent) => {
        if (sortButtonRef && !sortButtonRef.contains(e.target as Node)) {
          setShowSortDropdown(false);
        }
      };
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  });

  // =========================================================================
  // SORT DROPDOWN HELPERS
  // =========================================================================

  const openSortDropdown = () => {
    if (sortButtonRef) {
      const rect = sortButtonRef.getBoundingClientRect();
      setSortDropdownPos({
        x: rect.right - 160, // Align right edge
        y: rect.bottom + 4,
      });
    }
    setShowSortDropdown(true);
  };

  const SORT_OPTIONS: { value: QueueSortMode; label: string; icon: typeof Lightning }[] = [
    { value: 'smart', label: 'Smart', icon: Lightning },
    { value: 'newest', label: 'Newest First', icon: Clock },
    { value: 'oldest', label: 'Oldest First', icon: Clock },
    { value: 'quick-wins', label: 'Quick Wins', icon: Rocket },
    { value: 'deep-work', label: 'Deep Work', icon: Clock },
  ];

  // =========================================================================
  // COMPUTED VALUES
  // =========================================================================

  // Get all unique tags from tasks (used for filter UI)
  const allTags = createMemo(() => {
    const tagSet = new Set<string>();
    for (const task of tasks()) {
      if (task.tags) {
        for (const tag of task.tags) {
          tagSet.add(tag);
        }
      }
    }
    return Array.from(tagSet).sort();
  });

  // Base filtered tasks - applies tag filter to ALL tasks (including frogs)
  // This is the foundation for all groupings
  const filteredTasks = createMemo(() => {
    const selectedTags = filterTags();
    if (selectedTags.length === 0) return tasks();
    return tasks().filter((task) => {
      if (!task.tags || task.tags.length === 0) return false;
      return selectedTags.every((tag) => task.tags!.includes(tag));
    });
  });

  // For priority grouping: separate frogs from regular tasks
  // Frogs get their own "Pond" section in priority view
  const frogTasks = createMemo(() => {
    const currentSortMode = sortMode();
    return filteredTasks()
      .filter((t) => t.isFrog)
      .sort((a, b) => compareTasksBySort(a, b, currentSortMode));
  });

  const regularTasks = createMemo(() => filteredTasks().filter((t) => !t.isFrog));

  // Group by priority (excludes frogs - they go in the Pond for priority view)
  const tasksByPriority = createMemo(() => {
    const grouped: Record<TaskPriority, QueueTask[]> = {
      urgent: [],
      high: [],
      medium: [],
      low: [],
    };

    for (const task of regularTasks()) {
      grouped[task.priority].push(task);
    }

    // Sort each group by current sort mode
    const currentSortMode = sortMode();
    for (const priority of PRIORITY_ORDER) {
      grouped[priority].sort((a, b) => compareTasksBySort(a, b, currentSortMode));
    }

    return grouped;
  });

  // Group tasks by tag for tag view (includes frogs)
  const tasksByTag = createMemo(() => {
    const grouped: Record<string, QueueTask[]> = {};
    const untagged: QueueTask[] = [];

    for (const task of filteredTasks()) {
      if (!task.tags || task.tags.length === 0) {
        untagged.push(task);
      } else {
        // Add task to each of its tag groups
        for (const tag of task.tags) {
          if (!grouped[tag]) grouped[tag] = [];
          grouped[tag].push(task);
        }
      }
    }

    // Sort each group by current sort mode
    const currentSortMode = sortMode();
    for (const tag of Object.keys(grouped)) {
      grouped[tag].sort((a, b) => compareTasksBySort(a, b, currentSortMode));
    }
    untagged.sort((a, b) => compareTasksBySort(a, b, currentSortMode));

    return { grouped, untagged };
  });

  // Group tasks by smart bucket (includes frogs)
  const tasksBySmartBucket = createMemo(() => {
    const grouped: Record<SmartBucket, QueueTask[]> = {
      'do-now': [],
      'do-soon': [],
      backburner: [],
      stale: [],
    };

    for (const task of filteredTasks()) {
      const bucket = getSmartBucket(task);
      grouped[bucket].push(task);
    }

    // Sort each bucket by current sort mode
    const currentSortMode = sortMode();
    for (const bucket of SMART_BUCKET_ORDER) {
      grouped[bucket].sort((a, b) => compareTasksBySort(a, b, currentSortMode));
    }

    return grouped;
  });

  // Stats (uses filtered tasks when filters are active)
  const stats = createMemo(() => {
    const displayTasks = filteredTasks();
    const allTasks = tasks();
    return {
      total: allTasks.length,
      displayed: displayTasks.length,
      frogs: displayTasks.filter((t) => t.isFrog).length,
      totalDuration: displayTasks.reduce((sum, t) => sum + t.duration, 0),
      overdue: displayTasks.filter((t) => t.dueDate && t.dueDate < getLocalToday()).length,
      isFiltered: filterTags().length > 0,
    };
  });

  // =========================================================================
  // HANDLERS
  // =========================================================================

  const handleAddTask = async (data: {
    title: string;
    duration: number;
    priority: TaskPriority;
    isFrog: boolean;
    dueDate?: string;
    tags?: string[];
  }) => {
    try {
      await QueueService.createTask(data);
      await loadTasks();
    } catch (error) {
      log.error('Failed to add task', error);
      throw error;
    }
  };

  const handleTagClick = (tag: string) => {
    const current = filterTags();
    if (current.includes(tag)) {
      // Remove tag from filter
      setFilterTags(current.filter((t) => t !== tag));
    } else {
      // Add tag to filter
      setFilterTags([...current, tag]);
    }
  };

  const handleClearTagFilters = () => {
    setFilterTags([]);
  };

  const handleBulkImport = async (lines: string[], defaultPriority: TaskPriority) => {
    try {
      const created = await QueueService.createBulkTasks(lines, defaultPriority);
      await loadTasks();
      return created.length;
    } catch (error) {
      log.error('Failed to bulk import', error);
      throw error;
    }
  };

  const handleScheduleTask = async (taskId: string, date: string) => {
    try {
      const result = await QueueService.addTaskToSession(taskId, date);

      if (result.success) {
        tempoToast.success(result.message);
        await loadTasks();
      } else {
        tempoToast.error(result.message);
      }
    } catch (error) {
      log.error('Failed to schedule task', error);
      tempoToast.error('Failed to schedule task');
    }
  };

  const handleDiscardTask = (taskId: string) => {
    // Find the task and show confirmation modal
    const task = tasks().find((t) => t.id === taskId);
    if (task) {
      setPendingDiscardTask(task);
      setShowDiscardConfirm(true);
    }
  };

  const handleConfirmDiscard = async () => {
    const task = pendingDiscardTask();
    if (!task) return;

    try {
      await QueueService.discardTask(task.id);
      await loadTasks();

      // Show toast with undo option (30 seconds)
      tempoToast.show({
        type: 'info',
        message: `"${task.title}" discarded`,
        duration: 30000,
        action: {
          label: 'Undo',
          onClick: async () => {
            try {
              await QueueService.undoDiscard(task.id);
              await loadTasks();
              tempoToast.success('Task restored');
            } catch (error) {
              log.error('Failed to undo discard', error);
              tempoToast.error('Failed to restore task');
            }
          },
        },
      });
    } catch (error) {
      log.error('Failed to discard task', error);
      tempoToast.error('Failed to discard task');
    }

    setPendingDiscardTask(null);
    setShowDiscardConfirm(false);
  };

  const handleCancelDiscard = () => {
    setPendingDiscardTask(null);
    setShowDiscardConfirm(false);
  };

  // Batch scheduling - unified handler
  const handleBatchSchedule = async (date: string, label: string) => {
    const selectedIds = Array.from(selectedTaskIds());
    let successCount = 0;
    let failCount = 0;

    for (const taskId of selectedIds) {
      try {
        const result = await QueueService.addTaskToSession(taskId, date);
        if (result.success) successCount++;
        else failCount++;
      } catch {
        failCount++;
      }
    }

    if (successCount > 0) {
      tempoToast.success(`Scheduled ${successCount} task${successCount > 1 ? 's' : ''} ${label}`);
      await loadTasks();
    }
    if (failCount > 0) {
      tempoToast.error(`Failed to schedule ${failCount} task${failCount > 1 ? 's' : ''}`);
    }

    handleClearSelection();
  };

  // Batch discard - show confirmation modal
  const handleBatchDiscard = () => {
    setBatchDiscardCount(selectedTaskIds().size);
    setShowBatchDiscardConfirm(true);
  };

  // Handle confirmed batch discard
  const handleConfirmBatchDiscard = async () => {
    const selectedIds = Array.from(selectedTaskIds());
    let successCount = 0;

    for (const taskId of selectedIds) {
      try {
        await QueueService.discardTask(taskId);
        successCount++;
      } catch {
        // Continue with other tasks
      }
    }

    if (successCount > 0) {
      tempoToast.show({
        type: 'info',
        message: `${successCount} task${successCount > 1 ? 's' : ''} discarded`,
        duration: 30000,
      });
      await loadTasks();
    }

    handleClearSelection();
    setShowBatchDiscardConfirm(false);
  };

  const handleCancelBatchDiscard = () => {
    setShowBatchDiscardConfirm(false);
  };

  const handleToggleFrog = async (taskId: string) => {
    try {
      await QueueService.toggleFrog(taskId);
      await loadTasks();
    } catch (error) {
      log.error('Failed to toggle frog', error);
    }
  };

  const handlePriorityChange = async (taskId: string, priority: TaskPriority) => {
    try {
      await QueueService.updatePriority(taskId, priority);
      await loadTasks();
    } catch (error) {
      log.error('Failed to update priority', error);
    }
  };

  const handleEditTask = (task: QueueTask) => {
    setEditingTask(task);
  };

  const handleCompleteTask = async (taskId: string) => {
    try {
      await QueueService.completeTaskToToday(taskId);
      await loadTasks();
    } catch (error) {
      log.error('Failed to complete task', error);
    }
  };

  // =========================================================================
  // DRAG AND DROP HANDLERS
  // =========================================================================

  const handleDragEnd = async ({
    draggable,
    droppable,
  }: {
    draggable: { id: string | number };
    droppable?: { id: string | number } | null;
  }) => {
    setDraggedTaskId(null);

    if (!droppable) return;

    const taskId = String(draggable.id);
    const dropZone = String(droppable.id);

    // Find the dragged task
    const task = tasks().find((t) => t.id === taskId);
    if (!task) return;

    // Check if dropping into pond (frog zone) - only in priority view
    if (dropZone === 'pond' && !task.isFrog) {
      // Show frog confirmation modal
      setPendingFrogTask(task);
      setShowFrogConfirm(true);
      return;
    }

    // Check if dropping into a priority column
    if (['urgent', 'high', 'medium', 'low'].includes(dropZone)) {
      const newPriority = dropZone as TaskPriority;
      if (task.priority !== newPriority || task.isFrog) {
        try {
          // If task was a frog, remove frog status when moving to priority column
          if (task.isFrog) {
            await QueueService.updateTask(taskId, { isFrog: false, priority: newPriority });
          } else {
            await QueueService.updatePriority(taskId, newPriority);
          }
          await loadTasks();
        } catch (error) {
          log.error('Failed to move task', error);
        }
      }
    }
  };

  const handleConfirmFrog = async () => {
    const task = pendingFrogTask();
    if (!task) return;

    try {
      await QueueService.updateTask(task.id, { isFrog: true });
      await loadTasks();
    } catch (error) {
      log.error('Failed to mark as frog', error);
    }

    setPendingFrogTask(null);
    setShowFrogConfirm(false);
  };

  const handleCancelFrog = () => {
    setPendingFrogTask(null);
    setShowFrogConfirm(false);
  };

  // =========================================================================
  // RENDER
  // =========================================================================

  return (
    <DragDropProvider onDragEnd={handleDragEnd} collisionDetector={closestCenter}>
      <DragDropSensors>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            gap: '24px',
            position: 'relative',
            // Mobile: Fill available height
            height: isMobile() ? '100%' : 'auto',
            'min-height': isMobile() ? '100%' : 'auto',
          }}
        >
          {/* Aurora Background - Subtle atmospheric gradient */}
          <div style={auroraBackgroundStyle} />

          {/* Floating orb for extra atmosphere */}
          <div style={floatingOrbStyle} />

          {/* Content wrapper with relative positioning */}
          <div
            style={{
              ...contentWrapperStyle,
              // Mobile: Fill available height
              flex: isMobile() ? '1' : '0 0 auto',
              height: isMobile() ? '100%' : 'auto',
              'min-height': isMobile() ? '100%' : 'auto',
            }}
          >
            {/* ============================================================== */}
            {/* MOBILE HEADER - Uses MobileQueueToolbar component */}
            {/* ============================================================== */}
            <Show when={isMobile()}>
              <MobileQueueToolbar
                stats={{
                  total: stats().total,
                  totalDuration: stats().totalDuration,
                  filterCount: filterTags().length,
                }}
                sortMode={sortMode()}
                onSortClick={() => setShowMobileSortSheet(true)}
                onFilterClick={() => setShowMobileFilterSheet(true)}
                onPlanClick={() => setShowPlanSession(true)}
                disabled={stats().total === 0}
              />
            </Show>

            {/* ============================================================== */}
            {/* DESKTOP HEADER - Original implementation */}
            {/* ============================================================== */}
            <Show when={!isMobile()}>
              <div>
                {/* Header */}
                <div
                  style={{
                    display: 'flex',
                    'justify-content': 'space-between',
                    'align-items': 'flex-start',
                    gap: '20px',
                    padding: '0 4px',
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <h1
                      style={{
                        margin: '0 0 8px 0',
                        'font-size': tempoDesign.typography.sizes['2xl'],
                        'font-weight': tempoDesign.typography.weights.bold,
                        color: tempoDesign.colors.foreground,
                        'letter-spacing': '-0.02em',
                        'text-shadow': '0 2px 12px rgba(94, 106, 210, 0.3)',
                      }}
                    >
                      The Queue
                    </h1>
                    <p
                      style={{
                        margin: 0,
                        'font-size': tempoDesign.typography.sizes.base,
                        color: tempoDesign.colors.mutedForeground,
                        'line-height': tempoDesign.typography.lineHeights.relaxed,
                      }}
                    >
                      <Show
                        when={stats().isFiltered}
                        fallback={
                          <>
                            {stats().total} tasks &middot; {formatDuration(stats().totalDuration)}{' '}
                            total
                            <Show when={stats().frogs > 0}> &middot; {stats().frogs} frogs</Show>
                          </>
                        }
                      >
                        {stats().displayed} of {stats().total} tasks &middot;{' '}
                        {formatDuration(stats().totalDuration)}
                        <Show when={stats().frogs > 0}> &middot; {stats().frogs} frogs</Show>
                      </Show>
                    </p>
                  </div>

                  {/* Desktop Actions */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                      'flex-wrap': 'nowrap',
                      'justify-content': 'flex-end',
                    }}
                  >
                    {/* Sort dropdown */}
                    <div style={{ position: 'relative' }}>
                      <button
                        ref={sortButtonRef}
                        type="button"
                        data-onboarding-id="tempo-queue-sort"
                        onClick={(e) => {
                          e.stopPropagation();
                          openSortDropdown();
                        }}
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: isMobile() ? '4px' : '6px',
                          padding: isMobile() ? '6px 8px' : '8px 12px',
                          height: isMobile() ? '32px' : '36px',
                          'border-radius': tempoDesign.radius.md,
                          border: `1px solid ${tempoDesign.colors.border}`,
                          background: 'rgba(255, 255, 255, 0.03)',
                          'backdrop-filter': 'blur(8px)',
                          color: tempoDesign.colors.foreground,
                          'font-size': tempoDesign.typography.sizes.xs,
                          'font-weight': '500',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          'min-width': isMobile() ? '44px' : 'auto',
                          'min-height': isMobile() ? '44px' : '36px',
                        }}
                        aria-label={`Sort by ${SORT_MODE_CONFIG[sortMode()].label}`}
                      >
                        <ArrowsDownUp size={isMobile() ? 16 : 14} />
                        <Show when={!isMobile()}>{SORT_MODE_CONFIG[sortMode()].shortLabel}</Show>
                        <CaretDown size={10} />
                      </button>

                      {/* Sort dropdown menu */}
                      <Show when={showSortDropdown()}>
                        <Portal>
                          <div
                            onClick={(e) => e.stopPropagation()}
                            style={{
                              position: 'fixed',
                              top: isMobile() ? 'auto' : `${sortDropdownPos().y}px`,
                              bottom: isMobile() ? '0' : 'auto',
                              left: isMobile() ? '0' : `${sortDropdownPos().x}px`,
                              right: isMobile() ? '0' : 'auto',
                              width: isMobile() ? '100%' : 'auto',
                              'min-width': isMobile() ? 'auto' : '160px',
                              'max-height': isMobile() ? '70vh' : 'auto',
                              background: tempoDesign.colors.card,
                              border: isMobile()
                                ? 'none'
                                : `1px solid ${tempoDesign.colors.cardBorder}`,
                              'border-radius': isMobile()
                                ? `${tempoDesign.radius.lg} ${tempoDesign.radius.lg} 0 0`
                                : tempoDesign.radius.md,
                              'box-shadow': tempoDesign.shadows.lg,
                              'z-index': 10000,
                              overflow: 'hidden',
                            }}
                          >
                            {/* Mobile handle bar */}
                            <Show when={isMobile()}>
                              <div
                                style={{
                                  display: 'flex',
                                  'align-items': 'center',
                                  'justify-content': 'center',
                                  padding: '12px',
                                  'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                                }}
                              >
                                <div
                                  style={{
                                    width: '40px',
                                    height: '4px',
                                    'border-radius': '2px',
                                    background: tempoDesign.colors.muted,
                                  }}
                                />
                              </div>
                              <div
                                style={{
                                  padding: '12px 16px',
                                  'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                                }}
                              >
                                <span
                                  style={{
                                    'font-size': tempoDesign.typography.sizes.lg,
                                    'font-weight': tempoDesign.typography.weights.semibold,
                                    color: tempoDesign.colors.foreground,
                                  }}
                                >
                                  Sort By
                                </span>
                              </div>
                            </Show>
                            <For each={SORT_OPTIONS}>
                              {(option) => {
                                const Icon = option.icon;
                                const isSelected = () => sortMode() === option.value;
                                return (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSortMode(option.value);
                                      setShowSortDropdown(false);
                                    }}
                                    style={{
                                      display: 'flex',
                                      'align-items': 'center',
                                      gap: isMobile() ? '12px' : '8px',
                                      width: '100%',
                                      padding: isMobile() ? '16px' : '10px 12px',
                                      background: isSelected()
                                        ? tempoDesign.colors.secondary
                                        : 'transparent',
                                      border: 'none',
                                      color: isSelected()
                                        ? tempoDesign.colors.primary
                                        : tempoDesign.colors.foreground,
                                      'font-size': isMobile()
                                        ? tempoDesign.typography.sizes.base
                                        : tempoDesign.typography.sizes.sm,
                                      'font-weight': isSelected() ? '500' : '400',
                                      cursor: 'pointer',
                                      'text-align': 'left',
                                      'min-height': isMobile() ? '56px' : 'auto',
                                    }}
                                    onMouseEnter={(e) => {
                                      if (!isSelected()) {
                                        e.currentTarget.style.background = tempoDesign.colors.muted;
                                      }
                                    }}
                                    onMouseLeave={(e) => {
                                      if (!isSelected()) {
                                        e.currentTarget.style.background = 'transparent';
                                      }
                                    }}
                                  >
                                    <Icon
                                      size={isMobile() ? 20 : 14}
                                      weight={isSelected() ? 'fill' : 'regular'}
                                    />
                                    {option.label}
                                  </button>
                                );
                              }}
                            </For>
                            {/* Mobile close button */}
                            <Show when={isMobile()}>
                              <div
                                style={{
                                  padding: '16px',
                                  'border-top': `1px solid ${tempoDesign.colors.border}`,
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={() => setShowSortDropdown(false)}
                                  style={{
                                    width: '100%',
                                    padding: '14px',
                                    'border-radius': tempoDesign.radius.md,
                                    border: 'none',
                                    background: tempoDesign.colors.muted,
                                    color: tempoDesign.colors.foreground,
                                    'font-size': tempoDesign.typography.sizes.base,
                                    'font-weight': '500',
                                    cursor: 'pointer',
                                  }}
                                >
                                  Cancel
                                </button>
                              </div>
                            </Show>
                          </div>
                        </Portal>
                      </Show>
                    </div>

                    {/* Group by toggle */}
                    <div
                      data-onboarding-id="tempo-queue-group-by"
                      style={{
                        display: 'flex',
                        'border-radius': tempoDesign.radius.md,
                        border: `1px solid ${tempoDesign.colors.border}`,
                        overflow: 'hidden',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setGroupBy('smart')}
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'center',
                          padding: isMobile() ? '8px' : '8px 12px',
                          height: isMobile() ? '32px' : '36px',
                          'min-width': isMobile() ? '36px' : 'auto',
                          'min-height': isMobile() ? '44px' : '36px',
                          border: 'none',
                          background:
                            groupBy() === 'smart' ? tempoDesign.colors.secondary : 'transparent',
                          color:
                            groupBy() === 'smart'
                              ? tempoDesign.colors.foreground
                              : tempoDesign.colors.mutedForeground,
                          'font-size': tempoDesign.typography.sizes.xs,
                          cursor: 'pointer',
                          gap: '4px',
                        }}
                        aria-label="Group by smart buckets"
                        title="Smart grouping: Do Now, Do Soon, Backburner, Stale"
                      >
                        <Lightning
                          size={isMobile() ? 16 : 14}
                          weight={groupBy() === 'smart' ? 'fill' : 'regular'}
                        />
                        <Show when={!isMobile()}>Smart</Show>
                      </button>
                      <button
                        type="button"
                        onClick={() => setGroupBy('priority')}
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'center',
                          padding: isMobile() ? '8px' : '8px 12px',
                          height: isMobile() ? '32px' : '36px',
                          'min-width': isMobile() ? '36px' : 'auto',
                          'min-height': isMobile() ? '44px' : '36px',
                          border: 'none',
                          background:
                            groupBy() === 'priority' ? tempoDesign.colors.secondary : 'transparent',
                          color:
                            groupBy() === 'priority'
                              ? tempoDesign.colors.foreground
                              : tempoDesign.colors.mutedForeground,
                          'font-size': tempoDesign.typography.sizes.xs,
                          cursor: 'pointer',
                          gap: '4px',
                        }}
                        aria-label="Group by priority"
                        title="Group by priority"
                      >
                        <Funnel size={isMobile() ? 16 : 14} />
                        <Show when={!isMobile()}>Priority</Show>
                      </button>
                      <Show when={allTags().length > 0}>
                        <button
                          type="button"
                          onClick={() => setGroupBy('tag')}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'center',
                            padding: isMobile() ? '8px' : '8px 12px',
                            height: isMobile() ? '32px' : '36px',
                            'min-width': isMobile() ? '36px' : 'auto',
                            'min-height': isMobile() ? '44px' : '36px',
                            border: 'none',
                            background:
                              groupBy() === 'tag' ? tempoDesign.colors.secondary : 'transparent',
                            color:
                              groupBy() === 'tag'
                                ? tempoDesign.colors.foreground
                                : tempoDesign.colors.mutedForeground,
                            'font-size': tempoDesign.typography.sizes.xs,
                            cursor: 'pointer',
                            gap: '4px',
                          }}
                          aria-label="Group by tag"
                          title="Group by tag"
                        >
                          <Tag size={isMobile() ? 16 : 14} />
                          <Show when={!isMobile()}>Tags</Show>
                        </button>
                      </Show>
                    </div>

                    {/* Tag filter button */}
                    <Show when={allTags().length > 0}>
                      <div style={{ position: 'relative' }}>
                        <button
                          type="button"
                          data-onboarding-id="tempo-queue-filter"
                          onClick={() => setShowTagFilter(!showTagFilter())}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: isMobile() ? '4px' : '6px',
                            padding: isMobile()
                              ? filterTags().length > 0
                                ? '6px 8px'
                                : '6px'
                              : '8px 12px',
                            height: isMobile() ? '32px' : '36px',
                            'min-width': isMobile() ? '44px' : 'auto',
                            'min-height': isMobile() ? '44px' : '36px',
                            'border-radius': tempoDesign.radius.md,
                            border: `1px solid ${filterTags().length > 0 ? tempoDesign.colors.primary : tempoDesign.colors.border}`,
                            background:
                              filterTags().length > 0
                                ? `${tempoDesign.colors.primary}15`
                                : 'transparent',
                            color:
                              filterTags().length > 0
                                ? tempoDesign.colors.primary
                                : tempoDesign.colors.foreground,
                            'font-size': tempoDesign.typography.sizes.sm,
                            'font-weight': '500',
                            cursor: 'pointer',
                          }}
                        >
                          <Funnel
                            size={isMobile() ? 18 : 16}
                            weight={filterTags().length > 0 ? 'fill' : 'regular'}
                          />
                          <Show when={!isMobile() || filterTags().length > 0}>
                            <Show when={filterTags().length > 0} fallback="Filter">
                              {filterTags().length}
                            </Show>
                          </Show>
                          <Show when={!isMobile()}>
                            <CaretDown size={12} />
                          </Show>
                        </button>

                        {/* Tag filter dropdown */}
                        <Show when={showTagFilter()}>
                          <div
                            style={{
                              position: isMobile() ? 'fixed' : 'absolute',
                              top: isMobile() ? 'auto' : '100%',
                              bottom: isMobile() ? '0' : 'auto',
                              left: isMobile() ? '0' : 'auto',
                              right: isMobile() ? '0' : '0',
                              'margin-top': isMobile() ? '0' : '4px',
                              width: isMobile() ? '100%' : 'auto',
                              'min-width': isMobile() ? 'auto' : '200px',
                              'max-width': isMobile() ? '100%' : '300px',
                              'max-height': isMobile() ? '80vh' : 'auto',
                              background: tempoDesign.colors.card,
                              border: isMobile()
                                ? 'none'
                                : `1px solid ${tempoDesign.colors.cardBorder}`,
                              'border-radius': isMobile()
                                ? `${tempoDesign.radius.lg} ${tempoDesign.radius.lg} 0 0`
                                : tempoDesign.radius.md,
                              'box-shadow': tempoDesign.shadows.lg,
                              'z-index': isMobile() ? 200 : 100,
                              overflow: 'hidden',
                            }}
                          >
                            {/* Mobile handle bar */}
                            <Show when={isMobile()}>
                              <div
                                style={{
                                  display: 'flex',
                                  'align-items': 'center',
                                  'justify-content': 'center',
                                  padding: '12px',
                                  'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                                }}
                              >
                                <div
                                  style={{
                                    width: '40px',
                                    height: '4px',
                                    'border-radius': '2px',
                                    background: tempoDesign.colors.muted,
                                  }}
                                />
                              </div>
                            </Show>
                            {/* Header */}
                            <div
                              style={{
                                display: 'flex',
                                'align-items': 'center',
                                'justify-content': 'space-between',
                                padding: isMobile() ? '16px' : '12px',
                                'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                              }}
                            >
                              <span
                                style={{
                                  'font-size': isMobile()
                                    ? tempoDesign.typography.sizes.lg
                                    : tempoDesign.typography.sizes.sm,
                                  'font-weight': isMobile()
                                    ? tempoDesign.typography.weights.semibold
                                    : '500',
                                  color: tempoDesign.colors.foreground,
                                }}
                              >
                                Filter by tags
                              </span>
                              <Show when={filterTags().length > 0}>
                                <button
                                  type="button"
                                  onClick={handleClearTagFilters}
                                  style={{
                                    'font-size': tempoDesign.typography.sizes.xs,
                                    color: tempoDesign.colors.primary,
                                    background: 'transparent',
                                    border: 'none',
                                    cursor: 'pointer',
                                  }}
                                >
                                  Clear all
                                </button>
                              </Show>
                            </div>

                            {/* Tag list */}
                            <div
                              style={{
                                'max-height': isMobile() ? '60vh' : '240px',
                                'overflow-y': 'auto',
                                padding: isMobile() ? '12px 16px' : '8px',
                              }}
                            >
                              <For each={allTags()}>
                                {(tag) => {
                                  const isSelected = () => filterTags().includes(tag);
                                  // Memoize tag counts to avoid recalculation on every render
                                  const taskCount = createMemo(
                                    () => tasks().filter((t) => t.tags?.includes(tag)).length
                                  );

                                  return (
                                    <button
                                      type="button"
                                      onClick={() => handleTagClick(tag)}
                                      style={{
                                        display: 'flex',
                                        'align-items': 'center',
                                        gap: isMobile() ? '12px' : '8px',
                                        width: '100%',
                                        padding: isMobile() ? '14px 12px' : '8px 10px',
                                        'border-radius': tempoDesign.radius.sm,
                                        border: 'none',
                                        background: isSelected()
                                          ? tempoDesign.colors.secondary
                                          : 'transparent',
                                        color: tempoDesign.colors.foreground,
                                        'font-size': isMobile()
                                          ? tempoDesign.typography.sizes.base
                                          : tempoDesign.typography.sizes.sm,
                                        cursor: 'pointer',
                                        'text-align': 'left',
                                        'min-height': isMobile() ? '56px' : 'auto',
                                      }}
                                    >
                                      <div
                                        style={{
                                          width: isMobile() ? '22px' : '16px',
                                          height: isMobile() ? '22px' : '16px',
                                          'border-radius': tempoDesign.radius.sm,
                                          border: `1.5px solid ${isSelected() ? tempoDesign.colors.primary : tempoDesign.colors.border}`,
                                          background: isSelected()
                                            ? tempoDesign.colors.primary
                                            : 'transparent',
                                          display: 'flex',
                                          'align-items': 'center',
                                          'justify-content': 'center',
                                          'flex-shrink': 0,
                                        }}
                                      >
                                        <Show when={isSelected()}>
                                          <svg
                                            width={isMobile() ? 14 : 10}
                                            height={isMobile() ? 14 : 10}
                                            viewBox="0 0 10 10"
                                            fill="none"
                                          >
                                            <path
                                              d="M2 5L4 7L8 3"
                                              stroke="white"
                                              stroke-width="1.5"
                                              stroke-linecap="round"
                                              stroke-linejoin="round"
                                            />
                                          </svg>
                                        </Show>
                                      </div>
                                      <span style={{ flex: 1 }}>{tag}</span>
                                      <span
                                        style={{
                                          'font-size': isMobile()
                                            ? tempoDesign.typography.sizes.sm
                                            : tempoDesign.typography.sizes.xs,
                                          color: tempoDesign.colors.mutedForeground,
                                        }}
                                      >
                                        {taskCount()}
                                      </span>
                                    </button>
                                  );
                                }}
                              </For>
                            </div>
                            {/* Mobile close button */}
                            <Show when={isMobile()}>
                              <div
                                style={{
                                  padding: '16px',
                                  'border-top': `1px solid ${tempoDesign.colors.border}`,
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={() => setShowTagFilter(false)}
                                  style={{
                                    width: '100%',
                                    padding: '14px',
                                    'border-radius': tempoDesign.radius.md,
                                    border: 'none',
                                    background: tempoDesign.colors.muted,
                                    color: tempoDesign.colors.foreground,
                                    'font-size': tempoDesign.typography.sizes.base,
                                    'font-weight': '500',
                                    cursor: 'pointer',
                                  }}
                                >
                                  Done
                                </button>
                              </div>
                            </Show>
                          </div>
                        </Show>
                      </div>
                    </Show>

                    {/* View toggle - List only on mobile, List/Board on desktop */}
                    <Show when={!isMobile()}>
                      <div
                        data-onboarding-id="tempo-queue-view-toggle"
                        style={{
                          display: 'flex',
                          'border-radius': tempoDesign.radius.md,
                          border: `1px solid ${tempoDesign.colors.border}`,
                          overflow: 'hidden',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setViewMode('list')}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'center',
                            width: '36px',
                            height: '36px',
                            border: 'none',
                            background:
                              viewMode() === 'list' ? tempoDesign.colors.secondary : 'transparent',
                            color:
                              viewMode() === 'list'
                                ? tempoDesign.colors.foreground
                                : tempoDesign.colors.mutedForeground,
                            cursor: 'pointer',
                          }}
                          aria-label="List view"
                        >
                          <ListBullets size={18} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewMode('kanban')}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'center',
                            width: '36px',
                            height: '36px',
                            border: 'none',
                            background:
                              viewMode() === 'kanban'
                                ? tempoDesign.colors.secondary
                                : 'transparent',
                            color:
                              viewMode() === 'kanban'
                                ? tempoDesign.colors.foreground
                                : tempoDesign.colors.mutedForeground,
                            cursor: 'pointer',
                          }}
                          aria-label="Board view"
                        >
                          <SquaresFour size={18} />
                        </button>
                      </div>
                    </Show>

                    {/* Column layout toggle (only show in list view) */}
                    <Show when={viewMode() === 'list'}>
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '1px',
                          background: tempoDesign.colors.muted,
                          'border-radius': tempoDesign.radius.md,
                          padding: '2px',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setColumnCount(1)}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'center',
                            width: '36px',
                            height: '36px',
                            border: 'none',
                            background:
                              columnCount() === 1 ? tempoDesign.colors.secondary : 'transparent',
                            color:
                              columnCount() === 1
                                ? tempoDesign.colors.foreground
                                : tempoDesign.colors.mutedForeground,
                            cursor: 'pointer',
                            'border-radius': tempoDesign.radius.sm,
                          }}
                          aria-label="Single column"
                          title="Single column"
                        >
                          <Rows size={18} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setColumnCount(2)}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'center',
                            width: '36px',
                            height: '36px',
                            border: 'none',
                            background:
                              columnCount() === 2 ? tempoDesign.colors.secondary : 'transparent',
                            color:
                              columnCount() === 2
                                ? tempoDesign.colors.foreground
                                : tempoDesign.colors.mutedForeground,
                            cursor: 'pointer',
                            'border-radius': tempoDesign.radius.sm,
                          }}
                          aria-label="Two columns"
                          title="Two columns"
                        >
                          <Columns size={18} />
                        </button>
                      </div>
                    </Show>

                    {/* Bulk import button - Hidden on mobile */}
                    <Show when={!isMobile()}>
                      <Button
                        variant="ghost"
                        data-onboarding-id="tempo-queue-import"
                        onClick={() => setShowBulkImport(true)}
                      >
                        <Upload size={16} />
                        Import
                      </Button>
                    </Show>

                    {/* Plan session button - Hidden on mobile (moved to header) */}
                    <Show when={!isMobile()}>
                      <button
                        type="button"
                        onClick={() => setShowPlanSession(true)}
                        disabled={stats().total === 0}
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '6px',
                          padding: '8px 14px',
                          height: '36px',
                          'border-radius': tempoDesign.radius.md,
                          border: `1px solid ${tempoDesign.colors.primary}`,
                          background: 'transparent',
                          color: tempoDesign.colors.primary,
                          'font-size': tempoDesign.typography.sizes.sm,
                          'font-weight': '500',
                          cursor: stats().total === 0 ? 'not-allowed' : 'pointer',
                          opacity: stats().total === 0 ? 0.5 : 1,
                          transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                        }}
                        onMouseEnter={(e) => {
                          if (stats().total > 0) {
                            e.currentTarget.style.background = `${tempoDesign.colors.primary}15`;
                            e.currentTarget.style.boxShadow = `0 2px 8px ${tempoDesign.colors.primary}30`;
                          }
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = 'transparent';
                          e.currentTarget.style.boxShadow = 'none';
                        }}
                      >
                        <CalendarBlank size={16} />
                        Plan Session
                      </button>
                    </Show>
                  </div>
                </div>
              </div>
            </Show>

            {/* Active tag filters */}
            <Show when={filterTags().length > 0}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                  padding: '12px 16px',
                  background: tempoDesign.colors.muted,
                  'border-radius': tempoDesign.radius.md,
                }}
              >
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.mutedForeground,
                    'flex-shrink': 0,
                  }}
                >
                  Filtering by:
                </span>
                <TagChipGroup tags={filterTags()} onRemove={handleTagClick} size="sm" />
                <button
                  type="button"
                  onClick={handleClearTagFilters}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '4px',
                    padding: '4px 8px',
                    'margin-left': 'auto',
                    'border-radius': tempoDesign.radius.sm,
                    border: 'none',
                    background: 'transparent',
                    color: tempoDesign.colors.mutedForeground,
                    'font-size': tempoDesign.typography.sizes.xs,
                    cursor: 'pointer',
                  }}
                >
                  <X size={12} />
                  Clear
                </button>
              </div>
            </Show>

            {/* Quick add - Hidden on mobile (use FAB instead) */}
            <Show when={!isMobile()}>
              <div data-onboarding-id="tempo-quick-add-task">
                <QuickAddTask
                  onAdd={handleAddTask}
                  defaultDuration={QueueService.getSettings().defaultDuration}
                />
              </div>
            </Show>

            {/* Mobile FAB (Floating Action Button) for Add Task */}
            <Show when={isMobile()}>
              <button
                onClick={() => {
                  haptics.light();
                  setShowMobileAddTask(true);
                }}
                style={{
                  position: 'fixed',
                  bottom: 'calc(80px + env(safe-area-inset-bottom, 0px))',
                  right: '16px',
                  width: '56px',
                  height: '56px',
                  'border-radius': '50%',
                  background: tempoDesign.colors.primary,
                  border: 'none',
                  color: 'white',
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  'box-shadow': '0 4px 12px rgba(94, 106, 210, 0.4)',
                  cursor: 'pointer',
                  'z-index': 50,
                  '-webkit-tap-highlight-color': 'transparent',
                  'touch-action': 'manipulation',
                }}
                aria-label="Add task"
              >
                <Plus size={28} weight="bold" />
              </button>
            </Show>

            {/* Batch action toolbar - Desktop only (mobile uses MobileQueueSelectionBar) */}
            <Show when={!isMobile() && selectedTaskIds().size > 0}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '12px',
                  padding: '12px 16px',
                  background: tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.md,
                  border: `1px solid ${tempoDesign.colors.border}`,
                }}
              >
                <NeoCheckbox
                  checked={
                    selectedTaskIds().size === filteredTasks().length && filteredTasks().length > 0
                  }
                  onChange={handleSelectAll}
                  size="sm"
                />
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.foreground,
                    'font-weight': '500',
                  }}
                >
                  {selectedTaskIds().size} task{selectedTaskIds().size > 1 ? 's' : ''} selected
                </span>
                <div style={{ display: 'flex', gap: '8px', 'margin-left': 'auto' }}>
                  <button
                    type="button"
                    onClick={() => handleBatchSchedule(getLocalToday(), 'for today')}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '6px',
                      padding: '6px 12px',
                      'border-radius': tempoDesign.radius.md,
                      border: `1px solid ${tempoDesign.colors.primary}`,
                      background: 'transparent',
                      color: tempoDesign.colors.primary,
                      'font-size': tempoDesign.typography.sizes.sm,
                      cursor: 'pointer',
                    }}
                  >
                    <Calendar size={16} />
                    Schedule Today
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBatchSchedule(getLocalTomorrow(), 'for tomorrow')}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '6px',
                      padding: '6px 12px',
                      'border-radius': tempoDesign.radius.md,
                      border: `1px solid ${tempoDesign.colors.border}`,
                      background: 'transparent',
                      color: tempoDesign.colors.foreground,
                      'font-size': tempoDesign.typography.sizes.sm,
                      cursor: 'pointer',
                    }}
                  >
                    <CalendarBlank size={16} />
                    Schedule Tomorrow
                  </button>
                  <button
                    type="button"
                    onClick={handleBatchDiscard}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '6px',
                      padding: '6px 12px',
                      'border-radius': tempoDesign.radius.md,
                      border: `1px solid ${tempoDesign.colors.destructive}`,
                      background: 'transparent',
                      color: tempoDesign.colors.destructive,
                      'font-size': tempoDesign.typography.sizes.sm,
                      cursor: 'pointer',
                    }}
                  >
                    <Trash size={16} />
                    Discard
                  </button>
                  <button
                    type="button"
                    onClick={handleClearSelection}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '4px',
                      padding: '6px 8px',
                      'border-radius': tempoDesign.radius.md,
                      border: 'none',
                      background: 'transparent',
                      color: tempoDesign.colors.mutedForeground,
                      'font-size': tempoDesign.typography.sizes.sm,
                      cursor: 'pointer',
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
            </Show>

            {/* Loading state */}
            <Show when={isLoading()}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  padding: '48px',
                }}
              >
                <p
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  Loading queue...
                </p>
              </div>
            </Show>

            {/* Empty state */}
            <Show when={!isLoading() && stats().total === 0}>
              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  'align-items': 'center',
                  'justify-content': 'center',
                  padding: '64px 24px',
                  'text-align': 'center',
                  background: tempoDesign.colors.card,
                  'border-radius': tempoDesign.radius.xl,
                  border: `1px solid ${tempoDesign.colors.cardBorder}`,
                }}
              >
                <div
                  style={{
                    width: '72px',
                    height: '72px',
                    'border-radius': tempoDesign.radius.xl,
                    background: tempoDesign.colors.muted,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    'margin-bottom': '20px',
                  }}
                >
                  <Tray size={36} weight="duotone" color={tempoDesign.colors.mutedForeground} />
                </div>
                <h3
                  style={{
                    margin: '0 0 8px 0',
                    'font-size': tempoDesign.typography.sizes.lg,
                    'font-weight': tempoDesign.typography.weights.semibold,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  Your queue is empty
                </h3>
                <p
                  style={{
                    margin: '0 0 20px 0',
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.mutedForeground,
                    'max-width': '320px',
                    'line-height': '1.5',
                  }}
                >
                  Everything starts here. Add your first task to get going.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const el = document.querySelector<HTMLElement>(
                      '[data-onboarding-id="tempo-quick-add-task"] input'
                    );
                    if (el) {
                      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      el.focus();
                    }
                  }}
                  style={{
                    background: tempoDesign.colors.primary,
                    color: tempoDesign.colors.background,
                    border: 'none',
                    padding: '10px 24px',
                    'border-radius': tempoDesign.radius.md,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.semibold,
                    cursor: 'pointer',
                    transition: 'opacity 150ms ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.opacity = '0.85';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.opacity = '1';
                  }}
                >
                  Add your first task
                </button>
              </div>
            </Show>

            {/* Task list */}
            <Show when={!isLoading() && stats().total > 0}>
              <Show
                when={viewMode() === 'list'}
                fallback={
                  groupBy() === 'smart'
                    ? renderSmartKanbanView()
                    : groupBy() === 'tag'
                      ? renderTagKanbanView()
                      : renderKanbanView()
                }
              >
                {groupBy() === 'smart'
                  ? renderSmartListView()
                  : groupBy() === 'tag'
                    ? renderTagListView()
                    : renderListView()}
              </Show>
            </Show>

            {/* Modals */}
            <BulkImportModal
              isOpen={showBulkImport()}
              onClose={() => setShowBulkImport(false)}
              onImport={handleBulkImport}
            />

            <PlanSessionPanel
              isOpen={showPlanSession()}
              onClose={() => setShowPlanSession(false)}
              onSessionCreated={() => {
                setShowPlanSession(false);
                loadTasks();
              }}
            />

            <EditTaskModal
              isOpen={!!editingTask()}
              task={editingTask()}
              onClose={() => setEditingTask(null)}
              onUpdated={() => {
                setEditingTask(null);
                loadTasks();
              }}
              onDeleted={() => {
                setEditingTask(null);
                loadTasks();
              }}
            />

            <FrogConfirmModal
              isOpen={showFrogConfirm()}
              taskTitle={pendingFrogTask()?.title || ''}
              onConfirm={handleConfirmFrog}
              onCancel={handleCancelFrog}
            />

            <DiscardConfirmModal
              isOpen={showDiscardConfirm()}
              taskTitle={pendingDiscardTask()?.title || ''}
              onConfirm={handleConfirmDiscard}
              onCancel={handleCancelDiscard}
            />

            <BatchDiscardConfirmModal
              isOpen={showBatchDiscardConfirm()}
              taskCount={batchDiscardCount()}
              onConfirm={handleConfirmBatchDiscard}
              onCancel={handleCancelBatchDiscard}
            />

            {/* Mobile Full-Screen Add Task Form */}
            <Show when={showMobileAddTask()}>
              <MobileAddTaskForm
                isOpen={showMobileAddTask()}
                onClose={() => setShowMobileAddTask(false)}
                onAdd={async (task: {
                  title: string;
                  duration: number;
                  priority: TaskPriority;
                  isFrog: boolean;
                  dueDate?: string;
                  tags?: string[];
                }) => {
                  await handleAddTask(task);
                  setShowMobileAddTask(false);
                }}
                defaultDuration={QueueService.getSettings().defaultDuration}
              />
            </Show>

            {/* ============================================================== */}
            {/* MOBILE BOTTOM SHEETS AND SELECTION BAR */}
            {/* ============================================================== */}

            {/* Mobile Sort Sheet */}
            <MobileQueueSortSheet
              isOpen={showMobileSortSheet()}
              onClose={() => setShowMobileSortSheet(false)}
              currentSort={sortMode()}
              onSortChange={(sort) => {
                setSortMode(sort);
                setShowMobileSortSheet(false);
              }}
            />

            {/* Mobile Filter Sheet */}
            <MobileQueueFilterSheet
              isOpen={showMobileFilterSheet()}
              onClose={() => setShowMobileFilterSheet(false)}
              groupBy={groupBy() === 'tag' ? 'tags' : (groupBy() as QueueGroupBy)}
              onGroupByChange={(newGroupBy) => {
                // Map 'tags' back to 'tag' for internal state
                setGroupBy(newGroupBy === 'tags' ? 'tag' : newGroupBy);
              }}
              allTags={allTags()}
              selectedTags={filterTags()}
              onTagToggle={handleTagClick}
              onClearFilters={handleClearTagFilters}
            />

            {/* Mobile Selection Bar - shows when tasks are selected on mobile */}
            <Show when={isMobile()}>
              <MobileQueueSelectionBar
                selectionCount={selectedTaskIds().size}
                totalCount={filteredTasks().length}
                onSelectAll={() => handleSelectAll(true)}
                onScheduleToday={() => handleBatchSchedule(getLocalToday(), 'for today')}
                onScheduleTomorrow={() => handleBatchSchedule(getLocalTomorrow(), 'for tomorrow')}
                onDiscard={handleBatchDiscard}
                onCancel={() => {
                  handleClearSelection();
                  setSelectionMode(false);
                }}
              />
            </Show>
          </div>
        </div>
      </DragDropSensors>
    </DragDropProvider>
  );

  // =========================================================================
  // RENDER HELPERS
  // =========================================================================

  // Helper to render a task card (frog or regular) based on task.isFrog
  // Uses MobileQueueTaskCard on mobile for better touch experience
  function renderTaskCard(task: QueueTask) {
    // Mobile: Use MobileQueueTaskCard with touch interactions
    if (isMobile()) {
      return (
        <MobileQueueTaskCard
          task={task}
          selected={isTaskSelected(task.id)}
          onTap={(t) => {
            // If in selection mode, toggle selection
            if (selectionMode() || selectedTaskIds().size > 0) {
              handleSelectTask(t.id, !isTaskSelected(t.id));
            } else {
              // Normal tap - open edit modal
              setEditingTask(t);
            }
          }}
          onLongPress={(t) => {
            // Enter selection mode and select this task
            setSelectionMode(true);
            handleSelectTask(t.id, true);
          }}
          onTagsClick={(t) => {
            // Filter by this task's first tag
            if (t.tags && t.tags.length > 0) {
              handleTagClick(t.tags[0]);
            }
          }}
        />
      );
    }

    // Desktop: Use original QueueTaskCard/FrogTaskCard with checkbox
    const commonProps = {
      task,
      onSchedule: handleScheduleTask,
      onDiscard: handleDiscardTask,
      onEdit: handleEditTask,
      onComplete: handleCompleteTask,
      onPriorityChange: handlePriorityChange,
      onToggleFrog: handleToggleFrog,
      onTagClick: handleTagClick,
      isDragging: draggedTaskId() === task.id,
      onDragStart: () => setDraggedTaskId(task.id),
      onDragEnd: () => setDraggedTaskId(null),
      selected: isTaskSelected(task.id),
      onSelectChange: (selected: boolean) => handleSelectTask(task.id, selected),
    };

    const card = task.isFrog ? (
      <FrogTaskCard {...commonProps} />
    ) : (
      <QueueTaskCard {...commonProps} />
    );

    return (
      <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
        <NeoCheckbox
          checked={isTaskSelected(task.id)}
          onChange={(selected) => handleSelectTask(task.id, selected)}
          size="sm"
          aria-label={`Select ${task.title}`}
        />
        {card}
      </div>
    );
  }

  function renderListView() {
    return (
      <div
        style={{
          display: 'flex',
          'flex-direction': 'column',
          gap: isMobile() ? '16px' : '24px',
        }}
      >
        {/* The Pond - Frogs section (separate from priority groups) */}
        <Show when={frogTasks().length > 0}>
          <div>
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: isMobile() ? '6px' : '8px',
                'margin-bottom': isMobile() ? '8px' : '12px',
                padding: isMobile() ? '8px 0' : '0',
                position: isMobile() ? 'sticky' : 'static',
                top: isMobile() ? '0' : 'auto',
                background: isMobile() ? tempoDesign.colors.background : 'transparent',
                'z-index': isMobile() ? 10 : 'auto',
              }}
            >
              <FrogIcon size={isMobile() ? 12 : 14} color={tempoDesign.colors.frog} />
              <h3
                style={{
                  margin: 0,
                  'font-size': isMobile()
                    ? tempoDesign.typography.sizes.xs
                    : tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.frog,
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.05em',
                }}
              >
                The Pond
              </h3>
              <span
                style={{
                  'font-size': isMobile() ? '10px' : tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                {frogTasks().length}
              </span>
            </div>

            {(() => {
              const droppable = createDroppable('pond');
              return (
                <Grid
                  ref={droppable.ref}
                  templateColumns={taskGridColumns}
                  responsiveGap={{ base: 'xs', md: 'sm' }}
                  style={{
                    'min-height': '60px',
                    padding: isMobile() ? '0' : '4px',
                    'border-radius': tempoDesign.radius.md,
                    background: droppable.isActiveDroppable
                      ? `${tempoDesign.colors.frog}20`
                      : 'transparent',
                    border: droppable.isActiveDroppable
                      ? `2px dashed ${tempoDesign.colors.frog}`
                      : '2px dashed transparent',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <For each={frogTasks()}>{(task) => renderTaskCard(task)}</For>
                </Grid>
              );
            })()}
          </div>
        </Show>

        {/* Tasks grouped by priority (regular tasks only) */}
        <For each={PRIORITY_ORDER}>
          {(priority) => {
            // Memoize the tasks list to prevent recreating the accessor on every render
            const priorityTasks = createMemo(() => tasksByPriority()[priority]);

            return (
              <Show when={priorityTasks().length > 0}>
                <div>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: isMobile() ? '6px' : '8px',
                      'margin-bottom': isMobile() ? '8px' : '12px',
                      padding: isMobile() ? '8px 0' : '0',
                      position: isMobile() ? 'sticky' : 'static',
                      top: isMobile() ? '0' : 'auto',
                      background: isMobile() ? tempoDesign.colors.background : 'transparent',
                      'z-index': isMobile() ? 10 : 'auto',
                    }}
                  >
                    <div
                      style={{
                        width: isMobile() ? '8px' : '10px',
                        height: isMobile() ? '8px' : '10px',
                        'border-radius': '50%',
                        background: PRIORITY_CONFIG[priority].color,
                      }}
                    />
                    <h3
                      style={{
                        margin: 0,
                        'font-size': isMobile()
                          ? tempoDesign.typography.sizes.xs
                          : tempoDesign.typography.sizes.sm,
                        'font-weight': tempoDesign.typography.weights.semibold,
                        color: tempoDesign.colors.foreground,
                        'text-transform': 'uppercase',
                        'letter-spacing': '0.05em',
                      }}
                    >
                      {PRIORITY_CONFIG[priority].label}
                    </h3>
                    <span
                      style={{
                        'font-size': isMobile() ? '10px' : tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.mutedForeground,
                      }}
                    >
                      {priorityTasks().length}
                    </span>
                  </div>

                  {(() => {
                    const droppable = createDroppable(priority);
                    return (
                      <Grid
                        ref={droppable.ref}
                        templateColumns={taskGridColumns}
                        responsiveGap={{ base: 'xs', md: 'sm' }}
                        style={{
                          'min-height': '60px',
                          padding: isMobile() ? '0' : '4px',
                          'border-radius': tempoDesign.radius.md,
                          background: droppable.isActiveDroppable
                            ? `${PRIORITY_CONFIG[priority].bg}`
                            : 'transparent',
                          border: droppable.isActiveDroppable
                            ? `2px dashed ${PRIORITY_CONFIG[priority].color}`
                            : '2px dashed transparent',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        {/* Use virtual scrolling for large lists (>20 items) - desktop only */}
                        <Show
                          when={!isMobile() && priorityTasks().length > 20}
                          fallback={
                            <For each={priorityTasks()}>{(task) => renderTaskCard(task)}</For>
                          }
                        >
                          <div style={{ 'max-height': '600px', overflow: 'hidden' }}>
                            <VirtualList
                              items={priorityTasks()}
                              itemHeight={72}
                              overscan={3}
                              renderItem={(task) => renderTaskCard(task)}
                            />
                          </div>
                        </Show>
                      </Grid>
                    );
                  })()}
                </div>
              </Show>
            );
          }}
        </For>
      </div>
    );
  }

  function renderKanbanView() {
    // Calculate total duration for a column
    const getColumnDuration = (columnTasks: QueueTask[]) => {
      return columnTasks.reduce((sum, t) => sum + t.duration, 0);
    };

    return (
      <div
        style={{
          display: 'flex',
          gap: '12px',
          'min-height': '400px',
          'overflow-x': 'auto',
        }}
      >
        {/* The Pond - Frogs column (separate from priority columns) */}
        <Show when={frogTasks().length > 0}>
          <div
            role="region"
            aria-label={`The Pond: ${frogTasks().length} frogs, ${formatDuration(getColumnDuration(frogTasks()))} total`}
            aria-expanded={!isColumnCollapsed('pond')}
            style={{
              display: 'flex',
              'flex-direction': 'column',
              background: isColumnCollapsed('pond')
                ? `${tempoDesign.colors.frog}08`
                : `${tempoDesign.colors.frog}10`,
              'border-radius': tempoDesign.radius.lg,
              padding: isColumnCollapsed('pond') ? '12px 8px' : '12px',
              'min-height': '300px',
              border: `1px solid ${tempoDesign.colors.frog}30`,
              width: isColumnCollapsed('pond') ? '48px' : '240px',
              'min-width': isColumnCollapsed('pond') ? '48px' : '240px',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              cursor: isColumnCollapsed('pond') ? 'pointer' : 'default',
              overflow: 'hidden',
            }}
            onClick={() => isColumnCollapsed('pond') && toggleColumnCollapse('pond')}
          >
            {/* Pond header */}
            <div
              style={{
                display: 'flex',
                'flex-direction': isColumnCollapsed('pond') ? 'column' : 'row',
                'align-items': 'center',
                gap: '8px',
                'padding-bottom': isColumnCollapsed('pond') ? '0' : '12px',
                'margin-bottom': isColumnCollapsed('pond') ? '0' : '12px',
                'border-bottom': isColumnCollapsed('pond')
                  ? 'none'
                  : `1px solid ${tempoDesign.colors.frog}30`,
                cursor: 'pointer',
              }}
              onClick={(e) => {
                e.stopPropagation();
                toggleColumnCollapse('pond');
              }}
              title={isColumnCollapsed('pond') ? 'Expand The Pond' : 'Collapse The Pond'}
            >
              <div
                style={{
                  position: 'relative',
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  width: '24px',
                  height: '24px',
                  'border-radius': '50%',
                  background: isColumnCollapsed('pond')
                    ? tempoDesign.colors.frog
                    : `${tempoDesign.colors.frog}20`,
                  transition: 'all 0.3s ease',
                }}
              >
                <FrogIcon
                  size={14}
                  color={isColumnCollapsed('pond') ? '#FFFFFF' : tempoDesign.colors.frog}
                />
                <Show when={isColumnCollapsed('pond') && frogTasks().length > 0}>
                  <span
                    style={{
                      position: 'absolute',
                      top: '-6px',
                      right: '-10px',
                      'font-size': '10px',
                      'font-weight': '700',
                      color: '#000000',
                      background: '#FFFFFF',
                      padding: '2px 5px',
                      'border-radius': tempoDesign.radius.full,
                      'min-width': '16px',
                      'text-align': 'center',
                      'box-shadow': '0 1px 3px rgba(0, 0, 0, 0.3)',
                    }}
                  >
                    {frogTasks().length}
                  </span>
                </Show>
              </div>

              <Show when={!isColumnCollapsed('pond')}>
                <span
                  style={{
                    flex: 1,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.semibold,
                    color: tempoDesign.colors.frog,
                  }}
                >
                  The Pond
                </span>
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.frog,
                    padding: '2px 8px',
                    'border-radius': tempoDesign.radius.full,
                    background: `${tempoDesign.colors.frog}20`,
                  }}
                >
                  {frogTasks().length}
                </span>
              </Show>

              <Show when={isColumnCollapsed('pond')}>
                <div
                  style={{
                    'writing-mode': 'vertical-rl',
                    'text-orientation': 'mixed',
                    transform: 'rotate(180deg)',
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.frog,
                    'margin-top': '8px',
                    'white-space': 'nowrap',
                  }}
                >
                  {formatDuration(getColumnDuration(frogTasks()))}
                </div>
              </Show>
            </div>

            {/* Frog tasks */}
            <Show when={!isColumnCollapsed('pond')}>
              {(() => {
                const droppable = createDroppable('pond');
                return (
                  <div
                    ref={droppable.ref}
                    style={{
                      display: 'flex',
                      'flex-direction': 'column',
                      gap: '8px',
                      flex: 1,
                      'min-height': '60px',
                      padding: '4px',
                      'border-radius': tempoDesign.radius.md,
                      background: droppable.isActiveDroppable
                        ? `${tempoDesign.colors.frog}20`
                        : 'transparent',
                      border: droppable.isActiveDroppable
                        ? `2px dashed ${tempoDesign.colors.frog}`
                        : '2px dashed transparent',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    {/* Use virtual scrolling for large lists (>20 items) */}
                    <Show
                      when={frogTasks().length > 20}
                      fallback={
                        <For each={frogTasks()}>
                          {(task) => (
                            <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                              <NeoCheckbox
                                checked={isTaskSelected(task.id)}
                                onChange={(selected) => handleSelectTask(task.id, selected)}
                                size="sm"
                                aria-label={`Select ${task.title}`}
                              />
                              <FrogTaskCard
                                task={task}
                                compact={false}
                                onSchedule={handleScheduleTask}
                                onDiscard={handleDiscardTask}
                                onEdit={handleEditTask}
                                onComplete={handleCompleteTask}
                                onPriorityChange={handlePriorityChange}
                                onToggleFrog={handleToggleFrog}
                                onTagClick={handleTagClick}
                                isDragging={draggedTaskId() === task.id}
                                onDragStart={() => setDraggedTaskId(task.id)}
                                onDragEnd={() => setDraggedTaskId(null)}
                                selected={isTaskSelected(task.id)}
                                onSelectChange={(selected) => handleSelectTask(task.id, selected)}
                              />
                            </div>
                          )}
                        </For>
                      }
                    >
                      <div style={{ 'max-height': '600px', overflow: 'hidden' }}>
                        <VirtualList
                          items={frogTasks()}
                          itemHeight={72}
                          overscan={3}
                          renderItem={(task) => (
                            <div
                              style={{
                                display: 'flex',
                                'align-items': 'center',
                                gap: '8px',
                                padding: '4px 0',
                              }}
                            >
                              <NeoCheckbox
                                checked={isTaskSelected(task.id)}
                                onChange={(selected) => handleSelectTask(task.id, selected)}
                                size="sm"
                                aria-label={`Select ${task.title}`}
                              />
                              <FrogTaskCard
                                task={task}
                                compact={false}
                                onSchedule={handleScheduleTask}
                                onDiscard={handleDiscardTask}
                                onEdit={handleEditTask}
                                onComplete={handleCompleteTask}
                                onPriorityChange={handlePriorityChange}
                                onToggleFrog={handleToggleFrog}
                                onTagClick={handleTagClick}
                                isDragging={draggedTaskId() === task.id}
                                onDragStart={() => setDraggedTaskId(task.id)}
                                onDragEnd={() => setDraggedTaskId(null)}
                                selected={isTaskSelected(task.id)}
                                onSelectChange={(selected) => handleSelectTask(task.id, selected)}
                              />
                            </div>
                          )}
                        />
                      </div>
                    </Show>
                  </div>
                );
              })()}
            </Show>
          </div>
        </Show>

        {/* Priority columns (regular tasks only) */}
        <For each={PRIORITY_ORDER}>
          {(priority) => {
            const config = PRIORITY_CONFIG[priority];
            // Memoize tasks list to prevent recreating accessor on every render
            const tasks = createMemo(() => tasksByPriority()[priority]);
            const columnKey = priority;
            const collapsed = () => isColumnCollapsed(columnKey);

            return (
              <div
                role="region"
                aria-label={`${config.label} priority: ${tasks().length} tasks, ${formatDuration(getColumnDuration(tasks()))} total`}
                aria-expanded={!collapsed()}
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  background: collapsed() ? `${config.color}08` : tempoDesign.colors.muted,
                  'border-radius': tempoDesign.radius.lg,
                  padding: collapsed() ? '12px 8px' : '12px',
                  'min-height': '300px',
                  border: collapsed()
                    ? `1px solid ${config.color}30`
                    : `1px solid ${tempoDesign.colors.border}`,
                  width: collapsed() ? '48px' : '240px',
                  'min-width': collapsed() ? '48px' : '240px',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  cursor: collapsed() ? 'pointer' : 'default',
                  overflow: 'hidden',
                }}
                onClick={() => collapsed() && toggleColumnCollapse(columnKey)}
              >
                {/* Column header - always visible */}
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': collapsed() ? 'column' : 'row',
                    'align-items': 'center',
                    gap: '8px',
                    'padding-bottom': collapsed() ? '0' : '12px',
                    'margin-bottom': collapsed() ? '0' : '12px',
                    'border-bottom': collapsed()
                      ? 'none'
                      : `1px solid ${tempoDesign.colors.border}`,
                    cursor: 'pointer',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleColumnCollapse(columnKey);
                  }}
                  title={collapsed() ? `Expand ${config.label}` : `Collapse ${config.label}`}
                >
                  {/* Priority dot with accessibility icon and count */}
                  <div
                    style={{
                      position: 'relative',
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      width: '24px',
                      height: '24px',
                      'border-radius': '50%',
                      background: collapsed() ? config.color : `${config.color}20`,
                      transition: 'all 0.3s ease',
                    }}
                  >
                    {/* Accessibility icon inside the dot */}
                    <span
                      style={{
                        'font-size': '10px',
                        'font-weight': '700',
                        color: collapsed() ? '#FFFFFF' : config.color,
                        'line-height': '1',
                      }}
                      aria-hidden="true"
                    >
                      {config.icon}
                    </span>
                    {/* Count badge when collapsed */}
                    <Show when={collapsed() && tasks().length > 0}>
                      <span
                        style={{
                          position: 'absolute',
                          top: '-6px',
                          right: '-10px',
                          'font-size': '10px',
                          'font-weight': '700',
                          color: '#000000',
                          background: '#FFFFFF',
                          padding: '2px 5px',
                          'border-radius': tempoDesign.radius.full,
                          'min-width': '16px',
                          'text-align': 'center',
                          'box-shadow': '0 1px 3px rgba(0, 0, 0, 0.3)',
                        }}
                      >
                        {tasks().length}
                      </span>
                    </Show>
                  </div>

                  {/* Expanded content */}
                  <Show when={!collapsed()}>
                    <span
                      style={{
                        flex: 1,
                        'font-size': tempoDesign.typography.sizes.sm,
                        'font-weight': tempoDesign.typography.weights.semibold,
                        color: tempoDesign.colors.foreground,
                      }}
                    >
                      {config.label}
                    </span>
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.mutedForeground,
                        padding: '2px 8px',
                        'border-radius': tempoDesign.radius.full,
                        background: tempoDesign.colors.secondary,
                      }}
                    >
                      {tasks().length}
                    </span>
                  </Show>

                  {/* Collapsed vertical info - duration */}
                  <Show when={collapsed()}>
                    <div
                      style={{
                        'writing-mode': 'vertical-rl',
                        'text-orientation': 'mixed',
                        transform: 'rotate(180deg)',
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: config.color,
                        'margin-top': '8px',
                        'white-space': 'nowrap',
                      }}
                    >
                      {formatDuration(getColumnDuration(tasks()))}
                    </div>
                  </Show>
                </div>

                {/* Tasks - only show when expanded */}
                <Show when={!collapsed()}>
                  {(() => {
                    const droppable = createDroppable(priority);
                    return (
                      <div
                        ref={droppable.ref}
                        style={{
                          display: 'flex',
                          'flex-direction': 'column',
                          gap: '8px',
                          flex: 1,
                          'min-height': '60px',
                          padding: '4px',
                          'border-radius': tempoDesign.radius.md,
                          background: droppable.isActiveDroppable ? `${config.bg}` : 'transparent',
                          border: droppable.isActiveDroppable
                            ? `2px dashed ${config.color}`
                            : '2px dashed transparent',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        {/* Use virtual scrolling for large lists (>20 items) */}
                        <Show
                          when={tasks().length > 20}
                          fallback={
                            <For each={tasks()}>
                              {(task) => (
                                <div
                                  style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}
                                >
                                  <NeoCheckbox
                                    checked={isTaskSelected(task.id)}
                                    onChange={(selected) => handleSelectTask(task.id, selected)}
                                    size="sm"
                                    aria-label={`Select ${task.title}`}
                                  />
                                  <QueueTaskCard
                                    task={task}
                                    compact={false}
                                    onSchedule={handleScheduleTask}
                                    onDiscard={handleDiscardTask}
                                    onEdit={handleEditTask}
                                    onComplete={handleCompleteTask}
                                    onPriorityChange={handlePriorityChange}
                                    onToggleFrog={handleToggleFrog}
                                    onTagClick={handleTagClick}
                                    isDragging={draggedTaskId() === task.id}
                                    onDragStart={() => setDraggedTaskId(task.id)}
                                    onDragEnd={() => setDraggedTaskId(null)}
                                    selected={isTaskSelected(task.id)}
                                    onSelectChange={(selected) =>
                                      handleSelectTask(task.id, selected)
                                    }
                                  />
                                </div>
                              )}
                            </For>
                          }
                        >
                          <div style={{ 'max-height': '600px', overflow: 'hidden' }}>
                            <VirtualList
                              items={tasks()}
                              itemHeight={72}
                              overscan={3}
                              renderItem={(task) => (
                                <div
                                  style={{
                                    display: 'flex',
                                    'align-items': 'center',
                                    gap: '8px',
                                    padding: '4px 0',
                                  }}
                                >
                                  <NeoCheckbox
                                    checked={isTaskSelected(task.id)}
                                    onChange={(selected) => handleSelectTask(task.id, selected)}
                                    size="sm"
                                    aria-label={`Select ${task.title}`}
                                  />
                                  <QueueTaskCard
                                    task={task}
                                    compact={false}
                                    onSchedule={handleScheduleTask}
                                    onDiscard={handleDiscardTask}
                                    onEdit={handleEditTask}
                                    onComplete={handleCompleteTask}
                                    onPriorityChange={handlePriorityChange}
                                    onToggleFrog={handleToggleFrog}
                                    onTagClick={handleTagClick}
                                    isDragging={draggedTaskId() === task.id}
                                    onDragStart={() => setDraggedTaskId(task.id)}
                                    onDragEnd={() => setDraggedTaskId(null)}
                                    selected={isTaskSelected(task.id)}
                                    onSelectChange={(selected) =>
                                      handleSelectTask(task.id, selected)
                                    }
                                  />
                                </div>
                              )}
                            />
                          </div>
                        </Show>
                      </div>
                    );
                  })()}
                </Show>
              </div>
            );
          }}
        </For>
      </div>
    );
  }

  function renderTagListView() {
    const { grouped, untagged } = tasksByTag();
    const sortedTags = Object.keys(grouped).sort();

    return (
      <div style={{ display: 'flex', 'flex-direction': 'column', gap: '24px' }}>
        {/* Tasks by tag - frogs are included in their tag groups */}
        <For each={sortedTags}>
          {(tag) => {
            // Memoize the tasks list to prevent recreating the accessor on every render
            const tagTasks = createMemo(() => grouped[tag]);
            // Memoize expensive calculations
            const totalDuration = createMemo(() =>
              tagTasks().reduce((sum, t) => sum + t.duration, 0)
            );
            const frogCount = createMemo(() => tagTasks().filter((t) => t.isFrog).length);

            return (
              <div>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '8px',
                    'margin-bottom': '12px',
                  }}
                >
                  <Tag size={14} color={tempoDesign.colors.primary} />
                  <h3
                    style={{
                      margin: 0,
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-weight': tempoDesign.typography.weights.semibold,
                      color: tempoDesign.colors.foreground,
                    }}
                  >
                    {tag}
                  </h3>
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    {tagTasks().length} &middot; {formatDuration(totalDuration())}
                  </span>
                  {/* Show frog count if any frogs in this tag */}
                  <Show when={frogCount() > 0}>
                    <span
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '4px',
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.frog,
                      }}
                    >
                      <FrogIcon size={12} color={tempoDesign.colors.frog} />
                      {frogCount()}
                    </span>
                  </Show>
                </div>

                <Grid templateColumns={taskGridColumns} gap="sm">
                  <For each={tagTasks()}>{(task) => renderTaskCard(task)}</For>
                </Grid>
              </div>
            );
          }}
        </For>

        {/* Untagged tasks */}
        <Show when={untagged.length > 0}>
          <div>
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                'margin-bottom': '12px',
              }}
            >
              <h3
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.mutedForeground,
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.05em',
                }}
              >
                Untagged
              </h3>
              <span
                style={{
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                {untagged.length}
              </span>
              {/* Show frog count if any frogs in untagged */}
              <Show when={untagged.filter((t) => t.isFrog).length > 0}>
                <span
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '4px',
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.frog,
                  }}
                >
                  <FrogIcon size={12} color={tempoDesign.colors.frog} />
                  {untagged.filter((t) => t.isFrog).length}
                </span>
              </Show>
            </div>

            <Grid templateColumns={taskGridColumns} gap="sm">
              <For each={untagged}>{(task) => renderTaskCard(task)}</For>
            </Grid>
          </div>
        </Show>
      </div>
    );
  }

  function renderTagKanbanView() {
    const { grouped, untagged } = tasksByTag();
    const sortedTags = Object.keys(grouped).sort();

    const getColumnDuration = (tasks: QueueTask[]) => {
      return tasks.reduce((sum, t) => sum + t.duration, 0);
    };

    return (
      <div
        style={{
          display: 'flex',
          gap: '12px',
          'min-height': '400px',
          'overflow-x': 'auto',
        }}
      >
        {/* Tag columns - frogs are included in their tag groups */}
        <For each={sortedTags}>
          {(tag) => {
            // Memoize the tasks list to prevent recreating the accessor on every render
            const tagTasks = createMemo(() => grouped[tag]);
            const columnKey = `tag-${tag}`;
            const collapsed = () => isColumnCollapsed(columnKey);
            // Memoize frog count to avoid recalculation on every render
            const frogCount = createMemo(() => tagTasks().filter((t) => t.isFrog).length);

            return (
              <div
                role="region"
                aria-label={`${tag}: ${tagTasks().length} tasks, ${formatDuration(getColumnDuration(tagTasks()))} total`}
                aria-expanded={!collapsed()}
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  background: collapsed()
                    ? `${tempoDesign.colors.primary}08`
                    : tempoDesign.colors.muted,
                  'border-radius': tempoDesign.radius.lg,
                  padding: collapsed() ? '12px 8px' : '12px',
                  'min-height': '300px',
                  border: collapsed()
                    ? `1px solid ${tempoDesign.colors.primary}30`
                    : `1px solid ${tempoDesign.colors.border}`,
                  width: collapsed() ? '48px' : '240px',
                  'min-width': collapsed() ? '48px' : '240px',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  cursor: collapsed() ? 'pointer' : 'default',
                  overflow: 'hidden',
                }}
                onClick={() => collapsed() && toggleColumnCollapse(columnKey)}
              >
                {/* Column header */}
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': collapsed() ? 'column' : 'row',
                    'align-items': 'center',
                    gap: '8px',
                    'padding-bottom': collapsed() ? '0' : '12px',
                    'margin-bottom': collapsed() ? '0' : '12px',
                    'border-bottom': collapsed()
                      ? 'none'
                      : `1px solid ${tempoDesign.colors.border}`,
                    cursor: 'pointer',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleColumnCollapse(columnKey);
                  }}
                  title={collapsed() ? `Expand ${tag}` : `Collapse ${tag}`}
                >
                  {/* Tag icon with count badge */}
                  <div
                    style={{
                      position: 'relative',
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      width: '24px',
                      height: '24px',
                      'border-radius': '50%',
                      background: collapsed()
                        ? tempoDesign.colors.primary
                        : `${tempoDesign.colors.primary}20`,
                      transition: 'all 0.3s ease',
                    }}
                  >
                    <Tag size={12} color={collapsed() ? '#FFFFFF' : tempoDesign.colors.primary} />
                    <Show when={collapsed() && tagTasks().length > 0}>
                      <span
                        style={{
                          position: 'absolute',
                          top: '-6px',
                          right: '-10px',
                          'font-size': '10px',
                          'font-weight': '700',
                          color: '#000000',
                          background: '#FFFFFF',
                          padding: '2px 5px',
                          'border-radius': tempoDesign.radius.full,
                          'min-width': '16px',
                          'text-align': 'center',
                          'box-shadow': '0 1px 3px rgba(0, 0, 0, 0.3)',
                        }}
                      >
                        {tagTasks().length}
                      </span>
                    </Show>
                  </div>

                  {/* Expanded content */}
                  <Show when={!collapsed()}>
                    <span
                      style={{
                        flex: 1,
                        'font-size': tempoDesign.typography.sizes.sm,
                        'font-weight': tempoDesign.typography.weights.semibold,
                        color: tempoDesign.colors.foreground,
                        overflow: 'hidden',
                        'text-overflow': 'ellipsis',
                        'white-space': 'nowrap',
                      }}
                    >
                      {tag}
                    </span>
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.mutedForeground,
                        padding: '2px 8px',
                        'border-radius': tempoDesign.radius.full,
                        background: tempoDesign.colors.secondary,
                        'flex-shrink': 0,
                      }}
                    >
                      {tagTasks().length}
                    </span>
                    {/* Frog indicator when expanded */}
                    <Show when={frogCount() > 0}>
                      <span
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '2px',
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.frog,
                        }}
                      >
                        <FrogIcon size={10} color={tempoDesign.colors.frog} />
                        {frogCount()}
                      </span>
                    </Show>
                  </Show>

                  {/* Collapsed vertical info */}
                  <Show when={collapsed()}>
                    <div
                      style={{
                        'writing-mode': 'vertical-rl',
                        'text-orientation': 'mixed',
                        transform: 'rotate(180deg)',
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.primary,
                        'margin-top': '8px',
                        'white-space': 'nowrap',
                        overflow: 'hidden',
                        'text-overflow': 'ellipsis',
                        'max-height': '150px',
                      }}
                    >
                      {tag}
                    </div>
                  </Show>
                </div>

                {/* Tasks - only show when expanded, frogs included */}
                <Show when={!collapsed()}>
                  <div
                    style={{
                      display: 'flex',
                      'flex-direction': 'column',
                      gap: '8px',
                      flex: 1,
                    }}
                  >
                    <For each={tagTasks()}>
                      {(task) => (
                        <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                          <NeoCheckbox
                            checked={isTaskSelected(task.id)}
                            onChange={(selected) => handleSelectTask(task.id, selected)}
                            size="sm"
                            aria-label={`Select ${task.title}`}
                          />
                          <Show
                            when={task.isFrog}
                            fallback={
                              <QueueTaskCard
                                task={task}
                                compact={false}
                                onSchedule={handleScheduleTask}
                                onDiscard={handleDiscardTask}
                                onEdit={handleEditTask}
                                onComplete={handleCompleteTask}
                                onPriorityChange={handlePriorityChange}
                                onToggleFrog={handleToggleFrog}
                                onTagClick={handleTagClick}
                                isDragging={draggedTaskId() === task.id}
                                onDragStart={() => setDraggedTaskId(task.id)}
                                onDragEnd={() => setDraggedTaskId(null)}
                                selected={isTaskSelected(task.id)}
                                onSelectChange={(selected) => handleSelectTask(task.id, selected)}
                              />
                            }
                          >
                            <FrogTaskCard
                              task={task}
                              compact={false}
                              onSchedule={handleScheduleTask}
                              onDiscard={handleDiscardTask}
                              onEdit={handleEditTask}
                              onComplete={handleCompleteTask}
                              onPriorityChange={handlePriorityChange}
                              onToggleFrog={handleToggleFrog}
                              onTagClick={handleTagClick}
                              isDragging={draggedTaskId() === task.id}
                              onDragStart={() => setDraggedTaskId(task.id)}
                              onDragEnd={() => setDraggedTaskId(null)}
                              selected={isTaskSelected(task.id)}
                              onSelectChange={(selected) => handleSelectTask(task.id, selected)}
                            />
                          </Show>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>
              </div>
            );
          }}
        </For>

        {/* Untagged column */}
        <Show when={untagged.length > 0}>
          <div
            role="region"
            aria-label={`Untagged: ${untagged.length} tasks`}
            style={{
              display: 'flex',
              'flex-direction': 'column',
              background: tempoDesign.colors.muted,
              'border-radius': tempoDesign.radius.lg,
              padding: '12px',
              'min-height': '300px',
              border: `1px solid ${tempoDesign.colors.border}`,
              width: '240px',
              'min-width': '240px',
            }}
          >
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                'padding-bottom': '12px',
                'margin-bottom': '12px',
                'border-bottom': `1px solid ${tempoDesign.colors.border}`,
              }}
            >
              <span
                style={{
                  flex: 1,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                Untagged
              </span>
              <span
                style={{
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                  padding: '2px 8px',
                  'border-radius': tempoDesign.radius.full,
                  background: tempoDesign.colors.secondary,
                }}
              >
                {untagged.length}
              </span>
              {/* Frog indicator */}
              <Show when={untagged.filter((t) => t.isFrog).length > 0}>
                <span
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '2px',
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.frog,
                  }}
                >
                  <FrogIcon size={10} color={tempoDesign.colors.frog} />
                  {untagged.filter((t) => t.isFrog).length}
                </span>
              </Show>
            </div>

            <div
              style={{
                display: 'flex',
                'flex-direction': 'column',
                gap: '8px',
                flex: 1,
              }}
            >
              <For each={untagged}>
                {(task) => (
                  <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                    <NeoCheckbox
                      checked={isTaskSelected(task.id)}
                      onChange={(selected) => handleSelectTask(task.id, selected)}
                      size="sm"
                      aria-label={`Select ${task.title}`}
                    />
                    <Show
                      when={task.isFrog}
                      fallback={
                        <QueueTaskCard
                          task={task}
                          compact={false}
                          onSchedule={handleScheduleTask}
                          onDiscard={handleDiscardTask}
                          onEdit={handleEditTask}
                          onComplete={handleCompleteTask}
                          onPriorityChange={handlePriorityChange}
                          onToggleFrog={handleToggleFrog}
                          onTagClick={handleTagClick}
                          isDragging={draggedTaskId() === task.id}
                          onDragStart={() => setDraggedTaskId(task.id)}
                          onDragEnd={() => setDraggedTaskId(null)}
                          selected={isTaskSelected(task.id)}
                          onSelectChange={(selected) => handleSelectTask(task.id, selected)}
                        />
                      }
                    >
                      <FrogTaskCard
                        task={task}
                        compact={false}
                        onSchedule={handleScheduleTask}
                        onDiscard={handleDiscardTask}
                        onEdit={handleEditTask}
                        onComplete={handleCompleteTask}
                        onPriorityChange={handlePriorityChange}
                        onToggleFrog={handleToggleFrog}
                        onTagClick={handleTagClick}
                        isDragging={draggedTaskId() === task.id}
                        onDragStart={() => setDraggedTaskId(task.id)}
                        onDragEnd={() => setDraggedTaskId(null)}
                        selected={isTaskSelected(task.id)}
                        onSelectChange={(selected) => handleSelectTask(task.id, selected)}
                      />
                    </Show>
                  </div>
                )}
              </For>
            </div>
          </div>
        </Show>
      </div>
    );
  }

  // =========================================================================
  // SMART VIEW RENDERERS
  // =========================================================================

  function renderSmartListView() {
    return (
      <div style={{ display: 'flex', 'flex-direction': 'column', gap: '24px' }}>
        {/* Smart buckets - frogs are included in their smart bucket groups */}
        <For each={SMART_BUCKET_ORDER}>
          {(bucket) => {
            // Memoize the tasks list to prevent recreating the accessor on every render
            const bucketTasks = createMemo(() => tasksBySmartBucket()[bucket]);
            const config = SMART_BUCKET_CONFIG[bucket];
            // Memoize frog count to avoid recalculation on every render
            const frogCount = createMemo(() => bucketTasks().filter((t) => t.isFrog).length);

            return (
              <Show when={bucketTasks().length > 0}>
                <div>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                      'margin-bottom': '12px',
                    }}
                  >
                    <div
                      style={{
                        width: '10px',
                        height: '10px',
                        'border-radius': '50%',
                        background: config.color,
                      }}
                    />
                    <h3
                      style={{
                        margin: 0,
                        'font-size': tempoDesign.typography.sizes.sm,
                        'font-weight': tempoDesign.typography.weights.semibold,
                        color: tempoDesign.colors.foreground,
                        'text-transform': 'uppercase',
                        'letter-spacing': '0.05em',
                      }}
                    >
                      {config.label}
                    </h3>
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.mutedForeground,
                      }}
                    >
                      {bucketTasks().length}
                    </span>
                    {/* Show frog count if any frogs in this bucket */}
                    <Show when={frogCount() > 0}>
                      <span
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '4px',
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.frog,
                        }}
                      >
                        <FrogIcon size={12} color={tempoDesign.colors.frog} />
                        {frogCount()}
                      </span>
                    </Show>
                    <Show when={!isMobile()}>
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.mutedForeground,
                          'font-style': 'italic',
                        }}
                      >
                        {config.description}
                      </span>
                    </Show>
                  </div>

                  {(() => {
                    const droppable = createDroppable(bucket);
                    return (
                      <Grid
                        ref={droppable.ref}
                        templateColumns={taskGridColumns}
                        gap="sm"
                        style={{
                          'min-height': '60px',
                          padding: '4px',
                          'border-radius': tempoDesign.radius.md,
                          background: droppable.isActiveDroppable ? config.bg : 'transparent',
                          border: droppable.isActiveDroppable
                            ? `2px dashed ${config.color}`
                            : '2px dashed transparent',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        {/* Use virtual scrolling for large lists (>20 items) */}
                        <Show
                          when={bucketTasks().length > 20}
                          fallback={
                            <For each={bucketTasks()}>{(task) => renderTaskCard(task)}</For>
                          }
                        >
                          <div style={{ 'max-height': '600px', overflow: 'hidden' }}>
                            <VirtualList
                              items={bucketTasks()}
                              itemHeight={72}
                              overscan={3}
                              renderItem={(task) => renderTaskCard(task)}
                            />
                          </div>
                        </Show>
                      </Grid>
                    );
                  })()}
                </div>
              </Show>
            );
          }}
        </For>
      </div>
    );
  }

  function renderSmartKanbanView() {
    return (
      <div
        style={{
          display: 'flex',
          gap: '12px',
          'min-height': '400px',
          'overflow-x': 'auto',
        }}
      >
        {/* Smart bucket columns - frogs are included in their smart bucket groups */}
        <For each={SMART_BUCKET_ORDER}>
          {(bucket) => {
            // Memoize the tasks list to prevent recreating the accessor on every render
            const bucketTasks = createMemo(() => tasksBySmartBucket()[bucket]);
            const config = SMART_BUCKET_CONFIG[bucket];
            // Memoize frog count to avoid recalculation on every render
            const frogCount = createMemo(() => bucketTasks().filter((t) => t.isFrog).length);

            return (
              <div
                role="region"
                aria-label={`${config.label}: ${bucketTasks().length} tasks`}
                aria-expanded={!isColumnCollapsed(bucket)}
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  background: config.bg,
                  'border-radius': tempoDesign.radius.lg,
                  padding: isColumnCollapsed(bucket) ? '12px 8px' : '12px',
                  'min-height': '300px',
                  border: `1px solid ${config.borderColor}`,
                  width: isColumnCollapsed(bucket) ? '48px' : '240px',
                  'min-width': isColumnCollapsed(bucket) ? '48px' : '240px',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  cursor: isColumnCollapsed(bucket) ? 'pointer' : 'default',
                  overflow: 'hidden',
                }}
                onClick={() => isColumnCollapsed(bucket) && toggleColumnCollapse(bucket)}
              >
                {/* Column header */}
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': isColumnCollapsed(bucket) ? 'column' : 'row',
                    'align-items': 'center',
                    gap: '8px',
                    'padding-bottom': isColumnCollapsed(bucket) ? '0' : '12px',
                    'margin-bottom': isColumnCollapsed(bucket) ? '0' : '12px',
                    'border-bottom': isColumnCollapsed(bucket)
                      ? 'none'
                      : `1px solid ${config.borderColor}`,
                    cursor: 'pointer',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleColumnCollapse(bucket);
                  }}
                >
                  <div
                    style={{
                      width: '12px',
                      height: '12px',
                      'border-radius': '50%',
                      background: config.color,
                    }}
                  />
                  <Show when={!isColumnCollapsed(bucket)}>
                    <span
                      style={{
                        flex: 1,
                        'font-size': tempoDesign.typography.sizes.sm,
                        'font-weight': tempoDesign.typography.weights.semibold,
                        color: tempoDesign.colors.foreground,
                      }}
                    >
                      {config.label}
                    </span>
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: config.color,
                        padding: '2px 8px',
                        'border-radius': tempoDesign.radius.full,
                        background: `${config.color}20`,
                      }}
                    >
                      {bucketTasks().length}
                    </span>
                    {/* Frog indicator when expanded */}
                    <Show when={frogCount() > 0}>
                      <span
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '2px',
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.frog,
                        }}
                      >
                        <FrogIcon size={10} color={tempoDesign.colors.frog} />
                        {frogCount()}
                      </span>
                    </Show>
                  </Show>
                  <Show when={isColumnCollapsed(bucket)}>
                    <span
                      style={{
                        'writing-mode': 'vertical-rl',
                        'text-orientation': 'mixed',
                        transform: 'rotate(180deg)',
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: config.color,
                        'margin-top': '8px',
                        'font-weight': '500',
                      }}
                    >
                      {config.label} ({bucketTasks().length})
                    </span>
                  </Show>
                </div>

                {/* Tasks - frogs use FrogTaskCard, others use QueueTaskCard */}
                <Show when={!isColumnCollapsed(bucket)}>
                  {(() => {
                    const droppable = createDroppable(bucket);
                    return (
                      <div
                        ref={droppable.ref}
                        style={{
                          display: 'flex',
                          'flex-direction': 'column',
                          gap: '8px',
                          flex: 1,
                          'min-height': '60px',
                          padding: '4px',
                          'border-radius': tempoDesign.radius.md,
                          background: droppable.isActiveDroppable
                            ? `${config.color}20`
                            : 'transparent',
                          border: droppable.isActiveDroppable
                            ? `2px dashed ${config.color}`
                            : '2px dashed transparent',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        <For each={bucketTasks()}>
                          {(task) => (
                            <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                              <NeoCheckbox
                                checked={isTaskSelected(task.id)}
                                onChange={(selected) => handleSelectTask(task.id, selected)}
                                size="sm"
                                aria-label={`Select ${task.title}`}
                              />
                              <Show
                                when={task.isFrog}
                                fallback={
                                  <QueueTaskCard
                                    task={task}
                                    compact={false}
                                    onSchedule={handleScheduleTask}
                                    onDiscard={handleDiscardTask}
                                    onEdit={handleEditTask}
                                    onComplete={handleCompleteTask}
                                    onPriorityChange={handlePriorityChange}
                                    onToggleFrog={handleToggleFrog}
                                    onTagClick={handleTagClick}
                                    isDragging={draggedTaskId() === task.id}
                                    onDragStart={() => setDraggedTaskId(task.id)}
                                    onDragEnd={() => setDraggedTaskId(null)}
                                    selected={isTaskSelected(task.id)}
                                    onSelectChange={(selected) =>
                                      handleSelectTask(task.id, selected)
                                    }
                                  />
                                }
                              >
                                <FrogTaskCard
                                  task={task}
                                  compact={false}
                                  onSchedule={handleScheduleTask}
                                  onDiscard={handleDiscardTask}
                                  onEdit={handleEditTask}
                                  onComplete={handleCompleteTask}
                                  onPriorityChange={handlePriorityChange}
                                  onToggleFrog={handleToggleFrog}
                                  onTagClick={handleTagClick}
                                  isDragging={draggedTaskId() === task.id}
                                  onDragStart={() => setDraggedTaskId(task.id)}
                                  onDragEnd={() => setDraggedTaskId(null)}
                                  selected={isTaskSelected(task.id)}
                                  onSelectChange={(selected) => handleSelectTask(task.id, selected)}
                                />
                              </Show>
                            </div>
                          )}
                        </For>
                      </div>
                    );
                  })()}
                </Show>
              </div>
            );
          }}
        </For>
      </div>
    );
  }
};
