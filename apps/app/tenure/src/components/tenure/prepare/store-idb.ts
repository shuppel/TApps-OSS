/**
 * Prepare Store v2 - IndexedDB + SnapshotHistoryEngine Integration
 *
 * Migrates prepare data from localStorage to IndexedDB with:
 * - Resume Repository auto-snapshots on mutations
 * - Backward-compatible sync integration
 * - Seamless migration from localStorage
 *
 * @module components/tenure/prepare/store-idb
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createStore, unwrap } from 'solid-js/store';
import { createEffect, batch, createRoot } from 'solid-js';
import type {
  WorkExperience,
  Education,
  MasterResume,
  ResumeVariant,
  VariantExperience,
  WizardState,
  QuantifiableMetric,
  MutationHistoryEntry,
  Certification,
  JobTarget,
  ComparisonSession,
  WizardSession,
  StoredFileVariant,
} from '../../../schemas/tenure';
import {
  createEmptyMasterResume,
  createEmptyWizardState,
  createEmptyJobTarget,
  generateId,
  migrateCertifications,
  createEmptyWizardSession,
  isWizardSessionExpired,
} from '../../../schemas/tenure';
import { notifyDataChanged, getTacoSyncEngine } from '@shared/sync'
import { logger } from '@shared/auth'
import {
  createStore as createIdbStore,
  IdbStore,
  IdbStoreName,
  initIdb,
} from '@shared/sync';
import {
  createVersion,
  ResumeBundle,
  maybeAutoSnapshot,
  isRepositoryAvailable,
} from './repository/resume-repository';
import type { MutationResponse } from './services/mutation.service';

// ============================================================================
// STORAGE KEYS (IDB)
// ============================================================================

const IDB_KEYS = {
  masterResume: 'masterResume',
  variants: 'variants',
  wizard: 'wizard',
  currentVariant: 'currentVariant',
  mutationHistory: 'mutationHistory',
  migrationStatus: 'migrationStatus',
  jobTargets: 'jobTargets',
  comparisonSessions: 'comparisonSessions',
  wizardSession: 'wizardSession',
  storedFiles: 'storedFiles',
};

// ============================================================================
// IDB STORE INSTANCE (Lazy initialization)
// ============================================================================

let prepareIdbStore: IdbStore<unknown> | null = null;
let fileBlobIdbStore: IdbStore<ArrayBuffer> | null = null;

function getPrepareIdbStore(): IdbStore<unknown> {
  if (!prepareIdbStore) {
    prepareIdbStore = createIdbStore(IdbStoreName.TenurePrepareData);
  }
  return prepareIdbStore;
}

function getFileBlobIdbStore(): IdbStore<ArrayBuffer> {
  if (!fileBlobIdbStore) {
    fileBlobIdbStore = createIdbStore(IdbStoreName.TenureFileBlobs);
  }
  return fileBlobIdbStore;
}

// ============================================================================
// MIGRATION STATUS
// ============================================================================

interface MigrationStatus {
  completed: boolean;
  migratedAt?: number;
  fromVersion?: number;
}

// ============================================================================
// STORE STATE INTERFACE
// ============================================================================

interface PrepareStoreState {
  masterResume: MasterResume | null;
  variants: ResumeVariant[];
  wizardState: WizardState;
  currentVariantId: string | null;
  jobTargets: JobTarget[];
  comparisonSessions: ComparisonSession[];
  wizardSession: WizardSession | null;
  storedFiles: StoredFileVariant[];

  // UI state
  isLoading: boolean;
  isUploading: boolean;
  isParsing: boolean;
  error: string | null;
  uploadProgress: number;
  parseProgress: number;
  isStoringFile: boolean;

  // IDB migration status
  isMigrated: boolean;
  migrationError: string | null;
}

// ============================================================================
// STORE ACTIONS INTERFACE (explicit so TS doesn't truncate the inferred type)
// ============================================================================

export interface PrepareStore {
  state: PrepareStoreState;
  init: () => Promise<void>;
  isInitialized: () => boolean;
  isMigrated: () => boolean;
  migrationError: () => string | null;
  createMasterResume: (userId: string) => MasterResume;
  updateMasterResume: (updates: Partial<MasterResume>) => void;
  setRawText: (text: string) => void;
  setParsedSections: (sections: MasterResume['parsedSections']) => void;
  addMetricToLibrary: (metric: QuantifiableMetric) => void;
  removeMetricFromLibrary: (metricId: string) => void;
  addExperience: (experience: Omit<WorkExperience, 'id'>) => void;
  updateExperience: (id: string, updates: Partial<WorkExperience>) => void;
  removeExperience: (id: string) => void;
  addEducation: (education: Omit<Education, 'id'>) => void;
  updateEducation: (id: string, updates: Partial<Education>) => void;
  removeEducation: (id: string) => void;
  reorderEducation: (ids: string[]) => void;
  addCertification: (cert: Omit<Certification, 'id'>) => void;
  updateCertification: (id: string, updates: Partial<Omit<Certification, 'id'>>) => void;
  removeCertification: (id: string) => void;
  reorderExperiences: (ids: string[]) => void;
  addSkill: (skill: string) => void;
  removeSkill: (skill: string) => void;
  updateSkills: (skills: string[]) => void;
  setSummary: (summary: string) => void;
  addKeyword: (category: 'technical' | 'soft' | 'industry' | 'tools', keyword: string) => void;
  removeKeyword: (category: 'technical' | 'soft' | 'industry' | 'tools', keyword: string) => void;
  createVariant: (name: string, targetRole?: string) => ResumeVariant;
  updateVariant: (id: string, updates: Partial<ResumeVariant>) => void;
  deleteVariant: (id: string) => void;
  setCurrentVariant: (id: string | null) => void;
  getCurrentVariant: () => ResumeVariant | null;
  setWizardStep: (step: WizardState['currentStep']) => void;
  completeWizardStep: (step: WizardState['currentStep']) => void;
  setHasUploadedResume: (value: boolean) => void;
  setHasManualEntry: (value: boolean) => void;
  resetWizard: () => void;
  setLoading: (loading: boolean) => void;
  setUploading: (uploading: boolean) => void;
  setParsing: (parsing: boolean) => void;
  setError: (error: string | null) => void;
  setUploadProgress: (progress: number) => void;
  setParseProgress: (progress: number) => void;
  hasMasterResume: () => boolean;
  getVariantsByRole: (role: string) => ResumeVariant[];
  getRecentVariants: (limit?: number) => ResumeVariant[];
  createManualSnapshot: (name: string) => void;
  createJobTarget: (name: string, source?: 'pipeline' | 'manual') => JobTarget;
  updateJobTarget: (id: string, updates: Partial<JobTarget>) => void;
  deleteJobTarget: (id: string) => void;
  addVariantToJobTarget: (jobTargetId: string, variantId: string) => void;
  setComparisonSessionWinner: (sessionId: string, variantId: string) => void;
  createComparisonSession: (
    session: Omit<ComparisonSession, 'id' | 'createdAt'>
  ) => ComparisonSession;
  getJobTargetById: (id: string) => JobTarget | undefined;
  getComparisonSessionById: (id: string) => ComparisonSession | undefined;
  getVariantsForJobTarget: (jobTargetId: string) => ResumeVariant[];
  resetAll: () => Promise<void>;
  exportData: () => ResumeBundle & {
    isMigrated: boolean;
    jobTargets: JobTarget[];
    comparisonSessions: ComparisonSession[];
  };
  importData: (
    data: ResumeBundle & {
      isMigrated?: boolean;
      version?: number;
      jobTargets?: JobTarget[];
      comparisonSessions?: ComparisonSession[];
    }
  ) => Promise<void>;
  /** Force an immediate save to IndexedDB (bypasses migration checks) */
  forceSave: () => Promise<void>;
  getWizardSession: () => WizardSession | null;
  saveWizardSession: (session: Partial<WizardSession>) => void;
  clearWizardSession: () => void;
  hasActiveWizardSession: () => boolean;

  // Stored file variants (user-uploaded PDF/DOCX/MD files)
  addStoredFile: (
    file: globalThis.File,
    metadata?: {
      name?: string;
      description?: string;
      targetRole?: string;
      targetCompany?: string;
      tags?: string[];
    }
  ) => Promise<StoredFileVariant>;
  deleteStoredFile: (id: string) => Promise<void>;
  updateStoredFile: (
    id: string,
    updates: Partial<Omit<StoredFileVariant, 'id' | 'blobStorageKey'>>
  ) => void;
  getStoredFileBlob: (id: string) => Promise<Blob | null>;
  getStoredFilesByTag: (tag: string) => StoredFileVariant[];
  getStoredFilesByRole: (role: string) => StoredFileVariant[];
  setStoringFile: (storing: boolean) => void;
}

// ============================================================================
// INITIALIZATION
// ============================================================================

let initPromise: Promise<void> | null = null;

/**
 * Initialize the prepare store from IndexedDB, migrating from localStorage if needed.
 */
async function initPrepareStore(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = doInit();
  return initPromise;
}

