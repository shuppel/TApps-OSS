/**
 * Tempo Settings Service
 * Manages app-level settings: AI config, app preferences, task defaults
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '@shared/auth';
import { notifyDataChanged, getTacoSyncEngine } from '@shared/sync';
import type { TaskPriority, SessionStatus } from '../lib/types';
import type { SuggestionStrategy } from '../queue/types';

const log = logger.create('TempoSettings');
const LEGACY_API_CONFIG_KEY = 'tempo-api-config';

// Type definitions
export type ApiKeyMode = 'bring-your-own' | 'managed';
export type TempoTab = 'tasks' | 'sessions' | 'backlog' | 'ledger';
export type SessionFilterDefault = SessionStatus | 'all';
export type FrogTimeOfDay = 'morning' | 'afternoon' | 'evening';

export interface TempoSettings {
  // AI Configuration (migrated from ApiConfigService pattern)
  apiKeyMode: ApiKeyMode;
  claudeApiKey?: string;
  aiModel: 'claude-opus' | 'claude-sonnet' | 'claude-haiku';

  // App Preferences
  defaultTab: TempoTab;
  defaultSessionFilter: SessionFilterDefault;
  defaultQueueStrategy: SuggestionStrategy;

  // Task Defaults
  defaultTaskPriority: TaskPriority;
  defaultTaskDuration: number; // minutes
  frogTimeOfDay: FrogTimeOfDay;
  maxFrogsPerDay: number;
  autoScheduleNewTasks: boolean;

  // Meeting/Cadence Settings
  /** Minutes before a meeting to show transition warning (default 5) */
  meetingTransitionMinutes: number;
  /** Whether to auto-pause focus blocks when a meeting is about to start */
  autoPauseFocusForMeetings: boolean;

  // Metadata
  lastUpdated?: string;
}

const DEFAULT_SETTINGS: TempoSettings = {
  // AI Configuration
  apiKeyMode: 'bring-your-own',
  aiModel: 'claude-sonnet',

  // App Preferences
  defaultTab: 'tasks',
  defaultSessionFilter: 'all',
  defaultQueueStrategy: 'priority',

  // Task Defaults
  defaultTaskPriority: 'medium',
  defaultTaskDuration: 25,
  frogTimeOfDay: 'morning',
  maxFrogsPerDay: 3,
  autoScheduleNewTasks: false,

  // Meeting/Cadence Settings
  meetingTransitionMinutes: 5,
  autoPauseFocusForMeetings: false,
};

