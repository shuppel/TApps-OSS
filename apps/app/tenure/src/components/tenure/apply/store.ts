/**
 * Apply Store - SolidJS reactive store for Agentic Job Application
 *
 * Manages scan targets, discovered jobs, evaluations, and batch operations.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createStore } from 'solid-js/store';
import { createEffect, createRoot } from 'solid-js';
import {
  ScanTarget,
  ScanSession,
  ScanHistory,
  DiscoveredJob,
  JobEvaluation,
  BatchJob,
  EvaluationBlock,
  generateId,
  createEmptyScanHistory,
  generateDedupeKey,
} from '../../../schemas/tenure';
import { getTacoSyncEngine, onEngineReady } from '@shared/sync';
import type { TacoSyncEngine } from '@shared/sync'
import { logger } from '@shared/auth'

const log = logger.create('Apply:Store');
import {
  saveWithBackupEngine as saveWithBackup,
  loadFromEngine as loadWithBackup,
} from '@shared/sync';

// ============================================================================
// STORAGE KEYS
// ============================================================================

const ENGINE_PATHS = {
  scanTargets: 'tenure.apply.scanTargets',
  scanHistory: 'tenure.apply.scanHistory',
  discoveredJobs: 'tenure.apply.discoveredJobs',
  evaluations: 'tenure.apply.evaluations',
  batches: 'tenure.apply.batches',
};

// ============================================================================
// STORE STATE INTERFACE
// ============================================================================

interface ApplyStoreState {
  // Scan state
  scanTargets: ScanTarget[];
  scanHistory: ScanHistory;
  discoveredJobs: DiscoveredJob[];
  activeScan: ScanSession | null;

  // Evaluation state
  evaluations: Map<string, JobEvaluation>;
  activeEvaluation: {
    jobId: string;
    progress: {
      currentBlock: EvaluationBlock;
      completedBlocks: EvaluationBlock[];
      percentComplete: number;
      message: string;
    };
  } | null;

  // Batch state
  batches: BatchJob[];
  activeBatch: BatchJob | null;

  // UI state
  isLoading: boolean;
  error: string | null;
  selectedJobId: string | null;
}

// ============================================================================
// EMPTY STATE (module level — data loaded lazily on mount)
// ============================================================================

function createEmptyState(): ApplyStoreState {
  return {
    scanTargets: [],
    scanHistory: createEmptyScanHistory(),
    discoveredJobs: [],
    activeScan: null,
    evaluations: new Map<string, JobEvaluation>(),
    activeEvaluation: null,
    batches: [],
    activeBatch: null,
    isLoading: true,
    error: null,
    selectedJobId: null,
  };
}

// ============================================================================
// DATA LOADING (engine-only, called after engine is ready)
// ============================================================================

function loadDataFromEngine(): Partial<ApplyStoreState> {
  const engine = getTacoSyncEngine();
  if (!engine) return {};

  const rawEvaluations = engine.read(ENGINE_PATHS.evaluations) as JobEvaluation[] | undefined;
  const evaluationsMap = rawEvaluations
    ? new Map<string, JobEvaluation>(rawEvaluations.map((e) => [e.jobId, e]))
    : new Map<string, JobEvaluation>();

  return {
    scanTargets: (engine.read(ENGINE_PATHS.scanTargets) as ScanTarget[] | undefined) ?? [],
    scanHistory:
      (engine.read(ENGINE_PATHS.scanHistory) as ScanHistory | undefined) ??
      createEmptyScanHistory(),
    discoveredJobs: (engine.read(ENGINE_PATHS.discoveredJobs) as DiscoveredJob[] | undefined) ?? [],
    evaluations: evaluationsMap,
    batches: (engine.read(ENGINE_PATHS.batches) as BatchJob[] | undefined) ?? [],
    isLoading: false,
  };
}

// ============================================================================
// CREATE STORE (starts empty, populated on mount)
// ============================================================================

const [state, setState] = createStore<ApplyStoreState>(createEmptyState());

// ============================================================================
// PERSISTENCE EFFECTS
// ============================================================================

let disposeEffects: (() => void) | undefined;
let storageListener: (() => void) | undefined;
let _isDataLoaded = false;

function startPersistenceEffects(): void {
  if (disposeEffects) return; // Already running

  disposeEffects = createRoot((dispose) => {
    // Auto-save scan targets
    createEffect(() => {
      if (!_isDataLoaded) return;
      saveWithBackup(ENGINE_PATHS.scanTargets, state.scanTargets);
    });

    // Auto-save scan history
    createEffect(() => {
      if (!_isDataLoaded) return;
      saveWithBackup(ENGINE_PATHS.scanHistory, state.scanHistory);
    });

    // Auto-save discovered jobs
    createEffect(() => {
      if (!_isDataLoaded) return;
      saveWithBackup(ENGINE_PATHS.discoveredJobs, state.discoveredJobs);
    });

    // Auto-save evaluations (convert Map to array)
    createEffect(() => {
      if (!_isDataLoaded) return;
      const evaluationsArray = Array.from(state.evaluations.values());
      saveWithBackup(ENGINE_PATHS.evaluations, evaluationsArray);
    });

    // Auto-save batches
    createEffect(() => {
      if (!_isDataLoaded) return;
      saveWithBackup(ENGINE_PATHS.batches, state.batches);
    });

    return dispose;
  });
}

function stopPersistenceEffects(): void {
  if (disposeEffects) {
    disposeEffects();
    disposeEffects = undefined;
  }

  if (storageListener) {
    storageListener();
    storageListener = undefined;
  }
}

// ============================================================================
// LIFECYCLE
// ============================================================================

/**
 * Reload store state from engine.
 * Called when sync pulls new data from another device.
 */