async function doInit(): Promise<void> {
  const log = logger.create('PrepareStoreInit');
  log.info('Initializing prepare store v2 (IndexedDB)');

  try {
    // Initialize IndexedDB
    await initIdb();

    // Check migration status
    const migrationStatus = (await getPrepareIdbStore().get(IDB_KEYS.migrationStatus)) as
      | MigrationStatus
      | undefined;

    if (!migrationStatus?.completed) {
      log.info('Migration from localStorage needed');
      await migrateFromLocalStorage();
    } else {
      log.info('Migration already completed', { migratedAt: migrationStatus.migratedAt });
    }

    // Load initial state from IDB
    let [
      masterResume,
      variants,
      wizard,
      currentVariant,
      jobTargets,
      comparisonSessions,
      wizardSession,
      storedFiles,
    ] = await Promise.all([
      getPrepareIdbStore().get(IDB_KEYS.masterResume) as Promise<MasterResume | null | undefined>,
      getPrepareIdbStore().get(IDB_KEYS.variants) as Promise<ResumeVariant[] | undefined>,
      getPrepareIdbStore().get(IDB_KEYS.wizard) as Promise<WizardState | undefined>,
      getPrepareIdbStore().get(IDB_KEYS.currentVariant) as Promise<string | null | undefined>,
      getPrepareIdbStore().get(IDB_KEYS.jobTargets) as Promise<JobTarget[] | undefined>,
      getPrepareIdbStore().get(IDB_KEYS.comparisonSessions) as Promise<
        ComparisonSession[] | undefined
      >,
      getPrepareIdbStore().get(IDB_KEYS.wizardSession) as Promise<WizardSession | null | undefined>,
      getPrepareIdbStore().get(IDB_KEYS.storedFiles) as Promise<StoredFileVariant[] | undefined>,
    ]);

    // Check engine for newer data; seed IDB if engine has data and IDB is empty/missing
    const engine = getTacoSyncEngine();
    if (engine) {
      if (!masterResume) {
        const engineMaster = engine.read('tenure.prepare.masterResume') as
          | MasterResume
          | null
          | undefined;
        if (engineMaster) {
          masterResume = engineMaster;
          await getPrepareIdbStore().set(IDB_KEYS.masterResume, masterResume);
          log.info('Seeded masterResume from engine');
        }
      }
      if (!variants || variants.length === 0) {
        const engineVariants = engine.read('tenure.prepare.variants') as
          | ResumeVariant[]
          | undefined;
        if (engineVariants && engineVariants.length > 0) {
          variants = engineVariants;
          await getPrepareIdbStore().set(IDB_KEYS.variants, variants);
          log.info('Seeded variants from engine');
        }
      }
      if (!wizard) {
        const engineWizard = engine.read('tenure.prepare.wizard') as WizardState | undefined;
        if (engineWizard) {
          wizard = engineWizard;
          await getPrepareIdbStore().set(IDB_KEYS.wizard, wizard);
          log.info('Seeded wizard from engine');
        }
      }
      if (!currentVariant) {
        const engineCurrentVariant = engine.read('tenure.prepare.currentVariant') as
          | string
          | null
          | undefined;
        if (engineCurrentVariant) {
          currentVariant = engineCurrentVariant;
          await getPrepareIdbStore().set(IDB_KEYS.currentVariant, currentVariant);
          log.info('Seeded currentVariant from engine');
        }
      }
      if (!jobTargets || jobTargets.length === 0) {
        const engineJobTargets = engine.read('tenure.prepare.jobTargets') as
          | JobTarget[]
          | undefined;
        if (engineJobTargets && engineJobTargets.length > 0) {
          jobTargets = engineJobTargets;
          await getPrepareIdbStore().set(IDB_KEYS.jobTargets, jobTargets);
          log.info('Seeded jobTargets from engine');
        }
      }
      if (!comparisonSessions || comparisonSessions.length === 0) {
        const engineComparisonSessions = engine.read('tenure.prepare.comparisonSessions') as
          | ComparisonSession[]
          | undefined;
        if (engineComparisonSessions && engineComparisonSessions.length > 0) {
          comparisonSessions = engineComparisonSessions;
          await getPrepareIdbStore().set(IDB_KEYS.comparisonSessions, comparisonSessions);
          log.info('Seeded comparisonSessions from engine');
        }
      }
      if (!wizardSession) {
        const engineWizardSession = engine.read('tenure.prepare.wizardSession') as
          | WizardSession
          | null
          | undefined;
        if (engineWizardSession) {
          wizardSession = engineWizardSession;
          await getPrepareIdbStore().set(IDB_KEYS.wizardSession, wizardSession);
          log.info('Seeded wizardSession from engine');
        }
      }
      if (!storedFiles || storedFiles.length === 0) {
        const engineStoredFiles = engine.read('tenure.prepare.storedFiles') as
          | StoredFileVariant[]
          | undefined;
        if (engineStoredFiles && engineStoredFiles.length > 0) {
          storedFiles = engineStoredFiles;
          await getPrepareIdbStore().set(IDB_KEYS.storedFiles, storedFiles);
          log.info('Seeded storedFiles from engine');
        }
      }
    }

    // v1.2.x: Migrate legacy string[] certifications to structured Certification[]
    if (masterResume && masterResume.parsedSections?.certifications) {
      const migrated = migrateCertifications(masterResume.parsedSections.certifications);
      if (migrated !== masterResume.parsedSections.certifications) {
        masterResume = {
          ...masterResume,
          parsedSections: {
            ...masterResume.parsedSections,
            certifications: migrated,
          },
        };
        await getPrepareIdbStore().set(IDB_KEYS.masterResume, masterResume);
        log.info('Migrated certifications from string[] to structured format', {
          count: migrated.length,
        });
      }
    }

    batch(() => {
      setState('masterResume', masterResume ?? null);
      setState('variants', variants ?? []);
      setState('wizardState', wizard ?? createEmptyWizardState());
      setState('currentVariantId', currentVariant ?? null);
      setState('jobTargets', jobTargets ?? []);
      setState('comparisonSessions', comparisonSessions ?? []);
      setState('wizardSession', wizardSession ?? null);
      setState('storedFiles', storedFiles ?? []);
      setState('isMigrated', true);
      setState('isLoading', false);
    });

    // Bridge sync engine pulls into reactive store
    getTacoSyncEngine()?.onChange('tenure.prepare', (path, value) => {
      const map: Record<string, keyof PrepareStoreState> = {
        'tenure.prepare.masterResume': 'masterResume',
        'tenure.prepare.variants': 'variants',
        'tenure.prepare.wizard': 'wizardState',
        'tenure.prepare.currentVariant': 'currentVariantId',
        'tenure.prepare.jobTargets': 'jobTargets',
        'tenure.prepare.comparisonSessions': 'comparisonSessions',
        'tenure.prepare.wizardSession': 'wizardSession',
        'tenure.prepare.storedFiles': 'storedFiles',
      };
      const key = map[path];
      // Value type varies by path; this mapping function normalizes engine storage to local store
      if (key) setState(key, value as unknown);
    });

    log.info('Prepare store initialized successfully');
  } catch (error) {
    log.error('Failed to initialize prepare store', error);
    setState('migrationError', error instanceof Error ? error.message : 'Unknown error');
    setState('isLoading', false);

    // Fallback: load from localStorage
    await fallbackToLocalStorage();
  }
}

// ============================================================================
// MIGRATION
// ============================================================================

async function migrateFromLocalStorage(): Promise<void> {
  const log = logger.create('PrepareMigration');
  log.info('Starting migration from localStorage to IndexedDB');

  // Early return: unified engine already has prepare data
  const engine = getTacoSyncEngine();
  const engineMaster = engine?.read('tenure.prepare.masterResume');
  if (engineMaster) {
    log.info('Engine already has prepare data, skipping localStorage migration');
    const status: MigrationStatus = {
      completed: true,
      migratedAt: Date.now(),
      fromVersion: 1,
    };
    await getPrepareIdbStore().set(IDB_KEYS.migrationStatus, status);
    return;
  }

  // Early return: IDB migration already completed (redundant safety)
  const migrationStatus = (await getPrepareIdbStore().get(IDB_KEYS.migrationStatus)) as
    | MigrationStatus
    | undefined;
  if (migrationStatus?.completed) {
    log.info('Migration already completed in IDB, skipping');
    return;
  }

  const STORAGE_KEYS = {
    masterResume: 'tenure_prepare_master_resume',
    variants: 'tenure_prepare_variants',
    wizard: 'tenure_prepare_wizard',
    currentVariant: 'tenure_prepare_current_variant',
    mutationHistory: 'tenure_prepare_mutation_history',
  };

  // Load from localStorage
  const loadFromLS = <T>(key: string, defaultValue: T): T => {
    try {
      const data = localStorage.getItem(key);
      if (!data) return defaultValue;
      return JSON.parse(data, (k, v) => {
        // Revive dates — guard against Invalid Date from corrupted strings
        if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(v)) {
          const d = new Date(v);
          return Number.isNaN(d.getTime()) ? v : d;
        }
        return v;
      }) as T;
    } catch {
      return defaultValue;
    }
  };

  const [masterResume, variants, wizard, currentVariant, mutationHistory] = await Promise.all([
    Promise.resolve(loadFromLS<MasterResume | null>(STORAGE_KEYS.masterResume, null)),
    Promise.resolve(loadFromLS<ResumeVariant[]>(STORAGE_KEYS.variants, [])),
    Promise.resolve(loadFromLS<WizardState>(STORAGE_KEYS.wizard, createEmptyWizardState())),
    Promise.resolve(loadFromLS<string | null>(STORAGE_KEYS.currentVariant, null)),
    Promise.resolve(loadFromLS<MutationHistoryEntry[]>(STORAGE_KEYS.mutationHistory, [])),
  ]);

  // Save to IndexedDB — unwrap for defense-in-depth (localStorage data is
  // already plain JSON, but callers may pass reactive store values).
  await Promise.all([
    masterResume
      ? getPrepareIdbStore().set(IDB_KEYS.masterResume, unwrap(masterResume))
      : Promise.resolve(),
    getPrepareIdbStore().set(IDB_KEYS.variants, unwrap(variants)),
    getPrepareIdbStore().set(IDB_KEYS.wizard, unwrap(wizard)),
    getPrepareIdbStore().set(IDB_KEYS.currentVariant, currentVariant),
    mutationHistory.length > 0
      ? getPrepareIdbStore().set(IDB_KEYS.mutationHistory, unwrap(mutationHistory))
      : Promise.resolve(),
  ]);

  // Mark migration complete
  const status: MigrationStatus = {
    completed: true,
    migratedAt: Date.now(),
    fromVersion: 1,
  };
  await getPrepareIdbStore().set(IDB_KEYS.migrationStatus, status);

  // Set state after migration
  batch(() => {
    setState('masterResume', masterResume ?? null);
    setState('variants', variants ?? []);
    setState('wizardState', wizard ?? createEmptyWizardState());
    setState('currentVariantId', currentVariant ?? null);
  });

  log.info('Migration completed successfully', {
    hasMasterResume: !!masterResume,
    variantCount: variants.length,
  });
}

