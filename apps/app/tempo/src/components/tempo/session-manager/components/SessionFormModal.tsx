/**
 * SessionFormModal - Unified session create/edit modal
 *
 * Consolidates session-create-modal.tsx and session-edit-modal.tsx into a single
 * component with consistent styling and all features from both.
 *
 * Features:
 * - Create mode: Date picker, session title, pull from queue, scheduled tasks
 * - Edit mode: Status management, progress tracking, unsaved changes warning
 * - Both modes: Focus blocks with timeboxes, reordering, RichText rendering
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  createSignal,
  For,
  Show,
  createEffect,
  onCleanup,
  createMemo,
  Index,
} from 'solid-js';
import { Portal } from 'solid-js/web';
import { createStore } from 'solid-js/store';
import {
  X,
  Plus,
  Trash,
  Clock,
  CaretDown,
  CalendarCheck,
  ArrowCounterClockwise,
  Warning,
  Check,
  XCircle,
  Tray,
  ListBullets,
  Sparkle,
  Lightning,
} from 'phosphor-solid';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Select } from '../../ui/select';
import { NeoNumberInput } from '../../ui/neo-number-input';
import { Card, CardContent } from '../../ui/card';
import { ReorderButtons } from '../../ui/reorder-buttons';
import { tempoDesign } from '../../theme/tempo-design';
import { injectAuroraStyles } from '../../ui/aurora-effects';
import { useSessionCrud } from '../hooks/useSessionCrud';
import { QueueService } from '../../queue/services/queue.service';
import { RichText, LedgerMentionInput } from '../../shared';
import { Paywall } from '../../../common/Paywall';
import { canUseTempoAI } from '@shared/auth';
import { authFetch } from '@shared/auth';
import { logger } from '@shared/auth';

import type { SessionStatus, TimeBoxType } from '../../lib/types';
import type { QueueTask } from '../../queue/types';
import type {
  SessionFormModalProps,
  FormFocusBlock,
  FormTimebox,
  FocusBlocksStore,
  UndoState,
  ConfirmationModalState,
} from '../utils/session-form-types';
import {
  SESSION_STATUSES,
  TIMEBOX_TYPE_OPTIONS,
  UNDO_TIMEOUT_MS,
  SUCCESS_CLOSE_DELAY_MS,
} from '../utils/session-form-constants';
import {
  generateId,
  formatSessionDate,
  formatDateForInput,
  formatDuration,
  getBlockColor,
  calculateTotalDuration,
  calculateBlockDuration,
  createEmptyTimebox,
  createEmptyFocusBlock,
  sessionToFormState,
  formStateToStoryBlocks,
  hasFormChanged,
  validateSessionForm,
  cloneFocusBlocks,
} from '../utils/session-form-helpers';

const log = logger.create('SessionFormModal');

export const SessionFormModal: Component<SessionFormModalProps> = (props) => {
  const { createSession, updateSession, sessionExistsForDate } = useSessionCrud({
    autoLoad: false,
  });

  // ============================================================================
  // FORM STATE
  // ============================================================================

  const [sessionDate, setSessionDate] = createSignal(formatDateForInput(new Date()));
  const [sessionTitle, setSessionTitle] = createSignal('');
  const [sessionStatus, setSessionStatus] = createSignal<SessionStatus>('planned');
  const [focusBlocksStore, setFocusBlocksStore] = createStore<FocusBlocksStore>({
    blocks: [createEmptyFocusBlock()],
  });

  // Original state for dirty checking (edit mode)
  const [originalFocusBlocks, setOriginalFocusBlocks] = createSignal<FormFocusBlock[]>([]);
  const [originalStatus, setOriginalStatus] = createSignal<SessionStatus>('planned');
  const [originalDate, setOriginalDate] = createSignal<string>('');

  // Queue integration state (create mode)
  const [backlogTasks, setBacklogTasks] = createSignal<QueueTask[]>([]);
  const [selectedBacklogTasks, setSelectedBacklogTasks] = createSignal<Set<string>>(new Set());
  const [showBacklogSection, setShowBacklogSection] = createSignal(true);
  const [scheduledTasks, setScheduledTasks] = createSignal<QueueTask[]>([]);
  const [showScheduledSection, setShowScheduledSection] = createSignal(true);

  // UI state
  const [isLoading, setIsLoading] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [success, setSuccess] = createSignal(false);
  const [dateError, setDateError] = createSignal<string | null>(null);
  const [undoState, setUndoState] = createSignal<UndoState | null>(null);
  const [showUnsavedWarning, setShowUnsavedWarning] = createSignal(false);
  const [confirmModal, setConfirmModal] = createSignal<ConfirmationModalState | null>(null);

  // AI organize state (premium feature)
  const [isOrganizing, setIsOrganizing] = createSignal(false);
  const [showPaywall, setShowPaywall] = createSignal(false);

  // ============================================================================
  // COMPUTED VALUES
  // ============================================================================

  const isCreateMode = () => props.mode === 'create';
  const isEditMode = () => props.mode === 'edit';

  const isDirty = () => {
    if (isCreateMode()) {
      // In create mode, dirty if any block has content
      return focusBlocksStore.blocks.some((b) => b.title.trim() || b.timeboxes.length > 1);
    }
    return hasFormChanged(
      originalFocusBlocks(),
      focusBlocksStore.blocks,
      originalStatus(),
      sessionStatus(),
      originalDate(),
      sessionDate()
    );
  };

  const totalDuration = createMemo(() => calculateTotalDuration(focusBlocksStore.blocks));

  const modalTitle = () => (isCreateMode() ? 'Create New Session' : 'Edit Session');

  // Get titles of focus blocks already in the session (for filtering available queue tasks)
  const existingBlockTitles = createMemo(() => {
    return new Set(
      focusBlocksStore.blocks.map((b) => b.title.toLowerCase().trim()).filter(Boolean)
    );
  });

  // Filter scheduled tasks to exclude ones already added as focus blocks
  const availableScheduledTasks = createMemo(() => {
    const existing = existingBlockTitles();
    return scheduledTasks().filter((task) => !existing.has(task.title.toLowerCase().trim()));
  });

  // Filter backlog tasks to exclude ones already added as focus blocks
  const availableBacklogTasks = createMemo(() => {
    const existing = existingBlockTitles();
    return backlogTasks().filter((task) => !existing.has(task.title.toLowerCase().trim()));
  });

  // ============================================================================
  // INITIALIZATION & CLEANUP
  // ============================================================================

  const resetForm = () => {
    // Clear any pending undo timeout
    const undo = undoState();
    if (undo?.timeoutId) {
      clearTimeout(undo.timeoutId);
    }

    setSessionDate(props.initialDate || formatDateForInput(new Date()));
    setSessionTitle('');
    setSessionStatus('planned');
    setFocusBlocksStore('blocks', [createEmptyFocusBlock()]);
    setOriginalFocusBlocks([]);
    setOriginalStatus('planned');
    setOriginalDate('');
    setBacklogTasks([]);
    setSelectedBacklogTasks(new Set<string>());
    setShowBacklogSection(true);
    setScheduledTasks([]);
    setShowScheduledSection(true);
    setError(null);
    setSuccess(false);
    setDateError(null);
    setIsLoading(false);
    setUndoState(null);
    setShowUnsavedWarning(false);
    setConfirmModal(null);
  };

  // Initialize form when modal opens
  createEffect(() => {
    if (props.isOpen) {
      if (isEditMode() && props.session) {
        // Edit mode: populate from existing session
        const formState = sessionToFormState(props.session);
        setFocusBlocksStore('blocks', cloneFocusBlocks(formState));
        setOriginalFocusBlocks(cloneFocusBlocks(formState));
        setSessionDate(props.session.date);
        setOriginalDate(props.session.date);
        setSessionStatus(props.session.status);
        setOriginalStatus(props.session.status);
        setError(null);
        setSuccess(false);
        setShowUnsavedWarning(false);
        setConfirmModal(null);
        // Load queue tasks for edit mode too
        loadQueueTasks();
        log.debug(`Initialized edit form for session: ${props.session.date}`);
      } else {
        // Create mode: reset to defaults
        resetForm();
        // Load queue tasks
        loadQueueTasks();
      }
    }
  });

  // Inject aurora styles when modal opens
  createEffect(() => {
    if (props.isOpen) {
      injectAuroraStyles();
    }
  });

  // Reset UI state when modal closes
  createEffect(() => {
    if (!props.isOpen) {
      setError(null);
      setSuccess(false);
      setShowUnsavedWarning(false);
      setConfirmModal(null);
      setIsLoading(false);
    }
  });

  // Cleanup undo timeout on unmount
  onCleanup(() => {
    const undo = undoState();
    if (undo?.timeoutId) {
      clearTimeout(undo.timeoutId);
    }
  });

  // ============================================================================
  // QUEUE INTEGRATION (Create and Edit Modes)
  // ============================================================================

  const loadQueueTasks = async () => {
    try {
      const tasks = await QueueService.getBacklogTasks();
      setBacklogTasks(tasks);
      log.debug(`Loaded ${tasks.length} backlog tasks`);

      // Load scheduled tasks for selected date
      const scheduled = await QueueService.getScheduledTasksForDate(sessionDate());
      setScheduledTasks(scheduled);
      log.debug(`Loaded ${scheduled.length} scheduled tasks for ${sessionDate()}`);
    } catch (err) {
      log.error('Failed to load queue tasks', err);
    }
  };

  const handleDateChange = async (newDate: string) => {
    setSessionDate(newDate);
    setDateError(null);

    if (newDate && isCreateMode()) {
      const exists = await sessionExistsForDate(newDate);
      if (exists) {
        setDateError('A session already exists for this date');
      }

      // Reload scheduled tasks for new date
      const scheduled = await QueueService.getScheduledTasksForDate(newDate);
      setScheduledTasks(scheduled);
      log.debug(`Loaded ${scheduled.length} scheduled tasks for ${newDate}`);
    }
  };

  const toggleBacklogTask = (taskId: string) => {
    const current = selectedBacklogTasks();
    const next = new Set(current);
    if (next.has(taskId)) {
      next.delete(taskId);
    } else {
      next.add(taskId);
    }
    setSelectedBacklogTasks(next);
  };

  // Duration threshold for focus block vs task within Quick Tasks
  const FOCUS_BLOCK_MIN_DURATION = 25;

  const addSelectedBacklogTasksAsFocusBlocks = () => {
    const selected = selectedBacklogTasks();
    const tasks = availableBacklogTasks().filter((t) => selected.has(t.id));

    // Separate tasks by duration: >=25min → focus block, <25min → task within Quick Tasks
    const focusBlockTasks = tasks.filter((t) => t.duration >= FOCUS_BLOCK_MIN_DURATION);
    const quickTasks = tasks.filter((t) => t.duration < FOCUS_BLOCK_MIN_DURATION);

    const newBlocks: FormFocusBlock[] = [];

    // Create individual focus blocks for larger tasks
    for (const task of focusBlockTasks) {
      newBlocks.push({
        id: generateId(),
        title: task.title,
        totalDuration: task.duration,
        timeboxes: [
          {
            id: generateId(),
            type: 'work' as TimeBoxType,
            duration: task.duration,
            status: 'todo' as const,
            tasks: [],
          },
        ],
        progress: 0,
        hasProgress: false,
        sourceTaskId: task.id,
      });
    }

    // Group smaller tasks into a "Quick Tasks" focus block
    if (quickTasks.length > 0) {
      const totalQuickDuration = quickTasks.reduce((sum, t) => sum + t.duration, 0);
      newBlocks.push({
        id: generateId(),
        title: 'Quick Tasks',
        totalDuration: totalQuickDuration,
        timeboxes: [
          {
            id: generateId(),
            type: 'work' as TimeBoxType,
            duration: totalQuickDuration,
            status: 'todo' as const,
            tasks: quickTasks.map((t) => t.title),
          },
        ],
        progress: 0,
        hasProgress: false,
        // Note: multiple source tasks, we track the first one
        sourceTaskId: quickTasks[0].id,
      });
    }

    // Replace empty initial block or append
    const currentBlocks = focusBlocksStore.blocks;
    if (currentBlocks.length === 1 && !currentBlocks[0].title) {
      setFocusBlocksStore('blocks', newBlocks);
    } else {
      setFocusBlocksStore('blocks', [...currentBlocks, ...newBlocks]);
    }

    setSelectedBacklogTasks(new Set<string>());
    log.info(
      `Added ${newBlocks.length} focus blocks from backlog (${focusBlockTasks.length} individual, ${quickTasks.length} in Quick Tasks)`
    );
  };

  /**
   * Premium feature: AI-powered organization of backlog tasks
   * Sends selected tasks to the AI endpoint for intelligent grouping and structuring
   */
  const organizeWithAI = async () => {
    const access = canUseTempoAI();
    if (!access.allowed) {
      setShowPaywall(true);
      return;
    }

    const selected = selectedBacklogTasks();
    const tasks = availableBacklogTasks().filter((t) => selected.has(t.id));

    if (tasks.length === 0) return;

    setIsOrganizing(true);
    setError(null);

    try {
      // Send tasks to the AI processing endpoint
      const taskStrings = tasks.map((t) => {
        // Include duration hint and FROG status in the task string
        const frogPrefix = t.isFrog ? 'FROG ' : '';
        return `${frogPrefix}${t.title} (${t.duration} min)`;
      });

      const response = await authFetch('/api/tasks/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tasks: taskStrings }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to organize tasks');
      }

      const data = await response.json();

      // Transform AI response (stories) into focus blocks
      const newBlocks: FormFocusBlock[] = [];

      for (const story of data.stories || []) {
        // Each story becomes a focus block
        const storyTasks = story.tasks || [];
        const totalDuration =
          story.estimatedDuration ||
          storyTasks.reduce((sum: number, t: { duration?: number }) => sum + (t.duration || 25), 0);

        // Create timeboxes from the story structure
        const timeboxes: FormTimebox[] = [];

        if (storyTasks.length > 0) {
          // Create work timebox with tasks
          timeboxes.push({
            id: generateId(),
            type: 'work' as TimeBoxType,
            duration: totalDuration,
            status: 'todo' as const,
            tasks: storyTasks.map((t: { title?: string }) => t.title || ''),
          });
        } else {
          // Fallback: single work timebox
          timeboxes.push({
            id: generateId(),
            type: 'work' as TimeBoxType,
            duration: totalDuration,
            status: 'todo' as const,
            tasks: [],
          });
        }

        // Add break if suggested by AI
        if (story.needsBreaks && totalDuration >= 45) {
          timeboxes.push({
            id: generateId(),
            type: 'break' as TimeBoxType,
            duration: 10,
            status: 'todo' as const,
            tasks: [],
          });
        }

        newBlocks.push({
          id: generateId(),
          title: story.title || 'Focus Block',
          totalDuration,
          timeboxes,
          progress: 0,
          hasProgress: false,
        });
      }

      if (newBlocks.length === 0) {
        throw new Error('AI returned no organized blocks');
      }

      // Replace empty initial block or append
      const currentBlocks = focusBlocksStore.blocks;
      if (currentBlocks.length === 1 && !currentBlocks[0].title) {
        setFocusBlocksStore('blocks', newBlocks);
      } else {
        setFocusBlocksStore('blocks', [...currentBlocks, ...newBlocks]);
      }

      setSelectedBacklogTasks(new Set<string>());
      log.info(`AI organized ${tasks.length} tasks into ${newBlocks.length} focus blocks`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to organize with AI';
      setError(message);
      log.error('AI organization failed:', err);
    } finally {
      setIsOrganizing(false);
    }
  };

  const addScheduledTasksAsFocusBlocks = () => {
    const tasks = availableScheduledTasks();
    if (tasks.length === 0) return;

    // Clear any existing undo timeout
    const existingUndo = undoState();
    if (existingUndo?.timeoutId) {
      clearTimeout(existingUndo.timeoutId);
    }

    // Save current state for undo
    const previousBlocks = cloneFocusBlocks(focusBlocksStore.blocks);
    const addedTaskIds = tasks.map((t) => t.id);

    const newBlocks = tasks.map((task) => ({
      id: generateId(),
      title: task.title,
      totalDuration: task.duration,
      timeboxes: [
        {
          id: generateId(),
          type: 'work' as TimeBoxType,
          duration: task.duration,
          status: 'todo' as const,
          tasks: [],
        },
      ],
      progress: 0,
      hasProgress: false,
      sourceTaskId: task.id,
    }));

    // Replace empty initial block or append
    const currentBlocks = focusBlocksStore.blocks;
    if (currentBlocks.length === 1 && !currentBlocks[0].title) {
      setFocusBlocksStore('blocks', newBlocks);
    } else {
      setFocusBlocksStore('blocks', [...currentBlocks, ...newBlocks]);
    }

    // Set undo state with timeout
    const timeoutId = setTimeout(() => {
      setUndoState(null);
    }, UNDO_TIMEOUT_MS);

    setUndoState({ previousBlocks, addedTaskIds, timeoutId });
    log.info(`Added ${newBlocks.length} focus blocks from scheduled tasks`);
  };

  const undoAddScheduledTasks = () => {
    const undo = undoState();
    if (!undo) return;

    if (undo.timeoutId) {
      clearTimeout(undo.timeoutId);
    }

    setFocusBlocksStore('blocks', undo.previousBlocks);
    setUndoState(null);
    log.info('Undid scheduled tasks addition');
  };

  // ============================================================================
  // FOCUS BLOCK MANAGEMENT
  // ============================================================================

  const addFocusBlock = () => {
    setFocusBlocksStore('blocks', (prev) => [...prev, createEmptyFocusBlock()]);
    log.debug('Added new focus block');
  };

  const requestRemoveFocusBlock = (blockIndex: number) => {
    const block = focusBlocksStore.blocks[blockIndex];
    if (!block) return;

    if (focusBlocksStore.blocks.length <= 1) {
      setError('Session must have at least one focus block');
      return;
    }

    // For blocks from queue, offer to return to queue
    if (block.sourceTaskId) {
      setConfirmModal({
        isOpen: true,
        title: 'Return to Queue',
        message: `Remove "${block.title || 'Untitled'}" from this session? The task will remain in your queue.`,
        confirmLabel: 'Remove from Session',
        variant: 'warning',
        onConfirm: () => {
          removeFocusBlock(blockIndex);
          setConfirmModal(null);
        },
      });
      return;
    }

    // For blocks with progress, warn about data loss
    if (block.hasProgress) {
      setConfirmModal({
        isOpen: true,
        title: 'Remove Focus Block with Progress',
        message:
          'This focus block has progress recorded. Removing it will delete all associated progress data. Are you sure?',
        confirmLabel: 'Remove Block',
        variant: 'destructive',
        onConfirm: () => {
          removeFocusBlock(blockIndex);
          setConfirmModal(null);
        },
      });
      return;
    }

    // Direct removal for blocks without progress
    setConfirmModal({
      isOpen: true,
      title: 'Delete Focus Block',
      message: `Are you sure you want to delete "${block.title || 'Untitled'}"? This cannot be undone.`,
      confirmLabel: 'Delete',
      variant: 'destructive',
      onConfirm: () => {
        removeFocusBlock(blockIndex);
        setConfirmModal(null);
      },
    });
  };

  const removeFocusBlock = (blockIndex: number) => {
    if (focusBlocksStore.blocks.length > 1) {
      setFocusBlocksStore('blocks', (prev) => prev.filter((_, i) => i !== blockIndex));
      log.debug(`Removed focus block at index: ${blockIndex}`);
    }
  };

  const updateFocusBlock = (blockIndex: number, updates: Partial<FormFocusBlock>) => {
    setFocusBlocksStore('blocks', blockIndex, updates);
  };

  const moveFocusBlock = (blockIndex: number, direction: 'up' | 'down') => {
    const blocks = [...focusBlocksStore.blocks];

    if (direction === 'up' && blockIndex === 0) return;
    if (direction === 'down' && blockIndex === blocks.length - 1) return;

    const newIndex = direction === 'up' ? blockIndex - 1 : blockIndex + 1;
    [blocks[blockIndex], blocks[newIndex]] = [blocks[newIndex], blocks[blockIndex]];

    setFocusBlocksStore('blocks', blocks);
    log.debug(`Moved focus block ${blockIndex} ${direction}`);
  };

  // ============================================================================
  // TIMEBOX MANAGEMENT
  // ============================================================================

  const addTimebox = (blockIndex: number) => {
    setFocusBlocksStore('blocks', blockIndex, 'timeboxes', (prev) => [
      ...prev,
      createEmptyTimebox(),
    ]);
    log.debug(`Added timebox to focus block at index: ${blockIndex}`);
  };

  const removeTimebox = (blockIndex: number, timeboxIndex: number) => {
    if (focusBlocksStore.blocks[blockIndex].timeboxes.length > 1) {
      setFocusBlocksStore('blocks', blockIndex, 'timeboxes', (prev) =>
        prev.filter((_, i) => i !== timeboxIndex)
      );
      log.debug(`Removed timebox ${timeboxIndex} from focus block ${blockIndex}`);
    }
  };

  const updateTimebox = (
    blockIndex: number,
    timeboxIndex: number,
    updates: Partial<FormTimebox>
  ) => {
    setFocusBlocksStore('blocks', blockIndex, 'timeboxes', timeboxIndex, updates);
  };

  const moveTimebox = (blockIndex: number, timeboxIndex: number, direction: 'up' | 'down') => {
    const block = focusBlocksStore.blocks[blockIndex];
    if (!block) return;

    const timeboxes = [...block.timeboxes];

    if (direction === 'up' && timeboxIndex === 0) return;
    if (direction === 'down' && timeboxIndex === timeboxes.length - 1) return;

    const newIndex = direction === 'up' ? timeboxIndex - 1 : timeboxIndex + 1;
    [timeboxes[timeboxIndex], timeboxes[newIndex]] = [timeboxes[newIndex], timeboxes[timeboxIndex]];

    setFocusBlocksStore('blocks', blockIndex, 'timeboxes', timeboxes);
    log.debug(`Moved timebox ${timeboxIndex} ${direction} in block ${blockIndex}`);
  };

  // ============================================================================
  // TASK MANAGEMENT (within timeboxes)
  // ============================================================================

  const addTask = (blockIndex: number, timeboxIndex: number) => {
    setFocusBlocksStore('blocks', blockIndex, 'timeboxes', timeboxIndex, 'tasks', (prev) => [
      ...prev,
      '',
    ]);
  };

  const removeTask = (blockIndex: number, timeboxIndex: number, taskIndex: number) => {
    setFocusBlocksStore('blocks', blockIndex, 'timeboxes', timeboxIndex, 'tasks', (prev) => {
      const copy = [...prev];
      copy.splice(taskIndex, 1);
      return copy;
    });
  };

  const updateTask = (
    blockIndex: number,
    timeboxIndex: number,
    taskIndex: number,
    value: string
  ) => {
    setFocusBlocksStore('blocks', blockIndex, 'timeboxes', timeboxIndex, 'tasks', taskIndex, value);
  };

  // ============================================================================
  // FORM SUBMISSION
  // ============================================================================

  const handleSubmit = async () => {
    setError(null);
    setSuccess(false);

    const validationError = validateSessionForm(
      focusBlocksStore.blocks,
      sessionDate(),
      dateError()
    );
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsLoading(true);

    try {
      const storyBlocks = formStateToStoryBlocks(focusBlocksStore.blocks);
      const total = calculateTotalDuration(focusBlocksStore.blocks);

      if (isCreateMode()) {
        // Create new session
        log.info(`Creating session for date: ${sessionDate()}`);

        const newSession = await createSession({
          date: sessionDate(),
          storyBlocks,
          totalDuration: total,
          status: 'planned',
        });

        if (newSession) {
          // Mark source tasks as scheduled
          const usedTaskIds = focusBlocksStore.blocks
            .filter((b) => b.sourceTaskId)
            .map((b) => b.sourceTaskId as string);

          for (const taskId of usedTaskIds) {
            await QueueService.scheduleTask(taskId, sessionDate());
          }

          if (usedTaskIds.length > 0) {
            log.info(`Marked ${usedTaskIds.length} tasks as scheduled`);
          }

          setSuccess(true);
          log.info(`Session created successfully for date: ${sessionDate()}`);

          setTimeout(() => {
            props.onSessionCreated?.(newSession);
            props.onClose();
          }, SUCCESS_CLOSE_DELAY_MS);
        } else {
          setError('Failed to create session. Please try again.');
        }
      } else {
        // Update existing session
        if (!props.session) {
          setError('No session to update');
          return;
        }

        log.info(`Updating session for date: ${props.session.date}`);

        const updatedSession = await updateSession(props.session.date, {
          storyBlocks,
          status: sessionStatus(),
          totalDuration: total,
        });

        if (updatedSession) {
          setSuccess(true);
          log.info(`Session updated successfully for date: ${props.session.date}`);

          // Update original state to reflect saved changes
          setOriginalFocusBlocks(cloneFocusBlocks(focusBlocksStore.blocks));
          setOriginalStatus(sessionStatus());

          setTimeout(() => {
            props.onSessionUpdated?.(updatedSession);
            props.onClose();
          }, SUCCESS_CLOSE_DELAY_MS);
        } else {
          setError('Failed to update session. Please try again.');
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred';
      setError(errorMessage);
      log.error(`Failed to ${isCreateMode() ? 'create' : 'update'} session`, err);
    } finally {
      setIsLoading(false);
    }
  };

  // ============================================================================
  // CLOSE HANDLING
  // ============================================================================

  const handleClose = () => {
    if (isLoading()) return;

    if (isDirty()) {
      setShowUnsavedWarning(true);
    } else {
      props.onClose();
    }
  };

  const confirmClose = () => {
    setShowUnsavedWarning(false);
    props.onClose();
  };

  const cancelClose = () => {
    setShowUnsavedWarning(false);
  };

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <Show when={props.isOpen}>
      <Portal>
        {/* Backdrop */}
        <div
          style={{
            position: 'fixed',
            inset: '0',
            background: 'rgba(0, 0, 0, 0.6)',
            'z-index': 9999,
            animation: 'fadeIn 0.2s ease-out',
          }}
          onClick={handleClose}
        />

        {/* Modal */}
        <div
          style={{
            position: 'fixed',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            'z-index': 10000,
            width: '100%',
            'max-width': '800px',
            'max-height': '90vh',
            display: 'flex',
            'flex-direction': 'column',
            animation: 'modalSlideIn 0.2s ease-out',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <Card
            style={{
              border: `1px solid ${tempoDesign.colors.border}`,
              'box-shadow': tempoDesign.shadows.lg,
              display: 'flex',
              'flex-direction': 'column',
              'max-height': '90vh',
            }}
          >
            {/* Header - S-tier design with aurora */}
            <div
              style={{
                padding: '0',
                'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                'flex-shrink': 0,
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              {/* Aurora gradient background */}
              <div
                style={{
                  position: 'absolute',
                  top: '-60px',
                  left: '-10%',
                  width: '120%',
                  height: '220px',
                  background: `
                    radial-gradient(ellipse at 25% 30%, rgba(94, 106, 210, 0.15) 0%, transparent 55%),
                    radial-gradient(ellipse at 75% 60%, rgba(16, 185, 129, 0.10) 0%, transparent 50%),
                    radial-gradient(ellipse at 50% 80%, rgba(217, 119, 6, 0.06) 0%, transparent 45%)
                  `,
                  filter: 'blur(35px)',
                  opacity: 0.9,
                  'pointer-events': 'none',
                  animation: 'aurora-shift 18s ease-in-out infinite',
                }}
              />

              {/* Header content */}
              <div style={{ position: 'relative', 'z-index': 1 }}>
                {/* Top bar */}
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'space-between',
                    padding: '16px 24px 0 24px',
                  }}
                >
                  <span
                    style={{
                      'font-size': '10px',
                      'font-weight': '600',
                      'letter-spacing': '0.08em',
                      'text-transform': 'uppercase',
                      color: isCreateMode()
                        ? tempoDesign.colors.primary
                        : tempoDesign.colors.amber[600],
                      background: isCreateMode()
                        ? `${tempoDesign.colors.primary}15`
                        : `${tempoDesign.colors.amber[600]}15`,
                      padding: '4px 10px',
                      'border-radius': tempoDesign.radius.full,
                    }}
                  >
                    {modalTitle()}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleClose}
                    disabled={isLoading()}
                    aria-label="Close modal"
                    style={{
                      height: '32px',
                      width: '32px',
                      'border-radius': tempoDesign.radius.full,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    <X size={16} />
                  </Button>
                </div>

                {/* Main header content */}
                <div style={{ padding: '16px 24px 20px 24px' }}>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'flex-end',
                      gap: '16px',
                      'margin-bottom': '16px',
                      'flex-wrap': 'wrap',
                    }}
                  >
                    {/* Date display/input */}
                    <Show
                      when={isCreateMode()}
                      fallback={
                        <h2
                          style={{
                            margin: 0,
                            'font-size': '24px',
                            'font-weight': '700',
                            'letter-spacing': '-0.02em',
                            color: tempoDesign.colors.foreground,
                            'line-height': '1',
                          }}
                        >
                          {formatSessionDate(sessionDate())}
                        </h2>
                      }
                    >
                      <div style={{ display: 'flex', 'flex-direction': 'column', gap: '6px' }}>
                        <label
                          style={{
                            'font-size': '11px',
                            'font-weight': '500',
                            'letter-spacing': '0.05em',
                            'text-transform': 'uppercase',
                            color: tempoDesign.colors.mutedForeground,
                          }}
                        >
                          Session Date
                        </label>
                        <Input
                          type="date"
                          value={sessionDate()}
                          onInput={(e) => handleDateChange(e.currentTarget.value)}
                          disabled={isLoading()}
                          style={{
                            width: '160px',
                            height: '40px',
                            'font-size': '15px',
                            'font-weight': '500',
                            ...(dateError() && { 'border-color': tempoDesign.colors.destructive }),
                          }}
                        />
                      </div>
                    </Show>

                    {/* Duration badge */}
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '8px',
                        padding: '8px 16px',
                        background: `${tempoDesign.colors.primary}10`,
                        'border-radius': tempoDesign.radius.lg,
                        border: `1px solid ${tempoDesign.colors.primary}20`,
                      }}
                    >
                      <Clock size={18} weight="duotone" color={tempoDesign.colors.primary} />
                      <span
                        style={{
                          'font-size': '18px',
                          'font-weight': '700',
                          'font-family': tempoDesign.typography.monoFamily,
                          color: tempoDesign.colors.primary,
                          'letter-spacing': '-0.02em',
                        }}
                      >
                        {formatDuration(totalDuration())}
                      </span>
                    </div>
                  </div>

                  {/* Secondary controls row */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'flex-end',
                      gap: '16px',
                      'flex-wrap': 'wrap',
                    }}
                  >
                    {/* Session Title - only in create mode */}
                    <Show when={isCreateMode()}>
                      <div
                        style={{
                          display: 'flex',
                          'flex-direction': 'column',
                          gap: '6px',
                          flex: 1,
                          'min-width': '200px',
                        }}
                      >
                        <label
                          style={{
                            'font-size': '11px',
                            'font-weight': '500',
                            'letter-spacing': '0.05em',
                            'text-transform': 'uppercase',
                            color: tempoDesign.colors.mutedForeground,
                          }}
                        >
                          Session Title (optional)
                        </label>
                        <Input
                          type="text"
                          placeholder="Give this session a name..."
                          value={sessionTitle()}
                          onInput={(e) => setSessionTitle(e.currentTarget.value)}
                          disabled={isLoading()}
                          style={{
                            height: '40px',
                            'font-size': '14px',
                          }}
                        />
                      </div>
                    </Show>

                    {/* Status - only in edit mode */}
                    <Show when={isEditMode()}>
                      <div style={{ display: 'flex', 'flex-direction': 'column', gap: '6px' }}>
                        <label
                          style={{
                            'font-size': '11px',
                            'font-weight': '500',
                            'letter-spacing': '0.05em',
                            'text-transform': 'uppercase',
                            color: tempoDesign.colors.mutedForeground,
                          }}
                        >
                          Status
                        </label>
                        <Select
                          value={sessionStatus()}
                          onChange={(value) => setSessionStatus(value as SessionStatus)}
                          disabled={isLoading()}
                          options={SESSION_STATUSES.map((s) => ({
                            value: s.value,
                            label: s.label,
                          }))}
                          width="160px"
                          aria-label="Session status"
                        />
                      </div>
                    </Show>
                  </div>

                  {/* Date Error */}
                  <Show when={dateError()}>
                    <p
                      style={{
                        'font-size': '12px',
                        color: tempoDesign.colors.destructive,
                        margin: '12px 0 0 0',
                        display: 'flex',
                        'align-items': 'center',
                        gap: '6px',
                      }}
                    >
                      <Warning size={14} weight="fill" />
                      {dateError()}
                    </p>
                  </Show>
                </div>
              </div>
            </div>

            {/* Scrollable Content */}
            <CardContent
              style={{
                display: 'flex',
                'flex-direction': 'column',
                gap: '24px',
                'overflow-y': 'auto',
                'flex-grow': 1,
                padding: '24px',
              }}
            >
              {/* ============================================================ */}
              {/* QUEUE INTEGRATION SECTIONS (Create and Edit Modes) */}
              {/* ============================================================ */}

              {/* Scheduled Tasks Section */}
              <Show when={availableScheduledTasks().length > 0}>
                <div
                  style={{
                    background: `${tempoDesign.colors.frog}08`,
                    border: `1px solid ${tempoDesign.colors.frog}30`,
                    'border-radius': tempoDesign.radius.lg,
                    padding: '16px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'space-between',
                      'margin-bottom': showScheduledSection() ? '12px' : '0',
                      cursor: 'pointer',
                    }}
                    onClick={() => setShowScheduledSection(!showScheduledSection())}
                  >
                    <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                      <CalendarCheck size={20} color={tempoDesign.colors.frog} />
                      <span
                        style={{
                          'font-size': '15px',
                          'font-weight': '600',
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        Scheduled for this Date
                      </span>
                      <span
                        style={{
                          padding: '2px 8px',
                          'border-radius': tempoDesign.radius.full,
                          background: tempoDesign.colors.frog,
                          color: '#FFFFFF',
                          'font-size': '12px',
                          'font-weight': '600',
                        }}
                      >
                        {availableScheduledTasks().length}
                      </span>
                    </div>
                    <CaretDown
                      size={16}
                      style={{
                        transform: showScheduledSection() ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                        color: tempoDesign.colors.mutedForeground,
                      }}
                    />
                  </div>

                  <Show when={showScheduledSection()}>
                    <p
                      style={{
                        margin: '0 0 12px 0',
                        'font-size': '13px',
                        color: tempoDesign.colors.mutedForeground,
                      }}
                    >
                      These tasks were scheduled from The Queue for this date
                    </p>

                    <div
                      style={{
                        display: 'flex',
                        'flex-direction': 'column',
                        gap: '8px',
                        'margin-bottom': '12px',
                      }}
                    >
                      <For each={availableScheduledTasks()}>
                        {(task) => (
                          <div
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              gap: '12px',
                              padding: '12px',
                              background: tempoDesign.colors.background,
                              border: `1px solid ${tempoDesign.colors.frog}30`,
                              'border-radius': tempoDesign.radius.md,
                            }}
                          >
                            <div
                              style={{
                                width: '20px',
                                height: '20px',
                                'border-radius': tempoDesign.radius.sm,
                                background: `${tempoDesign.colors.frog}20`,
                                display: 'flex',
                                'align-items': 'center',
                                'justify-content': 'center',
                                'flex-shrink': 0,
                              }}
                            >
                              <CalendarCheck size={12} color={tempoDesign.colors.frog} />
                            </div>
                            <div style={{ flex: 1, 'min-width': 0 }}>
                              <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                                <span
                                  style={{
                                    'font-weight': '500',
                                    color: tempoDesign.colors.foreground,
                                    overflow: 'hidden',
                                    'text-overflow': 'ellipsis',
                                    'white-space': 'nowrap',
                                  }}
                                >
                                  <RichText content={task.title} />
                                </span>
                                <Show when={task.isFrog}>
                                  <span
                                    style={{
                                      padding: '2px 6px',
                                      'border-radius': tempoDesign.radius.sm,
                                      background: `${tempoDesign.colors.frog}20`,
                                      'font-size': '10px',
                                      'font-weight': '600',
                                      color: tempoDesign.colors.frog,
                                    }}
                                  >
                                    FROG
                                  </span>
                                </Show>
                              </div>
                            </div>
                            <span
                              style={{
                                padding: '4px 8px',
                                'border-radius': tempoDesign.radius.sm,
                                background: tempoDesign.colors.muted,
                                'font-size': '12px',
                                'font-weight': '500',
                                color: tempoDesign.colors.mutedForeground,
                                'flex-shrink': 0,
                              }}
                            >
                              {task.duration} min
                            </span>
                          </div>
                        )}
                      </For>
                    </div>

                    <Button
                      onClick={addScheduledTasksAsFocusBlocks}
                      style={{
                        width: '100%',
                        height: '40px',
                        background: tempoDesign.colors.frog,
                        color: '#FFFFFF',
                      }}
                    >
                      Add {availableScheduledTasks().length} Scheduled Task
                      {availableScheduledTasks().length > 1 ? 's' : ''} as Focus Blocks
                    </Button>
                  </Show>
                </div>
              </Show>

              {/* Pull from Queue Section */}
              <Show when={availableBacklogTasks().length > 0}>
                <div
                  style={{
                    background: `${tempoDesign.colors.primary}08`,
                    border: `1px solid ${tempoDesign.colors.primary}20`,
                    'border-radius': tempoDesign.radius.lg,
                    padding: '16px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'space-between',
                      'margin-bottom': showBacklogSection() ? '12px' : '0',
                      cursor: 'pointer',
                    }}
                    onClick={() => setShowBacklogSection(!showBacklogSection())}
                  >
                    <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                      <Tray size={20} color={tempoDesign.colors.primary} />
                      <span
                        style={{
                          'font-size': '15px',
                          'font-weight': '600',
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        Pull from Queue
                      </span>
                      <span
                        style={{
                          padding: '2px 8px',
                          'border-radius': tempoDesign.radius.full,
                          background: tempoDesign.colors.primary,
                          color: '#FFFFFF',
                          'font-size': '12px',
                          'font-weight': '600',
                        }}
                      >
                        {availableBacklogTasks().length}
                      </span>
                    </div>
                    <CaretDown
                      size={16}
                      style={{
                        transform: showBacklogSection() ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                        color: tempoDesign.colors.mutedForeground,
                      }}
                    />
                  </div>

                  <Show when={showBacklogSection()}>
                    <p
                      style={{
                        margin: '0 0 12px 0',
                        'font-size': '13px',
                        color: tempoDesign.colors.mutedForeground,
                      }}
                    >
                      Select tasks from your queue to add as focus blocks
                    </p>

                    <div
                      style={{
                        display: 'flex',
                        'flex-direction': 'column',
                        gap: '8px',
                        'margin-bottom': '12px',
                        'max-height': '200px',
                        'overflow-y': 'auto',
                      }}
                    >
                      <For each={availableBacklogTasks()}>
                        {(task) => (
                          <div
                            onClick={() => toggleBacklogTask(task.id)}
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              gap: '12px',
                              padding: '12px',
                              background: selectedBacklogTasks().has(task.id)
                                ? `${tempoDesign.colors.primary}15`
                                : tempoDesign.colors.background,
                              border: `1px solid ${selectedBacklogTasks().has(task.id) ? tempoDesign.colors.primary : tempoDesign.colors.border}`,
                              'border-radius': tempoDesign.radius.md,
                              cursor: 'pointer',
                              transition: 'all 0.15s ease',
                            }}
                          >
                            <div
                              style={{
                                width: '20px',
                                height: '20px',
                                'border-radius': tempoDesign.radius.sm,
                                border: `2px solid ${selectedBacklogTasks().has(task.id) ? tempoDesign.colors.primary : tempoDesign.colors.border}`,
                                background: selectedBacklogTasks().has(task.id)
                                  ? tempoDesign.colors.primary
                                  : 'transparent',
                                display: 'flex',
                                'align-items': 'center',
                                'justify-content': 'center',
                                'flex-shrink': 0,
                              }}
                            >
                              <Show when={selectedBacklogTasks().has(task.id)}>
                                <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                                  <path
                                    d="M2 6L5 9L10 3"
                                    stroke="white"
                                    stroke-width="2"
                                    stroke-linecap="round"
                                  />
                                </svg>
                              </Show>
                            </div>
                            <div style={{ flex: 1, 'min-width': 0 }}>
                              <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                                <span
                                  style={{
                                    'font-weight': '500',
                                    color: tempoDesign.colors.foreground,
                                    overflow: 'hidden',
                                    'text-overflow': 'ellipsis',
                                    'white-space': 'nowrap',
                                  }}
                                >
                                  <RichText content={task.title} />
                                </span>
                                <Show when={task.isFrog}>
                                  <span
                                    style={{
                                      padding: '2px 6px',
                                      'border-radius': tempoDesign.radius.sm,
                                      background: `${tempoDesign.colors.frog}20`,
                                      'font-size': '10px',
                                      'font-weight': '600',
                                      color: tempoDesign.colors.frog,
                                    }}
                                  >
                                    FROG
                                  </span>
                                </Show>
                              </div>
                            </div>
                            <span
                              style={{
                                padding: '4px 8px',
                                'border-radius': tempoDesign.radius.sm,
                                background: tempoDesign.colors.muted,
                                'font-size': '12px',
                                'font-weight': '500',
                                color: tempoDesign.colors.mutedForeground,
                                'flex-shrink': 0,
                              }}
                            >
                              {task.duration} min
                            </span>
                          </div>
                        )}
                      </For>
                    </div>

                    <Show when={selectedBacklogTasks().size > 0}>
                      <div
                        style={{
                          display: 'flex',
                          'flex-direction': 'column',
                          gap: '8px',
                        }}
                      >
                        {/* Quick Add - Duration-based heuristic */}
                        <Button
                          onClick={addSelectedBacklogTasksAsFocusBlocks}
                          disabled={isOrganizing()}
                          style={{
                            width: '100%',
                            height: '40px',
                            background: tempoDesign.colors.primary,
                            color: '#FFFFFF',
                            gap: '8px',
                          }}
                        >
                          <Lightning size={16} weight="fill" />
                          Quick Add {selectedBacklogTasks().size} Task
                          {selectedBacklogTasks().size > 1 ? 's' : ''}
                        </Button>

                        {/* AI Organize - Premium feature */}
                        <Button
                          onClick={organizeWithAI}
                          disabled={isOrganizing()}
                          variant="outline"
                          style={{
                            width: '100%',
                            height: '40px',
                            gap: '8px',
                            border: `1px solid ${tempoDesign.colors.amber[600]}40`,
                            color: tempoDesign.colors.amber[600],
                          }}
                        >
                          <Show
                            when={isOrganizing()}
                            fallback={<Sparkle size={16} weight="fill" />}
                          >
                            <div
                              style={{
                                width: '16px',
                                height: '16px',
                                border: `2px solid ${tempoDesign.colors.amber[600]}40`,
                                'border-top-color': tempoDesign.colors.amber[600],
                                'border-radius': '50%',
                                animation: 'spin 1s linear infinite',
                              }}
                            />
                          </Show>
                          {isOrganizing() ? 'Composing...' : 'Auto-Compose'}
                          <span
                            style={{
                              'font-size': '10px',
                              padding: '2px 6px',
                              'border-radius': tempoDesign.radius.sm,
                              background: `${tempoDesign.colors.amber[600]}20`,
                              color: tempoDesign.colors.amber[600],
                            }}
                          >
                            PRO
                          </span>
                        </Button>

                        <p
                          style={{
                            margin: 0,
                            'font-size': '11px',
                            color: tempoDesign.colors.mutedForeground,
                            'text-align': 'center',
                          }}
                        >
                          Quick Add: Tasks under 25min grouped. Auto-Compose: Smart grouping with
                          breaks.
                        </p>
                      </div>
                    </Show>
                  </Show>
                </div>
              </Show>

              {/* ============================================================ */}
              {/* FOCUS BLOCKS SECTION */}
              {/* ============================================================ */}

              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                }}
              >
                <h3
                  style={{
                    margin: 0,
                    'font-size': '16px',
                    'font-weight': tempoDesign.typography.weights.semibold,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  Focus Blocks
                </h3>
                <span
                  style={{
                    'margin-left': '8px',
                    padding: '2px 8px',
                    'border-radius': tempoDesign.radius.full,
                    background: tempoDesign.colors.secondary,
                    'font-size': '12px',
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  {focusBlocksStore.blocks.length}{' '}
                  {focusBlocksStore.blocks.length === 1 ? 'block' : 'blocks'}
                </span>
              </div>

              {/* Focus Block List */}
              <div style={{ display: 'flex', 'flex-direction': 'column', gap: '20px' }}>
                <For each={focusBlocksStore.blocks}>
                  {(block, blockIndex) => {
                    const colorScheme = getBlockColor(blockIndex());
                    return (
                      <div
                        style={{
                          background: colorScheme.bg,
                          'border-radius': tempoDesign.radius.lg,
                          border: `1px solid ${colorScheme.border}`,
                          'border-left': `4px solid ${colorScheme.accent}`,
                          padding: '20px',
                          'box-shadow': tempoDesign.shadows.sm,
                        }}
                      >
                        {/* Focus Block Header */}
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '12px',
                            'margin-bottom': '16px',
                          }}
                        >
                          {/* Block Number Badge */}
                          <div
                            style={{
                              width: '32px',
                              height: '32px',
                              'border-radius': tempoDesign.radius.full,
                              background: colorScheme.accent,
                              color: '#FFFFFF',
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'center',
                              'font-size': '14px',
                              'font-weight': tempoDesign.typography.weights.bold,
                              'flex-shrink': 0,
                            }}
                          >
                            {blockIndex() + 1}
                          </div>

                          <span
                            style={{
                              'font-size': '15px',
                              'font-weight': tempoDesign.typography.weights.semibold,
                              color: tempoDesign.colors.foreground,
                            }}
                          >
                            Focus Block {blockIndex() + 1}
                          </span>

                          <Show when={block.hasProgress}>
                            <span
                              style={{
                                padding: '2px 8px',
                                'border-radius': tempoDesign.radius.sm,
                                background: `${tempoDesign.colors.amber[600]}20`,
                                'font-size': '12px',
                                color: tempoDesign.colors.amber[600],
                              }}
                            >
                              has progress
                            </span>
                          </Show>

                          <Show when={block.sourceTaskId}>
                            <span
                              style={{
                                padding: '2px 8px',
                                'border-radius': tempoDesign.radius.sm,
                                background: `${tempoDesign.colors.primary}20`,
                                'font-size': '12px',
                                color: tempoDesign.colors.primary,
                              }}
                            >
                              from queue
                            </span>
                          </Show>

                          <div style={{ flex: 1 }} />

                          {/* Action Buttons */}
                          <div style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
                            <ReorderButtons
                              onMoveUp={() => moveFocusBlock(blockIndex(), 'up')}
                              onMoveDown={() => moveFocusBlock(blockIndex(), 'down')}
                              isFirst={blockIndex() === 0}
                              isLast={blockIndex() === focusBlocksStore.blocks.length - 1}
                              disabled={isLoading()}
                              size="md"
                              itemLabel="focus block"
                            />
                            <Show when={focusBlocksStore.blocks.length > 1 || block.sourceTaskId}>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => requestRemoveFocusBlock(blockIndex())}
                                disabled={isLoading()}
                                aria-label="Remove focus block"
                                style={{
                                  height: '28px',
                                  width: '28px',
                                  padding: '4px',
                                  color: tempoDesign.colors.destructive,
                                }}
                              >
                                <Trash size={14} />
                              </Button>
                            </Show>
                          </div>
                        </div>

                        {/* Title Input */}
                        <div style={{ 'margin-bottom': '16px' }}>
                          <label
                            style={{
                              display: 'block',
                              'font-size': '14px',
                              'font-weight': tempoDesign.typography.weights.medium,
                              color: tempoDesign.colors.foreground,
                              'margin-bottom': '8px',
                            }}
                          >
                            Title *
                          </label>
                          <LedgerMentionInput
                            value={block.title}
                            onChange={(value) => updateFocusBlock(blockIndex(), { title: value })}
                            placeholder="e.g., Feature Development, Design Review..."
                            minHeight="40px"
                            disabled={isLoading()}
                            usePortal={true}
                          />
                        </div>

                        {/* Timeboxes Section */}
                        <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
                          <div
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'space-between',
                            }}
                          >
                            <span
                              style={{
                                'font-size': '14px',
                                'font-weight': tempoDesign.typography.weights.medium,
                                color: tempoDesign.colors.foreground,
                                display: 'flex',
                                'align-items': 'center',
                                gap: '8px',
                              }}
                            >
                              <Clock size={14} />
                              Timeboxes
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => addTimebox(blockIndex())}
                              disabled={isLoading()}
                              aria-label="Add timebox"
                              style={{
                                gap: '4px',
                                padding: '4px 12px',
                                height: '28px',
                                color: colorScheme.accent,
                              }}
                            >
                              <Plus size={12} />
                              Add
                            </Button>
                          </div>

                          {/* Timebox List */}
                          <For each={block.timeboxes}>
                            {(timebox, tbIndex) => (
                              <div
                                data-timebox-id={`${blockIndex()}-${tbIndex()}`}
                                style={{
                                  background: tempoDesign.colors.background,
                                  'border-radius': tempoDesign.radius.md,
                                  border: `1px solid ${tempoDesign.colors.border}`,
                                  padding: '12px',
                                }}
                              >
                                {/* Timebox Header Row */}
                                <div
                                  style={{
                                    display: 'flex',
                                    'align-items': 'center',
                                    gap: '12px',
                                    'flex-wrap': 'wrap',
                                  }}
                                >
                                  {/* Reorder Controls */}
                                  <ReorderButtons
                                    onMoveUp={() => moveTimebox(blockIndex(), tbIndex(), 'up')}
                                    onMoveDown={() => moveTimebox(blockIndex(), tbIndex(), 'down')}
                                    isFirst={tbIndex() === 0}
                                    isLast={tbIndex() === block.timeboxes.length - 1}
                                    disabled={isLoading()}
                                    size="sm"
                                    itemLabel="timebox"
                                  />

                                  {/* Type Select */}
                                  <Select
                                    value={timebox.type}
                                    onChange={(value) =>
                                      updateTimebox(blockIndex(), tbIndex(), {
                                        type: value as TimeBoxType,
                                      })
                                    }
                                    disabled={isLoading()}
                                    options={[...TIMEBOX_TYPE_OPTIONS]}
                                    width="140px"
                                    aria-label="Timebox type"
                                  />

                                  {/* Duration Input */}
                                  <NeoNumberInput
                                    value={timebox.duration}
                                    onChange={(value) =>
                                      updateTimebox(blockIndex(), tbIndex(), { duration: value })
                                    }
                                    min={1}
                                    max={180}
                                    step={5}
                                    disabled={isLoading()}
                                    width="60px"
                                    suffix="min"
                                    aria-label="Timebox duration in minutes"
                                  />

                                  {/* Status indicator (edit mode) */}
                                  <Show when={timebox.status && timebox.status !== 'todo'}>
                                    <div
                                      style={{
                                        display: 'flex',
                                        'align-items': 'center',
                                        gap: '4px',
                                        padding: '4px 10px',
                                        'border-radius': tempoDesign.radius.sm,
                                        background:
                                          timebox.status === 'completed'
                                            ? `${tempoDesign.colors.frog}20`
                                            : timebox.status === 'cancelled'
                                              ? 'rgba(249, 115, 22, 0.2)'
                                              : `${tempoDesign.colors.amber[600]}20`,
                                        color:
                                          timebox.status === 'completed'
                                            ? tempoDesign.colors.frog
                                            : timebox.status === 'cancelled'
                                              ? '#F97316'
                                              : tempoDesign.colors.amber[600],
                                        'font-size': '12px',
                                        'font-weight': tempoDesign.typography.weights.medium,
                                        'white-space': 'nowrap',
                                      }}
                                    >
                                      <Show
                                        when={timebox.status === 'cancelled'}
                                        fallback={<Check size={12} weight="bold" />}
                                      >
                                        <XCircle size={12} weight="bold" />
                                      </Show>
                                      {timebox.status === 'completed'
                                        ? 'Done'
                                        : timebox.status === 'cancelled'
                                          ? 'Cancelled'
                                          : 'Active'}
                                    </div>
                                  </Show>

                                  <div style={{ flex: 1 }} />

                                  {/* Delete Button */}
                                  <Show when={block.timeboxes.length > 1}>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => removeTimebox(blockIndex(), tbIndex())}
                                      disabled={isLoading()}
                                      aria-label="Remove timebox"
                                      style={{
                                        color: tempoDesign.colors.destructive,
                                        height: '28px',
                                        width: '28px',
                                        opacity: 0.7,
                                      }}
                                    >
                                      <Trash size={14} />
                                    </Button>
                                  </Show>
                                </div>

                                {/* Tasks Section (only for work timeboxes) */}
                                <Show when={timebox.type === 'work'}>
                                  <div
                                    style={{
                                      'margin-top': '12px',
                                      'padding-top': '12px',
                                      'border-top': `1px solid ${tempoDesign.colors.border}`,
                                    }}
                                  >
                                    <div
                                      style={{
                                        display: 'flex',
                                        'align-items': 'center',
                                        'justify-content': 'space-between',
                                        'margin-bottom': '8px',
                                      }}
                                    >
                                      <span
                                        style={{
                                          'font-size': tempoDesign.typography.sizes.xs,
                                          color: tempoDesign.colors.mutedForeground,
                                          display: 'flex',
                                          'align-items': 'center',
                                          gap: '4px',
                                        }}
                                      >
                                        <ListBullets size={12} />
                                        Tasks (optional)
                                      </span>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => addTask(blockIndex(), tbIndex())}
                                        disabled={isLoading()}
                                        style={{
                                          gap: '4px',
                                          padding: '2px 6px',
                                          height: '24px',
                                          'font-size': tempoDesign.typography.sizes.xs,
                                        }}
                                      >
                                        <Plus size={10} />
                                        Add Task
                                      </Button>
                                    </div>

                                    <Index each={timebox.tasks}>
                                      {(task, taskIndex) => (
                                        <div
                                          style={{
                                            display: 'flex',
                                            'align-items': 'flex-start',
                                            gap: '8px',
                                            'margin-bottom': '8px',
                                          }}
                                        >
                                          <div style={{ flex: 1 }}>
                                            <LedgerMentionInput
                                              value={task()}
                                              onChange={(value) =>
                                                updateTask(
                                                  blockIndex(),
                                                  tbIndex(),
                                                  taskIndex,
                                                  value
                                                )
                                              }
                                              placeholder={`Task ${taskIndex + 1} - @mention people, #tag topics`}
                                              minHeight="36px"
                                              disabled={isLoading()}
                                              usePortal={true}
                                              enableTagMentions={true}
                                            />
                                          </div>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() =>
                                              removeTask(blockIndex(), tbIndex(), taskIndex)
                                            }
                                            disabled={isLoading()}
                                            style={{
                                              color: tempoDesign.colors.mutedForeground,
                                              height: '36px',
                                              width: '36px',
                                              'flex-shrink': 0,
                                            }}
                                          >
                                            <X size={12} />
                                          </Button>
                                        </div>
                                      )}
                                    </Index>
                                  </div>
                                </Show>
                              </div>
                            )}
                          </For>
                        </div>

                        {/* Block Duration Summary */}
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'flex-end',
                            gap: '8px',
                            'margin-top': '16px',
                            'padding-top': '12px',
                            'border-top': `1px dashed ${colorScheme.border}`,
                          }}
                        >
                          <span
                            style={{
                              'font-size': '13px',
                              color: tempoDesign.colors.mutedForeground,
                            }}
                          >
                            Block Duration:
                          </span>
                          <span
                            style={{
                              'font-size': '14px',
                              'font-weight': tempoDesign.typography.weights.semibold,
                              color: colorScheme.accent,
                            }}
                          >
                            {formatDuration(calculateBlockDuration(block))}
                          </span>
                        </div>
                      </div>
                    );
                  }}
                </For>

                {/* Add Focus Block Button */}
                <div
                  onClick={addFocusBlock}
                  role="button"
                  tabIndex={0}
                  aria-label="Add focus block"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      addFocusBlock();
                    }
                  }}
                  style={{
                    border: `2px dashed ${tempoDesign.colors.border}`,
                    'border-radius': tempoDesign.radius.lg,
                    padding: '24px',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    gap: '12px',
                    cursor: 'pointer',
                    color: tempoDesign.colors.mutedForeground,
                    transition: 'all 0.2s ease',
                    background: 'transparent',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = tempoDesign.colors.primary;
                    e.currentTarget.style.color = tempoDesign.colors.primary;
                    e.currentTarget.style.background = `${tempoDesign.colors.primary}08`;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = tempoDesign.colors.border;
                    e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <Plus size={20} />
                  <span
                    style={{
                      'font-size': '15px',
                      'font-weight': tempoDesign.typography.weights.medium,
                    }}
                  >
                    Add Focus Block
                  </span>
                </div>
              </div>

              {/* Error Message */}
              <Show when={error()}>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '12px',
                    'background-color': `${tempoDesign.colors.destructive}15`,
                    border: `1px solid ${tempoDesign.colors.destructive}30`,
                    'border-radius': tempoDesign.radius.md,
                    padding: '12px 16px',
                    'font-size': '14px',
                    color: tempoDesign.colors.destructive,
                  }}
                >
                  <Warning size={18} weight="fill" />
                  {error()}
                </div>
              </Show>

              {/* Success Message */}
              <Show when={success()}>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '12px',
                    'background-color': `${tempoDesign.colors.frog}15`,
                    border: `1px solid ${tempoDesign.colors.frog}30`,
                    'border-radius': tempoDesign.radius.md,
                    padding: '12px 16px',
                    'font-size': '14px',
                    color: tempoDesign.colors.frog,
                  }}
                >
                  <Check size={18} weight="bold" />
                  {isCreateMode()
                    ? 'Session created successfully!'
                    : 'Session updated successfully!'}
                </div>
              </Show>
            </CardContent>

            {/* Footer */}
            <div
              style={{
                display: 'flex',
                gap: '12px',
                padding: '20px 24px',
                'border-top': `1px solid ${tempoDesign.colors.border}`,
                'flex-shrink': 0,
                background: tempoDesign.colors.card,
              }}
            >
              <Button
                variant="outline"
                onClick={handleClose}
                disabled={isLoading()}
                style={{
                  flex: 1,
                  height: '52px',
                  'font-size': '15px',
                  'font-weight': tempoDesign.typography.weights.semibold,
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={isLoading() || (isEditMode() && !isDirty()) || !!dateError()}
                style={{
                  flex: 1,
                  height: '52px',
                  'font-size': '15px',
                  'font-weight': tempoDesign.typography.weights.semibold,
                  opacity: (isEditMode() && !isDirty()) || dateError() ? 0.5 : 1,
                }}
              >
                {isLoading()
                  ? isCreateMode()
                    ? 'Creating...'
                    : 'Saving...'
                  : isCreateMode()
                    ? 'Create Session'
                    : 'Save Changes'}
              </Button>
            </div>
          </Card>
        </div>

        {/* Undo Toast (Create mode only) */}
        <Show when={undoState()}>
          <div
            style={{
              position: 'fixed',
              bottom: '24px',
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              'align-items': 'center',
              gap: '12px',
              padding: '12px 16px',
              background: tempoDesign.colors.card,
              border: `1px solid ${tempoDesign.colors.primary}`,
              'border-radius': tempoDesign.radius.lg,
              'box-shadow': tempoDesign.shadows.lg,
              'z-index': 10001,
              animation: 'slideUp 0.2s ease-out',
            }}
          >
            <span
              style={{
                color: tempoDesign.colors.foreground,
                'font-size': tempoDesign.typography.sizes.sm,
              }}
            >
              Added {undoState()?.addedTaskIds.length} scheduled task
              {(undoState()?.addedTaskIds.length || 0) > 1 ? 's' : ''} as focus blocks
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={undoAddScheduledTasks}
              style={{
                gap: '6px',
                padding: '6px 12px',
                height: '32px',
              }}
            >
              <ArrowCounterClockwise size={14} />
              Undo
            </Button>
          </div>
        </Show>

        {/* Unsaved Changes Warning Modal */}
        <Show when={showUnsavedWarning()}>
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.7)',
              'z-index': 10002,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
            }}
            onClick={cancelClose}
          >
            <Card
              style={{
                'max-width': '420px',
                margin: '0 16px',
                border: `1px solid ${tempoDesign.colors.border}`,
                'box-shadow': tempoDesign.shadows.lg,
              }}
              onClick={(e: MouseEvent) => e.stopPropagation()}
            >
              <CardContent style={{ padding: '24px' }}>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '12px',
                    'margin-bottom': '16px',
                  }}
                >
                  <Warning size={24} weight="fill" color={tempoDesign.colors.amber[600]} />
                  <h3
                    style={{
                      margin: 0,
                      'font-size': '18px',
                      'font-weight': tempoDesign.typography.weights.semibold,
                      color: tempoDesign.colors.foreground,
                    }}
                  >
                    Unsaved Changes
                  </h3>
                </div>
                <p
                  style={{
                    margin: '0 0 24px 0',
                    'font-size': '14px',
                    color: tempoDesign.colors.mutedForeground,
                    'line-height': tempoDesign.typography.lineHeights.normal,
                  }}
                >
                  You have unsaved changes. Are you sure you want to close without saving?
                </p>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <Button
                    variant="outline"
                    onClick={cancelClose}
                    style={{
                      flex: 1,
                      height: '44px',
                      'font-weight': tempoDesign.typography.weights.medium,
                    }}
                  >
                    Keep Editing
                  </Button>
                  <Button
                    onClick={confirmClose}
                    style={{
                      flex: 1,
                      height: '44px',
                      background: tempoDesign.colors.destructive,
                      color: '#FFFFFF',
                      'font-weight': tempoDesign.typography.weights.medium,
                    }}
                  >
                    Discard Changes
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </Show>

        {/* Confirmation Modal */}
        <Show when={confirmModal()?.isOpen}>
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.7)',
              'z-index': 10002,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
            }}
            onClick={() => setConfirmModal(null)}
          >
            <Card
              style={{
                'max-width': '420px',
                margin: '0 16px',
                border: `1px solid ${tempoDesign.colors.border}`,
                'box-shadow': tempoDesign.shadows.lg,
              }}
              onClick={(e: MouseEvent) => e.stopPropagation()}
            >
              <CardContent style={{ padding: '24px' }}>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '12px',
                    'margin-bottom': '16px',
                  }}
                >
                  <Warning
                    size={24}
                    weight="fill"
                    color={
                      confirmModal()?.variant === 'destructive'
                        ? tempoDesign.colors.destructive
                        : tempoDesign.colors.amber[600]
                    }
                  />
                  <h3
                    style={{
                      margin: 0,
                      'font-size': '18px',
                      'font-weight': tempoDesign.typography.weights.semibold,
                      color: tempoDesign.colors.foreground,
                    }}
                  >
                    {confirmModal()?.title}
                  </h3>
                </div>
                <p
                  style={{
                    margin: '0 0 24px 0',
                    'font-size': '14px',
                    color: tempoDesign.colors.mutedForeground,
                    'line-height': tempoDesign.typography.lineHeights.normal,
                  }}
                >
                  {confirmModal()?.message}
                </p>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <Button
                    variant="outline"
                    onClick={() => setConfirmModal(null)}
                    style={{
                      flex: 1,
                      height: '44px',
                      'font-weight': tempoDesign.typography.weights.medium,
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={() => confirmModal()?.onConfirm()}
                    style={{
                      flex: 1,
                      height: '44px',
                      background:
                        confirmModal()?.variant === 'destructive'
                          ? tempoDesign.colors.destructive
                          : tempoDesign.colors.amber[600],
                      color: '#FFFFFF',
                      'font-weight': tempoDesign.typography.weights.medium,
                    }}
                  >
                    {confirmModal()?.confirmLabel || 'Confirm'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </Show>

        {/* Keyframe animations */}
        <style>{`
          @keyframes fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
          }
          @keyframes modalSlideIn {
            from {
              opacity: 0;
              transform: translate(-50%, -50%) scale(0.95);
            }
            to {
              opacity: 1;
              transform: translate(-50%, -50%) scale(1);
            }
          }
          @keyframes slideUp {
            from {
              opacity: 0;
              transform: translateX(-50%) translateY(20px);
            }
            to {
              opacity: 1;
              transform: translateX(-50%) translateY(0);
            }
          }
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
        `}</style>
      </Portal>

      {/* Paywall for AI organize feature */}
      <Paywall
        isOpen={showPaywall()}
        onClose={() => setShowPaywall(false)}
        feature="tempo_extras"
      />
    </Show>
  );
};

export default SessionFormModal;