function reloadFromEngine(): void {
  const engineData = loadDataFromEngine();
  setState({
    scanTargets: engineData.scanTargets ?? state.scanTargets,
    scanHistory: engineData.scanHistory ?? state.scanHistory,
    discoveredJobs: engineData.discoveredJobs ?? state.discoveredJobs,
    evaluations: engineData.evaluations ?? state.evaluations,
    batches: engineData.batches ?? state.batches,
    isLoading: false,
  });
  _isDataLoaded = true;
}

/**
 * Initialize Apply store engine bridge.
 * Loads data from engine after init() completes, registers onChange listener.
 * Call from ApplyView on mount.
 */
export function initApplyStore(): () => void {
  const engine = getTacoSyncEngine();

  // If engine already initialized, load immediately
  if (engine?.isInitialized) {
    reloadFromEngine();

    const unsubscribe = engine.onChange('tenure.apply', (_path, _value) => {
      log.info('Apply sync data changed, reloading from engine');
      reloadFromEngine();
    });
    storageListener = () => unsubscribe();

    return () => {
      if (storageListener) {
        storageListener();
        storageListener = undefined;
      }
    };
  }

  // Otherwise wait for engine to be fully ready (IDB loaded)
  const unsub = onEngineReady((eng: TacoSyncEngine) => {
    reloadFromEngine();

    const unsubscribe = eng.onChange('tenure.apply', (_path, _value) => {
      log.info('Apply sync data changed, reloading from engine');
      reloadFromEngine();
    });
    storageListener = () => unsubscribe();
  });

  return () => {
    unsub();
    if (storageListener) {
      storageListener();
      storageListener = undefined;
    }
  };
}

/**
 * Starts Apply store persistence and sync effects.
 * Call from the root Apply component (ApplyView) on mount.
 * v1.2.3: Moved from module scope to component scope.
 */
export function startApplyStorePersistence(): () => void {
  const cleanupEngine = initApplyStore();
  startPersistenceEffects();
  return () => {
    cleanupEngine();
    stopPersistenceEffects();
  };
}

// ============================================================================
// STORE ACTIONS
// ============================================================================

