/**
 * Your Tempo Storage Service
 *
 * Provides engine-based CRUD operations for Your Tempo data with:
 * - Backup before every write (per AGENTS.md user data protection rules)
 * - Zod validation (throws on failure, NEVER silently resets)
 * - Sync notification for cross-tab updates
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '@shared/auth';
import { notifyDataChanged } from '@shared/sync';
import {
  loadFromEngine,
  saveWithBackupEngine,
} from '@shared/sync';
import { TempoOnboardingService } from '../../onboarding/tempo-onboarding.service';
import {
  YourTempoStorageSchema,
  SessionDebriefSchema,
} from '../../../../schemas/your-tempo.schema';
import type {
  YourTempoStorage,
  SessionDebrief,
  JournalSectionType,
  YourTempoPreferences,
  RatingScale,
  Accomplishment,
  GeneratedReport,
} from '../types';
import { createEmptyStorage, DEBRIEF_SCHEMA_VERSION, DEFAULT_JOURNAL_SECTIONS } from '../types';

// ============================================================================
// CONSTANTS
// ============================================================================

const log = logger.create('YourTempoStorage');

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Generate a UUID (crypto.randomUUID with fallback)
 */
function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Fallback for older browsers
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// ============================================================================
// CORE STORAGE OPERATIONS
// ============================================================================

/**
 * Your Tempo Storage Service
 *
 * All methods follow the AGENTS.md user data protection rules:
 * - NEVER silently delete or reset user data
 * - Backup before every write (handled by engine)
 * - Throw on validation failure (don't silently reset)
 */
export class YourTempoStorageService {
  // ==========================================================================
  // READ OPERATIONS
  // ==========================================================================

  /**
   * Get the complete Your Tempo storage from engine
   *
   * @throws Error if storage validation fails (NEVER silently resets)
   */
  static getStorage(): YourTempoStorage {
    // Load from unified engine (guaranteed via AuthProvider)
    const fromEngine = loadFromEngine<YourTempoStorage>(
      'tempo.yourTempo',
      createEmptyStorage(),
      false
    );
    const validated = YourTempoStorageSchema.safeParse(fromEngine);

    if (!validated.success) {
      log.error('Engine storage validation failed:', validated.error.errors);
      throw new Error(
        'Your Tempo data validation failed. Your data is preserved but needs manual recovery. ' +
          'Please contact support or check the browser console for details.'
      );
    }

    return validated.data;
  }

  /**
   * Internal save method - handles backup and persistence via engine
   */
  private static saveStorageInternal(storage: YourTempoStorage): void {
    // Validate before saving
    const validated = YourTempoStorageSchema.safeParse(storage);
    if (!validated.success) {
      log.error('Cannot save invalid storage:', validated.error.errors);
      throw new Error('Attempted to save invalid Your Tempo data. Operation cancelled.');
    }

    // Engine handles backup automatically (per AGENTS.md)
    saveWithBackupEngine('tempo.yourTempo', validated.data);
    notifyDataChanged('tempo.yourTempo', true);
  }

  /**
   * Save complete storage (use sparingly - prefer specific update methods)
   */
  static saveStorage(storage: YourTempoStorage): void {
    this.saveStorageInternal(storage);
  }

  // ==========================================================================
  // DEBRIEF OPERATIONS
  // ==========================================================================

  /**
   * Get a debrief for a specific session date
   */
  static getDebrief(sessionDate: string): SessionDebrief | null {
    const storage = this.getStorage();
    return storage.debriefs.find((d) => d.sessionDate === sessionDate) || null;
  }

  /**
   * Get all debriefs, sorted by date descending
   */
  static getAllDebriefs(): SessionDebrief[] {
    const storage = this.getStorage();
    return [...storage.debriefs].sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
  }

  /**
   * Get debriefs within a date range (inclusive)
   */
  static getDebriefsByDateRange(startDate: string, endDate: string): SessionDebrief[] {
    const storage = this.getStorage();
    return storage.debriefs
      .filter((d) => d.sessionDate >= startDate && d.sessionDate <= endDate)
      .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
  }

  /**
   * Get debriefs containing a specific tag
   */
  static getDebriefsByTag(tagName: string): SessionDebrief[] {
    const normalizedTag = tagName.toLowerCase();
    const storage = this.getStorage();
    return storage.debriefs
      .filter((d) => d.extracted.tags.some((t) => t.name.toLowerCase() === normalizedTag))
      .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
  }

  /**
   * Check if a debrief exists for a session date
   */
  static hasDebrief(sessionDate: string): boolean {
    const storage = this.getStorage();
    return storage.debriefs.some((d) => d.sessionDate === sessionDate);
  }

