/**
 * Prosper Store - SolidJS reactive store with engine persistence
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createStore } from 'solid-js/store';
import { createEffect, createRoot } from 'solid-js';
import {
  // Prosper types
  EmploymentState,
  QuarterlyCheckIn,
  AccomplishmentEntry,
  SalaryHistory,
  SalaryEntry,
  ProsperSalaryRange,
  MarketBenchmark,
  ReviewCycle,
  SelfReview,
  ExternalFeedback,
  AccoladeEntry,
  SalaryEntryMode,
  CompensationSnapshot,
  // Helpers
  generateId,
  getCurrentQuarter,
  createDefaultEmploymentState,
  calculatePercentile,
  generateFeedbackToken,
} from '../../../schemas/tenure';
import { logger } from '@shared/auth'
import { getTacoSyncEngine, onEngineReady } from '@shared/sync';
import type { TacoSyncEngine } from '@shared/sync'
import {
  saveWithBackupEngine,
  loadFromEngine,
  clearWithBackupEngine,
  getAvailableBackupsEngine,
  restoreFromBackupEngine,
} from '@shared/sync';

// Alias for compatibility
type SalaryRange = ProsperSalaryRange;

const ENGINE_PATHS = {
  salaryHistory: 'tenure.prosper.salaryHistory',
  checkIns: 'tenure.prosper.checkIns',
  accomplishments: 'tenure.prosper.accomplishments',
  employmentState: 'tenure.prosper.employmentState',
  reviewCycles: 'tenure.prosper.reviewCycles',
  selfReviews: 'tenure.prosper.selfReviews',
  externalFeedback: 'tenure.prosper.externalFeedback',
  accolades: 'tenure.prosper.accolades',
} as const;

// Legacy localStorage keys for one-time migration
const LEGACY_KEYS: Record<string, string> = {
  'tenure.prosper.salaryHistory': 'tenure_prosper_salary_history',
  'tenure.prosper.checkIns': 'tenure_prosper_check_ins',
  'tenure.prosper.accomplishments': 'tenure_prosper_accomplishments',
  'tenure.prosper.employmentState': 'tenure_prosper_employment_state',
  'tenure.prosper.reviewCycles': 'tenure_prosper_review_cycles',
  'tenure.prosper.selfReviews': 'tenure_prosper_self_reviews',
  'tenure.prosper.externalFeedback': 'tenure_prosper_external_feedback',
  'tenure.prosper.accolades': 'tenure_prosper_accolades',
};

// ============================================================================
// STORE STATE INTERFACE
// ============================================================================

interface ProsperStoreState {
  // Salary tracking
  salaryHistory: SalaryHistory | null;

  // Journal
  checkIns: QuarterlyCheckIn[];
  accomplishments: AccomplishmentEntry[];
  employmentState: EmploymentState;

  // 360 Reviews
  reviewCycles: ReviewCycle[];
  selfReviews: SelfReview[];
  externalFeedback: ExternalFeedback[];
  accolades: AccoladeEntry[];

  // UI state
  isLoading: boolean;
  error: string | null;
}

// ============================================================================
// DATE REVIVAL
// ============================================================================

function reviveDates(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;

  if (typeof obj === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(obj)) {
      return new Date(obj);
    }
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(reviveDates);
  }

  if (typeof obj === 'object') {
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(obj as Record<string, unknown>)) {
      result[key] = reviveDates((obj as Record<string, unknown>)[key]);
    }
    return result;
  }

  return obj;
}

// ============================================================================
// EMPTY STATE (module level — data loaded lazily on mount)
// ============================================================================

function createEmptyState(): ProsperStoreState {
  return {
    salaryHistory: null,
    checkIns: [],
    accomplishments: [],
    employmentState: createDefaultEmploymentState(),
    reviewCycles: [],
    selfReviews: [],
    externalFeedback: [],
    accolades: [],
    isLoading: true,
    error: null,
  };
}

// ============================================================================
// DATA LOADING (engine-only, called after engine is ready)
// ============================================================================

function loadDataFromEngine(): Partial<ProsperStoreState> {
  const engine = getTacoSyncEngine();

  return {
    salaryHistory: reviveDates(engine?.read(ENGINE_PATHS.salaryHistory)) as SalaryHistory | null,
    checkIns: (reviveDates(engine?.read(ENGINE_PATHS.checkIns)) as QuarterlyCheckIn[]) || [],
    accomplishments:
      (reviveDates(engine?.read(ENGINE_PATHS.accomplishments)) as AccomplishmentEntry[]) || [],
    employmentState:
      (reviveDates(engine?.read(ENGINE_PATHS.employmentState)) as EmploymentState) ||
      createDefaultEmploymentState(),
    reviewCycles: (reviveDates(engine?.read(ENGINE_PATHS.reviewCycles)) as ReviewCycle[]) || [],
    selfReviews: (reviveDates(engine?.read(ENGINE_PATHS.selfReviews)) as SelfReview[]) || [],
    externalFeedback:
      (reviveDates(engine?.read(ENGINE_PATHS.externalFeedback)) as ExternalFeedback[]) || [],
    accolades: (reviveDates(engine?.read(ENGINE_PATHS.accolades)) as AccoladeEntry[]) || [],
    isLoading: false,
  };
}

// ============================================================================
// CREATE STORE (starts empty, populated on mount)
// ============================================================================

const [state, setState] = createStore<ProsperStoreState>(createEmptyState());

// ============================================================================
// PERSISTENCE EFFECTS
// ============================================================================

let disposeEffects: (() => void) | undefined;
let engineUnsubscribe: (() => void) | undefined;
let _isDataLoaded = false;

function startPersistenceEffects(): void {
  if (disposeEffects) return; // Already running

  disposeEffects = createRoot((dispose) => {
    // Auto-save salary history (with backup)
    createEffect(() => {
      if (!_isDataLoaded) return;
      if (state.salaryHistory) {
        saveWithBackupEngine(ENGINE_PATHS.salaryHistory, state.salaryHistory);
      }
    });

    // Auto-save check-ins (with backup)
    createEffect(() => {
      if (!_isDataLoaded) return;
      saveWithBackupEngine(ENGINE_PATHS.checkIns, state.checkIns);
    });

    // Auto-save accomplishments (with backup)
    createEffect(() => {
      if (!_isDataLoaded) return;
      saveWithBackupEngine(ENGINE_PATHS.accomplishments, state.accomplishments);
    });

    // Auto-save employment state (with backup)
    createEffect(() => {
      if (!_isDataLoaded) return;
      saveWithBackupEngine(ENGINE_PATHS.employmentState, state.employmentState);
    });

    // Auto-save review cycles (with backup)
    createEffect(() => {
      if (!_isDataLoaded) return;
      saveWithBackupEngine(ENGINE_PATHS.reviewCycles, state.reviewCycles);
    });

    // Auto-save self reviews (with backup)
    createEffect(() => {
      if (!_isDataLoaded) return;
      saveWithBackupEngine(ENGINE_PATHS.selfReviews, state.selfReviews);
    });

    // Auto-save external feedback (with backup)
    createEffect(() => {
      if (!_isDataLoaded) return;
      saveWithBackupEngine(ENGINE_PATHS.externalFeedback, state.externalFeedback);
    });

    // Auto-save accolades (with backup)
    createEffect(() => {
      if (!_isDataLoaded) return;
      saveWithBackupEngine(ENGINE_PATHS.accolades, state.accolades);
    });

    return () => {
      dispose();
      if (engineUnsubscribe) {
        engineUnsubscribe();
        engineUnsubscribe = undefined;
      }
    };
  });
}

function stopPersistenceEffects(): void {
  if (disposeEffects) {
    disposeEffects();
    disposeEffects = undefined;
  }

  if (engineUnsubscribe) {
    engineUnsubscribe();
    engineUnsubscribe = undefined;
  }
}

// ============================================================================
// LIFECYCLE
// ============================================================================

let _migrationRan = false;

/**
 * One-time migration from legacy localStorage keys into the engine.
 * Only runs if the engine path is empty (no data migrated yet).
 */
