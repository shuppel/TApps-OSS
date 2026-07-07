/**
 * Tempo Profile Service
 * Manages user productivity preferences - work style, focus settings, notifications, display
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '@shared/auth';
import { notifyDataChanged, getTacoSyncEngine } from '@shared/sync';

const log = logger.create('TempoProfile');

// Type definitions
export type WorkMode = 'pomodoro' | 'flow' | 'custom';
export type FocusIntensity = 'light' | 'medium' | 'deep';
export type AnnoyMeAggressiveness = 'gentle' | 'persistent' | 'relentless';
export type NotificationSound = 'default' | 'gentle' | 'none';
export type ReminderFrequency = 'aggressive' | 'moderate' | 'minimal';
export type WeekStartDay = 'sunday' | 'monday';
export type TaskDensity = 'compact' | 'comfortable' | 'spacious';
export type AmbientSound = 'silence' | 'rain' | 'summer-night' | 'ocean' | 'wind';

export interface TempoProfile {
  // Work Style
  workMode: WorkMode;
  preferredSessionLength: number; // minutes: 25, 45, 90, or custom
  breakDuration: number; // minutes: 5, 10, 15, 20

  // Focus Settings
  focusIntensity: FocusIntensity;
  annoyMeMode: boolean;
  annoyMeAggressiveness: AnnoyMeAggressiveness;

  // Notifications
  notificationSound: NotificationSound;
  reminderFrequency: ReminderFrequency;
  dailyDigestEnabled: boolean;
  dailyDigestTime: string; // HH:mm format

  // Display
  use24HourTime: boolean;
  weekStartsOn: WeekStartDay;
  taskDensity: TaskDensity;

  // Zen Break
  zenBreakAmbientSound: AmbientSound;
  zenBreakAmbientVolume: number; // 0-1

  // Metadata
  lastUpdated?: string;
}

const DEFAULT_PROFILE: TempoProfile = {
  // Work Style
  workMode: 'pomodoro',
  preferredSessionLength: 25,
  breakDuration: 5,

  // Focus Settings
  focusIntensity: 'medium',
  annoyMeMode: false,
  annoyMeAggressiveness: 'gentle',

  // Notifications
  notificationSound: 'default',
  reminderFrequency: 'moderate',
  dailyDigestEnabled: false,
  dailyDigestTime: '08:00',

  // Display
  use24HourTime: false,
  weekStartsOn: 'monday',
  taskDensity: 'comfortable',

  // Zen Break
  zenBreakAmbientSound: 'silence',
  zenBreakAmbientVolume: 0.3,
};

export const TempoProfileService = {
  /**
   * Get the current user profile from the sync engine
   */
  getProfile(): TempoProfile {
    try {
      const engine = getTacoSyncEngine();
      if (engine) {
        const stored = engine.read('tempo.profile.user');
        if (stored) {
          return { ...DEFAULT_PROFILE, ...stored };
        }
      }
    } catch (error) {
      log.error('Failed to read profile from engine:', error);
    }

    return { ...DEFAULT_PROFILE };
  },

  /**
   * Save profile updates to the sync engine
   */
  saveProfile(updates: Partial<TempoProfile>): TempoProfile {
    const current = this.getProfile();
    const updated: TempoProfile = {
      ...current,
      ...updates,
      lastUpdated: new Date().toISOString(),
    };

    try {
      const engine = getTacoSyncEngine();
      if (!engine) {
        log.error('Engine not initialized, cannot save profile');
        throw new Error('Sync engine not initialized');
      }
      engine.write('tempo.profile.user', updated);
      log.info('Profile saved successfully');
      notifyDataChanged('tempo.profile', true);
      return updated;
    } catch (error) {
      log.error('Failed to save profile:', error);
      throw new Error('Failed to save profile to storage');
    }
  },

  /**
   * Reset profile to default values
   */
  resetToDefaults(): TempoProfile {
    try {
      const reset: TempoProfile = {
        ...DEFAULT_PROFILE,
        lastUpdated: new Date().toISOString(),
      };
      const engine = getTacoSyncEngine();
      if (!engine) {
        log.error('Engine not initialized, cannot reset profile');
        throw new Error('Sync engine not initialized');
      }
      engine.write('tempo.profile.user', reset);
      log.info('Profile reset to defaults');
      notifyDataChanged('tempo.profile', true);
      return reset;
    } catch (error) {
      log.error('Failed to reset profile:', error);
      throw new Error('Failed to reset profile to defaults');
    }
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // Work Style helpers
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Get the current work mode
   */
  getWorkMode(): WorkMode {
    return this.getProfile().workMode;
  },

  /**
   * Set the work mode
   */
  setWorkMode(mode: WorkMode): TempoProfile {
    log.info('Setting work mode', { mode });
    return this.saveProfile({ workMode: mode });
  },

  /**
   * Get the preferred session length in minutes
   */
  getSessionLength(): number {
    return this.getProfile().preferredSessionLength;
  },

  /**
   * Set the preferred session length in minutes
   */
  setSessionLength(minutes: number): TempoProfile {
    log.info('Setting session length', { minutes });
    return this.saveProfile({ preferredSessionLength: minutes });
  },

  /**
   * Get the break duration in minutes
   */
  getBreakDuration(): number {
    return this.getProfile().breakDuration;
  },

  /**
   * Set the break duration in minutes
   */
  setBreakDuration(minutes: number): TempoProfile {
    log.info('Setting break duration', { minutes });
    return this.saveProfile({ breakDuration: minutes });
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // Focus helpers
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Get the current focus intensity
   */
  getFocusIntensity(): FocusIntensity {
    return this.getProfile().focusIntensity;
  },

  /**
   * Set the focus intensity
   */
  setFocusIntensity(intensity: FocusIntensity): TempoProfile {
    log.info('Setting focus intensity', { intensity });
    return this.saveProfile({ focusIntensity: intensity });
  },

  /**
   * Check if Annoy Me mode is enabled
   */
  isAnnoyMeModeEnabled(): boolean {
    return this.getProfile().annoyMeMode;
  },

  /**
   * Enable or disable Annoy Me mode
   */
  setAnnoyMeMode(enabled: boolean): TempoProfile {
    log.info('Setting Annoy Me mode', { enabled });
    return this.saveProfile({ annoyMeMode: enabled });
  },

  /**
   * Get the Annoy Me aggressiveness level
   */
  getAnnoyMeAggressiveness(): AnnoyMeAggressiveness {
    return this.getProfile().annoyMeAggressiveness;
  },

  /**
   * Set the Annoy Me aggressiveness level
   */
  setAnnoyMeAggressiveness(level: AnnoyMeAggressiveness): TempoProfile {
    log.info('Setting Annoy Me aggressiveness', { level });
    return this.saveProfile({ annoyMeAggressiveness: level });
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // Notification helpers
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Get the notification sound preference
   */
  getNotificationSound(): NotificationSound {
    return this.getProfile().notificationSound;
  },

  /**
   * Set the notification sound preference
   */
  setNotificationSound(sound: NotificationSound): TempoProfile {
    log.info('Setting notification sound', { sound });
    return this.saveProfile({ notificationSound: sound });
  },

  /**
   * Get the reminder frequency preference
   */
  getReminderFrequency(): ReminderFrequency {
    return this.getProfile().reminderFrequency;
  },

  /**
   * Set the reminder frequency preference
   */
  setReminderFrequency(freq: ReminderFrequency): TempoProfile {
    log.info('Setting reminder frequency', { freq });
    return this.saveProfile({ reminderFrequency: freq });
  },

  /**
   * Check if daily digest is enabled
   */
  isDailyDigestEnabled(): boolean {
    return this.getProfile().dailyDigestEnabled;
  },

  /**
   * Enable or disable daily digest, optionally setting the time
   */
  setDailyDigest(enabled: boolean, time?: string): TempoProfile {
    const updates: Partial<TempoProfile> = { dailyDigestEnabled: enabled };
    if (time !== undefined) {
      updates.dailyDigestTime = time;
    }
    log.info('Setting daily digest', { enabled, time });
    return this.saveProfile(updates);
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // Display helpers
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Check if 24-hour time format is enabled
   */
  uses24HourTime(): boolean {
    return this.getProfile().use24HourTime;
  },

  /**
   * Enable or disable 24-hour time format
   */
  set24HourTime(use24Hour: boolean): TempoProfile {
    log.info('Setting 24-hour time format', { use24Hour });
    return this.saveProfile({ use24HourTime: use24Hour });
  },

  /**
   * Get the week start day preference
   */
  getWeekStartDay(): WeekStartDay {
    return this.getProfile().weekStartsOn;
  },

  /**
   * Set the week start day preference
   */
  setWeekStartDay(day: WeekStartDay): TempoProfile {
    log.info('Setting week start day', { day });
    return this.saveProfile({ weekStartsOn: day });
  },

  /**
   * Get the task density preference
   */
  getTaskDensity(): TaskDensity {
    return this.getProfile().taskDensity;
  },

  /**
   * Set the task density preference
   */
  setTaskDensity(density: TaskDensity): TempoProfile {
    log.info('Setting task density', { density });
    return this.saveProfile({ taskDensity: density });
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // Zen Break helpers
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Get the preferred ambient sound for zen breaks
   */
  getZenBreakAmbientSound(): AmbientSound {
    return this.getProfile().zenBreakAmbientSound;
  },

  /**
   * Set the preferred ambient sound for zen breaks
   */
  setZenBreakAmbientSound(sound: AmbientSound): TempoProfile {
    log.info('Setting zen break ambient sound', { sound });
    return this.saveProfile({ zenBreakAmbientSound: sound });
  },

  /**
   * Get the ambient sound volume for zen breaks (0-1)
   */
  getZenBreakAmbientVolume(): number {
    return this.getProfile().zenBreakAmbientVolume;
  },

  /**
   * Set the ambient sound volume for zen breaks (0-1)
   */
  setZenBreakAmbientVolume(volume: number): TempoProfile {
    const clamped = Math.max(0, Math.min(1, volume));
    log.info('Setting zen break ambient volume', { volume: clamped });
    return this.saveProfile({ zenBreakAmbientVolume: clamped });
  },
} as const;