async function fallbackToLocalStorage(): Promise<void> {
  logger.storage.warn('Falling back to localStorage for prepare store');

  // Check engine first
  const engine = getTacoSyncEngine();
  if (engine) {
    const engineMaster = engine.read('tenure.prepare.masterResume') as
      | MasterResume
      | null
      | undefined;
    const engineVariants = engine.read('tenure.prepare.variants') as ResumeVariant[] | undefined;
    const engineWizard = engine.read('tenure.prepare.wizard') as WizardState | undefined;
    const engineCurrentVariant = engine.read('tenure.prepare.currentVariant') as
      | string
      | null
      | undefined;

    if (engineMaster || (engineVariants && engineVariants.length > 0)) {
      logger.storage.info('Seeding from engine during IDB fallback');
      batch(() => {
        setState('masterResume', engineMaster ?? null);
        setState('variants', engineVariants ?? []);
        setState('wizardState', engineWizard ?? createEmptyWizardState());
        setState('currentVariantId', engineCurrentVariant ?? null);
        setState('isMigrated', true);
        setState('isLoading', false);
      });
      return;
    }
  }

  const STORAGE_KEYS = {
    masterResume: 'tenure_prepare_master_resume',
    variants: 'tenure_prepare_variants',
    wizard: 'tenure_prepare_wizard',
    currentVariant: 'tenure_prepare_current_variant',
  };

  const loadFromLS = <T>(key: string, defaultValue: T): T => {
    try {
      const data = localStorage.getItem(key);
      if (!data) return defaultValue;
      return JSON.parse(data, (k, v) => {
        // Revive dates — guard against Invalid Date from corrupted strings
        if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(v)) {
          const d = new Date(v);
          return Number.isNaN(d.getTime()) ? v : d;
        }
        return v;
      }) as T;
    } catch {
      return defaultValue;
    }
  };

  const loadedMaster = loadFromLS<MasterResume | null>(STORAGE_KEYS.masterResume, null);
  const loadedVariants = loadFromLS<ResumeVariant[]>(STORAGE_KEYS.variants, []);
  const loadedWizard = loadFromLS<WizardState>(STORAGE_KEYS.wizard, createEmptyWizardState());
  const loadedVariantId = loadFromLS<string | null>(STORAGE_KEYS.currentVariant, null);

  batch(() => {
    setState('masterResume', loadedMaster);
    setState('variants', loadedVariants);
    setState('wizardState', loadedWizard);
    setState('currentVariantId', loadedVariantId);
    setState('isMigrated', false);
    setState('isLoading', false);
  });

  logger.storage.info('Fallback load complete', {
    hasMaster: !!loadedMaster,
    variantCount: loadedVariants.length,
  });
}

// ============================================================================
// CREATE STORE
// ============================================================================

const [state, setState] = createStore<PrepareStoreState>({
  masterResume: null,
  variants: [],
  wizardState: createEmptyWizardState(),
  currentVariantId: null,
  jobTargets: [],
  comparisonSessions: [],
  wizardSession: null,
  storedFiles: [],
  isLoading: true,
  isUploading: false,
  isParsing: false,
  isStoringFile: false,
  error: null,
  uploadProgress: 0,
  parseProgress: 0,
  isMigrated: false,
  migrationError: null,
});

// ============================================================================
// PERSISTENCE EFFECTS (IDB)
// ============================================================================

let lastSnapshotTime = 0;
const SNAPSHOT_DEBOUNCE_MS = 5000; // Min 5s between snapshots

// Auto-save to IndexedDB
let pendingSave: ReturnType<typeof setTimeout> | null = null;

function scheduleIdbSave() {
  if (pendingSave) clearTimeout(pendingSave);

  pendingSave = setTimeout(async () => {
    if (!state.isMigrated) {
      pendingSave = null;
      if (!state.migrationError) setTimeout(scheduleIdbSave, 300);
      return;
    }
    try {
      await flushIdbSave();
    } catch (error) {
      logger.storage.error('Failed to save to IndexedDB', error);
    }
    pendingSave = null;
  }, 100);
}

/**
 * Force an immediate save to IndexedDB, bypassing the debounce and
 * migration gate. Call this after critical operations (e.g., resume parse)
 * to ensure data is persisted even if the init race hasn't resolved yet.
 */
async function flushIdbSave(): Promise<void> {
  const log = logger.create('PrepareStore:Flush');

  if (
    !state.masterResume &&
    state.variants.length === 0 &&
    state.jobTargets.length === 0 &&
    !state.wizardSession &&
    state.storedFiles.length === 0
  ) {
    log.debug('Nothing to flush');
    return;
  }

  try {
    await Promise.all([
      state.masterResume
        ? getPrepareIdbStore().set(IDB_KEYS.masterResume, unwrap(state.masterResume))
        : Promise.resolve(),
      getPrepareIdbStore().set(IDB_KEYS.variants, unwrap(state.variants)),
      getPrepareIdbStore().set(IDB_KEYS.wizard, unwrap(state.wizardState)),
      getPrepareIdbStore().set(IDB_KEYS.currentVariant, state.currentVariantId),
      getPrepareIdbStore().set(IDB_KEYS.jobTargets, unwrap(state.jobTargets)),
      getPrepareIdbStore().set(IDB_KEYS.comparisonSessions, unwrap(state.comparisonSessions)),
      getPrepareIdbStore().set(IDB_KEYS.storedFiles, unwrap(state.storedFiles)),
      state.wizardSession
        ? getPrepareIdbStore().set(IDB_KEYS.wizardSession, unwrap(state.wizardSession))
        : Promise.resolve(),
    ]);

    // Also write to unified sync engine
    const engine = getTacoSyncEngine();
    if (engine) {
      if (state.masterResume) {
        engine.write('tenure.prepare.masterResume', unwrap(state.masterResume));
      }
      engine.write('tenure.prepare.variants', unwrap(state.variants));
      engine.write('tenure.prepare.wizard', unwrap(state.wizardState));
      engine.write('tenure.prepare.currentVariant', state.currentVariantId);
      engine.write('tenure.prepare.jobTargets', unwrap(state.jobTargets));
      engine.write('tenure.prepare.comparisonSessions', unwrap(state.comparisonSessions));
      engine.write('tenure.prepare.storedFiles', unwrap(state.storedFiles));
      engine.write(
        'tenure.prepare.wizardSession',
        state.wizardSession ? unwrap(state.wizardSession) : null
      );
    }

    log.info('Flushed to IndexedDB', {
      hasMaster: !!state.masterResume,
      variantCount: state.variants.length,
      wizardStep: state.wizardState.currentStep,
      jobTargetCount: state.jobTargets.length,
      comparisonSessionCount: state.comparisonSessions.length,
      hasWizardSession: !!state.wizardSession,
      storedFileCount: state.storedFiles.length,
    });
  } catch (error) {
    log.error('Flush failed', error);
    throw error;
  }
}

/**
 * Starts the main Prepare store persistence effects.
 * Call from the root Prepare component (PrepareApp) on mount.
 * v1.2.3: Moved from module scope to component scope.
 */
export function startPrepareStorePersistence(): () => void {
  const dispose = createRoot((disposeRoot) => {
    createEffect(() => {
      // Track all state dependencies for persistence
      // Need to access nested properties to ensure Solid tracks them
      const _masterResume = state.masterResume;
      const _variants = state.variants;
      const _wizardState = state.wizardState;
      const _currentVariantId = state.currentVariantId;
      const _jobTargetCount = state.jobTargets.length;
      const _comparisonSessionCount = state.comparisonSessions.length;
      const _storedFileCount = state.storedFiles.length;

      scheduleIdbSave();
      // IMMEDIATE sync to prevent race condition with auto-sync poll
      // (debounced push may be overwritten by pull before it fires)
      notifyDataChanged('tenure.prepare', true);
    });

    return disposeRoot;
  });

  return dispose;
}

