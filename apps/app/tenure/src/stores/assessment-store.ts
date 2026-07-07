/**
 * Unified Assessment Store
 *
 * Centralizes all assessment data (RIASEC, OCEAN, Jungian) in the unified sync engine.
 *
 * SYNC INTEGRATION:
 *   Every write goes through the unified sync engine which schedules sync internally.
 *   Every read goes through a reactive SolidJS signal so consumers re-render
 *   when data arrives from a server pull or from another tab.
 *
 *   WHY: The assessment store must keep "Writer Notifies, Reader Reactive"
 *   parity with the Tenure Prepare and Pipeline stores. Without notify calls
 *   on write, completed assessments never push to the server. Without a
 *   reactive signal, consumers using createMemo don't re-render on pull —
 *   they keep rendering the stale value from initial load.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal } from 'solid-js';
import { RiasecScoreWithDetails } from '../services/onet';
import { OceanProfile, BfiAnswer } from '../schemas/ocean.schema';
import { logger } from '@shared/auth'
import { getTacoSyncEngine } from '@shared/sync'
import { onEngineCreated } from '@shared/sync';

// Engine path (unified sync engine)
const ASSESSMENT_ENGINE_PATH = 'tenure.assessments';

// RIASEC assessment data
export interface RiasecAssessment {
  answers: string[]; // Array of 60 answers (1-5 or '?')
  scores: RiasecScoreWithDetails | null; // Calculated RIASEC scores
  completedAt: string | null; // ISO timestamp
}

// OCEAN assessment data
export interface OceanAssessment {
  answers: BfiAnswer[]; // Array of 44 answers (1-5 or null)
  scores: OceanProfile | null; // Calculated Big Five scores
  archetype: {
    id: string;
    title: string;
    description: string;
  } | null;
  completedAt: string | null; // ISO timestamp
}

// Dichotomy score for Jungian assessment
export interface DichotomyScore {
  score: number; // Raw score, typically -30 to +30
  percentage: number; // Preference strength 0-100
  preference: string; // The dominant side (e.g., "E", "I", "S", "N", etc.)
}

// Jungian assessment data
export interface JungianAssessment {
  type: 'jungian';
  answers: (1 | 2 | 3 | 4 | 5 | null)[]; // 32 OEJTS answers
  profile: {
    type: string; // Jungian type (e.g., "INTJ")
    dichotomies: {
      EI: DichotomyScore;
      SN: DichotomyScore;
      TF: DichotomyScore;
      JP: DichotomyScore;
    };
    dominantFunction: string;
    auxiliaryFunction: string;
    temperament: string;
  } | null;
  completedAt: string | null;
}

// Complete assessment store structure
export interface AssessmentStore {
  version: number; // Schema version for migrations
  riasec: RiasecAssessment | null;
  ocean: OceanAssessment | null;
  jungian: JungianAssessment | null;
}

// Default empty store
const DEFAULT_STORE: AssessmentStore = {
  version: 1,
  riasec: null,
  ocean: null,
  jungian: null,
};

// ============================================================================
// REACTIVE SIGNAL
// ============================================================================

/**
 * Module-scoped reactive signal holding the current assessment store.
 *
 * All reads (getRiasecAssessment, getOceanAssessment, getJungianAssessment)
 * go through this signal so consumers wrapped in createMemo/createEffect
 * automatically re-render when the signal updates.
 *
 * The signal is updated whenever:
 *   - Local code calls saveAssessmentStore (user completes an assessment)
 *   - Sync pull updates arrive via the TacoSyncEngine
 */
const [assessmentStoreSignal, setAssessmentStoreSignal] =
  createSignal<AssessmentStore>(loadAssessmentStoreRaw());

/**
 * Raw loader - reads from unified sync engine.
 * Used for signal initialization and sync-driven reloads.
 * Does NOT go through the signal.
 */
