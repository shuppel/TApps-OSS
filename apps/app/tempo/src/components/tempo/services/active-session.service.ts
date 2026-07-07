/**
 * Active Session Service
 *
 * Detects and tracks active timer state across all Tempo pages by reading
 * directly from localStorage. This enables the global ActiveSessionBanner
 * to show a countdown and "Return to Session" button on any Tempo tab.
 *
 * Local-first: no backend required. Uses localStorage + timestamp math
 * to calculate accurate time remaining even after navigation away.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { browserNotificationService } from './browser-notification.service';
import { logger } from '@shared/auth';
import { getTacoSyncEngine } from '@shared/sync';

const log = logger.create('ActiveSession');

const SESSION_PREFIX = 'session-';

/**
 * Represents the state of an active timer, readable from any Tempo page.
 */
export interface ActiveTimerState {
  /** The session date (YYYY-MM-DD), used to construct the session route */
  sessionDate: string;
  /** Title of the story block being worked on */
  storyTitle: string;
  /** Calculated time remaining in seconds (accounts for elapsed time) */
  timeRemaining: number;
  /** Whether the timer is actively counting down */
  isRunning: boolean;
  /** The active timebox reference */
  activeTimeBox: { storyId: string; timeBoxIndex: number };
}

/**
 * Reads timer state directly from localStorage for a given session key.
 * Returns null if no active timer is found.
 *
 * This avoids going through the async sessionStorage service to keep
 * reads fast and synchronous for the polling loop.
 */
function readTimerStateFromStorage(key: string): {
  activeTimeBox: { storyId: string; timeBoxIndex: number } | null;
  timeRemaining: number | null;
  isTimerRunning: boolean;
  lastTickAt: number | null;
  storyBlocks?: Array<{ id: string; title: string }>;
} | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;

    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return null;

    return {
      activeTimeBox: data.activeTimeBox || null,
      timeRemaining: data.timeRemaining ?? null,
      isTimerRunning: data.isTimerRunning || false,
      lastTickAt: data.lastTickAt || null,
      storyBlocks: data.storyBlocks || undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Scans for active timer state from the sync engine (with localStorage fallback).
 * Calculates accurate time remaining using lastTickAt.
 */
function findActiveTimer(): ActiveTimerState | null {
  // Try unified sync engine first
  try {
    const engine = getTacoSyncEngine();
    if (engine) {
      const raw = engine.read('tempo.activeSession');
      if (!raw || typeof raw !== 'object') return null;
      const data = raw as Record<string, unknown>;
      if (data.isTimerRunning && data.activeTimeBox && data.timeRemaining != null) {
        // Calculate actual time remaining using lastTickAt
        let timeRemaining = data.timeRemaining as number;
        if (data.lastTickAt) {
          const elapsedMs = Date.now() - (data.lastTickAt as number);
          const elapsedSeconds = Math.floor(elapsedMs / 1000);
          timeRemaining = Math.max(0, timeRemaining - elapsedSeconds);
        }

        // Resolve story title from stored session data
        let storyTitle = 'Focus Session';
        const storyBlocks = data.storyBlocks as Array<{ id: string; title: string }> | undefined;
        const activeTimeBox = data.activeTimeBox as { storyId: string; timeBoxIndex: number };
        if (storyBlocks && Array.isArray(storyBlocks)) {
          const story = storyBlocks.find((s) => s.id === activeTimeBox.storyId);
          if (story?.title) {
            storyTitle = story.title;
          }
        }

        const sessionDate = (data.sessionDate as string) || '';

        // Timer completed while user was on another page
        if (timeRemaining <= 0) {
          log.info('Timer completed while away from session page', {
            date: sessionDate,
            storyTitle,
          });
          browserNotificationService.notifyTimerComplete(storyTitle, false);

          // Update engine storage to reflect completion (fire-and-forget)
          try {
            engine.write('tempo.activeSession', {
              ...data,
              isTimerRunning: false,
              timeRemaining: 0,
              lastTickAt: null,
            });
          } catch {
            // Non-critical: storage update on completion notification
          }

          return {
            sessionDate,
            storyTitle,
            timeRemaining: 0,
            isRunning: false,
            activeTimeBox,
          };
        }

        return {
          sessionDate,
          storyTitle,
          timeRemaining,
          isRunning: true,
          activeTimeBox,
        };
      }
    }
  } catch {
    // Engine not available or read failed; fall through to localStorage
  }

  // Fallback: scan localStorage keys for session data with an active timer
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(SESSION_PREFIX)) continue;

    // Skip timer-only keys (e.g., "session-2026-01-28-timer")
    const datePart = key.replace(SESSION_PREFIX, '');
    if (datePart.includes('-timer')) continue;

    // Validate date format (YYYY-MM-DD)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) continue;

    const state = readTimerStateFromStorage(key);
    if (!state) continue;
    if (!state.isTimerRunning || !state.activeTimeBox || state.timeRemaining == null) continue;

    // Calculate actual time remaining using lastTickAt
    let timeRemaining = state.timeRemaining;
    if (state.lastTickAt) {
      const elapsedMs = Date.now() - state.lastTickAt;
      const elapsedSeconds = Math.floor(elapsedMs / 1000);
      timeRemaining = Math.max(0, state.timeRemaining - elapsedSeconds);
    }

    // Resolve story title from stored session data
    let storyTitle = 'Focus Session';
    if (state.storyBlocks && Array.isArray(state.storyBlocks)) {
      const story = state.storyBlocks.find(
        (s: { id: string; title: string }) => s.id === state.activeTimeBox!.storyId
      );
      if (story?.title) {
        storyTitle = story.title;
      }
    }

    // Timer completed while user was on another page
    if (timeRemaining <= 0) {
      log.info('Timer completed while away from session page', {
        date: datePart,
        storyTitle,
      });
      browserNotificationService.notifyTimerComplete(storyTitle, false);

      // Update storage to reflect completion (fire-and-forget)
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const data = JSON.parse(raw);
          data.isTimerRunning = false;
          data.timeRemaining = 0;
          data.lastTickAt = null;
          localStorage.setItem(key, JSON.stringify(data));
        }
      } catch {
        // Non-critical: storage update on completion notification
      }

      return {
        sessionDate: datePart,
        storyTitle,
        timeRemaining: 0,
        isRunning: false,
        activeTimeBox: state.activeTimeBox,
      };
    }

    return {
      sessionDate: datePart,
      storyTitle,
      timeRemaining,
      isRunning: true,
      activeTimeBox: state.activeTimeBox,
    };
  }

  return null;
}