/**
 * Starts the auto-snapshot effect.
 * Call from the root Prepare component on mount.
 */
export function startPrepareAutoSnapshot(): () => void {
  const dispose = createRoot((disposeRoot) => {
    createEffect(() => {
      const mr = state.masterResume;
      const _variantCount = state.variants.length;

      if (!mr || !state.isMigrated) return;

      const now = Date.now();
      if (now - lastSnapshotTime < SNAPSHOT_DEBOUNCE_MS) return;

      const variants = state.variants;
      const currentVariantId = state.currentVariantId;

      isRepositoryAvailable().then((available) => {
        if (!available) return;

        const bundle: ResumeBundle = {
          masterResume: mr ? unwrap(mr) : null,
          variants: unwrap(variants),
          currentVariantId,
          exportedAt: new Date().toISOString(),
        };

        maybeAutoSnapshot(bundle, 'manual').then((version) => {
          if (version) {
            lastSnapshotTime = Date.now();
            logger.sync.debug('Auto-snapshot created', { versionId: version.id });
          }
        });
      });
    });

    return disposeRoot;
  });

  return dispose;
}

/**
 * Starts cross-tab sync listeners for Prepare store.
 * Call from the root Prepare component (PrepareApp) on mount.
 * v1.2.3: Moved from module scope to component scope so listeners are only
 * active while Prepare is rendered, preventing feedback loops and reducing
 * background CPU.
 */
export function startPrepareStoreSync(): () => void {
  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel('taco-sync-tenure');
      const handleMessage = (event: MessageEvent) => {
        const data = event.data as { type?: string; source?: string } | null;
        if (!data || data.type !== 'DATA_CHANGED') return;
        logger.sync.info('Prepare sync data changed (broadcast), reloading from IDB');
        reloadFromIdb().catch((err) =>
          logger.sync.warn('reloadFromIdb after broadcast failed', err)
        );
      };
      channel.addEventListener('message', handleMessage);
    } catch (error) {
      logger.sync.warn('Failed to subscribe to Prepare BroadcastChannel', error);
    }
  }

  return () => {
    if (channel) {
      channel.close();
    }
  };
}

// ============================================================================
// IDB RELOAD GUARDS (Prevents blinking & data-loss races)
// ============================================================================

/**
 * Normalize a value for deep comparison.
 * - Dates are converted to ISO strings so Date objects and ISO strings compare equal.
 * - Object keys are sorted for stable serialization.
 * - undefined is treated as null.
 */
function normalizeForComparison(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    // Guard against Invalid Date objects from corrupted storage data
    const t = value.getTime();
    if (Number.isNaN(t)) {
      logger.storage.warn('normalizeForComparison: Invalid Date encountered, treating as null');
      return null;
    }
    return value.toISOString();
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
    return value;
  if (Array.isArray(value)) return value.map(normalizeForComparison);
  if (typeof value === 'object') {
    const result: Record<string, unknown> = {};
    const keys = Object.keys(value as Record<string, unknown>).sort();
    for (const key of keys) {
      result[key] = normalizeForComparison((value as Record<string, unknown>)[key]);
    }
    return result;
  }
  return null;
}

/**
 * Deep equality check suitable for resume-store data shapes.
 * Handles Date/string equivalence via normalizeForComparison.
 */
function isDeepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(normalizeForComparison(a)) === JSON.stringify(normalizeForComparison(b));
}

/**
 * Extract a numeric timestamp from an object's `updatedAt` field.
 * Supports Date instances, ISO strings, and epoch numbers.
 */
function getTimestamp(value: unknown): number | null {
  if (!value || typeof value !== 'object') return null;
  const raw = (value as Record<string, unknown>).updatedAt;
  if (raw == null) return null;
  if (raw instanceof Date) return raw.getTime();
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    return isNaN(parsed) ? null : parsed;
  }
  if (typeof raw === 'number') return raw;
  return null;
}

/**
 * Decide whether to accept an incoming masterResume from IDB (sync pull / cross-tab).
 *
 * Rules:
 * 1. Never accept null/empty incoming data when the store already holds a resume.
 *    This prevents sync pulls from silently wiping parsed resumes.
 * 2. If both have updatedAt, only accept incoming when it is >= store timestamp.
 *    This prevents stale server data from overwriting newer local edits.
 */
function shouldAcceptMasterResume(
  storeValue: MasterResume | null,
  incomingValue: unknown
): boolean {
  // Store is empty — accept anything (including null)
  if (!storeValue) return true;

  // Incoming is null / not-an-object / empty object — reject to prevent wipe
  if (!incomingValue || typeof incomingValue !== 'object') {
    logger.sync.warn(
      'Prevented masterResume wipe: store has resume but incoming IDB data is null/empty'
    );
    return false;
  }

  const storeTime = getTimestamp(storeValue);
  const incomingTime = getTimestamp(incomingValue);

  // Both have timestamps — reject if incoming is strictly older
  if (storeTime !== null && incomingTime !== null && incomingTime < storeTime) {
    logger.sync.info('Prevented masterResume overwrite: incoming IDB data is older than store', {
      storeUpdatedAt: storeTime,
      incomingUpdatedAt: incomingTime,
    });
    return false;
  }

  return true;
}

async function reloadFromIdb(): Promise<void> {
  if (!state.isMigrated) return;

  // NEVER reload from IDB while parsing/uploading is in progress.
  // A sync pull that arrives during an active parse could overwrite
  // freshly-parsed data that hasn't been pushed to the server yet.
  if (state.isParsing || state.isUploading) {
    logger.sync.info('Skipping IDB reload: parse or upload in progress');
    return;
  }

  try {
    const [
      masterResume,
      variants,
      wizard,
      currentVariant,
      jobTargets,
      comparisonSessions,
      storedFiles,
    ] = await Promise.all([
      getPrepareIdbStore().get(IDB_KEYS.masterResume) as Promise<MasterResume | null | undefined>,
      getPrepareIdbStore().get(IDB_KEYS.variants) as Promise<ResumeVariant[] | undefined>,
      getPrepareIdbStore().get(IDB_KEYS.wizard) as Promise<WizardState | undefined>,
      getPrepareIdbStore().get(IDB_KEYS.currentVariant) as Promise<string | null | undefined>,
      getPrepareIdbStore().get(IDB_KEYS.jobTargets) as Promise<JobTarget[] | undefined>,
      getPrepareIdbStore().get(IDB_KEYS.comparisonSessions) as Promise<
        ComparisonSession[] | undefined
      >,
      getPrepareIdbStore().get(IDB_KEYS.storedFiles) as Promise<StoredFileVariant[] | undefined>,
    ]);

    let changed = false;

    batch(() => {
      // masterResume: data-loss guard + deep equality
      if (masterResume !== undefined) {
        if (
          shouldAcceptMasterResume(state.masterResume, masterResume) &&
          !isDeepEqual(state.masterResume, masterResume)
        ) {
          setState('masterResume', masterResume ?? null);
          changed = true;
        }
      }

      // variants
      if (variants !== undefined && !isDeepEqual(state.variants, variants)) {
        setState('variants', variants ?? []);
        changed = true;
      }

      // wizard
      if (wizard !== undefined && !isDeepEqual(state.wizardState, wizard)) {
        setState('wizardState', wizard ?? createEmptyWizardState());
        changed = true;
      }

      // currentVariantId
      if (currentVariant !== undefined && state.currentVariantId !== currentVariant) {
        setState('currentVariantId', currentVariant ?? null);
        changed = true;
      }

      // jobTargets
      if (jobTargets !== undefined && !isDeepEqual(state.jobTargets, jobTargets)) {
        setState('jobTargets', jobTargets ?? []);
        changed = true;
      }

      // comparisonSessions
      if (
        comparisonSessions !== undefined &&
        !isDeepEqual(state.comparisonSessions, comparisonSessions)
      ) {
        setState('comparisonSessions', comparisonSessions ?? []);
        changed = true;
      }

      // storedFiles
      if (storedFiles !== undefined && !isDeepEqual(state.storedFiles, storedFiles)) {
        setState('storedFiles', storedFiles ?? []);
        changed = true;
      }
    });

    if (changed) {
      logger.sync.info('Reloaded changed data from IDB into Prepare store');
    } else {
      logger.sync.debug('IDB reload skipped: no changes detected');
    }
  } catch (error) {
    logger.storage.error('Failed to reload from IndexedDB', error);
  }
}

// ============================================================================
// SNAPSHOT HOOK
// ============================================================================

/**
 * Create a manual snapshot (e.g., before mutations or significant edits).
 */
async function createManualSnapshot(name: string, description?: string): Promise<void> {
  if (!state.isMigrated) return;

  const available = await isRepositoryAvailable();
  if (!available) return;

  const bundle: ResumeBundle = {
    masterResume: state.masterResume ? unwrap(state.masterResume) : null,
    variants: unwrap(state.variants),
    currentVariantId: state.currentVariantId,
    exportedAt: new Date().toISOString(),
  };

  await createVersion(bundle, {
    name,
    description: description || `Manual snapshot: ${name}`,
    changeType: 'manual',
  });

  logger.sync.info('Manual snapshot created', { name });
}

