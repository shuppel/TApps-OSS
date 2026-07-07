/**
 * Credits Store - SolidJS reactive store for Credit/Token Management
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createStore } from 'solid-js/store';
import { createEffect, createRoot } from 'solid-js';
import {
  CreditBalance,
  CreditTier,
  CreditUsageEntry,
  CREDIT_COSTS,
  TIER_LIMITS,
  createEmptyCreditBalance,
  calculateAvailableCredits,
  hasFeatureAccess,
  generateId,
} from '../../../../schemas/tenure';
import { logger } from '@shared/auth'
import { authFetch } from '@shared/auth'
import { getTacoSyncEngine, onEngineReady } from '@shared/sync';
import type { TacoSyncEngine } from '@shared/sync'
import {
  saveWithBackupEngine,
  loadFromEngine,
  clearWithBackupEngine,
} from '@shared/sync';

const log = logger.create('Apply:Credits');

// ============================================================================
// ENGINE PATH
// ============================================================================

const ENGINE_PATH = 'tenure.apply.credits';

// ============================================================================
// STORE STATE INTERFACE
// ============================================================================

interface CreditsStoreState {
  balance: CreditBalance;
  pendingReservations: { operationId: string; credits: number }[];

  // UI state
  showUpgradeModal: boolean;
  upgradeModalContext?: {
    requiredCredits: number;
    currentBalance: number;
    suggestedTier: CreditTier;
    operation: string;
  };
}

// ============================================================================
// EMPTY STATE (module level — data loaded lazily on mount)
// ============================================================================

function createEmptyState(): CreditsStoreState {
  return {
    balance: createEmptyCreditBalance('free'),
    pendingReservations: [],
    showUpgradeModal: false,
    upgradeModalContext: undefined,
  };
}

// ============================================================================
// DATA LOADING (engine-only, called after engine is ready)
// ============================================================================

function loadDataFromEngine(): Partial<CreditsStoreState> {
  const engine = getTacoSyncEngine();
  if (!engine) return {};

  const storedBalance = engine.read(ENGINE_PATH) as CreditBalance | null | undefined;
  return {
    balance: storedBalance || createEmptyCreditBalance('free'),
    isLoading: false,
  };
}

// ============================================================================
// CREATE STORE (starts empty, populated on mount)
// ============================================================================

const [state, setState] = createStore<CreditsStoreState>(createEmptyState());

// ============================================================================
// PERSISTENCE EFFECTS
// ============================================================================

let disposeEffects: (() => void) | undefined;
let engineUnsubscribe: (() => void) | undefined;
let _isDataLoaded = false;

function startPersistenceEffects(): void {
  if (disposeEffects) return; // Already running

  disposeEffects = createRoot((dispose) => {
    // Auto-save credit balance (with backup)
    createEffect(() => {
      if (!_isDataLoaded) return;
      saveWithBackupEngine(ENGINE_PATH, state.balance);
    });

    return dispose;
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

function reloadFromEngine(): void {
  const engineData = loadDataFromEngine();
  if (engineData.balance) {
    setState('balance', engineData.balance);
  }
  _isDataLoaded = true;
}

/**
 * Initialize credits store engine bridge.
 * Loads data from engine after init() completes, registers onChange listener.
 */
