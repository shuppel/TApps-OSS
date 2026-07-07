/**
 * Pipeline Store - SolidJS reactive store with engine persistence
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createStore } from 'solid-js/store';
import { createEffect, createRoot, onMount, onCleanup, untrack } from 'solid-js';
import {
  JobApplication,
  UserProfile,
  ProspectSettings,
  ProspectSyncData,
  TenureFeatureFlags,
  ApplicationStatus,
  StatusChange,
  UserCriterion,
  WorkExperience,
  JobSearchState,
  DEFAULT_PROSPECT_SETTINGS,
  DEFAULT_FEATURE_FLAGS,
  generateId,
  daysSince,
  shouldNotify,
  isSnoozed,
  snoozeApplication,
  unsnoozeApplication,
  getEffectiveThresholds,
  PhaseComment,
} from '../../../schemas/tenure';

// Backward compatibility aliases
type PipelineSettings = ProspectSettings;
type PipelineSyncData = ProspectSyncData;
type FeatureFlags = TenureFeatureFlags;
const DEFAULT_SETTINGS = DEFAULT_PROSPECT_SETTINGS;
import { normalizeJobTitle, getCanonicalPositionName } from './utils/position-matching';
import { normalizeToAnnual } from './utils/salary';
import {
  notificationInteractionStore,
  initNotificationInteractionStore,
} from './store/notification-interactions';
import { logger } from '@shared/auth'
import { notifyDataChanged } from '@shared/sync'
import type { TacoSyncEngine } from '@shared/sync'
import { getTacoSyncEngine, onEngineReady } from '@shared/sync';
import {
  saveWithBackupEngine as saveWithBackup,
  loadFromEngine as loadWithBackup,
  clearWithBackupEngine as clearWithBackup,
  getAvailableBackupsEngine as getAvailableBackups,
  restoreFromBackupEngine as restoreFromBackup,
} from '@shared/sync';

// ============================================================================
// STORAGE KEYS
// ============================================================================

const STORAGE_KEYS = {
  applications: 'tenure.pipeline.applications',
  profile: 'tenure.pipeline.profile',
  settings: 'tenure.pipeline.settings',
  featureFlags: 'tenure.featureFlags',
  riasecAnswers: 'tenure.discover.riasecAnswers',
};

// Legacy localStorage keys for one-time migration
const LEGACY_KEYS: Record<string, string> = {
  'tenure.pipeline.applications': 'tenure_prospect_applications',
  'tenure.pipeline.profile': 'tenure_prospect_profile',
  'tenure.pipeline.settings': 'tenure_prospect_settings',
};

// ============================================================================
// STORE STATE INTERFACE
// ============================================================================

export type AggregationMode = 'none' | 'company' | 'position' | 'salary';

interface PipelineStoreState {
  applications: JobApplication[];
  profile: UserProfile | null;
  settings: PipelineSettings;
  featureFlags: FeatureFlags;

  // UI state
  isLoading: boolean;
  error: string | null;
  aggregationMode: AggregationMode;

  // Selection state for bulk operations
  selectedIds: Set<string>;

  // Undo/redo state
  actionHistory: ActionRecord[];
  actionHistoryIndex: number;
  canUndo: boolean;
  canRedo: boolean;
}

// ============================================================================
// ACTION HISTORY FOR UNDO/REDO
// ============================================================================

/** Types of actions that can be undone */
type ActionType = 'status_change' | 'bulk_status_change' | 'delete' | 'add';

/** Record of an action for undo/redo */
interface ActionRecord {
  id: string;
  type: ActionType;
  timestamp: Date;
  description: string;
  applicationId?: string;
  previousStatus?: ApplicationStatus;
  newStatus?: ApplicationStatus;
  affectedIds?: string[];
  previousStatuses?: Record<string, ApplicationStatus>;
  previousState?: Partial<JobApplication>;
}

// ============================================================================
// EMPTY STATE (module level — data loaded lazily on mount)
// ============================================================================

function createEmptyState(): PipelineStoreState {
  return {
    applications: [],
    profile: null,
    settings: DEFAULT_SETTINGS,
    featureFlags: DEFAULT_FEATURE_FLAGS,
    isLoading: true,
    error: null,
    aggregationMode: 'none' as AggregationMode,
    selectedIds: new Set<string>(),
    actionHistory: [],
    actionHistoryIndex: -1,
    canUndo: false,
    canRedo: false,
  };
}

// ============================================================================
// DATE REVIVAL
// ============================================================================

