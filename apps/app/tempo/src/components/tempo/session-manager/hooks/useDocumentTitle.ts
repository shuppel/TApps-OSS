/**
 * useDocumentTitle Hook
 *
 * Updates the browser tab title with timer countdown and task name.
 * Restores the original title when the timer stops or component unmounts.
 *
 * Format: "MM:SS | Task Name - Tempo" (when timer active)
 * Reverts to: "Tempo" (when timer inactive)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createEffect, onCleanup } from 'solid-js';

interface UseDocumentTitleProps {
  /** Time remaining in seconds, or null if no active timer */
  timeRemaining: () => number | null;
  /** Whether the timer is currently running */
  isRunning: () => boolean;
  /** Name of the current task/story */
  taskName: () => string | null;
}

const DEFAULT_TITLE = 'Tempo';
const COMPLETED_TITLE = "Time's up! - Tempo";

/**
 * Format seconds into MM:SS display format.
 */
function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Hook that updates the document title based on timer state.
 * Shows countdown and task name when timer is active.
 */
export function useDocumentTitle(props: UseDocumentTitleProps): void {
  // Store the original title to restore later
  const originalTitle = DEFAULT_TITLE;

  createEffect(() => {
    const remaining = props.timeRemaining();
    const running = props.isRunning();
    const task = props.taskName();

    // No active timer
    if (remaining === null || remaining === undefined) {
      document.title = originalTitle;
      return;
    }

    // Timer completed
    if (remaining === 0) {
      document.title = COMPLETED_TITLE;
      return;
    }

    // Timer active (running or paused)
    const timeStr = formatTime(remaining);
    const taskStr = task || 'Focus';
    const pauseIndicator = running ? '' : ' (paused)';

    document.title = `${timeStr} | ${taskStr}${pauseIndicator} - Tempo`;
  });

  // Restore original title on cleanup
  onCleanup(() => {
    document.title = originalTitle;
  });
}