function runOneTimeMigration(): void {
  if (_migrationRan) return;
  _migrationRan = true;

  const engine = getTacoSyncEngine();
  if (!engine) return;

  for (const [enginePath, lsKey] of Object.entries(LEGACY_KEYS)) {
    const engineData = engine.read(enginePath);
    if (engineData !== undefined && engineData !== null) {
      if (Array.isArray(engineData) && engineData.length > 0) continue;
      if (
        typeof engineData === 'object' &&
        engineData !== null &&
        Object.keys(engineData).length > 0
      ) {
        continue;
      }
    }

    try {
      const raw = localStorage.getItem(lsKey);
      if (raw) {
        const data = JSON.parse(raw);
        engine.write(enginePath, data);
        logger.sync.info('Migrated legacy localStorage → engine', { enginePath, lsKey });
      }
    } catch (e) {
      logger.sync.warn('Failed to migrate legacy localStorage data', {
        enginePath,
        lsKey,
        error: e,
      });
    }
  }
}

/**
 * Reload store state from engine.
 * Called when sync pulls new data from another device.
 */
function reloadFromStorage(): void {
  const engineData = loadDataFromEngine();
  setState({
    salaryHistory: engineData.salaryHistory ?? state.salaryHistory,
    checkIns: engineData.checkIns ?? state.checkIns,
    accomplishments: engineData.accomplishments ?? state.accomplishments,
    employmentState: engineData.employmentState ?? state.employmentState,
    reviewCycles: engineData.reviewCycles ?? state.reviewCycles,
    selfReviews: engineData.selfReviews ?? state.selfReviews,
    externalFeedback: engineData.externalFeedback ?? state.externalFeedback,
    accolades: engineData.accolades ?? state.accolades,
    isLoading: false,
  });
  _isDataLoaded = true;
}