export const applyStore = {
  // Expose state
  state,

  // -------------------------------------------------------------------------
  // SCAN TARGET ACTIONS
  // -------------------------------------------------------------------------

  addScanTarget: (target: Omit<ScanTarget, 'id' | 'createdAt'>) => {
    const newTarget: ScanTarget = {
      ...target,
      id: generateId(),
      createdAt: new Date(),
    };
    setState('scanTargets', (targets) => [...targets, newTarget]);
    log.info('Scan target added', { targetId: newTarget.id, company: newTarget.companyName });
    return newTarget;
  },

  updateScanTarget: (id: string, updates: Partial<ScanTarget>) => {
    setState('scanTargets', (targets) =>
      targets.map((t) => (t.id === id ? { ...t, ...updates } : t))
    );
    log.info('Scan target updated', { targetId: id });
  },

  removeScanTarget: (id: string) => {
    setState('scanTargets', (targets) => targets.filter((t) => t.id !== id));
    log.info('Scan target removed', { targetId: id });
  },

  getScanTarget: (id: string): ScanTarget | undefined => {
    return state.scanTargets.find((t) => t.id === id);
  },

  // -------------------------------------------------------------------------
  // SCAN SESSION ACTIONS
  // -------------------------------------------------------------------------

  startScan: (session: ScanSession) => {
    setState('activeScan', session);
    log.info('Scan started', { sessionId: session.id, targetId: session.targetId });
  },

  updateScanProgress: (updates: Partial<ScanSession>) => {
    setState('activeScan', (current) => {
      if (!current) return current;
      return { ...current, ...updates };
    });
  },

  completeScan: (session: ScanSession, jobs: DiscoveredJob[]) => {
    // Update scan session
    setState('activeScan', null);

    // Update target's last scanned time
    applyStore.updateScanTarget(session.targetId, {
      lastScannedAt: session.completedAt,
    });

    // Add discovered jobs
    applyStore.addDiscoveredJobs(jobs);

    // Update scan history
    applyStore.addToScanHistory(jobs);

    log.info('Scan completed', {
      sessionId: session.id,
      newJobs: session.newJobs,
      duplicatesSkipped: session.duplicatesSkipped,
    });
  },

  // -------------------------------------------------------------------------
  // DISCOVERED JOBS ACTIONS
  // -------------------------------------------------------------------------

  addDiscoveredJobs: (jobs: DiscoveredJob[]) => {
    setState('discoveredJobs', (existing) => {
      // Deduplicate by dedupeKey
      const existingKeys = new Set(existing.map((j) => j.dedupeKey));
      const newJobs = jobs.filter((j) => !existingKeys.has(j.dedupeKey));
      return [...existing, ...newJobs];
    });
    log.info('Discovered jobs added', { count: jobs.length });
  },

  getDiscoveredJob: (id: string): DiscoveredJob | undefined => {
    return state.discoveredJobs.find((j) => j.id === id);
  },

  updateDiscoveredJob: (id: string, updates: Partial<DiscoveredJob>) => {
    setState('discoveredJobs', (jobs) => jobs.map((j) => (j.id === id ? { ...j, ...updates } : j)));
  },

  markAsEvaluated: (jobId: string, evaluationId: string) => {
    setState('discoveredJobs', (jobs) =>
      jobs.map((j) => (j.id === jobId ? { ...j, evaluated: true, evaluationId } : j))
    );
    log.info('Job marked as evaluated', { jobId, evaluationId });
  },

  addToPipeline: (jobId: string, applicationId: string) => {
    setState('discoveredJobs', (jobs) =>
      jobs.map((j) =>
        j.id === jobId ? { ...j, addedToPipeline: true, pipelineApplicationId: applicationId } : j
      )
    );
    log.info('Job added to pipeline', { jobId, applicationId });
  },

  dismissJob: (jobId: string) => {
    setState('discoveredJobs', (jobs) =>
      jobs.map((j) => (j.id === jobId ? { ...j, isDismissed: true } : j))
    );
    log.info('Job dismissed', { jobId });
  },

  bookmarkJob: (jobId: string, bookmarked: boolean) => {
    setState('discoveredJobs', (jobs) =>
      jobs.map((j) => (j.id === jobId ? { ...j, isBookmarked: bookmarked } : j))
    );
  },

  // -------------------------------------------------------------------------
  // EVALUATION ACTIONS
  // -------------------------------------------------------------------------

  setEvaluation: (evaluation: JobEvaluation) => {
    setState('evaluations', (map) => {
      const newMap = new Map(map);
      newMap.set(evaluation.jobId, evaluation);
      return newMap;
    });

    // Mark job as evaluated
    const discoveredJob = applyStore.getDiscoveredJob(evaluation.jobId);
    if (discoveredJob) {
      applyStore.markAsEvaluated(evaluation.jobId, evaluation.id);
    }

    log.info('Evaluation saved', {
      evaluationId: evaluation.id,
      jobId: evaluation.jobId,
      fitScore: evaluation.fitScore,
    });
  },

  getEvaluation: (jobId: string): JobEvaluation | undefined => {
    return state.evaluations.get(jobId);
  },

  deleteEvaluation: (jobId: string) => {
    setState('evaluations', (map) => {
      const newMap = new Map(map);
      newMap.delete(jobId);
      return newMap;
    });
    log.info('Evaluation deleted', { jobId });
  },

  setActiveEvaluation: (
    jobId: string,
    progress: {
      currentBlock: EvaluationBlock;
      completedBlocks: EvaluationBlock[];
      percentComplete: number;
      message: string;
    }
  ) => {
    setState('activeEvaluation', { jobId, progress });
  },

  clearActiveEvaluation: () => {
    setState('activeEvaluation', null);
  },

  updateEvaluationUserNotes: (jobId: string, notes: string) => {
    setState('evaluations', (map) => {
      const evaluation = map.get(jobId);
      if (!evaluation) return map;

      const newMap = new Map(map);
      newMap.set(jobId, {
        ...evaluation,
        userNotes: notes,
        updatedAt: new Date(),
      });
      return newMap;
    });
  },

  // -------------------------------------------------------------------------
  // BATCH ACTIONS
  // -------------------------------------------------------------------------

  setBatches: (batches: BatchJob[]) => {
    setState('batches', batches);
  },

  addBatch: (batch: BatchJob) => {
    setState('batches', (batches) => {
      // Avoid duplicate if already present (e.g. after backend sync)
      if (batches.some((b) => b.id === batch.id)) return batches;
      return [...batches, batch];
    });
    log.info('Batch added', { batchId: batch.id, type: batch.type });
  },

  updateBatch: (batchId: string, updates: Partial<BatchJob>) => {
    setState('batches', (batches) =>
      batches.map((b) => (b.id === batchId ? { ...b, ...updates } : b))
    );
  },

  getBatch: (batchId: string): BatchJob | undefined => {
    return state.batches.find((b) => b.id === batchId);
  },

  setActiveBatch: (batch: BatchJob | null) => {
    setState('activeBatch', batch);
  },

  deleteBatch: (batchId: string) => {
    setState('batches', (batches) => batches.filter((b) => b.id !== batchId));
    log.info('Batch deleted', { batchId });
  },

  // -------------------------------------------------------------------------
  // SCAN HISTORY MANAGEMENT
  // -------------------------------------------------------------------------

  addToScanHistory: (jobs: DiscoveredJob[]) => {
    setState('scanHistory', (history) => {
      const newKeys = new Set(history.scannedJobKeys);
      jobs.forEach((job) => newKeys.add(job.dedupeKey));

      return {
        scannedJobKeys: newKeys,
        lastUpdated: new Date(),
      };
    });
  },

  clearScanHistory: () => {
    setState('scanHistory', createEmptyScanHistory());
    log.info('Scan history cleared');
  },

  isJobInHistory: (job: Partial<DiscoveredJob>): boolean => {
    const dedupeKey = generateDedupeKey(job);
    return state.scanHistory.scannedJobKeys.has(dedupeKey);
  },

  // -------------------------------------------------------------------------
  // UI STATE
  // -------------------------------------------------------------------------

  setLoading: (loading: boolean) => {
    setState('isLoading', loading);
  },

  setError: (error: string | null) => {
    setState('error', error);
  },

  selectJob: (jobId: string | null) => {
    setState('selectedJobId', jobId);
  },

  // -------------------------------------------------------------------------
  // FILTERS & QUERIES
  // -------------------------------------------------------------------------

  getUnevaluatedJobs: (): DiscoveredJob[] => {
    return state.discoveredJobs.filter((j) => !j.evaluated && !j.isDismissed);
  },

  getBookmarkedJobs: (): DiscoveredJob[] => {
    return state.discoveredJobs.filter((j) => j.isBookmarked);
  },

  getJobsBySource: (source: DiscoveredJob['source']): DiscoveredJob[] => {
    return state.discoveredJobs.filter((j) => j.source === source);
  },

  getActiveBatches: (): BatchJob[] => {
    return state.batches.filter((b) => b.status === 'queued' || b.status === 'processing');
  },

  getCompletedBatches: (): BatchJob[] => {
    return state.batches.filter((b) => b.status === 'completed');
  },

  // -------------------------------------------------------------------------
  // EXPORT/IMPORT
  // -------------------------------------------------------------------------

  exportData: () => {
    return {
      scanTargets: state.scanTargets,
      scanHistory: {
        ...state.scanHistory,
        scannedJobKeys: Array.from(state.scanHistory.scannedJobKeys),
      },
      discoveredJobs: state.discoveredJobs,
      evaluations: Array.from(state.evaluations.values()),
      batches: state.batches,
      exportedAt: new Date().toISOString(),
    };
  },

  importData: (data: {
    scanTargets?: ScanTarget[];
    scanHistory?: { scannedJobKeys: string[]; lastUpdated: Date };
    discoveredJobs?: DiscoveredJob[];
    evaluations?: JobEvaluation[];
    batches?: BatchJob[];
  }) => {
    if (data.scanTargets) {
      setState('scanTargets', data.scanTargets);
    }

    if (data.scanHistory) {
      setState('scanHistory', {
        scannedJobKeys: new Set(data.scanHistory.scannedJobKeys),
        lastUpdated: new Date(data.scanHistory.lastUpdated),
      });
    }

    if (data.discoveredJobs) {
      setState('discoveredJobs', data.discoveredJobs);
    }

    if (data.evaluations) {
      const evaluationsMap = new Map(data.evaluations.map((e) => [e.jobId, e]));
      setState('evaluations', evaluationsMap);
    }

    if (data.batches) {
      setState('batches', data.batches);
    }

    log.info('Apply data imported');
  },

  clearAllData: () => {
    setState({
      scanTargets: [],
      scanHistory: createEmptyScanHistory(),
      discoveredJobs: [],
      activeScan: null,
      evaluations: new Map(),
      activeEvaluation: null,
      batches: [],
      activeBatch: null,
      isLoading: false,
      error: null,
      selectedJobId: null,
    });
    log.info('Apply store cleared');
  },

  // -------------------------------------------------------------------------
  // LIFECYCLE
  // -------------------------------------------------------------------------

  /** Dispose all reactive effects and event listeners. Call on app unmount. */
  dispose() {
    stopPersistenceEffects();
  },
};