function loadAssessmentStoreRaw(): AssessmentStore {
  try {
    const engine = getTacoSyncEngine();
    if (!engine) {
      // Engine not initialized yet (module load, before auth mounts).
      // Return default; initAssessmentStore() will re-read when engine is ready.
      return { ...DEFAULT_STORE };
    }
    const stored = engine.read(ASSESSMENT_ENGINE_PATH);
    if (stored && typeof stored === 'object') {
      return { ...DEFAULT_STORE, ...stored };
    }
  } catch (e) {
    logger.storage.error('Failed to load assessment store from engine:', e);
  }
  return { ...DEFAULT_STORE };
}

/**
 * Load the complete assessment store.
 *
 * Returns the current value from the reactive signal. Callers inside SolidJS
 * reactive contexts (createMemo, createEffect) will automatically re-render
 * when the signal updates from a sync pull or cross-tab write.
 */
export function loadAssessmentStore(): AssessmentStore {
  return assessmentStoreSignal();
}

/**
 * Save the complete assessment store to the unified engine and update the
 * reactive signal so the change is reflected immediately. The engine handles
 * sync scheduling internally.
 */
export function saveAssessmentStore(store: AssessmentStore): void {
  try {
    const engine = getTacoSyncEngine();
    if (!engine) {
      logger.storage.warn('Engine not initialized, assessment data not saved to sync engine');
      // Still update the reactive signal so UI reflects the change
      setAssessmentStoreSignal(store);
      return;
    }
    engine.write(ASSESSMENT_ENGINE_PATH, store);
    // Update the reactive signal so consumers re-render immediately.
    setAssessmentStoreSignal(store);
  } catch (e) {
    logger.storage.error('Failed to save assessment store:', e);
  }
}

/**
 * Initialize assessment store engine bridge.
 * Re-registers the engine change listener if the engine was not available
 * at module load time. Call from the root assessment consumer onMount.
 */
export function initAssessmentStore(): () => void {
  const engine = getTacoSyncEngine();
  if (engine) {
    // Engine already available — re-read data and update signal
    const stored = engine.read(ASSESSMENT_ENGINE_PATH);
    if (stored && typeof stored === 'object') {
      setAssessmentStoreSignal({ ...DEFAULT_STORE, ...stored });
    }
  }

  // Register callback for when engine is created (if not yet available)
  const unsub = onEngineCreated((eng) => {
    const stored = eng.read(ASSESSMENT_ENGINE_PATH);
    if (stored && typeof stored === 'object') {
      setAssessmentStoreSignal({ ...DEFAULT_STORE, ...stored });
    }
  });

  // Also register onChange for future sync pulls
  const unsubChange = engine?.onChange(ASSESSMENT_ENGINE_PATH, (_path, value) => {
    if (value && typeof value === 'object') {
      setAssessmentStoreSignal({ ...DEFAULT_STORE, ...value });
    }
  });

  return () => {
    unsub();
    unsubChange?.();
  };
}

/**
 * Update RIASEC assessment data
 */
export function updateRiasecAssessment(data: Partial<RiasecAssessment>): void {
  const store = loadAssessmentStore();
  store.riasec = {
    answers: data.answers || store.riasec?.answers || [],
    scores: data.scores !== undefined ? data.scores : store.riasec?.scores || null,
    completedAt:
      data.completedAt !== undefined ? data.completedAt : store.riasec?.completedAt || null,
  };
  saveAssessmentStore(store);
}

/**
 * Update OCEAN assessment data
 */
export function updateOceanAssessment(data: Partial<OceanAssessment>): void {
  const store = loadAssessmentStore();
  store.ocean = {
    answers: data.answers || store.ocean?.answers || new Array(44).fill(null),
    scores: data.scores !== undefined ? data.scores : store.ocean?.scores || null,
    archetype: data.archetype !== undefined ? data.archetype : store.ocean?.archetype || null,
    completedAt:
      data.completedAt !== undefined ? data.completedAt : store.ocean?.completedAt || null,
  };
  saveAssessmentStore(store);
}

/**
 * Get RIASEC assessment data
 */
export function getRiasecAssessment(): RiasecAssessment | null {
  const store = loadAssessmentStore();
  return store.riasec;
}

/**
 * Get OCEAN assessment data
 */
export function getOceanAssessment(): OceanAssessment | null {
  const store = loadAssessmentStore();
  return store.ocean;
}

/**
 * Update Jungian assessment data
 */
