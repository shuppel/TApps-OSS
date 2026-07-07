/**
 * Timer Alert Service for Tempo
 *
 * Orchestrates all alert mechanisms (audio, haptics, browser notifications)
 * for timer events. Acts as the single entry point for timer-related alerts.
 *
 * Alert triggers:
 * - Time warnings: 5 min, 1 min, 30 sec remaining
 * - Timer complete: Single timebox finished
 * - Session complete: All timeboxes done
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '@shared/auth';
import { audioNotificationService } from './audio-notification.service';
import { hapticService } from './haptic.service';
import { browserNotificationService } from './browser-notification.service';

const log = logger.create('TimerAlert');

/** Warning thresholds in seconds */
export const WARNING_THRESHOLDS = {
  FIVE_MINUTES: 5 * 60, // 300 seconds
  ONE_MINUTE: 60, // 60 seconds
  THIRTY_SECONDS: 30, // 30 seconds
} as const;

/** Break-ending warning threshold in seconds */
export const BREAK_ENDING_THRESHOLD = 30;

/** Track which warnings have been triggered to avoid duplicates */
interface WarningState {
  fiveMinutes: boolean;
  oneMinute: boolean;
  thirtySeconds: boolean;
  breakEnding: boolean;
}

/**
 * Singleton service that coordinates all timer alerts.
 */
class TimerAlertService {
  private warningState: WarningState = {
    fiveMinutes: false,
    oneMinute: false,
    thirtySeconds: false,
    breakEnding: false,
  };

  /**
   * Reset warning state when a new timer starts.
   * Call this when starting a new timebox.
   */
  resetWarnings(): void {
    this.warningState = {
      fiveMinutes: false,
      oneMinute: false,
      thirtySeconds: false,
      breakEnding: false,
    };
    log.debug('Timer warnings reset');
  }

  /**
   * Check if any warning thresholds have been crossed and trigger alerts.
   * Call this on each timer tick.
   *
   * @param timeRemaining - Current time remaining in seconds
   * @param totalDuration - Total timer duration in seconds (for context)
   */
  async checkWarnings(timeRemaining: number, totalDuration: number): Promise<void> {
    // Only trigger warnings if the timer was long enough to have that threshold
    // (e.g., don't warn at 5 min for a 3 min timer)

    // 5 minute warning
    if (
      !this.warningState.fiveMinutes &&
      totalDuration > WARNING_THRESHOLDS.FIVE_MINUTES &&
      timeRemaining <= WARNING_THRESHOLDS.FIVE_MINUTES &&
      timeRemaining > WARNING_THRESHOLDS.ONE_MINUTE
    ) {
      this.warningState.fiveMinutes = true;
      log.info('5 minute warning triggered');
      await this.triggerWarning('gentle', '5 minutes remaining');
    }

    // 1 minute warning
    if (
      !this.warningState.oneMinute &&
      totalDuration > WARNING_THRESHOLDS.ONE_MINUTE &&
      timeRemaining <= WARNING_THRESHOLDS.ONE_MINUTE &&
      timeRemaining > WARNING_THRESHOLDS.THIRTY_SECONDS
    ) {
      this.warningState.oneMinute = true;
      log.info('1 minute warning triggered');
      await this.triggerWarning('gentle', '1 minute remaining');
      hapticService.timeWarning();
    }

    // 30 second warning
    if (
      !this.warningState.thirtySeconds &&
      totalDuration > WARNING_THRESHOLDS.THIRTY_SECONDS &&
      timeRemaining <= WARNING_THRESHOLDS.THIRTY_SECONDS &&
      timeRemaining > 0
    ) {
      this.warningState.thirtySeconds = true;
      log.info('30 second warning triggered');
      await this.triggerWarning('urgent', '30 seconds remaining');
      hapticService.timeWarning();
    }
  }

  /**
   * Trigger a time warning alert.
   */
  private async triggerWarning(severity: 'gentle' | 'urgent', _message: string): Promise<void> {
    const audioType = severity === 'urgent' ? 'warning-urgent' : 'warning-gentle';
    await audioNotificationService.play(audioType);
  }

  /**
   * Trigger alerts for timer completion (single timebox done).
   *
   * @param taskName - Name of the completed task/story
   */
  async timerComplete(taskName: string): Promise<void> {
    log.info('Timer complete alert', { taskName });

    // Play audio
    await audioNotificationService.play('timer-complete');

    // Haptic feedback
    hapticService.timerComplete();

    // Browser notification
    await browserNotificationService.notifyTimerComplete(taskName, false);
  }

  /**
   * Trigger alerts for session completion (all timeboxes done).
   *
   * @param sessionName - Name or description of the session
   */
  async sessionComplete(sessionName: string): Promise<void> {
    log.info('Session complete alert', { sessionName });

    // Play celebratory audio
    await audioNotificationService.play('session-complete');

    // Haptic feedback (success pattern)
    hapticService.sessionComplete();

    // Browser notification
    await browserNotificationService.notifyTimerComplete(sessionName, true);
  }

  /**
   * Trigger feedback for completing a task (checkbox click).
   * Subtle audio + light haptic.
   */
  async taskComplete(): Promise<void> {
    log.debug('Task complete feedback');
    await audioNotificationService.play('task-complete');
    hapticService.vibrate('short');
  }

  /**
   * Trigger feedback for manually completing a timebox.
   * More satisfying audio + medium haptic.
   */
  async timeboxComplete(): Promise<void> {
    log.debug('Timebox complete feedback');
    await audioNotificationService.play('timebox-complete');
    hapticService.vibrate('medium');
  }

  /**
   * Check if a break is about to end and send a notification.
   * Called on each tick when a break timebox is active.
   *
   * @param timeRemaining - Current time remaining in seconds
   * @param breakType - 'short-break' or 'long-break'
   */
  async checkBreakEnding(
    timeRemaining: number,
    breakType: 'short-break' | 'long-break'
  ): Promise<void> {
    if (
      !this.warningState.breakEnding &&
      timeRemaining <= BREAK_ENDING_THRESHOLD &&
      timeRemaining > 0
    ) {
      this.warningState.breakEnding = true;
      log.info('Break ending notification triggered', { breakType, timeRemaining });

      // Play gentle audio alert
      await audioNotificationService.play('warning-gentle');

      // Send browser notification
      const breakLabel = breakType === 'short-break' ? 'Short break' : 'Long break';
      await browserNotificationService.notify({
        title: 'Break ending soon',
        body: `${breakLabel} ends in ${timeRemaining} seconds. Time to refocus.`,
        tag: 'tempo-break-ending',
        requireInteraction: false,
      });
    }
  }

  /**
   * Preload audio files. Call early (e.g., when session view mounts)
   * to avoid delay on first alert.
   */
  async preloadAudio(): Promise<void> {
    await audioNotificationService.preload();
  }
}

/** Singleton instance */
export const timerAlertService = new TimerAlertService();