// ============================================================================
// STORE ACTIONS
// ============================================================================

export const prepareStoreV2: PrepareStore = {
  // Expose state
  state,

  // Initialization
  init: initPrepareStore,
  isInitialized: () => !state.isLoading,
  isMigrated: () => state.isMigrated,
  migrationError: () => state.migrationError,

  // -------------------------------------------------------------------------
  // MASTER RESUME ACTIONS
  // -------------------------------------------------------------------------

  createMasterResume: (userId: string) => {
    const masterResume = createEmptyMasterResume(userId);
    setState('masterResume', masterResume);
    return masterResume;
  },

  updateMasterResume: (updates: Partial<MasterResume>) => {
    setState('masterResume', (prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        ...updates,
        updatedAt: new Date(),
      };
    });
  },

  setRawText: (text: string) => {
    setState('masterResume', 'rawText', text);
    setState('masterResume', 'updatedAt', new Date());
  },

  setParsedSections: (sections: MasterResume['parsedSections']) => {
    setState('masterResume', (prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        parsedSections: sections,
        lastParsedAt: new Date(),
        updatedAt: new Date(),
      };
    });
  },

  addMetricToLibrary: (metric: QuantifiableMetric) => {
    setState('masterResume', 'metricsLibrary', (lib) => [...lib, metric]);
    setState('masterResume', 'updatedAt', new Date());
  },

  removeMetricFromLibrary: (metricId: string) => {
    setState('masterResume', 'metricsLibrary', (lib) => lib.filter((m) => m.id !== metricId));
    setState('masterResume', 'updatedAt', new Date());
  },

  // -------------------------------------------------------------------------
  // EXPERIENCE CRUD
  // -------------------------------------------------------------------------

  addExperience: (experience: Omit<WorkExperience, 'id'>) => {
    if (!state.masterResume) {
      logger.storage.warn('Cannot add experience: no master resume');
      return;
    }
    const newExperience: WorkExperience = { ...experience, id: generateId() };
    setState('masterResume', 'parsedSections', 'experience', (exp) => [...exp, newExperience]);
    setState('masterResume', 'updatedAt', new Date());
    logger.storage.debug('Added experience', { id: newExperience.id });
  },

  updateExperience: (id: string, updates: Partial<WorkExperience>) => {
    if (!state.masterResume) {
      logger.storage.warn('Cannot update experience: no master resume');
      return;
    }
    setState(
      'masterResume',
      'parsedSections',
      'experience',
      (exp) => exp.id === id,
      (exp) => ({ ...exp, ...updates })
    );
    setState('masterResume', 'updatedAt', new Date());
    logger.storage.debug('Updated experience', { id });
  },

  removeExperience: (id: string) => {
    if (!state.masterResume) {
      logger.storage.warn('Cannot remove experience: no master resume');
      return;
    }
    setState('masterResume', 'parsedSections', 'experience', (experiences) =>
      experiences.filter((exp) => exp.id !== id)
    );
    setState('masterResume', 'updatedAt', new Date());
    logger.storage.debug('Removed experience', { id });
  },

  reorderExperiences: (ids: string[]) => {
    if (!state.masterResume) return;
    setState('masterResume', 'parsedSections', 'experience', (experiences) => {
      const experienceMap = new Map(experiences.map((exp) => [exp.id, exp]));
      const reordered: WorkExperience[] = [];
      for (const id of ids) {
        const exp = experienceMap.get(id);
        if (exp) reordered.push(exp);
      }
      for (const exp of experiences) {
        if (!ids.includes(exp.id)) reordered.push(exp);
      }
      return reordered;
    });
    setState('masterResume', 'updatedAt', new Date());
  },

  // -------------------------------------------------------------------------
  // EDUCATION CRUD
  // -------------------------------------------------------------------------

  addEducation: (education: Omit<Education, 'id'>) => {
    if (!state.masterResume) return;
    const newEducation: Education = { ...education, id: generateId() };
    setState('masterResume', 'parsedSections', 'education', (edu) => [...edu, newEducation]);
    setState('masterResume', 'updatedAt', new Date());
  },

  updateEducation: (id: string, updates: Partial<Education>) => {
    if (!state.masterResume) return;
    setState(
      'masterResume',
      'parsedSections',
      'education',
      (edu) => edu.id === id,
      (edu) => ({ ...edu, ...updates })
    );
    setState('masterResume', 'updatedAt', new Date());
  },

  removeEducation: (id: string) => {
    if (!state.masterResume) return;
    setState('masterResume', 'parsedSections', 'education', (educations) =>
      educations.filter((edu) => edu.id !== id)
    );
    setState('masterResume', 'updatedAt', new Date());
  },

  reorderEducation: (ids: string[]) => {
    if (!state.masterResume) return;
    setState('masterResume', 'parsedSections', 'education', (educations) => {
      const educationMap = new Map(educations.map((edu) => [edu.id, edu]));
      const reordered: Education[] = [];
      for (const id of ids) {
        const edu = educationMap.get(id);
        if (edu) reordered.push(edu);
      }
      for (const edu of educations) {
        if (!ids.includes(edu.id)) reordered.push(edu);
      }
      return reordered;
    });
    setState('masterResume', 'updatedAt', new Date());
  },

  // -------------------------------------------------------------------------
  // SKILLS CRUD
  // -------------------------------------------------------------------------

  addSkill: (skill: string) => {
    if (!state.masterResume) return;
    if (state.masterResume.parsedSections.skills.includes(skill)) return;
    setState('masterResume', 'parsedSections', 'skills', (skills) => [...skills, skill]);
    setState('masterResume', 'updatedAt', new Date());
  },

  removeSkill: (skill: string) => {
    if (!state.masterResume) return;
    setState('masterResume', 'parsedSections', 'skills', (skills) =>
      skills.filter((s) => s !== skill)
    );
    setState('masterResume', 'updatedAt', new Date());
  },

  updateSkills: (skills: string[]) => {
    if (!state.masterResume) return;
    setState('masterResume', 'parsedSections', 'skills', skills);
    setState('masterResume', 'updatedAt', new Date());
  },

  // -------------------------------------------------------------------------
  // CERTIFICATIONS CRUD (structured)
  // -------------------------------------------------------------------------

  addCertification: (cert: Omit<Certification, 'id'>) => {
    if (!state.masterResume) return;
    const exists = state.masterResume.parsedSections.certifications.some(
      (c) => c.name.toLowerCase() === cert.name.toLowerCase()
    );
    if (exists) return;
    const newCert: Certification = { ...cert, id: generateId() };
    setState('masterResume', 'parsedSections', 'certifications', (certs) => [...certs, newCert]);
    setState('masterResume', 'updatedAt', new Date());
  },

  updateCertification: (id: string, updates: Partial<Omit<Certification, 'id'>>) => {
    if (!state.masterResume) return;
    setState(
      'masterResume',
      'parsedSections',
      'certifications',
      (c) => c.id === id,
      (c) => ({ ...c, ...updates })
    );
    setState('masterResume', 'updatedAt', new Date());
  },

  removeCertification: (id: string) => {
    if (!state.masterResume) return;
    setState('masterResume', 'parsedSections', 'certifications', (certs) =>
      certs.filter((c) => c.id !== id)
    );
    setState('masterResume', 'updatedAt', new Date());
  },

  // -------------------------------------------------------------------------
  // KEYWORDS CRUD
  // -------------------------------------------------------------------------

  addKeyword: (category: 'technical' | 'soft' | 'industry' | 'tools', keyword: string) => {
    if (!state.masterResume) return;
    if (state.masterResume.extractedKeywords[category].includes(keyword)) return;
    setState('masterResume', 'extractedKeywords', category, (keywords) => [...keywords, keyword]);
    setState('masterResume', 'updatedAt', new Date());
  },

  removeKeyword: (category: 'technical' | 'soft' | 'industry' | 'tools', keyword: string) => {
    if (!state.masterResume) return;
    setState('masterResume', 'extractedKeywords', category, (keywords) =>
      keywords.filter((k) => k !== keyword)
    );
    setState('masterResume', 'updatedAt', new Date());
  },

  // -------------------------------------------------------------------------
  // SUMMARY
  // -------------------------------------------------------------------------

  setSummary: (summary: string) => {
    if (!state.masterResume) return;
    setState('masterResume', 'parsedSections', 'summary', summary);
    setState('masterResume', 'updatedAt', new Date());
  },

  // -------------------------------------------------------------------------
  // VARIANT ACTIONS
  // -------------------------------------------------------------------------

  createVariant: (name: string, targetRole?: string): ResumeVariant => {
    if (!state.masterResume) {
      throw new Error('Cannot create variant without master resume');
    }

    // Auto-populate all experiences with everything included by default
    const includedExperiences: VariantExperience[] =
      state.masterResume.parsedSections.experience.map((exp) => ({
        experienceId: exp.id,
        includedProjects: (exp.projects || []).map((p) => p.id),
        isIncluded: true,
        includeDescription: true,
        includeBullets: true,
        includeAchievements: true,
        customBullets: exp.bulletPoints,
      }));

    const newVariant: ResumeVariant = {
      id: generateId(),
      masterResumeId: state.masterResume.id,
      name,
      targetRole,
      includedExperiences,
      includedSkills: state.masterResume.parsedSections.skills,
      includedMetrics: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    setState('variants', (variants) => [...variants, newVariant]);
    setState('currentVariantId', newVariant.id);
    return newVariant;
  },

  updateVariant: (variantId: string, updates: Partial<ResumeVariant>) => {
    setState(
      'variants',
      (v) => v.id === variantId,
      (v) => ({ ...v, ...updates, updatedAt: new Date() })
    );
  },

  deleteVariant: (variantId: string) => {
    setState('variants', (variants) => variants.filter((v) => v.id !== variantId));
    if (state.currentVariantId === variantId) {
      setState('currentVariantId', null);
    }
  },

  setCurrentVariant: (variantId: string | null) => {
    setState('currentVariantId', variantId);
  },

  getCurrentVariant: (): ResumeVariant | null => {
    if (!state.currentVariantId) return null;
    return state.variants.find((v) => v.id === state.currentVariantId) || null;
  },

  // -------------------------------------------------------------------------
  // WIZARD ACTIONS
  // -------------------------------------------------------------------------

  setWizardStep: (step: WizardState['currentStep']) => {
    setState('wizardState', 'currentStep', step);
  },

  completeWizardStep: (step: WizardState['currentStep']) => {
    setState('wizardState', 'completedSteps', (steps) => {
      if (!steps.includes(step)) return [...steps, step];
      return steps;
    });
  },

  setHasUploadedResume: (value: boolean) => {
    setState('wizardState', 'hasUploadedResume', value);
  },

  setHasManualEntry: (value: boolean) => {
    setState('wizardState', 'hasManualEntry', value);
  },

  resetWizard: () => {
    setState('wizardState', createEmptyWizardState());
  },

  // -------------------------------------------------------------------------
  // UI STATE
  // -------------------------------------------------------------------------

  setLoading: (loading: boolean) => setState('isLoading', loading),
  setUploading: (uploading: boolean) => setState('isUploading', uploading),
  setParsing: (parsing: boolean) => setState('isParsing', parsing),
  setError: (error: string | null) => setState('error', error),
  setUploadProgress: (progress: number) =>
    setState('uploadProgress', Math.min(100, Math.max(0, progress))),
  setParseProgress: (progress: number) =>
    setState('parseProgress', Math.min(100, Math.max(0, progress))),

  // -------------------------------------------------------------------------
  // QUERY HELPERS
  // -------------------------------------------------------------------------

  hasMasterResume: (): boolean => state.masterResume !== null,
  getVariantsByRole: (role: string): ResumeVariant[] =>
    state.variants.filter((v) => v.targetRole?.toLowerCase().includes(role.toLowerCase())),
  getRecentVariants: (limit = 5): ResumeVariant[] =>
    [...state.variants]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, limit),

  // -------------------------------------------------------------------------
  // JOB TARGET ACTIONS
  // -------------------------------------------------------------------------

  createJobTarget: (name: string, source: 'pipeline' | 'manual' = 'manual'): JobTarget => {
    const jobTarget = createEmptyJobTarget(name, source);
    setState('jobTargets', (targets) => [...targets, jobTarget]);
    return jobTarget;
  },

  updateJobTarget: (id: string, updates: Partial<JobTarget>) => {
    setState(
      'jobTargets',
      (t) => t.id === id,
      (t) => ({ ...t, ...updates, updatedAt: new Date() })
    );
  },

  deleteJobTarget: (id: string) => {
    setState('jobTargets', (targets) => targets.filter((t) => t.id !== id));
  },

  addVariantToJobTarget: (jobTargetId: string, variantId: string) => {
    setState(
      'jobTargets',
      (t) => t.id === jobTargetId,
      (t) => ({
        ...t,
        variantIds: t.variantIds.includes(variantId) ? t.variantIds : [...t.variantIds, variantId],
        updatedAt: new Date(),
      })
    );
  },

  // -------------------------------------------------------------------------
  // COMPARISON SESSION ACTIONS
  // -------------------------------------------------------------------------

  createComparisonSession: (
    session: Omit<ComparisonSession, 'id' | 'createdAt'>
  ): ComparisonSession => {
    const newSession: ComparisonSession = {
      ...session,
      id: generateId(),
      createdAt: new Date(),
    };
    setState('comparisonSessions', (sessions) => [...sessions, newSession]);
    return newSession;
  },

  setComparisonSessionWinner: (sessionId: string, variantId: string) => {
    setState(
      'comparisonSessions',
      (s) => s.id === sessionId,
      (s) => ({ ...s, winnerVariantId: variantId })
    );
  },

  // -------------------------------------------------------------------------
  // QUERY HELPERS — Job Target / Comparison
  // -------------------------------------------------------------------------

  getJobTargetById: (id: string): JobTarget | undefined =>
    state.jobTargets.find((t) => t.id === id),

  getComparisonSessionById: (id: string): ComparisonSession | undefined =>
    state.comparisonSessions.find((s) => s.id === id),

  getVariantsForJobTarget: (jobTargetId: string): ResumeVariant[] => {
    const target = state.jobTargets.find((t) => t.id === jobTargetId);
    if (!target) return [];
    return state.variants.filter((v) => target.variantIds.includes(v.id));
  },

  // -------------------------------------------------------------------------
  // SNAPSHOT / REPOSITORY INTEGRATION
  // -------------------------------------------------------------------------

  createManualSnapshot: createManualSnapshot,

  // -------------------------------------------------------------------------
  // RESET
  // -------------------------------------------------------------------------

  resetAll: async () => {
    // Clear IndexedDB
    if (state.isMigrated) {
      await Promise.all([
        getPrepareIdbStore().delete(IDB_KEYS.masterResume),
        getPrepareIdbStore().delete(IDB_KEYS.variants),
        getPrepareIdbStore().delete(IDB_KEYS.wizard),
        getPrepareIdbStore().delete(IDB_KEYS.currentVariant),
        getPrepareIdbStore().delete(IDB_KEYS.mutationHistory),
        getPrepareIdbStore().delete(IDB_KEYS.jobTargets),
        getPrepareIdbStore().delete(IDB_KEYS.comparisonSessions),
      ]);
    }

    // Clear unified sync engine paths
    const engine = getTacoSyncEngine();
    if (engine) {
      engine.delete('tenure.prepare.masterResume');
      engine.delete('tenure.prepare.variants');
      engine.delete('tenure.prepare.wizard');
      engine.delete('tenure.prepare.currentVariant');
      engine.delete('tenure.prepare.jobTargets');
      engine.delete('tenure.prepare.comparisonSessions');
      engine.delete('tenure.prepare.wizardSession');
      engine.delete('tenure.prepare.currentMutation');
      engine.delete('tenure.prepare.mutationHistory');
    }

    // Clear localStorage (backward compat)
    const STORAGE_KEYS = {
      masterResume: 'tenure_prepare_master_resume',
      variants: 'tenure_prepare_variants',
      wizard: 'tenure_prepare_wizard',
      currentVariant: 'tenure_prepare_current_variant',
      currentMutation: 'tenure_prepare_current_mutation',
      mutationHistory: 'tenure_prepare_mutation_history',
    };
    localStorage.removeItem(STORAGE_KEYS.masterResume);
    localStorage.removeItem(STORAGE_KEYS.variants);
    localStorage.removeItem(STORAGE_KEYS.wizard);
    localStorage.removeItem(STORAGE_KEYS.currentVariant);
    localStorage.removeItem(STORAGE_KEYS.currentMutation);
    localStorage.removeItem(STORAGE_KEYS.mutationHistory);

    setState({
      masterResume: null,
      variants: [],
      wizardState: createEmptyWizardState(),
      currentVariantId: null,
      jobTargets: [],
      comparisonSessions: [],
      isLoading: false,
      isUploading: false,
      isParsing: false,
      error: null,
      uploadProgress: 0,
      parseProgress: 0,
    });

    // Reset migration status
    await getPrepareIdbStore().delete(IDB_KEYS.migrationStatus);
  },

  // -------------------------------------------------------------------------
  // DATA EXPORT/IMPORT (for Sync)
  // -------------------------------------------------------------------------

  exportData: (): ResumeBundle & {
    isMigrated: boolean;
    jobTargets: JobTarget[];
    comparisonSessions: ComparisonSession[];
    storedFiles: StoredFileVariant[];
  } => ({
    version: 2,
    exportedAt: new Date().toISOString(),
    masterResume: state.masterResume ? unwrap(state.masterResume) : null,
    variants: unwrap(state.variants),
    wizardState: unwrap(state.wizardState),
    currentVariantId: state.currentVariantId,
    isMigrated: state.isMigrated,
    jobTargets: unwrap(state.jobTargets),
    comparisonSessions: unwrap(state.comparisonSessions),
    storedFiles: unwrap(state.storedFiles),
  }),

  importData: async (
    data: ResumeBundle & {
      isMigrated?: boolean;
      version?: number;
      jobTargets?: JobTarget[];
      comparisonSessions?: ComparisonSession[];
      storedFiles?: StoredFileVariant[];
    }
  ) => {
    batch(() => {
      if (data.masterResume !== undefined) setState('masterResume', data.masterResume);
      if (data.variants !== undefined) setState('variants', data.variants);
      if (data.wizardState !== undefined) setState('wizardState', data.wizardState);
      if (data.currentVariantId !== undefined) setState('currentVariantId', data.currentVariantId);
      if (data.jobTargets !== undefined) setState('jobTargets', data.jobTargets);
      if (data.comparisonSessions !== undefined)
        setState('comparisonSessions', data.comparisonSessions);
      if (data.storedFiles !== undefined) setState('storedFiles', data.storedFiles);
    });

    // Save to IndexedDB — unwrap any reactive wrappers before writing.
    // SolidJS store proxies cannot be structured-cloned into IndexedDB.
    if (state.isMigrated) {
      await Promise.all([
        data.masterResume
          ? getPrepareIdbStore().set(IDB_KEYS.masterResume, unwrap(data.masterResume))
          : Promise.resolve(),
        getPrepareIdbStore().set(IDB_KEYS.variants, unwrap(data.variants ?? [])),
        getPrepareIdbStore().set(
          IDB_KEYS.wizard,
          unwrap(data.wizardState ?? createEmptyWizardState())
        ),
        getPrepareIdbStore().set(IDB_KEYS.currentVariant, data.currentVariantId ?? null),
        getPrepareIdbStore().set(IDB_KEYS.jobTargets, unwrap(data.jobTargets ?? [])),
        getPrepareIdbStore().set(
          IDB_KEYS.comparisonSessions,
          unwrap(data.comparisonSessions ?? [])
        ),
        getPrepareIdbStore().set(IDB_KEYS.storedFiles, unwrap(data.storedFiles ?? [])),
      ]);
    }

    // Also write to unified sync engine
    const engine = getTacoSyncEngine();
    if (engine) {
      if (data.masterResume) {
        engine.write('tenure.prepare.masterResume', unwrap(data.masterResume));
      }
      engine.write('tenure.prepare.variants', unwrap(data.variants ?? []));
      engine.write('tenure.prepare.wizard', unwrap(data.wizardState ?? createEmptyWizardState()));
      engine.write('tenure.prepare.currentVariant', data.currentVariantId ?? null);
      engine.write('tenure.prepare.jobTargets', unwrap(data.jobTargets ?? []));
      engine.write('tenure.prepare.comparisonSessions', unwrap(data.comparisonSessions ?? []));
      engine.write('tenure.prepare.storedFiles', unwrap(data.storedFiles ?? []));
    }

    logger.sync.info('Prepare data imported successfully (v2)');
  },

  /**
   * Force an immediate save to IndexedDB. Use after critical operations
   * (e.g., resume parse) to ensure data is persisted regardless of
   * migration/init state.
   */
  forceSave: async () => {
    const log = logger.create('PrepareStore:Flush');
    try {
      await Promise.all([
        state.masterResume
          ? getPrepareIdbStore().set(IDB_KEYS.masterResume, unwrap(state.masterResume))
          : Promise.resolve(),
        getPrepareIdbStore().set(IDB_KEYS.variants, unwrap(state.variants)),
        getPrepareIdbStore().set(IDB_KEYS.wizard, unwrap(state.wizardState)),
        getPrepareIdbStore().set(IDB_KEYS.currentVariant, state.currentVariantId),
        getPrepareIdbStore().set(IDB_KEYS.jobTargets, unwrap(state.jobTargets)),
        getPrepareIdbStore().set(IDB_KEYS.comparisonSessions, unwrap(state.comparisonSessions)),
        getPrepareIdbStore().set(IDB_KEYS.storedFiles, unwrap(state.storedFiles)),
        state.wizardSession
          ? getPrepareIdbStore().set(IDB_KEYS.wizardSession, unwrap(state.wizardSession))
          : Promise.resolve(),
      ]);
      log.info('Force-saved to IndexedDB', {
        hasMaster: !!state.masterResume,
        variantCount: state.variants.length,
        jobTargetCount: state.jobTargets.length,
        comparisonSessionCount: state.comparisonSessions.length,
        hasWizardSession: !!state.wizardSession,
        storedFileCount: state.storedFiles.length,
      });
    } catch (error) {
      log.error('Force save failed', error);
      throw error;
    }
  },

  // -------------------------------------------------------------------------
  // WIZARD SESSION ACTIONS (JD-based Tailoring Persistence)
  // -------------------------------------------------------------------------

  getWizardSession: (): WizardSession | null => {
    return state.wizardSession;
  },

  saveWizardSession: (sessionUpdate: Partial<WizardSession>) => {
    setState('wizardSession', (prev) => {
      if (!prev) {
        return { ...createEmptyWizardSession(), ...sessionUpdate, updatedAt: new Date() };
      }
      return { ...prev, ...sessionUpdate, updatedAt: new Date() };
    });
    // Force immediate save to IDB for session persistence
    getPrepareIdbStore().set('wizardSession', unwrap(state.wizardSession));
    logger.storage.info('Wizard session saved', {
      step: state.wizardSession?.currentWizardStep,
      hasDescription: !!state.wizardSession?.jobDescription,
    });
  },

  clearWizardSession: () => {
    setState('wizardSession', null);
    getPrepareIdbStore().delete('wizardSession');
    logger.storage.info('Wizard session cleared');
  },

  hasActiveWizardSession: (): boolean => {
    const session = state.wizardSession;
    if (!session) return false;
    if (isWizardSessionExpired(session)) {
      // Auto-clear expired session
      prepareStoreV2.clearWizardSession();
      return false;
    }
    // Must have meaningful content to be "active"
    return session.jobDescription.length > 50 || session.mutationResult !== undefined;
  },

  // -------------------------------------------------------------------------
  // STORED FILE VARIANTS (User-uploaded PDF/DOCX/MD)
  // -------------------------------------------------------------------------

  setStoringFile: (storing: boolean) => setState('isStoringFile', storing),

  addStoredFile: async (
    file: globalThis.File,
    metadata?: {
      name?: string;
      description?: string;
      targetRole?: string;
      targetCompany?: string;
      tags?: string[];
    }
  ): Promise<StoredFileVariant> => {
    const log = logger.create('PrepareStore:AddStoredFile');
    setState('isStoringFile', true);

    try {
      // Validate file type
      const fileName = file.name.toLowerCase();
      const validTypes = ['pdf', 'docx', 'doc', 'md', 'txt'];
      const extension = fileName.split('.').pop() || '';
      if (!validTypes.includes(extension)) {
        throw new Error(`Unsupported file type: ${extension}. Supported: ${validTypes.join(', ')}`);
      }

      // Validate file size (10MB max)
      const MAX_SIZE = 10 * 1024 * 1024;
      if (file.size > MAX_SIZE) {
        throw new Error(`File too large. Maximum size is ${MAX_SIZE / (1024 * 1024)}MB.`);
      }

      // Read file as ArrayBuffer for storage
      const arrayBuffer = await file.arrayBuffer();

      // Determine MIME type
      const mimeTypeMap: Record<string, string> = {
        pdf: 'application/pdf',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        doc: 'application/msword',
        md: 'text/markdown',
        txt: 'text/plain',
      };

      const fileType = extension as StoredFileVariant['fileType'];
      const mimeType = mimeTypeMap[extension] || file.type || 'application/octet-stream';

      // Generate unique storage key for the blob
      const blobStorageKey = `stored-file-${crypto.randomUUID()}`;

      // Create metadata object
      const storedFile: StoredFileVariant = {
        id: generateId(),
        masterResumeId: state.masterResume?.id,
        name: metadata?.name || file.name,
        description: metadata?.description,
        fileName: file.name,
        fileType,
        fileSize: file.size,
        mimeType,
        targetRole: metadata?.targetRole,
        targetCompany: metadata?.targetCompany,
        tags: metadata?.tags || [],
        blobStorageKey,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Store blob in separate IDB store
      await getFileBlobIdbStore().set(blobStorageKey, arrayBuffer);

      // Add metadata to state
      setState('storedFiles', (files) => [...files, storedFile]);

      log.info('Stored file added', {
        id: storedFile.id,
        fileName: storedFile.fileName,
        fileSize: storedFile.fileSize,
      });

      return storedFile;
    } catch (error) {
      log.error('Failed to add stored file', error);
      throw error;
    } finally {
      setState('isStoringFile', false);
    }
  },

  deleteStoredFile: async (id: string): Promise<void> => {
    const log = logger.create('PrepareStore:DeleteStoredFile');

    const file = state.storedFiles.find((f) => f.id === id);
    if (!file) {
      log.warn('Stored file not found', { id });
      return;
    }

    // DATA PROTECTION: Create backup before deletion
    const backupKey = `${file.blobStorageKey}_backup_${Date.now()}`;
    try {
      const blobData = await getFileBlobIdbStore().get(file.blobStorageKey);
      if (blobData) {
        await getFileBlobIdbStore().set(backupKey, blobData);
      }
    } catch (backupErr) {
      log.warn('Failed to create blob backup before deletion', backupErr);
      // Continue with deletion even if backup fails
    }

    // Delete blob from IDB
    try {
      await getFileBlobIdbStore().delete(file.blobStorageKey);
    } catch (deleteErr) {
      log.error('Failed to delete blob from storage', deleteErr);
      // Continue to remove from state even if blob deletion fails
    }

    // Remove from state
    setState('storedFiles', (files) => files.filter((f) => f.id !== id));

    log.info('Stored file deleted', { id, fileName: file.fileName });
  },

  updateStoredFile: (
    id: string,
    updates: Partial<Omit<StoredFileVariant, 'id' | 'blobStorageKey'>>
  ) => {
    setState(
      'storedFiles',
      (f) => f.id === id,
      (f) => ({ ...f, ...updates, updatedAt: new Date() })
    );
  },

  getStoredFileBlob: async (id: string): Promise<Blob | null> => {
    const file = state.storedFiles.find((f) => f.id === id);
    if (!file) return null;

    try {
      const arrayBuffer = await getFileBlobIdbStore().get(file.blobStorageKey);
      if (!arrayBuffer) return null;

      return new Blob([arrayBuffer], { type: file.mimeType });
    } catch (error) {
      logger.storage.error('Failed to retrieve stored file blob', { id, error });
      return null;
    }
  },

  getStoredFilesByTag: (tag: string): StoredFileVariant[] =>
    state.storedFiles.filter((f) => f.tags.some((t) => t.toLowerCase() === tag.toLowerCase())),

  getStoredFilesByRole: (role: string): StoredFileVariant[] =>
    state.storedFiles.filter((f) => f.targetRole?.toLowerCase().includes(role.toLowerCase())),
};