export const TempoSettingsService = {
  // ─────────────────────────────────────────────────────────────────────────────
  // Core CRUD
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Get the current settings from the sync engine
   */
  getSettings(): TempoSettings {
    try {
      const engine = getTacoSyncEngine();
      if (engine) {
        const stored = engine.read('tempo.settings.app');
        if (stored) {
          return { ...DEFAULT_SETTINGS, ...stored };
        }
      }
    } catch (error) {
      log.error('Failed to read settings from engine:', error);
    }

    return { ...DEFAULT_SETTINGS };
  },

  /**
   * Save settings updates to the sync engine
   */
  saveSettings(updates: Partial<TempoSettings>): TempoSettings {
    const current = this.getSettings();
    const updated: TempoSettings = {
      ...current,
      ...updates,
      lastUpdated: new Date().toISOString(),
    };

    try {
      const engine = getTacoSyncEngine();
      if (engine) {
        engine.write('tempo.settings.app', updated);
      }
      log.info('Settings saved successfully');
      notifyDataChanged('tempo.settings', true);
      return updated;
    } catch (error) {
      log.error('Failed to save settings:', error);
      throw new Error('Failed to save settings to storage');
    }
  },

  /**
   * Reset settings to default values
   */
  resetToDefaults(): TempoSettings {
    try {
      const reset: TempoSettings = {
        ...DEFAULT_SETTINGS,
        lastUpdated: new Date().toISOString(),
      };
      const engine = getTacoSyncEngine();
      if (engine) {
        engine.write('tempo.settings.app', reset);
      }
      log.info('Settings reset to defaults');
      notifyDataChanged('tempo.settings', true);
      return reset;
    } catch (error) {
      log.error('Failed to reset settings:', error);
      throw new Error('Failed to reset settings to defaults');
    }
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // AI Configuration helpers (backward compatible with ApiConfigService)
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Get the current API key mode
   */
  getApiKeyMode(): ApiKeyMode {
    return this.getSettings().apiKeyMode;
  },

  /**
   * Set the API key mode
   */
  setApiKeyMode(mode: ApiKeyMode): TempoSettings {
    log.info('Setting API key mode', { mode });
    return this.saveSettings({ apiKeyMode: mode });
  },

  /**
   * Get the Claude API key
   */
  getClaudeApiKey(): string | undefined {
    return this.getSettings().claudeApiKey;
  },

  /**
   * Set the Claude API key
   */
  setClaudeApiKey(key: string): TempoSettings {
    log.info('Setting Claude API key');
    return this.saveSettings({ claudeApiKey: key.trim() });
  },

  /**
   * Check if an API key is configured
   */
  hasApiKey(): boolean {
    const key = this.getClaudeApiKey();
    return !!key && key.trim().length > 0;
  },

  /**
   * Validate API key format (basic check)
   */
  isValidApiKey(key: string): boolean {
    // Claude API keys start with 'sk-'
    return key.trim().startsWith('sk-') && key.trim().length > 10;
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // App Preferences helpers
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Get the default tab
   */
  getDefaultTab(): TempoTab {
    return this.getSettings().defaultTab;
  },

  /**
   * Set the default tab
   */
  setDefaultTab(tab: TempoTab): TempoSettings {
    log.info('Setting default tab', { tab });
    return this.saveSettings({ defaultTab: tab });
  },

  /**
   * Get the default session filter
   */
  getDefaultSessionFilter(): SessionFilterDefault {
    return this.getSettings().defaultSessionFilter;
  },

  /**
   * Set the default session filter
   */
  setDefaultSessionFilter(filter: SessionFilterDefault): TempoSettings {
    log.info('Setting default session filter', { filter });
    return this.saveSettings({ defaultSessionFilter: filter });
  },

  /**
   * Get the default queue strategy
   */
  getDefaultQueueStrategy(): SuggestionStrategy {
    return this.getSettings().defaultQueueStrategy;
  },

  /**
   * Set the default queue strategy
   */
  setDefaultQueueStrategy(strategy: SuggestionStrategy): TempoSettings {
    log.info('Setting default queue strategy', { strategy });
    return this.saveSettings({ defaultQueueStrategy: strategy });
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // Task Defaults helpers
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Get the default task priority
   */
  getDefaultTaskPriority(): TaskPriority {
    return this.getSettings().defaultTaskPriority;
  },

  /**
   * Set the default task priority
   */
  setDefaultTaskPriority(priority: TaskPriority): TempoSettings {
    log.info('Setting default task priority', { priority });
    return this.saveSettings({ defaultTaskPriority: priority });
  },

  /**
   * Get the default task duration in minutes
   */
  getDefaultTaskDuration(): number {
    return this.getSettings().defaultTaskDuration;
  },

  /**
   * Set the default task duration in minutes
   */
  setDefaultTaskDuration(minutes: number): TempoSettings {
    log.info('Setting default task duration', { minutes });
    return this.saveSettings({ defaultTaskDuration: minutes });
  },

  /**
   * Get the frog time of day preference
   */
  getFrogTimeOfDay(): FrogTimeOfDay {
    return this.getSettings().frogTimeOfDay;
  },

  /**
   * Set the frog time of day preference
   */
  setFrogTimeOfDay(time: FrogTimeOfDay): TempoSettings {
    log.info('Setting frog time of day', { time });
    return this.saveSettings({ frogTimeOfDay: time });
  },

  /**
   * Get the maximum frogs per day
   */
  getMaxFrogsPerDay(): number {
    return this.getSettings().maxFrogsPerDay;
  },

  /**
   * Set the maximum frogs per day
   */
  setMaxFrogsPerDay(max: number): TempoSettings {
    log.info('Setting max frogs per day', { max });
    return this.saveSettings({ maxFrogsPerDay: max });
  },

  /**
   * Check if auto-schedule is enabled
   */
  isAutoScheduleEnabled(): boolean {
    return this.getSettings().autoScheduleNewTasks;
  },

  /**
   * Enable or disable auto-schedule for new tasks
   */
  setAutoSchedule(enabled: boolean): TempoSettings {
    log.info('Setting auto-schedule', { enabled });
    return this.saveSettings({ autoScheduleNewTasks: enabled });
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // Meeting/Cadence Settings helpers
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Get the meeting transition warning time in minutes
   */
  getMeetingTransitionMinutes(): number {
    return this.getSettings().meetingTransitionMinutes;
  },

  /**
   * Set the meeting transition warning time in minutes
   */
  setMeetingTransitionMinutes(minutes: number): TempoSettings {
    log.info('Setting meeting transition minutes', { minutes });
    return this.saveSettings({ meetingTransitionMinutes: Math.max(0, Math.min(30, minutes)) });
  },

  /**
   * Check if auto-pause focus for meetings is enabled
   */
  isAutoPauseFocusForMeetingsEnabled(): boolean {
    return this.getSettings().autoPauseFocusForMeetings;
  },

  /**
   * Enable or disable auto-pause focus for meetings
   */
  setAutoPauseFocusForMeetings(enabled: boolean): TempoSettings {
    log.info('Setting auto-pause focus for meetings', { enabled });
    return this.saveSettings({ autoPauseFocusForMeetings: enabled });
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // Migration helper
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Migrate from legacy ApiConfigService storage
   * Checks for 'tempo-api-config' key and merges API config into new settings
   * Does NOT delete the old key for backward compatibility during transition
   */
  migrateFromLegacyStorage(): void {
    try {
      const legacyData = localStorage.getItem(LEGACY_API_CONFIG_KEY);
      if (!legacyData) {
        log.debug('No legacy API config found, skipping migration');
        return;
      }

      const legacyConfig = JSON.parse(legacyData);
      log.info('Found legacy API config, migrating to new settings format');

      // Extract relevant fields from legacy config
      const migrationUpdates: Partial<TempoSettings> = {};

      if (legacyConfig.claudeApiKey !== undefined) {
        migrationUpdates.claudeApiKey = legacyConfig.claudeApiKey;
      }

      if (legacyConfig.apiKeyMode !== undefined) {
        migrationUpdates.apiKeyMode = legacyConfig.apiKeyMode;
      }

      if (legacyConfig.aiModel !== undefined) {
        migrationUpdates.aiModel = legacyConfig.aiModel;
      }

      // Only save if there are values to migrate
      if (Object.keys(migrationUpdates).length > 0) {
        this.saveSettings(migrationUpdates);
        log.info('Legacy API config migrated successfully', {
          migratedFields: Object.keys(migrationUpdates),
        });
      } else {
        log.debug('No fields to migrate from legacy config');
      }

      // Note: NOT deleting the old key for backward compatibility
      // Other parts of the codebase may still read from it during transition
    } catch (error) {
      log.error('Failed to migrate legacy API config:', error);
      // Don't throw - migration failure shouldn't break the app
    }
  },
} as const;
