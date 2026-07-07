/**
 * Session Form Helpers - Utility functions for session form management
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { format } from 'date-fns';
import type { Session, StoryBlock, TimeBox, TimeBoxTask } from '../../lib/types';
import type { FormFocusBlock, FormTimebox } from './session-form-types';
import { FOCUS_BLOCK_COLORS, DEFAULT_TIMEBOX_DURATION } from './session-form-constants';

/**
 * Generate a unique ID for form elements
 */
export const generateId = (): string => {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
};

/**
 * Format a date string for display (e.g., "January 28, 2026")
 */
export const formatSessionDate = (date: string): string => {
  try {
    return format(new Date(date + 'T12:00:00'), 'MMMM d, yyyy');
  } catch {
    return date;
  }
};

/**
 * Format a date for input[type="date"] value
 */
export const formatDateForInput = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Format duration in human-readable format
 */
export const formatDuration = (minutes: number): string => {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
};

/**
 * Get the color scheme for a focus block by index
 */
export const getBlockColor = (index: number) => {
  return FOCUS_BLOCK_COLORS[index % FOCUS_BLOCK_COLORS.length];
};

/**
 * Calculate total duration across all focus blocks
 */
export const calculateTotalDuration = (focusBlocks: FormFocusBlock[]): number => {
  return focusBlocks.reduce((total, block) => {
    const blockDuration = block.timeboxes.reduce((sum, tb) => sum + tb.duration, 0);
    return total + blockDuration;
  }, 0);
};

/**
 * Calculate duration for a single focus block
 */
export const calculateBlockDuration = (block: FormFocusBlock): number => {
  return block.timeboxes.reduce((sum, tb) => sum + tb.duration, 0);
};

/**
 * Create an empty timebox with defaults
 */
export const createEmptyTimebox = (): FormTimebox => ({
  id: generateId(),
  type: 'work',
  duration: DEFAULT_TIMEBOX_DURATION,
  status: 'todo',
  tasks: [],
});

/**
 * Create an empty focus block with defaults
 */
export const createEmptyFocusBlock = (): FormFocusBlock => ({
  id: generateId(),
  title: '',
  totalDuration: DEFAULT_TIMEBOX_DURATION,
  timeboxes: [createEmptyTimebox()],
  progress: 0,
  hasProgress: false,
});

/**
 * Convert a Session to form state for editing
 */
export const sessionToFormState = (session: Session): FormFocusBlock[] => {
  return session.storyBlocks.map((block) => {
    const timeboxes: FormTimebox[] = block.timeBoxes.map((tb, idx) => ({
      id: `${block.id}-tb-${idx}-${Date.now()}`,
      type: tb.type,
      duration: tb.duration,
      status: tb.status,
      actualDuration: tb.actualDuration,
      tasks: tb.tasks?.map((t) => t.title) || [],
    }));

    const hasProgress = block.progress > 0 || timeboxes.some((tb) => tb.status !== 'todo');

    return {
      id: block.id,
      title: block.title,
      totalDuration: block.totalDuration,
      timeboxes,
      progress: block.progress,
      hasProgress,
      // Preserve first taskId for round-trip (edit mode)
      sourceTaskId: block.taskIds?.[0],
    };
  });
};

/**
 * Convert form state to StoryBlocks for saving
 */
export const formStateToStoryBlocks = (formBlocks: FormFocusBlock[]): StoryBlock[] => {
  return formBlocks.map((formBlock) => {
    const timeBoxes: TimeBox[] = formBlock.timeboxes.map((formTb) => {
      // Convert task strings to TimeBoxTask objects
      const tasks: TimeBoxTask[] | undefined =
        formTb.tasks.length > 0
          ? formTb.tasks
              .filter((t) => t.trim())
              .map((title) => ({
                title,
                duration: 0,
                status: 'todo' as const,
              }))
          : undefined;

      return {
        type: formTb.type,
        duration: formTb.duration,
        status: formTb.status || 'todo',
        actualDuration: formTb.actualDuration,
        tasks,
      };
    });

    const totalDuration = timeBoxes.reduce((sum, tb) => sum + tb.duration, 0);

    return {
      id: formBlock.id,
      title: formBlock.title,
      timeBoxes,
      totalDuration,
      progress: formBlock.progress,
      taskIds: formBlock.sourceTaskId ? [formBlock.sourceTaskId] : [],
    };
  });
};

/**
 * Deep equality check for detecting form changes
 */
export const hasFormChanged = (
  original: FormFocusBlock[],
  current: FormFocusBlock[],
  originalStatus: string,
  currentStatus: string,
  originalDate?: string,
  currentDate?: string
): boolean => {
  if (originalStatus !== currentStatus) return true;
  if (originalDate && currentDate && originalDate !== currentDate) return true;
  if (original.length !== current.length) return true;

  for (let i = 0; i < original.length; i++) {
    const origBlock = original[i];
    const currBlock = current[i];

    if (origBlock.title !== currBlock.title) return true;
    if (origBlock.timeboxes.length !== currBlock.timeboxes.length) return true;

    for (let j = 0; j < origBlock.timeboxes.length; j++) {
      const origTb = origBlock.timeboxes[j];
      const currTb = currBlock.timeboxes[j];

      if (origTb.type !== currTb.type) return true;
      if (origTb.duration !== currTb.duration) return true;

      // Check tasks
      if (origTb.tasks.length !== currTb.tasks.length) return true;
      for (let k = 0; k < origTb.tasks.length; k++) {
        if (origTb.tasks[k] !== currTb.tasks[k]) return true;
      }
    }
  }

  return false;
};

/**
 * Validate the form and return error message or null if valid
 */
export const validateSessionForm = (
  focusBlocks: FormFocusBlock[],
  sessionDate: string,
  dateError: string | null
): string | null => {
  if (!sessionDate) {
    return 'Please select a date';
  }

  if (dateError) {
    return dateError;
  }

  if (focusBlocks.length === 0) {
    return 'At least one focus block is required';
  }

  for (const block of focusBlocks) {
    if (!block.title.trim()) {
      return 'All focus blocks must have a title';
    }

    if (block.timeboxes.length === 0) {
      return `Focus block "${block.title}" must have at least one timebox`;
    }

    for (const timebox of block.timeboxes) {
      if (timebox.duration <= 0) {
        return 'All timeboxes must have a duration greater than 0';
      }
    }
  }

  return null;
};

/**
 * Deep clone an array of focus blocks
 */
export const cloneFocusBlocks = (blocks: FormFocusBlock[]): FormFocusBlock[] => {
  return JSON.parse(JSON.stringify(blocks));
};