type ActiveTimerListener = (state: ActiveTimerState | null) => void;

/**
 * Singleton service that polls localStorage for active timer state.
 * Subscribers are notified when the timer state changes, enabling
 * the global ActiveSessionBanner to render a live countdown.
 */
class ActiveSessionService {
  private pollInterval: ReturnType<typeof setInterval> | null = null;
  private listeners: Set<ActiveTimerListener> = new Set();
  private lastStateJson: string | null = null;

  /**
   * One-shot check: returns the current active timer state or null.
   * Does not start polling.
   */
  getActiveTimer(): ActiveTimerState | null {
    return findActiveTimer();
  }

  /**
   * Begin polling localStorage for active timer state.
   * Each poll reads directly from localStorage (no async overhead).
   */
  startPolling(intervalMs: number = 1000): void {
    if (this.pollInterval) return;

    const poll = () => {
      const state = findActiveTimer();
      const stateJson = state ? JSON.stringify(state) : null;

      // Only notify if state actually changed (or time remaining changed by >= 1s)
      if (stateJson !== this.lastStateJson) {
        this.lastStateJson = stateJson;
        this.listeners.forEach((listener) => listener(state));
      }
    };

    poll(); // Immediate first check
    this.pollInterval = setInterval(poll, intervalMs);
  }

  /**
   * Stop the polling loop. Called when the last subscriber unsubscribes.
   */
  stopPolling(): void {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
    this.lastStateJson = null;
  }

  /**
   * Subscribe to active timer state changes. Returns an unsubscribe function.
   * Automatically starts polling on first subscriber.
   */
  subscribe(listener: ActiveTimerListener): () => void {
    this.listeners.add(listener);

    // Start polling if this is the first subscriber
    if (this.listeners.size === 1) {
      this.startPolling();
    }

    // Immediately notify with current state
    const current = findActiveTimer();
    listener(current);

    return () => {
      this.listeners.delete(listener);
      // Stop polling when no subscribers remain
      if (this.listeners.size === 0) {
        this.stopPolling();
      }
    };
  }
}

/** Singleton instance for use across the Tempo app */
export const activeSessionService = new ActiveSessionService();