  /**
   * Save a debrief (creates or updates)
   * Handles ID generation, timestamps, and validation
   */
  static saveDebrief(debrief: Partial<SessionDebrief> & { sessionDate: string }): SessionDebrief {
    const storage = this.getStorage();
    const now = new Date().toISOString();

    // Find existing debrief
    const existingIndex = storage.debriefs.findIndex((d) => d.sessionDate === debrief.sessionDate);
    const existing = existingIndex >= 0 ? storage.debriefs[existingIndex] : null;

    // Build complete debrief
    const completeDebrief: SessionDebrief = {
      id: existing?.id || debrief.id || generateUUID(),
      sessionDate: debrief.sessionDate,
      ratings: debrief.ratings ||
        existing?.ratings || {
          productivity: 5 as RatingScale,
          focus: 5 as RatingScale,
          energy: 5 as RatingScale,
          stress: 5 as RatingScale,
          satisfaction: 5 as RatingScale,
        },
      sessionMetrics: debrief.sessionMetrics || existing?.sessionMetrics,
      journal: debrief.journal || existing?.journal || [],
      enabledSections: debrief.enabledSections ||
        existing?.enabledSections || [...DEFAULT_JOURNAL_SECTIONS],
      extracted: debrief.extracted || existing?.extracted || { tags: [], mentions: [] },
      voiceUsage: debrief.voiceUsage || existing?.voiceUsage,
      createdAt: existing?.createdAt || now,
      lastUpdated: now,
      schemaVersion: DEBRIEF_SCHEMA_VERSION,
    };

    // Validate the debrief
    const validated = SessionDebriefSchema.safeParse(completeDebrief);
    if (!validated.success) {
      log.error('Debrief validation failed:', validated.error.errors);
      throw new Error('Invalid debrief data. Please check all required fields.');
    }

    // Update storage
    const isNew = existingIndex < 0;
    if (existingIndex >= 0) {
      storage.debriefs[existingIndex] = validated.data;
    } else {
      storage.debriefs.push(validated.data);
    }

    this.saveStorageInternal(storage);
    log.info(`Saved debrief for session ${debrief.sessionDate}`);

    // Track milestone for new debriefs (not updates)
    if (isNew) {
      TempoOnboardingService.trackDebriefCreated();
    }

    return validated.data;
  }

  /**
   * Delete a debrief by session date
   * Engine creates backup before deletion
   */
  static deleteDebrief(sessionDate: string): boolean {
    const storage = this.getStorage();
    const initialLength = storage.debriefs.length;

    storage.debriefs = storage.debriefs.filter((d) => d.sessionDate !== sessionDate);

    if (storage.debriefs.length < initialLength) {
      this.saveStorageInternal(storage);
      log.info(`Deleted debrief for session ${sessionDate}`);
      return true;
    }

    log.warn(`No debrief found to delete for session ${sessionDate}`);
    return false;
  }

  // ==========================================================================
  // TAG OPERATIONS
  // ==========================================================================

  /**
   * Get all unique tags across all debriefs with counts
   */
  static getAllTags(): Array<{ tag: string; count: number }> {
    const storage = this.getStorage();
    const tagCounts = new Map<string, number>();

    for (const debrief of storage.debriefs) {
      for (const tag of debrief.extracted.tags) {
        const existing = tagCounts.get(tag.name.toLowerCase()) || 0;
        tagCounts.set(tag.name.toLowerCase(), existing + tag.count);
      }
    }

    return Array.from(tagCounts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);
  }

  /**
   * Get top N tags
   */
  static getTopTags(limit = 10): Array<{ tag: string; count: number }> {
    return this.getAllTags().slice(0, limit);
  }

  // ==========================================================================
  // MENTION OPERATIONS
  // ==========================================================================

  /**
   * Get all unique mentions across all debriefs with counts
   */
  static getAllMentions(): Array<{
    id: string;
    name: string;
    type: string;
    count: number;
  }> {
    const storage = this.getStorage();
    const mentionCounts = new Map<string, { name: string; type: string; count: number }>();

    for (const debrief of storage.debriefs) {
      for (const mention of debrief.extracted.mentions) {
        const existing = mentionCounts.get(mention.id);
        if (existing) {
          existing.count += 1;
        } else {
          mentionCounts.set(mention.id, {
            name: mention.name,
            type: mention.type,
            count: 1,
          });
        }
      }
    }

    return Array.from(mentionCounts.entries())
      .map(([id, data]) => ({ id, ...data }))
      .sort((a, b) => b.count - a.count);
  }

  // ==========================================================================
  // PREFERENCES OPERATIONS
  // ==========================================================================

  /**
   * Get user preferences
   */
  static getPreferences(): YourTempoPreferences {
    const storage = this.getStorage();
    return storage.preferences;
  }

  /**
   * Update user preferences (partial update)
   */
  static updatePreferences(updates: Partial<YourTempoPreferences>): YourTempoPreferences {
    const storage = this.getStorage();
    storage.preferences = {
      ...storage.preferences,
      ...updates,
    };
    this.saveStorageInternal(storage);
    log.debug('Updated Your Tempo preferences');
    return storage.preferences;
  }