// ============================================================================
// MUTATION STATE & ACTIONS (Resume AI Tailoring)
//
// Ported from the legacy store.ts in v1.2.0. Owns its own SolidJS store for
// transient AI-mutation state (current mutation payload, loading flag) plus
// the accumulated mutation history. Persistence today is localStorage-only
// via two legacy keys; these are preserved untouched during v1.2.0 for
// backward compat and will be migrated to IDB in a subsequent release.
//
// `applyMutationToMaster` and `createVariantFromMutation` reach into the
// main `state` / `setState` above to mutate the master resume reactive
// store. This keeps AI mutations in lock-step with the rest of the Prepare
// UI — edits propagate to IDB via the same persistence effect that handles
// manual edits.
// ============================================================================

const MUTATION_STORAGE_KEYS = {
  currentMutation: 'tenure_prepare_current_mutation',
  mutationHistory: 'tenure_prepare_mutation_history',
} as const;

const MUTATION_ENGINE_PATHS = {
  currentMutation: 'tenure.prepare.currentMutation',
  mutationHistory: 'tenure.prepare.mutationHistory',
} as const;

function loadMutationFromEngine<T>(path: string, fallbackKey: string, defaultValue: T): T {
  try {
    const engine = getTacoSyncEngine();
    if (engine) {
      const value = engine.read(path);
      if (value !== undefined && value !== null) {
        return value as T;
      }
    }
    // Fallback to localStorage
    const raw = localStorage.getItem(fallbackKey);
    if (!raw) return defaultValue;
    return JSON.parse(raw) as T;
  } catch {
    return defaultValue;
  }
}