/**
 * Initialize Prosper store engine bridge.
 * Loads data from engine after init() completes, registers onChange listener.
 * Call from ProsperView on mount.
 */
export function initProsperStore(): () => void {
  const engine = getTacoSyncEngine();

  // If engine already initialized, load immediately
  if (engine?.isInitialized) {
    runOneTimeMigration();
    reloadFromStorage();

    engineUnsubscribe = engine.onChange('tenure.prosper', () => {
      logger.sync.info('Prosper sync data changed, reloading from engine');
      reloadFromStorage();
    });

    return () => {
      if (engineUnsubscribe) {
        engineUnsubscribe();
        engineUnsubscribe = undefined;
      }
    };
  }

  // Otherwise wait for engine to be fully ready (IDB loaded)
  const unsub = onEngineReady((eng: TacoSyncEngine) => {
    runOneTimeMigration();
    reloadFromStorage();

    engineUnsubscribe = eng.onChange('tenure.prosper', () => {
      logger.sync.info('Prosper sync data changed, reloading from engine');
      reloadFromStorage();
    });
  });

  return () => {
    unsub();
    if (engineUnsubscribe) {
      engineUnsubscribe();
      engineUnsubscribe = undefined;
    }
  };
}

/**
 * Starts Prosper store persistence and sync effects.
 * Call from the root Prosper component (ProsperView) on mount.
 * v1.2.3: Moved from module scope to component scope.
 * v1.3.x: Now also initializes engine bridge via initProsperStore().
 */