function reviveDates(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(obj)) {
      const d = new Date(obj);
      if (!Number.isNaN(d.getTime())) {
        return d;
      }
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
// DATA LOADING (engine-only, called after engine is ready)
// ============================================================================

function loadDataFromEngine(): Partial<PipelineStoreState> {
  const engine = getTacoSyncEngine();

  // Feature flags
  const storedFlags = engine?.read(STORAGE_KEYS.featureFlags) as Partial<FeatureFlags> | undefined;
  const featureFlags: FeatureFlags = {
    ...DEFAULT_FEATURE_FLAGS,
    ...(storedFlags || {}),
    showProspect:
      storedFlags?.showProspect ??
      ((storedFlags as Record<string, unknown> | undefined)?.showPipeline as boolean | undefined) ??
      true,
    showApply: storedFlags?.showApply ?? true,
  };

  // Applications
  const rawApps = engine?.read(STORAGE_KEYS.applications) as JobApplication[] | undefined;
  const applications = rawApps ? (reviveDates(rawApps) as JobApplication[]) : [];

  // Profile
  const rawProfile = engine?.read(STORAGE_KEYS.profile) as UserProfile | null | undefined;
  const profile = rawProfile ? (reviveDates(rawProfile) as UserProfile) : null;

  // Settings
  const rawSettings = engine?.read(STORAGE_KEYS.settings) as PipelineSettings | undefined;
  let settings = rawSettings ? (reviveDates(rawSettings) as PipelineSettings) : DEFAULT_SETTINGS;

  // Migrate old isActivelyLooking boolean to new jobSearchState enum
  const legacySettings = settings as unknown as Record<string, unknown>;
  if ('isActivelyLooking' in legacySettings) {
    settings = {
      ...settings,
      jobSearchState:
        legacySettings.isActivelyLooking === true
          ? ('actively-looking' as JobSearchState)
          : ('not-looking' as JobSearchState),
      pausedAt: null,
    };
  }

  return {
    applications,
    profile,
    settings,
    featureFlags,
    isLoading: false,
  };
}

/**
 * Merge engine applications with local store applications.
 * Newer updatedAt wins per card. This prevents losing user edits
 * that happened before the engine finished initializing.
 */
function mergeApplications(
  engineApps: JobApplication[],
  localApps: JobApplication[]
): JobApplication[] {
  if (engineApps.length === 0) return localApps;
  if (localApps.length === 0) return engineApps;

  const map = new Map<string, JobApplication>();

  // Start with engine data
  for (const app of engineApps) {
    map.set(app.id, app);
  }

  // Overlay local data where newer
  for (const localApp of localApps) {
    const engineApp = map.get(localApp.id);
    if (!engineApp) {
      // Local has a card the engine doesn't — keep it (user added before engine ready)
      map.set(localApp.id, localApp);
    } else {
      // Both have this card — newer updatedAt wins
      const localTime = new Date(localApp.updatedAt).getTime();
      const engineTime = new Date(engineApp.updatedAt).getTime();
      if (localTime > engineTime) {
        map.set(localApp.id, localApp);
      }
    }
  }

  return Array.from(map.values());
}

// ============================================================================
// CREATE STORE (starts empty, populated on mount)
// ============================================================================

const [state, setState] = createStore<PipelineStoreState>(createEmptyState());

// ============================================================================
// PERSISTENCE EFFECTS
// ============================================================================

let disposeEffects: (() => void) | undefined;
let _isDataLoaded = false;

function startPersistenceEffects(): void {
  if (disposeEffects) return; // Already running

  disposeEffects = createRoot((dispose) => {
    // Auto-save applications (with backup)
    createEffect(() => {
      if (!_isDataLoaded) return;
      saveWithBackup(STORAGE_KEYS.applications, state.applications);
    });

    // Auto-save profile (with backup)
    createEffect(() => {
      if (!_isDataLoaded) return;
      if (state.profile) {
        saveWithBackup(STORAGE_KEYS.profile, state.profile);
      }
    });

    // Auto-save settings (with backup)
    createEffect(() => {
      if (!_isDataLoaded) return;
      saveWithBackup(STORAGE_KEYS.settings, state.settings);
    });

    // Auto-save feature flags (with backup)
    createEffect(() => {
      if (!_isDataLoaded) return;
      saveWithBackup(STORAGE_KEYS.featureFlags, state.featureFlags);
    });

    // Notify sync manager when data changes
    createEffect(() => {
      if (!_isDataLoaded) return;
      // Explicitly read each reactive value to ensure SolidJS tracks them
      void state.applications.length;
      void state.profile?.updatedAt;
      void state.settings.syncVersion;
      notifyDataChanged('tenure.pipeline', true);
    });

    return dispose;
  });
}

function stopPersistenceEffects(): void {
  if (disposeEffects) {
    disposeEffects();
    disposeEffects = undefined;
  }
}

// ============================================================================
// LIFECYCLE
// ============================================================================

let engineUnsubscribe: (() => void) | undefined;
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
    // Skip if engine already has data at this path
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

    // Try to read legacy localStorage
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
 * Hook to start/stop pipeline store persistence based on component lifecycle.
 * Call this from the root Pipeline component (PipelineView) so persistence
 * only runs while the user is actually viewing the pipeline.
 */
export function usePipelineStorePersistence(): void {
  onMount(() => {
    const cleanupEngine = initPipelineStore();
    const cleanupNotifications = initNotificationInteractionStore();
    startPersistenceEffects();

    onCleanup(() => {
      cleanupEngine();
      cleanupNotifications();
      stopPersistenceEffects();
    });
  });
}

/**
 * Reload store state from engine.
 * Called when sync pulls new data from another device.
 * Merges engine data with local data (newer wins per card).
 */
export function reloadFromStorage(): void {
  const engineData = loadDataFromEngine();

  // Merge applications to preserve local edits that are newer
  const mergedApps = mergeApplications(engineData.applications ?? [], state.applications);

  setState({
    applications: mergedApps,
    profile: engineData.profile ?? state.profile,
    settings: engineData.settings ?? state.settings,
    featureFlags: engineData.featureFlags ?? state.featureFlags,
    isLoading: false,
  });

  _isDataLoaded = true;
}

/**
 * Initialize pipeline store engine bridge.
 * Loads data from engine after init() completes, registers onChange listener.
 * Call from PipelineView onMount.
 */
export function initPipelineStore(): () => void {
  const engine = getTacoSyncEngine();

  // If engine already initialized, load immediately
  if (engine?.isInitialized) {
    runOneTimeMigration();
    reloadFromStorage();

    engineUnsubscribe = engine.onChange('tenure.pipeline', () => {
      untrack(() => {
        logger.sync.info('Pipeline sync data changed, reloading from engine');
        reloadFromStorage();
      });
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
    untrack(() => {
      runOneTimeMigration();
      reloadFromStorage();

      engineUnsubscribe = eng.onChange('tenure.pipeline', () => {
        untrack(() => {
          logger.sync.info('Pipeline sync data changed, reloading from engine');
          reloadFromStorage();
        });
      });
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

// ============================================================================
// STORE ACTIONS
// ============================================================================

export const pipelineStore = {
  // Expose state
  state,

  // -------------------------------------------------------------------------
  // APPLICATION ACTIONS
  // -------------------------------------------------------------------------

  addApplication: (
    app: Omit<JobApplication, 'id' | 'createdAt' | 'updatedAt' | 'syncVersion' | 'statusHistory'>
  ) => {
    const now = new Date();
    const newApp: JobApplication = {
      ...app,
      id: generateId(),
      statusHistory: [{ status: app.status, timestamp: now }],
      createdAt: now,
      updatedAt: now,
      lastActivityAt: now,
      syncVersion: 1,
    };
    setState('applications', (apps) => [newApp, ...apps]);
    return newApp;
  },

  /**
   * Import a complete application (used for CSV import with full data)
   * Unlike addApplication, this preserves the existing statusHistory and timestamps
   */
  importFullApplication: (app: JobApplication) => {
    setState('applications', (apps) => [app, ...apps]);
    return app;
  },

  updateApplication: (id: string, updates: Partial<JobApplication>) => {
    setState(
      'applications',
      (app) => app.id === id,
      (app) => ({
        ...app,
        ...updates,
        updatedAt: new Date(),
        syncVersion: app.syncVersion + 1,
      })
    );
  },

  updateStatus: (id: string, newStatus: ApplicationStatus, note?: string) => {
    let previousStatus: ApplicationStatus | undefined;
    let actionRecord: ActionRecord | undefined;

    setState(
      'applications',
      (app) => app.id === id,
      (app) => {
        // Don't create a new status entry if the status hasn't changed
        if (app.status === newStatus) {
          return app;
        }

        previousStatus = app.status;
        const now = new Date();
        const statusChange: StatusChange = {
          status: newStatus,
          timestamp: now,
          note,
        };

        const updates: Partial<JobApplication> = {
          status: newStatus,
          statusHistory: [...app.statusHistory, statusChange],
          lastActivityAt: now,
          updatedAt: now,
          appliedAt: newStatus === 'applied' && !app.appliedAt ? now : app.appliedAt,
          syncVersion: app.syncVersion + 1,
        };

        // Capture rejection point: track which stage the rejection occurred at
        if (newStatus === 'rejected' || newStatus === 'withdrawn') {
          updates.rejectedAtStatus = app.status;
        }

        return { ...app, ...updates };
      }
    );

    // Track action for undo if status actually changed
    if (previousStatus !== undefined) {
      actionRecord = {
        id: generateId(),
        type: 'status_change',
        timestamp: new Date(),
        description: `Changed status from ${previousStatus} to ${newStatus}`,
        applicationId: id,
        previousStatus,
        newStatus,
      };

      // Add to history and truncate any redo actions
      const newIndex = state.actionHistoryIndex + 1;
      const newHistory = state.actionHistory.slice(0, newIndex);
      newHistory.push(actionRecord);

      // Limit history size to 50 actions
      if (newHistory.length > 50) {
        newHistory.shift();
      }

      setState('actionHistory', newHistory);
      setState('actionHistoryIndex', Math.min(newIndex, newHistory.length - 1));
      setState('canUndo', true);
      setState('canRedo', false);
    }
  },

  // -------------------------------------------------------------------------
  // UNDO / REDO
  // -------------------------------------------------------------------------

  undo: (): boolean => {
    if (!state.canUndo || state.actionHistoryIndex < 0) {
      return false;
    }

    const action = state.actionHistory[state.actionHistoryIndex];
    if (!action) return false;

    // Perform the undo
    switch (action.type) {
      case 'status_change':
        if (action.applicationId && action.previousStatus) {
          // Revert status without creating a new history entry
          setState(
            'applications',
            (app) => app.id === action.applicationId,
            (app) => ({
              ...app,
              status: action.previousStatus!,
              // Note: We keep the status history entry but mark it as undone
              updatedAt: new Date(),
              syncVersion: app.syncVersion + 1,
            })
          );
        }
        break;

      // Add cases for other action types as needed
      default:
        return false;
    }

    // Move history pointer back
    const newIndex = state.actionHistoryIndex - 1;
    setState('actionHistoryIndex', newIndex);
    setState('canUndo', newIndex >= 0);
    setState('canRedo', true);

    return true;
  },

  redo: (): boolean => {
    if (!state.canRedo || state.actionHistoryIndex >= state.actionHistory.length - 1) {
      return false;
    }

    const newIndex = state.actionHistoryIndex + 1;
    const action = state.actionHistory[newIndex];
    if (!action) return false;

    // Perform the redo
    switch (action.type) {
      case 'status_change':
        if (action.applicationId && action.newStatus) {
          setState(
            'applications',
            (app) => app.id === action.applicationId,
            (app) => ({
              ...app,
              status: action.newStatus!,
              updatedAt: new Date(),
              syncVersion: app.syncVersion + 1,
            })
          );
        }
        break;

      default:
        return false;
    }

    // Move history pointer forward
    setState('actionHistoryIndex', newIndex);
    setState('canUndo', true);
    setState('canRedo', newIndex < state.actionHistory.length - 1);

    return true;
  },

  getLastActionDescription: (): string | null => {
    if (state.actionHistoryIndex < 0) return null;
    return state.actionHistory[state.actionHistoryIndex]?.description || null;
  },

  clearActionHistory: () => {
    setState('actionHistory', []);
    setState('actionHistoryIndex', -1);
    setState('canUndo', false);
    setState('canRedo', false);
  },

  deleteApplication: (id: string) => {
    setState('applications', (apps) => apps.filter((app) => app.id !== id));
  },

  setFollowUpDue: (id: string, date: Date | undefined) => {
    setState('applications', (app) => app.id === id, 'followUpDue', date);
    setState('applications', (app) => app.id === id, 'updatedAt', new Date());
  },

  addNote: (id: string, note: string) => {
    setState(
      'applications',
      (app) => app.id === id,
      (app) => ({
        ...app,
        notes: app.notes ? `${app.notes}\n\n${note}` : note,
        lastActivityAt: new Date(),
        updatedAt: new Date(),
      })
    );
  },

  // -------------------------------------------------------------------------
  // PHASE-TIED COMMENTS
  // -------------------------------------------------------------------------

  addPhaseComment: (
    applicationId: string,
    text: string,
    phase: ApplicationStatus,
    context?: string
  ) => {
    const comment: PhaseComment = {
      id: generateId(),
      text,
      phase,
      context,
      createdAt: new Date(),
    };

    setState(
      'applications',
      (app) => app.id === applicationId,
      (app) => ({
        ...app,
        comments: [...(app.comments || []), comment],
        lastActivityAt: new Date(),
        updatedAt: new Date(),
        syncVersion: app.syncVersion + 1,
      })
    );

    return comment;
  },

  updatePhaseComment: (
    applicationId: string,
    commentId: string,
    updates: Partial<Pick<PhaseComment, 'text' | 'context'>>
  ) => {
    setState(
      'applications',
      (app) => app.id === applicationId,
      (app) => ({
        ...app,
        comments: (app.comments || []).map((c) =>
          c.id === commentId ? { ...c, ...updates, updatedAt: new Date() } : c
        ),
        updatedAt: new Date(),
        syncVersion: app.syncVersion + 1,
      })
    );
  },

  deletePhaseComment: (applicationId: string, commentId: string) => {
    setState(
      'applications',
      (app) => app.id === applicationId,
      (app) => ({
        ...app,
        comments: (app.comments || []).filter((c) => c.id !== commentId),
        updatedAt: new Date(),
        syncVersion: app.syncVersion + 1,
      })
    );
  },

  getCommentsForPhase: (applicationId: string, phase: ApplicationStatus): PhaseComment[] => {
    const app = state.applications.find((a) => a.id === applicationId);
    if (!app || !app.comments) return [];
    return app.comments
      .filter((c) => c.phase === phase)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  // -------------------------------------------------------------------------
  // QUERY HELPERS
  // -------------------------------------------------------------------------

  getApplicationById: (id: string): JobApplication | undefined => {
    return state.applications.find((app) => app.id === id);
  },

  getApplicationsByStatus: (status: ApplicationStatus): JobApplication[] => {
    return state.applications.filter((app) => app.status === status);
  },

  getActiveApplications: (): JobApplication[] => {
    const activeStatuses: ApplicationStatus[] = [
      'saved',
      'applied',
      'screening',
      'interviewing',
      'offered',
    ];
    return state.applications.filter((app) => activeStatuses.includes(app.status));
  },

  getAgingApplications: (daysThreshold: number): JobApplication[] => {
    return state.applications.filter((app) => {
      const days = daysSince(app.lastActivityAt);
      return days >= daysThreshold;
    });
  },

  getFollowUpsDue: (): JobApplication[] => {
    const now = new Date();
    return state.applications.filter((app) => {
      if (!app.followUpDue) return false;
      return new Date(app.followUpDue) <= now;
    });
  },

  getWeeklyProgress: (): { current: number; target: number; percent: number } => {
    const target = state.settings.weeklyAppTarget || 10;
    const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const current = state.applications.filter(
      (app) => new Date(app.createdAt).getTime() > oneWeekAgo
    ).length;
    return {
      current,
      target,
      percent: target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0,
    };
  },

  // -------------------------------------------------------------------------
  // PROFILE ACTIONS
  // -------------------------------------------------------------------------

  setProfile: (profile: UserProfile) => {
    setState('profile', profile);
  },

  updateProfile: (updates: Partial<UserProfile>) => {
    setState('profile', (prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        ...updates,
        updatedAt: new Date(),
        syncVersion: prev.syncVersion + 1,
      };
    });
  },

  createProfile: (name: string, email?: string) => {
    const now = new Date();
    const profile: UserProfile = {
      id: generateId(),
      name,
      email,
      experiences: [],
      education: [],
      skills: [],
      certifications: [],
      extractedKeywords: [],
      createdAt: now,
      updatedAt: now,
      syncVersion: 1,
    };
    setState('profile', profile);
    return profile;
  },

  addExperience: (experience: Omit<WorkExperience, 'id'>) => {
    const newExp: WorkExperience = {
      ...experience,
      id: generateId(),
    };
    setState('profile', 'experiences', (exps) => (exps ? [...exps, newExp] : [newExp]));
    setState('profile', 'updatedAt', new Date());
    return newExp;
  },

  updateExperience: (id: string, updates: Partial<WorkExperience>) => {
    setState(
      'profile',
      'experiences',
      (exp) => exp.id === id,
      (exp) => ({ ...exp, ...updates })
    );
    setState('profile', 'updatedAt', new Date());
  },

  deleteExperience: (id: string) => {
    setState('profile', 'experiences', (exps) => exps?.filter((exp) => exp.id !== id) || []);
    setState('profile', 'updatedAt', new Date());
  },

  setSkills: (skills: string[]) => {
    setState('profile', 'skills', skills);
    setState('profile', 'updatedAt', new Date());
  },

  setExtractedKeywords: (keywords: string[]) => {
    setState('profile', 'extractedKeywords', keywords);
    setState('profile', 'updatedAt', new Date());
  },

  // -------------------------------------------------------------------------
  // SETTINGS ACTIONS
  // -------------------------------------------------------------------------

  updateSettings: (updates: Partial<PipelineSettings>) => {
    setState('settings', (prev) => ({
      ...prev,
      ...updates,
      syncVersion: prev.syncVersion + 1,
    }));
  },

  // -------------------------------------------------------------------------
  // DASHBOARD GOAL ACTIONS
  // -------------------------------------------------------------------------

  setJobSearchState: (state: JobSearchState) => {
    setState('settings', (prev) => ({
      ...prev,
      jobSearchState: state,
      activeSearchStartDate: state === 'actively-looking' ? new Date() : prev.activeSearchStartDate,
      pausedAt: state === 'paused' ? new Date() : null,
      syncVersion: prev.syncVersion + 1,
    }));
  },

  setWeeklyAppTarget: (target: number) => {
    const clamped = Math.max(1, Math.min(100, Math.round(target)));
    setState('settings', (prev) => ({
      ...prev,
      weeklyAppTarget: clamped,
      syncVersion: prev.syncVersion + 1,
    }));
  },

  setOfferDeadline: (weeks: number | null) => {
    const clamped = weeks === null ? null : Math.max(1, Math.min(52, Math.round(weeks)));
    setState('settings', (prev) => ({
      ...prev,
      offerDeadlineWeeks: clamped,
      syncVersion: prev.syncVersion + 1,
    }));
  },

  resetGoals: () => {
    setState('settings', (prev) => ({
      ...prev,
      jobSearchState: 'not-looking' as JobSearchState,
      pausedAt: null,
      weeklyAppTarget: 10,
      offerDeadlineWeeks: null,
      activeSearchStartDate: null,
      syncVersion: prev.syncVersion + 1,
    }));
  },

  addCriterion: (criterion: Omit<UserCriterion, 'id'>) => {
    const newCriterion: UserCriterion = {
      ...criterion,
      id: generateId(),
    };
    setState('settings', 'criteria', (criteria) => [...criteria, newCriterion]);
  },

  updateCriterion: (id: string, updates: Partial<UserCriterion>) => {
    setState(
      'settings',
      'criteria',
      (c) => c.id === id,
      (c) => ({ ...c, ...updates })
    );
  },

  deleteCriterion: (id: string) => {
    setState('settings', 'criteria', (criteria) => criteria.filter((c) => c.id !== id));
  },

  // -------------------------------------------------------------------------
  // FEATURE FLAGS
  // -------------------------------------------------------------------------

  setFeatureFlag: (flag: keyof FeatureFlags, value: boolean) => {
    setState('featureFlags', flag, value);
  },

  // -------------------------------------------------------------------------
  // SYNC ACTIONS
  // -------------------------------------------------------------------------

  exportData: (): PipelineSyncData => {
    const riasecAnswers = loadWithBackup<Record<string, number> | undefined>(
      STORAGE_KEYS.riasecAnswers,
      undefined
    );
    return {
      version: 1,
      exportedAt: new Date(),
      profile: state.profile,
      applications: state.applications,
      settings: state.settings,
      riasecAnswers,
    };
  },

  importData: (data: PipelineSyncData) => {
    // Validate version
    if (data.version !== 1) {
      throw new Error(`Unsupported sync data version: ${data.version}`);
    }

    // Import profile
    if (data.profile) {
      setState('profile', reviveDates(data.profile) as UserProfile);
    }

    // Merge applications (newer wins based on updatedAt)
    const existingApps = new Map(state.applications.map((app) => [app.id, app]));
    const importedApps = reviveDates(data.applications) as JobApplication[];

    for (const imported of importedApps) {
      const existing = existingApps.get(imported.id);
      if (!existing || new Date(imported.updatedAt) > new Date(existing.updatedAt)) {
        existingApps.set(imported.id, imported);
      }
    }

    setState('applications', Array.from(existingApps.values()));

    // Import settings (keep local API key)
    const localApiKey = state.settings.apiKey;
    setState('settings', {
      ...(reviveDates(data.settings) as PipelineSettings),
      apiKey: localApiKey,
    });

    // Import RIASEC answers if present
    if (data.riasecAnswers) {
      saveWithBackup(STORAGE_KEYS.riasecAnswers, data.riasecAnswers);
    }

    // Update sync timestamp
    setState('settings', 'lastSyncAt', new Date());
  },

  generateSyncCode: (): string => {
    const data = pipelineStore.exportData();
    const json = JSON.stringify(data);
    return btoa(encodeURIComponent(json));
  },

  importFromSyncCode: (code: string) => {
    try {
      const json = decodeURIComponent(atob(code));
      const data = JSON.parse(json) as PipelineSyncData;
      pipelineStore.importData(data);
    } catch {
      throw new Error('Invalid sync code');
    }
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

  setAggregationMode: (mode: AggregationMode) => {
    setState('aggregationMode', mode);
  },

  // -------------------------------------------------------------------------
  // SELECTION ACTIONS (for bulk operations)
  // -------------------------------------------------------------------------

  toggleSelection: (id: string) => {
    setState('selectedIds', (prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  },

  selectAll: (ids: string[]) => {
    setState('selectedIds', new Set(ids));
  },

  clearSelection: () => {
    setState('selectedIds', new Set<string>());
  },

  isSelected: (id: string): boolean => {
    return state.selectedIds.has(id);
  },

  getSelectedCount: (): number => {
    return state.selectedIds.size;
  },

  // Check if all applications with given IDs are selected
  areAllSelected: (ids: string[]): boolean => {
    if (ids.length === 0) return false;
    return ids.every((id) => state.selectedIds.has(id));
  },

  // Check if some (but not all) applications with given IDs are selected
  areSomeSelected: (ids: string[]): boolean => {
    if (ids.length === 0) return false;
    const selectedCount = ids.filter((id) => state.selectedIds.has(id)).length;
    return selectedCount > 0 && selectedCount < ids.length;
  },

  // Toggle selection for all given IDs (select all if not all selected, deselect all if all selected)
  toggleAllSelection: (ids: string[]) => {
    const allSelected = ids.every((id) => state.selectedIds.has(id));
    if (allSelected) {
      // Deselect all
      setState('selectedIds', (prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
    } else {
      // Select all
      setState('selectedIds', (prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.add(id));
        return next;
      });
    }
  },

  bulkUpdateStatus: (newStatus: ApplicationStatus, note?: string) => {
    const now = new Date();
    const selectedIds = state.selectedIds;

    for (const id of selectedIds) {
      const statusChange: StatusChange = {
        status: newStatus,
        timestamp: now,
        note,
      };

      setState(
        'applications',
        (app) => app.id === id,
        (app) => {
          const updates: Partial<JobApplication> = {
            status: newStatus,
            statusHistory: [...app.statusHistory, statusChange],
            lastActivityAt: now,
            updatedAt: now,
            appliedAt: newStatus === 'applied' && !app.appliedAt ? now : app.appliedAt,
            syncVersion: app.syncVersion + 1,
          };

          if (newStatus === 'rejected' || newStatus === 'withdrawn') {
            updates.rejectedAtStatus = app.status;
          }

          return { ...app, ...updates };
        }
      );
    }

    // Clear selection after bulk update
    setState('selectedIds', new Set<string>());
  },

  bulkDelete: () => {
    const selectedIds = state.selectedIds;
    setState('applications', (apps) => apps.filter((app) => !selectedIds.has(app.id)));
    setState('selectedIds', new Set<string>());
  },

  // -------------------------------------------------------------------------
  // AGGREGATION HELPERS
  // -------------------------------------------------------------------------

  getApplicationsGroupedByCompany: (): Map<string, JobApplication[]> => {
    const grouped = new Map<string, JobApplication[]>();

    for (const app of state.applications) {
      const company = app.companyName || 'Unknown Company';
      if (!grouped.has(company)) {
        grouped.set(company, []);
      }
      grouped.get(company)!.push(app);
    }

    return grouped;
  },

  getApplicationsGroupedByPosition: (): Map<string, JobApplication[]> => {
    const grouped = new Map<string, JobApplication[]>();

    // First, group by normalized title
    for (const app of state.applications) {
      const normalized = normalizeJobTitle(app.roleName || 'Unknown Position');
      if (!grouped.has(normalized)) {
        grouped.set(normalized, []);
      }
      grouped.get(normalized)!.push(app);
    }

    // Replace normalized keys with canonical names
    const result = new Map<string, JobApplication[]>();
    for (const [_normalized, apps] of grouped.entries()) {
      const canonical = getCanonicalPositionName(apps.map((a) => a.roleName));
      result.set(canonical, apps);
    }

    return result;
  },

  getApplicationsGroupedBySalary: (): Map<string, JobApplication[]> => {
    const grouped = new Map<string, JobApplication[]>();

    for (const app of state.applications) {
      const annual = normalizeToAnnual(app.salary);

      let bucket: string;
      if (annual === null) {
        bucket = 'Not Specified';
      } else {
        bucket = annual.toLocaleString('en-US', {
          style: 'currency',
          currency: app.salary?.currency || 'USD',
          maximumFractionDigits: 0,
        });
      }

      if (!grouped.has(bucket)) {
        grouped.set(bucket, []);
      }
      grouped.get(bucket)!.push(app);
    }

    return grouped;
  },

  // -------------------------------------------------------------------------
  // NOTIFICATION ACTIONS
  // -------------------------------------------------------------------------

  /**
   * Get all applications that should trigger notifications
   * (stale, not snoozed, not terminal status, not dismissed)
   */
  getNotifiableApplications: (): JobApplication[] => {
    return state.applications.filter(
      (app) => shouldNotify(app, state.settings) && !notificationInteractionStore.isDismissed(app)
    );
  },

  /**
   * Get notification count (for badge display)
   * Only counts new/unviewed notifications
   */
  getNotificationCount: (): number => {
    const notifiable = pipelineStore.getNotifiableApplications();
    return notificationInteractionStore.getNewCount(notifiable);
  },

  /**
   * Get notifiable applications grouped by severity
   */
  getNotificationsByPriority: (): {
    critical: JobApplication[];
    warning: JobApplication[];
  } => {
    const notifiable = pipelineStore.getNotifiableApplications();
    const thresholds = getEffectiveThresholds(state.settings);

    const critical: JobApplication[] = [];
    const warning: JobApplication[] = [];

    for (const app of notifiable) {
      const days = daysSince(app.lastActivityAt);
      if (days >= thresholds.critical) {
        critical.push(app);
      } else {
        warning.push(app);
      }
    }

    // Sort by days descending (most stale first)
    critical.sort((a, b) => daysSince(b.lastActivityAt) - daysSince(a.lastActivityAt));
    warning.sort((a, b) => daysSince(b.lastActivityAt) - daysSince(a.lastActivityAt));

    return { critical, warning };
  },

  /**
   * Snooze an application for a specified number of days
   */
  snoozeApp: (appId: string, days: number, reason?: 'manual' | 'holiday' | 'weekend' | 'busy') => {
    setState(
      'applications',
      (app) => app.id === appId,
      (app) => snoozeApplication(app, days, reason)
    );
    // Track snooze interaction
    notificationInteractionStore.incrementSnoozeCount(appId);
  },

  /**
   * Unsnooze an application (clear snoozedUntil)
   */
  unsnoozeApp: (appId: string) => {
    setState(
      'applications',
      (app) => app.id === appId,
      (app) => unsnoozeApplication(app)
    );
  },

  /**
   * Check if an application is currently snoozed
   */
  isAppSnoozed: (appId: string): boolean => {
    const app = state.applications.find((a) => a.id === appId);
    return app ? isSnoozed(app) : false;
  },

  /**
   * Toggle holiday mode
   */
  toggleHolidayMode: () => {
    setState('settings', 'holidayModeEnabled', (enabled) => !enabled);
  },

  // -------------------------------------------------------------------------
  // RESET
  // -------------------------------------------------------------------------

  resetAll: () => {
    // Create backups before clearing
    clearWithBackup(STORAGE_KEYS.applications, []);
    clearWithBackup(STORAGE_KEYS.profile, null);
    clearWithBackup(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
    setState({
      applications: [],
      profile: null,
      settings: DEFAULT_SETTINGS,
      isLoading: false,
      error: null,
      aggregationMode: 'none' as AggregationMode,
      selectedIds: new Set<string>(),
      featureFlags: state.featureFlags,
    });
  },

  // -------------------------------------------------------------------------
  // BACKUP & RECOVERY
  // -------------------------------------------------------------------------

  getAvailableBackups: (storageKey?: keyof typeof STORAGE_KEYS) => {
    if (storageKey) {
      return getAvailableBackups(STORAGE_KEYS[storageKey]);
    }
    // Return backups for all keys
    return {
      applications: getAvailableBackups(STORAGE_KEYS.applications),
      profile: getAvailableBackups(STORAGE_KEYS.profile),
      settings: getAvailableBackups(STORAGE_KEYS.settings),
    };
  },

  restoreFromBackup: (storageKey: keyof typeof STORAGE_KEYS, backupKey?: string) => {
    const success = restoreFromBackup(STORAGE_KEYS[storageKey], backupKey);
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

export default pipelineStore;