  /**
   * Get enabled journal sections
   */
  static getEnabledSections(): JournalSectionType[] {
    return this.getPreferences().enabledJournalSections;
  }

  /**
   * Update enabled journal sections
   */
  static setEnabledSections(sections: JournalSectionType[]): void {
    this.updatePreferences({ enabledJournalSections: sections });
  }

  // ==========================================================================
  // ACCOMPLISHMENT OPERATIONS (Placeholder for Phase 4)
  // ==========================================================================

  /**
   * Get all accomplishments
   */
  static getAllAccomplishments(): Accomplishment[] {
    const storage = this.getStorage();
    return [...storage.accomplishments].sort((a, b) => b.periodStart.localeCompare(a.periodStart));
  }

  /**
   * Save an accomplishment
   */
  static saveAccomplishment(accomplishment: Accomplishment): void {
    const storage = this.getStorage();
    const existingIndex = storage.accomplishments.findIndex((a) => a.id === accomplishment.id);

    if (existingIndex >= 0) {
      storage.accomplishments[existingIndex] = accomplishment;
    } else {
      storage.accomplishments.push(accomplishment);
    }

    this.saveStorageInternal(storage);
  }

  // ==========================================================================
  // REPORT OPERATIONS (Placeholder for Phase 6)
  // ==========================================================================

  /**
   * Get all reports
   */
  static getAllReports(): GeneratedReport[] {
    const storage = this.getStorage();
    return [...storage.reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  /**
   * Save a report
   */
  static saveReport(report: GeneratedReport): void {
    const storage = this.getStorage();
    const existingIndex = storage.reports.findIndex((r) => r.id === report.id);

    if (existingIndex >= 0) {
      storage.reports[existingIndex] = report;
    } else {
      storage.reports.push(report);
    }

    this.saveStorageInternal(storage);
  }

  // ==========================================================================
  // STATISTICS
  // ==========================================================================

  /**
   * Get summary statistics for Your Tempo data
   */
  static getStatistics(): {
    totalDebriefs: number;
    totalAccomplishments: number;
    totalReports: number;
    totalTags: number;
    totalMentions: number;
    averageRatings: {
      productivity: number;
      focus: number;
      energy: number;
      stress: number;
      satisfaction: number;
    } | null;
  } {
    const storage = this.getStorage();
    const debriefs = storage.debriefs;

    // Calculate average ratings
    let averageRatings = null;
    if (debriefs.length > 0) {
      const sums = debriefs.reduce(
        (acc, d) => ({
          productivity: acc.productivity + d.ratings.productivity,
          focus: acc.focus + d.ratings.focus,
          energy: acc.energy + d.ratings.energy,
          stress: acc.stress + d.ratings.stress,
          satisfaction: acc.satisfaction + d.ratings.satisfaction,
        }),
        { productivity: 0, focus: 0, energy: 0, stress: 0, satisfaction: 0 }
      );

      averageRatings = {
        productivity: Math.round((sums.productivity / debriefs.length) * 10) / 10,
        focus: Math.round((sums.focus / debriefs.length) * 10) / 10,
        energy: Math.round((sums.energy / debriefs.length) * 10) / 10,
        stress: Math.round((sums.stress / debriefs.length) * 10) / 10,
        satisfaction: Math.round((sums.satisfaction / debriefs.length) * 10) / 10,
      };
    }

    return {
      totalDebriefs: debriefs.length,
      totalAccomplishments: storage.accomplishments.length,
      totalReports: storage.reports.length,
      totalTags: this.getAllTags().length,
      totalMentions: this.getAllMentions().length,
      averageRatings,
    };
  }

  // ==========================================================================
  // BACKUP & RECOVERY
  // ==========================================================================

  /**
   * Export all data as JSON string
   */
  static exportData(): string {
    const storage = this.getStorage();
    return JSON.stringify(storage, null, 2);
  }

  /**
   * Import data from JSON string
   * Validates before importing, engine creates backup of existing data
   */
  static importData(jsonString: string): boolean {
    try {
      const parsed = JSON.parse(jsonString);
      const validated = YourTempoStorageSchema.safeParse(parsed);

      if (!validated.success) {
        log.error('Import validation failed:', validated.error.errors);
        throw new Error('Invalid import data format');
      }

      this.saveStorageInternal(validated.data);
      log.info('Successfully imported Your Tempo data');
      return true;
    } catch (error) {
      log.error('Failed to import data:', error);
      throw error;
    }
  }

  /**
   * Clear all Your Tempo data
   * REQUIRES explicit confirmation - engine creates timestamped backup
   */
  static clearAllData(confirmed: boolean): boolean {
    if (!confirmed) {
      log.warn('clearAllData called without confirmation');
      return false;
    }

    const empty = createEmptyStorage();
    this.saveStorageInternal(empty);
    log.warn('All Your Tempo data cleared - backup created');
    return true;
  }
}

// Export singleton-style access for convenience
export const yourTempoStorage = YourTempoStorageService;