export function startProsperStorePersistence(): () => void {
  const cleanupEngine = initProsperStore();
  startPersistenceEffects();
  return () => {
    cleanupEngine();
    stopPersistenceEffects();
  };
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function getUserId(): string {
  let userId = loadFromEngine<string>('tenure.prosper.userId', '', true);
  if (!userId) {
    userId = generateId();
    saveWithBackupEngine('tenure.prosper.userId', userId);
  }
  return userId;
}

// ============================================================================
// STORE ACTIONS
// ============================================================================

export const prosperStore = {
  // Expose state
  state,

  // -------------------------------------------------------------------------
  // SALARY HISTORY ACTIONS
  // -------------------------------------------------------------------------

  initializeSalaryHistory(mode: SalaryEntryMode) {
    const userId = getUserId();
    const history: SalaryHistory = {
      userId,
      entryMode: mode,
      yearlyEntries: [],
      rangeEntries: [],
      benchmarks: {},
      showTotalComp: false,
      comparisonEnabled: true,
      lastUpdated: new Date(),
    };
    setState('salaryHistory', history);
  },

  addYearlySalaryEntry: (entry: Omit<SalaryEntry, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    const userId = getUserId();
    const now = new Date();
    const newEntry: SalaryEntry = {
      ...entry,
      id: generateId(),
      userId,
      createdAt: now,
      updatedAt: now,
    };

    setState('salaryHistory', 'yearlyEntries', (entries) => {
      // Remove existing entry for this year if it exists
      const filtered = entries.filter((e) => e.year !== newEntry.year);
      // Add new entry and sort by year
      return [...filtered, newEntry].sort((a, b) => a.year - b.year);
    });
    setState('salaryHistory', 'lastUpdated', now);
  },

  updateYearlySalaryEntry(id: string, updates: Partial<SalaryEntry>) {
    const now = new Date();
    setState('salaryHistory', 'yearlyEntries', (entries) =>
      entries.map((entry) => (entry.id === id ? { ...entry, ...updates, updatedAt: now } : entry))
    );
    setState('salaryHistory', 'lastUpdated', now);
  },

  deleteYearlySalaryEntry(id: string) {
    setState('salaryHistory', 'yearlyEntries', (entries) => entries.filter((e) => e.id !== id));
    setState('salaryHistory', 'lastUpdated', new Date());
  },

  addSalaryRange(range: Omit<SalaryRange, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) {
    const userId = getUserId();
    const now = new Date();
    const newRange: SalaryRange = {
      ...range,
      id: generateId(),
      userId,
      createdAt: now,
      updatedAt: now,
    };

    setState('salaryHistory', 'rangeEntries', (ranges) => [...ranges, newRange]);
    setState('salaryHistory', 'lastUpdated', now);
  },

  updateSalaryRange(id: string, updates: Partial<SalaryRange>) {
    const now = new Date();
    setState('salaryHistory', 'rangeEntries', (ranges) =>
      ranges.map((range) => (range.id === id ? { ...range, ...updates, updatedAt: now } : range))
    );
    setState('salaryHistory', 'lastUpdated', now);
  },

  deleteSalaryRange(id: string) {
    setState('salaryHistory', 'rangeEntries', (ranges) => ranges.filter((r) => r.id !== id));
    setState('salaryHistory', 'lastUpdated', new Date());
  },

  updateMarketBenchmark(socCode: string, benchmark: MarketBenchmark) {
    setState('salaryHistory', 'benchmarks', socCode, benchmark);
    setState('salaryHistory', 'lastUpdated', new Date());
  },

  toggleCompType() {
    setState('salaryHistory', 'showTotalComp', (show) => !show);
  },

  toggleMarketComparison() {
    setState('salaryHistory', 'comparisonEnabled', (enabled) => !enabled);
  },

  switchSalaryMode(mode: SalaryEntryMode) {
    setState('salaryHistory', 'entryMode', mode);
    setState('salaryHistory', 'lastUpdated', new Date());
  },

  // Get compensation snapshots for charting
  getCompensationSnapshots(): CompensationSnapshot[] {
    if (!state.salaryHistory) return [];

    const snapshots: CompensationSnapshot[] = [];
    const showTotal = state.salaryHistory.showTotalComp;

    // Always use yearly entries (both single-year and range entries are stored here)
    state.salaryHistory.yearlyEntries.forEach((entry) => {
      const userSalary = showTotal ? entry.totalCompensation : entry.baseSalary;
      const benchmark = entry.socCode ? state.salaryHistory!.benchmarks[entry.socCode] : undefined;

      snapshots.push({
        year: entry.year,
        userSalary,
        marketData: benchmark
          ? {
              percentile10: benchmark.percentile10,
              percentile25: benchmark.percentile25,
              median: benchmark.median,
              percentile75: benchmark.percentile75,
              percentile90: benchmark.percentile90,
              userPercentile: calculatePercentile(userSalary, benchmark),
            }
          : undefined,
        company: entry.company,
        title: entry.title,
      });
    });

    return snapshots.sort((a, b) => a.year - b.year);
  },

  // -------------------------------------------------------------------------
  // JOURNAL ACTIONS
  // -------------------------------------------------------------------------

  updateEmploymentState(updates: Partial<EmploymentState>) {
    setState('employmentState', updates);
  },

  addCheckIn(checkIn: Omit<QuarterlyCheckIn, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) {
    const userId = getUserId();
    const now = new Date();
    const newCheckIn: QuarterlyCheckIn = {
      ...checkIn,
      id: generateId(),
      userId,
      createdAt: now,
      updatedAt: now,
    };
    setState('checkIns', (checkIns) => [newCheckIn, ...checkIns]);
  },

  updateCheckIn(id: string, updates: Partial<QuarterlyCheckIn>) {
    const now = new Date();
    setState('checkIns', (checkIns) =>
      checkIns.map((checkIn) =>
        checkIn.id === id ? { ...checkIn, ...updates, updatedAt: now } : checkIn
      )
    );
  },

  deleteCheckIn(id: string) {
    setState('checkIns', (checkIns) => checkIns.filter((c) => c.id !== id));
  },

  completeCheckIn(id: string) {
    const now = new Date();
    setState('checkIns', (checkIns) =>
      checkIns.map((checkIn) =>
        checkIn.id === id
          ? { ...checkIn, isDraft: false, completedAt: now, updatedAt: now }
          : checkIn
      )
    );
  },

  addAccomplishment(
    accomplishment: Omit<AccomplishmentEntry, 'id' | 'userId' | 'createdAt' | 'quarter'>
  ) {
    const userId = getUserId();
    const now = new Date();
    const quarter = getCurrentQuarter().quarter;
    const newAccomplishment: AccomplishmentEntry = {
      ...accomplishment,
      id: generateId(),
      userId,
      quarter,
      createdAt: now,
    };
    setState('accomplishments', (accomplishments) => [newAccomplishment, ...accomplishments]);
  },

  updateAccomplishment(id: string, updates: Partial<AccomplishmentEntry>) {
    setState('accomplishments', (accomplishments) =>
      accomplishments.map((acc) => (acc.id === id ? { ...acc, ...updates } : acc))
    );
  },

  deleteAccomplishment(id: string) {
    setState('accomplishments', (accomplishments) => accomplishments.filter((a) => a.id !== id));
  },

  // -------------------------------------------------------------------------
  // 360 REVIEW ACTIONS
  // -------------------------------------------------------------------------

  addReviewCycle(
    cycle: Omit<ReviewCycle, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'externalFeedbackIds'>
  ) {
    const userId = getUserId();
    const now = new Date();
    const newCycle: ReviewCycle = {
      ...cycle,
      id: generateId(),
      userId,
      externalFeedbackIds: [],
      createdAt: now,
      updatedAt: now,
    };
    setState('reviewCycles', (cycles) => [newCycle, ...cycles]);
    return newCycle.id;
  },

  updateReviewCycle(id: string, updates: Partial<ReviewCycle>) {
    const now = new Date();
    setState('reviewCycles', (cycles) =>
      cycles.map((cycle) => (cycle.id === id ? { ...cycle, ...updates, updatedAt: now } : cycle))
    );
  },

  deleteReviewCycle(id: string) {
    setState('reviewCycles', (cycles) => cycles.filter((c) => c.id !== id));
    // Clean up associated reviews and feedback
    setState('selfReviews', (reviews) => reviews.filter((r) => r.reviewCycleId !== id));
    setState('externalFeedback', (feedback) => feedback.filter((f) => f.reviewCycleId !== id));
  },

  addSelfReview(review: Omit<SelfReview, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) {
    const userId = getUserId();
    const now = new Date();
    const newReview: SelfReview = {
      ...review,
      id: generateId(),
      userId,
      createdAt: now,
      updatedAt: now,
    };
    setState('selfReviews', (reviews) => [...reviews, newReview]);

    // Update review cycle with this self-review
    setState('reviewCycles', (cycles) =>
      cycles.map((cycle) =>
        cycle.id === review.reviewCycleId
          ? { ...cycle, selfReviewId: newReview.id, updatedAt: now }
          : cycle
      )
    );

    return newReview.id;
  },

  updateSelfReview(id: string, updates: Partial<SelfReview>) {
    const now = new Date();
    setState('selfReviews', (reviews) =>
      reviews.map((review) =>
        review.id === id ? { ...review, ...updates, updatedAt: now } : review
      )
    );
  },

  completeSelfReview(id: string) {
    const now = new Date();
    setState('selfReviews', (reviews) =>
      reviews.map((review) =>
        review.id === id ? { ...review, isDraft: false, completedAt: now, updatedAt: now } : review
      )
    );
  },

  addExternalFeedback(
    feedback: Omit<ExternalFeedback, 'id' | 'token' | 'createdAt' | 'viewedByUser'>
  ) {
    const now = new Date();
    const newFeedback: ExternalFeedback = {
      ...feedback,
      id: generateId(),
      token: generateFeedbackToken(),
      createdAt: now,
      viewedByUser: false,
    };
    setState('externalFeedback', (feedbacks) => [...feedbacks, newFeedback]);

    // Update review cycle
    setState('reviewCycles', (cycles) =>
      cycles.map((cycle) =>
        cycle.id === feedback.reviewCycleId
          ? {
              ...cycle,
              externalFeedbackIds: [...cycle.externalFeedbackIds, newFeedback.id],
              feedbackReceived: cycle.feedbackReceived + 1,
              updatedAt: now,
            }
          : cycle
      )
    );

    return newFeedback;
  },

  submitExternalFeedback(id: string) {
    const now = new Date();
    setState('externalFeedback', (feedbacks) =>
      feedbacks.map((feedback) =>
        feedback.id === id ? { ...feedback, submittedAt: now } : feedback
      )
    );
  },

  markFeedbackViewed(id: string) {
    setState('externalFeedback', (feedbacks) =>
      feedbacks.map((feedback) =>
        feedback.id === id ? { ...feedback, viewedByUser: true } : feedback
      )
    );
  },

  generateFeedbackLink(cycleId: string, source: ExternalFeedback['source']): string {
    // Inline the feedback creation to avoid self-reference
    const now = new Date();
    const newFeedback: ExternalFeedback = {
      id: generateId(),
      token: generateFeedbackToken(),
      reviewCycleId: cycleId,
      source,
      relationship: '',
      responses: {},
      strengths: '',
      areasForImprovement: '',
      isAnonymous: false,
      createdAt: now,
      viewedByUser: false,
    };

    setState('externalFeedback', (feedbacks) => [...feedbacks, newFeedback]);

    // Update review cycle
    setState('reviewCycles', (cycles) =>
      cycles.map((cycle) =>
        cycle.id === cycleId
          ? {
              ...cycle,
              externalFeedbackIds: [...cycle.externalFeedbackIds, newFeedback.id],
              feedbackRequestsSent: cycle.feedbackRequestsSent + 1,
              feedbackReceived: cycle.feedbackReceived + 1,
              updatedAt: now,
            }
          : cycle
      )
    );

    return `${window.location.origin}/feedback/${newFeedback.token}`;
  },

  getFeedbackByToken(token: string): ExternalFeedback | undefined {
    return state.externalFeedback.find((f) => f.token === token);
  },

  addAccolade(accolade: Omit<AccoladeEntry, 'id' | 'userId' | 'createdAt'>) {
    const userId = getUserId();
    const now = new Date();
    const newAccolade: AccoladeEntry = {
      ...accolade,
      id: generateId(),
      userId,
      createdAt: now,
    };
    setState('accolades', (accolades) => [newAccolade, ...accolades]);
  },

  updateAccolade(id: string, updates: Partial<AccoladeEntry>) {
    setState('accolades', (accolades) =>
      accolades.map((accolade) => (accolade.id === id ? { ...accolade, ...updates } : accolade))
    );
  },

  deleteAccolade(id: string) {
    setState('accolades', (accolades) => accolades.filter((a) => a.id !== id));
  },

  // -------------------------------------------------------------------------
  // DATA MANAGEMENT
  // -------------------------------------------------------------------------

  exportData() {
    return {
      salaryHistory: state.salaryHistory,
      checkIns: state.checkIns,
      accomplishments: state.accomplishments,
      employmentState: state.employmentState,
      reviewCycles: state.reviewCycles,
      selfReviews: state.selfReviews,
      externalFeedback: state.externalFeedback,
      accolades: state.accolades,
      exportedAt: new Date().toISOString(),
    };
  },

  importData(data: unknown) {
    const d = data as Record<string, unknown>;
    setState('salaryHistory', reviveDates(d.salaryHistory));
    setState('checkIns', reviveDates(d.checkIns));
    setState('accomplishments', reviveDates(d.accomplishments));
    setState('employmentState', reviveDates(d.employmentState));
    setState('reviewCycles', reviveDates(d.reviewCycles));
    setState('selfReviews', reviveDates(d.selfReviews));
    setState('externalFeedback', reviveDates(d.externalFeedback));
    setState('accolades', reviveDates(d.accolades));
    _isDataLoaded = true;
  },

  clearAllData() {
    // Clear each data key with backup (skip userId and sidebarCollapsed as they're not user data)
    clearWithBackupEngine(ENGINE_PATHS.salaryHistory, null);
    clearWithBackupEngine(ENGINE_PATHS.checkIns, []);
    clearWithBackupEngine(ENGINE_PATHS.accomplishments, []);
    clearWithBackupEngine(ENGINE_PATHS.employmentState, createDefaultEmploymentState());
    clearWithBackupEngine(ENGINE_PATHS.reviewCycles, []);
    clearWithBackupEngine(ENGINE_PATHS.selfReviews, []);
    clearWithBackupEngine(ENGINE_PATHS.externalFeedback, []);
    clearWithBackupEngine(ENGINE_PATHS.accolades, []);
    setState(createEmptyState());
  },

  // -------------------------------------------------------------------------
  // BACKUP & RECOVERY
  // -------------------------------------------------------------------------

  getAvailableBackups: (storageKey?: keyof typeof ENGINE_PATHS) => {
    if (storageKey) {
      return getAvailableBackupsEngine(ENGINE_PATHS[storageKey]);
    }
    return {
      salaryHistory: getAvailableBackupsEngine(ENGINE_PATHS.salaryHistory),
      checkIns: getAvailableBackupsEngine(ENGINE_PATHS.checkIns),
      accomplishments: getAvailableBackupsEngine(ENGINE_PATHS.accomplishments),
      employmentState: getAvailableBackupsEngine(ENGINE_PATHS.employmentState),
      reviewCycles: getAvailableBackupsEngine(ENGINE_PATHS.reviewCycles),
      selfReviews: getAvailableBackupsEngine(ENGINE_PATHS.selfReviews),
      externalFeedback: getAvailableBackupsEngine(ENGINE_PATHS.externalFeedback),
      accolades: getAvailableBackupsEngine(ENGINE_PATHS.accolades),
    };
  },

  restoreFromBackup: (storageKey: keyof typeof ENGINE_PATHS, backupKey?: string) => {
    const success = restoreFromBackupEngine(ENGINE_PATHS[storageKey], backupKey);
    if (success) {
      reloadFromStorage();
    }
    return success;
  },

  // -------------------------------------------------------------------------
  // LIFECYCLE
  // -------------------------------------------------------------------------

  /** Dispose all reactive effects and event listeners. Call on app unmount. */
  dispose() {
    stopPersistenceEffects();
  },
};

export default prosperStore;