const [mutationState, setMutationState] = createStore<{
  currentMutation: MutationResponse | null;
  mutationHistory: MutationHistoryEntry[];
  isMutating: boolean;
}>({
  currentMutation: loadMutationFromEngine<MutationResponse | null>(
    MUTATION_ENGINE_PATHS.currentMutation,
    MUTATION_STORAGE_KEYS.currentMutation,
    null
  ),
  mutationHistory: loadMutationFromEngine<MutationHistoryEntry[]>(
    MUTATION_ENGINE_PATHS.mutationHistory,
    MUTATION_STORAGE_KEYS.mutationHistory,
    []
  ),
  isMutating: false,
});

/**
 * Starts mutation-state persistence effects.
 * Call from the root Prepare component on mount.
 */
export function startPrepareMutationPersistence(): () => void {
  const dispose = createRoot((disposeRoot) => {
    createEffect(() => {
      const engine = getTacoSyncEngine();
      if (mutationState.currentMutation) {
        const payload = JSON.stringify(mutationState.currentMutation);
        localStorage.setItem(MUTATION_STORAGE_KEYS.currentMutation, payload);
        engine?.write(MUTATION_ENGINE_PATHS.currentMutation, mutationState.currentMutation);
      } else {
        localStorage.removeItem(MUTATION_STORAGE_KEYS.currentMutation);
        engine?.delete(MUTATION_ENGINE_PATHS.currentMutation);
      }
    });

    createEffect(() => {
      const engine = getTacoSyncEngine();
      localStorage.setItem(
        MUTATION_STORAGE_KEYS.mutationHistory,
        JSON.stringify(mutationState.mutationHistory)
      );
      engine?.write(MUTATION_ENGINE_PATHS.mutationHistory, mutationState.mutationHistory);
    });

    return disposeRoot;
  });

  return dispose;
}