export function updateJungianAssessment(data: Partial<JungianAssessment>): void {
  const store = loadAssessmentStore();
  store.jungian = {
    type: 'jungian',
    answers: data.answers || store.jungian?.answers || new Array(32).fill(null),
    profile: data.profile !== undefined ? data.profile : store.jungian?.profile || null,
    completedAt:
      data.completedAt !== undefined ? data.completedAt : store.jungian?.completedAt || null,
  };
  saveAssessmentStore(store);
}

/**
 * Get Jungian assessment data
 */
export function getJungianAssessment(): JungianAssessment | null {
  const store = loadAssessmentStore();
  return store.jungian;
}

/**
 * Check if RIASEC is completed
 */
export function isRiasecCompleted(): boolean {
  const riasec = getRiasecAssessment();
  return riasec !== null && riasec.scores !== null;
}

/**
 * Check if OCEAN is completed
 */
export function isOceanCompleted(): boolean {
  const ocean = getOceanAssessment();
  return ocean !== null && ocean.scores !== null;
}

/**
 * Check if Jungian is completed
 */
export function isJungianCompleted(): boolean {
  const jungian = getJungianAssessment();
  return jungian !== null && jungian.profile !== null;
}

/**
 * Check if any assessment is completed
 */
export function hasAnyAssessmentCompleted(): boolean {
  return isRiasecCompleted() || isOceanCompleted() || isJungianCompleted();
}

/**
 * Check if both RIASEC and OCEAN are completed
 */
export function areBothAssessmentsCompleted(): boolean {
  return isRiasecCompleted() && isOceanCompleted();
}

/**
 * Check if all three assessments are completed
 */
export function areAllAssessmentsCompleted(): boolean {
  return isRiasecCompleted() && isOceanCompleted() && isJungianCompleted();
}

/**
 * Clear all assessment data
 */
export function clearAllAssessments(): void {
  saveAssessmentStore({ ...DEFAULT_STORE });
}

/**
 * Clear RIASEC assessment data
 */
export function clearRiasecAssessment(): void {
  const store = loadAssessmentStore();
  store.riasec = null;
  saveAssessmentStore(store);
}

/**
 * Clear OCEAN assessment data
 */
export function clearOceanAssessment(): void {
  const store = loadAssessmentStore();
  store.ocean = null;
  saveAssessmentStore(store);
}

/**
 * Clear Jungian assessment data
 */
export function clearJungianAssessment(): void {
  const store = loadAssessmentStore();
  store.jungian = null;
  saveAssessmentStore(store);
}

/**
 * Migrate legacy RIASEC data from old localStorage keys
 * Call this on app init to ensure existing users' data is preserved
 */
export function migrateLegacyRiasecData(): void {
  const store = loadAssessmentStore();

  // Skip if already migrated
  if (store.riasec !== null) {
    return;
  }

  try {
    // Load from RIASEC answers storage
    const legacyAnswers = localStorage.getItem('tenure_riasec_answers');

    if (legacyAnswers) {
      const answers = JSON.parse(legacyAnswers);

      // Note: Legacy scores are not stored, so they'll need to be recalculated
      // This is intentional - scores should be regenerated from answers for accuracy
      updateRiasecAssessment({
        answers,
        scores: null, // Will be recalculated when user views results
        completedAt: new Date().toISOString(), // Approximate
      });

      logger.storage.info('Successfully migrated legacy RIASEC data to unified store');
    }
  } catch (e) {
    logger.storage.error('Failed to migrate legacy RIASEC data:', e);
  }
}

/**
 * Export assessment data for backup
 */
export function exportAssessmentData(): string {
  const store = loadAssessmentStore();
  return JSON.stringify(store, null, 2);
}

/**
 * Import assessment data from backup
 */
export function importAssessmentData(data: string): boolean {
  try {
    const parsed = JSON.parse(data);

    // Validate basic structure
    if (typeof parsed === 'object' && parsed !== null) {
      saveAssessmentStore({ ...DEFAULT_STORE, ...parsed });
      return true;
    }

    return false;
  } catch (e) {
    logger.storage.error('Failed to import assessment data:', e);
    return false;
  }
}
