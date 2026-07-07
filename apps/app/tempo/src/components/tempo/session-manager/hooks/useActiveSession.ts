/**
 * useActiveSession - SolidJS hook for global active timer state
 *
 * Provides a reactive signal that tracks whether any Tempo session
 * has an active timer, regardless of which page the user is on.
 *
 * Used by ActiveSessionBanner and TempoApp's beforeunload guard.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, onCleanup } from 'solid-js';
import { activeSessionService, type ActiveTimerState } from '../../services/active-session.service';

export interface UseActiveSessionReturn {
  /** Reactive getter for the current active timer state (null if no timer running) */
  activeTimer: () => ActiveTimerState | null;
  /** Whether any timer is currently running */
  hasActiveTimer: () => boolean;
  /** Formatted time remaining as MM:SS */
  formattedTimeRemaining: () => string;
}

/**
 * Hook that subscribes to the ActiveSessionService and provides
 * reactive state for components to render timer information.
 *
 * Automatically starts/stops polling based on component lifecycle.
 */
export function useActiveSession(): UseActiveSessionReturn {
  const [activeTimer, setActiveTimer] = createSignal<ActiveTimerState | null>(null);

  const unsubscribe = activeSessionService.subscribe((state) => {
    setActiveTimer(state);
  });

  onCleanup(unsubscribe);

  const hasActiveTimer = () => {
    const timer = activeTimer();
    return timer !== null && timer.isRunning;
  };

  const formattedTimeRemaining = () => {
    const timer = activeTimer();
    if (!timer || timer.timeRemaining === null) return '00:00';

    const totalSeconds = Math.max(0, Math.floor(timer.timeRemaining));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  return {
    activeTimer,
    hasActiveTimer,
    formattedTimeRemaining,
  };
}