export const mutationActions = {
  getCurrentMutation: () => mutationState.currentMutation,

  setMutating: (isMutating: boolean) => {
    setMutationState('isMutating', isMutating);
  },

  setCurrentMutation: (mutation: MutationResponse | null) => {
    setMutationState('currentMutation', mutation);
  },

  clearCurrentMutation: () => {
    setMutationState('currentMutation', null);
  },

  addToMutationHistory: (entry: Omit<MutationHistoryEntry, 'id'>) => {
    const newEntry: MutationHistoryEntry = {
      ...entry,
      id: generateId(),
    };
    setMutationState('mutationHistory', (history) => [newEntry, ...history]);
  },

  getMutationHistory: () => mutationState.mutationHistory,

  clearMutationHistory: () => {
    setMutationState('mutationHistory', []);
  },

  /**
   * Create a new ResumeVariant from an AI mutation result. Appends the
   * variant to `state.variants` and selects it as current. Reactive effect
   * at module top handles the IDB write.
   */
  createVariantFromMutation: (
    mutation: MutationResponse,
    name: string,
    targetRole?: string
  ): ResumeVariant => {
    if (!state.masterResume) {
      throw new Error('Cannot create variant without master resume');
    }

    // Build includedExperiences from mutation results, defaulting all to included
    const includedExperiences: VariantExperience[] =
      state.masterResume.parsedSections.experience.map((exp) => {
        const mutated = mutation.mutations.experiences.find((e) => e.experienceId === exp.id);
        return {
          experienceId: exp.id,
          includedProjects: (exp.projects || []).map((p) => p.id),
          isIncluded: true,
          includeDescription: true,
          includeBullets: true,
          includeAchievements: true,
          customBullets: mutated ? mutated.bullets.map((b) => b.mutated) : exp.bulletPoints,
        };
      });

    const variant: ResumeVariant = {
      id: generateId(),
      masterResumeId: state.masterResume.id,
      name,
      targetRole,
      includedExperiences,
      includedSkills:
        mutation.mutations.skillsReordered || state.masterResume.parsedSections.skills,
      includedMetrics: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      keywordMatchScore: mutation.analysis.matchScoreAfter,
      missingKeywords: mutation.analysis.missingKeywords,
    };

    setState('variants', (variants) => [...variants, variant]);
    setState('currentVariantId', variant.id);

    return variant;
  },

  /**
   * Apply an AI mutation's changes directly to the master resume. Uses the
   * main `setState` so the reactive persistence effect writes to IDB.
   */
  applyMutationToMaster: async (mutation: MutationResponse) => {
    if (!state.masterResume) {
      throw new Error('Cannot apply mutation without master resume');
    }

    // DATA PROTECTION: Create a repository snapshot backup before applying AI mutations
    try {
      if (await isRepositoryAvailable()) {
        const bundle: ResumeBundle = {
          masterResume: unwrap(state.masterResume),
          variants: unwrap(state.variants),
          wizardState: unwrap(state.wizardState),
          currentVariantId: state.currentVariantId,
          exportedAt: new Date().toISOString(),
        };
        await createVersion(bundle, {
          name: 'Pre-mutation backup',
          changeType: 'manual',
          description: 'Automatic backup before applying AI-tailored mutation',
        });
        logger.storage.info('Pre-mutation backup snapshot created');
      }
    } catch (backupErr) {
      logger.storage.warn('Failed to create pre-mutation backup snapshot', backupErr);
      // Non-blocking: continue with mutation even if backup fails
    }

    if (mutation.mutations.summary) {
      setState('masterResume', 'parsedSections', 'summary', mutation.mutations.summary.mutated);
    }

    for (const expMutation of mutation.mutations.experiences) {
      const expIndex = state.masterResume.parsedSections.experience.findIndex(
        (e) => e.id === expMutation.experienceId
      );
      if (expIndex !== -1) {
        const mutatedBullets = expMutation.bullets.map((b) => b.mutated);
        setState(
          'masterResume',
          'parsedSections',
          'experience',
          expIndex,
          'bulletPoints',
          mutatedBullets
        );
      }
    }

    if (mutation.mutations.skillsReordered.length > 0) {
      setState('masterResume', 'parsedSections', 'skills', mutation.mutations.skillsReordered);
    }

    if (mutation.mutations.skillsToAdd.length > 0) {
      setState('masterResume', 'parsedSections', 'skills', (skills) => [
        ...skills,
        ...mutation.mutations.skillsToAdd,
      ]);
    }

    setState('masterResume', 'updatedAt', new Date());
  },
};

// ============================================================================
// v1.3.2: initPrepareStore() is triggered eagerly from PrepareApp onMount.
// Previously lazy init was dead code — the hook was never imported and the
// store sat uninitialized, breaking sync on fresh browsers.
// ============================================================================