export function initCreditsStore(): () => void {
  const engine = getTacoSyncEngine();

  if (engine?.isInitialized) {
    reloadFromEngine();
    engineUnsubscribe = engine.onChange(ENGINE_PATH, () => {
      log.info('Credits sync data changed, reloading from engine');
      const reloaded = loadFromEngine<CreditBalance | null>(ENGINE_PATH, null, true);
      if (reloaded) {
        setState('balance', reloaded);
      }
    });
    return () => {
      if (engineUnsubscribe) {
        engineUnsubscribe();
        engineUnsubscribe = undefined;
      }
    };
  }

  const unsub = onEngineReady((eng: TacoSyncEngine) => {
    reloadFromEngine();
    engineUnsubscribe = eng.onChange(ENGINE_PATH, () => {
      log.info('Credits sync data changed, reloading from engine');
      const reloaded = loadFromEngine<CreditBalance | null>(ENGINE_PATH, null, true);
      if (reloaded) {
        setState('balance', reloaded);
      }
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
 * Starts Credits store persistence and sync effects.
 * Call from the root component on mount.
 */
export function startCreditsStorePersistence(): () => void {
  const cleanupEngine = initCreditsStore();
  startPersistenceEffects();
  return () => {
    cleanupEngine();
    stopPersistenceEffects();
  };
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function resetMonthlyCredits(): void {
  const nextResetDate = new Date();
  nextResetDate.setMonth(nextResetDate.getMonth() + 1);
  nextResetDate.setDate(1);
  nextResetDate.setHours(0, 0, 0, 0);

  setState('balance', (prev) => ({
    ...prev,
    monthlyUsed: 0,
    monthlyResetDate: nextResetDate,
  }));

  log.info('Monthly credits reset complete', {
    tier: state.balance.tier,
    newAllocation: state.balance.monthlyAllocation,
  });
}

function recordUsageEntry(entry: Omit<CreditUsageEntry, 'id' | 'timestamp'>): void {
  const usageEntry: CreditUsageEntry = {
    ...entry,
    id: generateId(),
    timestamp: new Date(),
  };

  setState('balance', 'usageHistory', (history) => {
    // Keep only last 100 entries to prevent unbounded growth
    const newHistory = [usageEntry, ...history];
    return newHistory.slice(0, 100);
  });
}

// ============================================================================
// STORE ACTIONS
// ============================================================================

export const creditsStore = {
  // Expose state
  state,

  // -------------------------------------------------------------------------
  // BALANCE QUERIES
  // -------------------------------------------------------------------------

  getAvailableCredits: (): number => {
    return calculateAvailableCredits(state.balance);
  },

  canAfford: (operation: keyof typeof CREDIT_COSTS, quantity: number = 1): boolean => {
    const costPer = CREDIT_COSTS[operation];
    if (costPer === undefined) {
      log.warn('Unknown operation for credit cost', { operation });
      return false;
    }

    const totalCost = costPer * quantity;
    const available = calculateAvailableCredits(state.balance);
    return available >= totalCost;
  },

  getTierFeatures: (): readonly string[] => {
    return TIER_LIMITS[state.balance.tier].features;
  },

  hasFeatureAccess: (feature: string): boolean => {
    return hasFeatureAccess(state.balance.tier, feature);
  },

  // -------------------------------------------------------------------------
  // CREDIT OPERATIONS
  // -------------------------------------------------------------------------

  reserveCredits: (operationId: string, credits: number): boolean => {
    const available = calculateAvailableCredits(state.balance);

    if (available < credits) {
      log.warn('Insufficient credits for reservation', {
        operationId,
        required: credits,
        available,
      });
      return false;
    }

    // Add to pending reservations
    setState('pendingReservations', (prev) => [...prev, { operationId, credits }]);

    log.info('Credits reserved', { operationId, credits });
    return true;
  },

  confirmUsage: (operationId: string, actualCreditsUsed?: number): void => {
    const reservation = state.pendingReservations.find((r) => r.operationId === operationId);

    if (!reservation) {
      log.warn('No reservation found for confirmation', { operationId });
      return;
    }

    const creditsToDeduct = actualCreditsUsed ?? reservation.credits;

    // Deduct from monthly first, then bonus
    const monthlyRemaining = state.balance.monthlyAllocation - state.balance.monthlyUsed;

    if (creditsToDeduct <= monthlyRemaining) {
      // Deduct entirely from monthly
      setState('balance', 'monthlyUsed', (used) => used + creditsToDeduct);
    } else {
      // Deduct monthly remainder, then from bonus
      const fromMonthly = monthlyRemaining;
      const fromBonus = creditsToDeduct - fromMonthly;

      setState('balance', 'monthlyUsed', (used) => used + fromMonthly);
      setState('balance', 'bonusCredits', (bonus) => Math.max(0, bonus - fromBonus));
    }

    // Remove reservation
    setState('pendingReservations', (prev) => prev.filter((r) => r.operationId !== operationId));

    log.info('Credits confirmed and deducted', {
      operationId,
      creditsUsed: creditsToDeduct,
    });
  },

  cancelReservation: (operationId: string): void => {
    setState('pendingReservations', (prev) => prev.filter((r) => r.operationId !== operationId));

    log.info('Credit reservation cancelled', { operationId });
  },

  // -------------------------------------------------------------------------
  // USAGE TRACKING
  // -------------------------------------------------------------------------

  recordUsage: (entry: Omit<CreditUsageEntry, 'id' | 'timestamp'>): void => {
    recordUsageEntry(entry);
    log.info('Usage recorded', { operation: entry.operation, credits: entry.creditsUsed });
  },

  getUsageHistory: (days?: number): CreditUsageEntry[] => {
    if (!days) {
      return state.balance.usageHistory;
    }

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    return state.balance.usageHistory.filter((entry) => new Date(entry.timestamp) >= cutoffDate);
  },

  getUsageSummary: (): { today: number; thisWeek: number; thisMonth: number } => {
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);

    const weekStart = new Date(now);
    weekStart.setDate(weekStart.getDate() - 7);

    const monthStart = new Date(now);
    monthStart.setMonth(monthStart.getMonth() - 1);

    return {
      today: state.balance.usageHistory
        .filter((e) => new Date(e.timestamp) >= todayStart)
        .reduce((sum, e) => sum + e.creditsUsed, 0),
      thisWeek: state.balance.usageHistory
        .filter((e) => new Date(e.timestamp) >= weekStart)
        .reduce((sum, e) => sum + e.creditsUsed, 0),
      thisMonth: state.balance.usageHistory
        .filter((e) => new Date(e.timestamp) >= monthStart)
        .reduce((sum, e) => sum + e.creditsUsed, 0),
    };
  },

  // -------------------------------------------------------------------------
  // TIER MANAGEMENT
  // -------------------------------------------------------------------------

  setTier: (tier: CreditTier): void => {
    const newAllocation = TIER_LIMITS[tier].monthly;

    setState('balance', (prev) => ({
      ...prev,
      tier,
      monthlyAllocation: newAllocation,
      monthlyUsed: 0, // Reset usage on tier change
    }));

    log.info('Tier updated', { newTier: tier, newAllocation });
  },

  addBonusCredits: (amount: number, reason: string): void => {
    setState('balance', 'bonusCredits', (bonus) => bonus + amount);

    recordUsageEntry({
      operation: 'scan', // Placeholder operation type
      creditsUsed: -amount, // Negative to indicate credit addition
      description: `Bonus credits added: ${reason}`,
    });

    log.info('Bonus credits added', { amount, reason });
  },

  resetMonthlyCredits: (): void => {
    resetMonthlyCredits();
  },

  // -------------------------------------------------------------------------
  // UPGRADE MODAL
  // -------------------------------------------------------------------------

  showUpgrade: (context: {
    requiredCredits: number;
    currentBalance: number;
    suggestedTier: CreditTier;
    operation: string;
  }): void => {
    setState('showUpgradeModal', true);
    setState('upgradeModalContext', context);
  },

  hideUpgrade: (): void => {
    setState('showUpgradeModal', false);
    setState('upgradeModalContext', undefined);
  },

  // -------------------------------------------------------------------------
  // DATA MANAGEMENT
  // -------------------------------------------------------------------------

  clearAllData: (): void => {
    setState('balance', createEmptyCreditBalance('free'));
    setState('pendingReservations', []);
    clearWithBackupEngine(ENGINE_PATH, null);
    log.info('Credits store cleared');
  },

  exportData: (): CreditBalance => {
    return state.balance;
  },

  importData: (balance: CreditBalance): void => {
    setState('balance', balance);
    log.info('Credits data imported');
  },

  // -------------------------------------------------------------------------
  // LIFECYCLE
  // -------------------------------------------------------------------------

  /** Dispose all reactive effects and event listeners. Call on app unmount. */
  dispose() {
    stopPersistenceEffects();
  },

  // -------------------------------------------------------------------------
  // BACKEND SYNC
  // -------------------------------------------------------------------------

  /**
   * Refresh credit balance from backend.
   * Call this on Apply module mount and after any credit-consuming operation.
   */
  refreshBalance: async (): Promise<void> => {
    try {
      const res = await authFetch('/api/apply/credits');

      if (!res.ok) {
        log.warn('Credits refresh failed', { status: res.status });
        return;
      }

      const data = (await res.json()) as {
        success: boolean;
        balance: number; // always a number — no "unlimited"
        hasApplyAccess: boolean;
        subscriptions: string[];
      };

      if (!data.success) return;

      // Determine tier from subscriptions
      // taco_club → enterprise (2× tokens), tenure_extras → pro
      const tier: CreditTier = data.subscriptions.includes('taco_club')
        ? 'enterprise'
        : data.subscriptions.includes('tenure_extras')
          ? 'pro'
          : 'free';

      const monthlyAllocation = TIER_LIMITS[tier].monthly as number;

      setState('balance', (prev) => ({
        ...prev,
        tier,
        monthlyAllocation,
        // backend balance = remaining tokens → derive monthlyUsed
        monthlyUsed: Math.max(0, monthlyAllocation - data.balance),
        bonusCredits: 0,
      }));

      log.info('Credits balance refreshed from backend', {
        tier,
        balance: data.balance,
        monthlyAllocation,
        hasApplyAccess: data.hasApplyAccess,
      });
    } catch (err) {
      log.warn('Could not refresh credits from backend', err);
    }
  },
};
