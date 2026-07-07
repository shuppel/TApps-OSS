import { logger } from '@shared/auth';
import { notifyDataChanged } from '@shared/sync';
import { loadFromEngine, saveWithBackupEngine } from '@shared/sync';

export interface SessionMetrics {
  totalFocusTime: number; // in seconds
  totalBreakTime: number; // in seconds
  totalSessionTime: number; // in seconds
  averageBreakDuration: number; // in seconds
  breakCount: number;
  completedTasks: number;
  totalTasks: number;
  averageTaskCompletionTime: number; // in seconds
  focusConsistency: number; // scale of 0-10
  taskCompletionRate: number; // ratio > 1 means faster than expected
  totalActualTime: number; // in seconds
  totalEstimatedTime: number; // in seconds
}

export interface SessionDebriefData {
  sessionDate: string;
  productivity: number;
  stress: number;
  satisfaction: number;
  energy: number;
  focus: number;
  metrics?: SessionMetrics;
  lastUpdated?: string;
}

/**
 * Service for managing session debrief data storage and retrieval
 */
export class DebriefStorageService {
  /**
   * Save session debrief data
   *
   * @param debriefData - The debrief data to save
   * @returns A promise that resolves to true if successfully saved
   */
  async saveDebriefData(debriefData: SessionDebriefData): Promise<boolean> {
    try {
      // Get existing debriefs
      const existingDebriefs = this.getAllDebriefs();

      // Add new debrief data or replace existing one for the same session
      const updatedDebriefs = existingDebriefs.filter(
        (debrief) => debrief.sessionDate !== debriefData.sessionDate
      );
      updatedDebriefs.push({
        ...debriefData,
        lastUpdated: new Date().toISOString(),
      });

      // Save to engine
      saveWithBackupEngine('tempo.debriefs', updatedDebriefs);

      // Notify sync manager of data change (immediate - discrete save)
      notifyDataChanged('tempo.debriefs', true);

      return true;
    } catch (error) {
      logger.storage.error('Failed to save debrief data:', error);
      return false;
    }
  }

  /**
   * Get debrief data for a specific session
   *
   * @param sessionDate - The date of the session to retrieve debrief data for
   * @returns The debrief data for the specified session, or null if not found
   */
  getDebriefData(sessionDate: string): SessionDebriefData | null {
    try {
      const allDebriefs = this.getAllDebriefs();
      return allDebriefs.find((debrief) => debrief.sessionDate === sessionDate) || null;
    } catch (error) {
      logger.storage.error('Failed to retrieve debrief data:', error);
      return null;
    }
  }

  /**
   * Get all saved debrief data from the storage engine
   *
   * @returns An array of all saved debrief data
   */
  getAllDebriefs(): SessionDebriefData[] {
    try {
      return loadFromEngine<SessionDebriefData[]>('tempo.debriefs', [], false);
    } catch (error) {
      logger.storage.error('Failed to retrieve all debrief data:', error);
      return [];
    }
  }

  /**
   * Delete debrief data for a specific session
   *
   * @param sessionDate - The date of the session to delete debrief data for
   * @returns A promise that resolves to true if successfully deleted
   */
  async deleteDebriefData(sessionDate: string): Promise<boolean> {
    try {
      const existingDebriefs = this.getAllDebriefs();
      const updatedDebriefs = existingDebriefs.filter(
        (debrief) => debrief.sessionDate !== sessionDate
      );

      // Save to engine
      saveWithBackupEngine('tempo.debriefs', updatedDebriefs);

      // Notify sync manager of data change (immediate - discrete delete)
      notifyDataChanged('tempo.debriefs', true);

      return true;
    } catch (error) {
      logger.storage.error('Failed to delete debrief data:', error);
      return false;
    }
  }
}
