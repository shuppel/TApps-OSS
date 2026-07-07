/**
 * Haptic Feedback Service for Tempo Timer
 *
 * Provides vibration feedback for timer events using the Vibration API.
 * Gracefully degrades on unsupported devices (desktop browsers, iOS Safari).
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '@shared/auth';

const log = logger.create('Haptic');

/** Haptic feedback patterns (milliseconds) */
export type HapticPattern = 'short' | 'medium' | 'long' | 'warning' | 'success';

/** Vibration patterns: [vibrate, pause, vibrate, ...] in milliseconds */
const HAPTIC_PATTERNS: Record<HapticPattern, number | number[]> = {
  short: 50, // Quick tap
  medium: 150, // Standard notification
  long: 300, // Attention-grabbing
  warning: [100, 50, 100], // Two quick pulses
  success: [100, 100, 200], // Short-short-long (celebration)
};

/**
 * Singleton service for haptic feedback.
 * Uses the Vibration API where available.
 */
class HapticService {
  private isSupported: boolean = false;

  constructor() {
    this.checkSupport();
  }

  private checkSupport(): void {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      log.debug('Haptic: Not in browser environment');
      return;
    }

    // Check for Vibration API support
    if ('vibrate' in navigator) {
      this.isSupported = true;
      log.debug('Haptic: Vibration API supported');
    } else {
      log.debug('Haptic: Vibration API not supported (likely desktop or iOS)');
    }
  }

  /**
   * Check if haptic feedback is available on this device.
   */
  isAvailable(): boolean {
    return this.isSupported;
  }

  /**
   * Trigger a haptic feedback pattern.
   *
   * @param pattern - Named pattern or custom vibration pattern
   * @returns true if vibration was triggered, false if unsupported
   */
  vibrate(pattern: HapticPattern | number | number[]): boolean {
    if (!this.isSupported) {
      log.debug('Haptic: Skipping vibration (unsupported)');
      return false;
    }

    try {
      const vibrationPattern = typeof pattern === 'string' ? HAPTIC_PATTERNS[pattern] : pattern;

      const success = navigator.vibrate(vibrationPattern);

      if (success) {
        log.debug(`Haptic: Triggered pattern`, { pattern });
      } else {
        log.debug('Haptic: Vibration call returned false');
      }

      return success;
    } catch (error) {
      log.warn('Haptic: Vibration failed', error);
      return false;
    }
  }

  /**
   * Stop any ongoing vibration.
   */
  cancel(): void {
    if (!this.isSupported) return;

    try {
      navigator.vibrate(0);
      log.debug('Haptic: Cancelled vibration');
    } catch {
      // Ignore cancellation errors
    }
  }

  /**
   * Trigger haptic feedback for timer completion.
   */
  timerComplete(): boolean {
    return this.vibrate('medium');
  }

  /**
   * Trigger haptic feedback for session completion.
   */
  sessionComplete(): boolean {
    return this.vibrate('success');
  }

  /**
   * Trigger haptic feedback for time warnings.
   */
  timeWarning(): boolean {
    return this.vibrate('short');
  }
}

/** Singleton instance */
export const hapticService = new HapticService();
