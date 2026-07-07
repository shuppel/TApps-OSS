/**
 * Credit Gating Utility
 *
 * Provides credit checking and reservation for premium operations.
 * Use this before calling any credit-consuming service.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { creditsStore } from '../stores/credits.store';
import { CREDIT_COSTS, CreditTier } from '../../../../schemas/tenure';
import { generateId } from '../../../../schemas/tenure';
import { logger } from '@shared/auth'

const log = logger.create('Apply:Gate');

// ============================================================================
// TYPES
// ============================================================================

export interface CreditGateResult {
  allowed: boolean;
  operationId?: string;
  reason?: string;
  requiredCredits?: number;
  availableCredits?: number;
  suggestedTier?: CreditTier;
}

export type GatedOperation = keyof typeof CREDIT_COSTS;

// ============================================================================
// ERROR CLASSES
// ============================================================================

export class InsufficientCreditsError extends Error {
  constructor(
    public readonly required: number,
    public readonly available: number,
    public readonly operation: string
  ) {
    super(`Insufficient credits: required ${required}, available ${available}`);
    this.name = 'InsufficientCreditsError';
  }
}

export class FeatureNotAvailableError extends Error {
  constructor(
    public readonly feature: string,
    public readonly tier: CreditTier
  ) {
    super(`Feature '${feature}' not available in '${tier}' tier`);
    this.name = 'FeatureNotAvailableError';
  }
}

// ============================================================================
// CREDIT GATING FUNCTIONS
// ============================================================================

/**
 * Check if user can afford an operation
 * Returns a result object with allowed status and details
 */
export function checkCredits(operation: GatedOperation, quantity: number = 1): CreditGateResult {
  const cost = CREDIT_COSTS[operation];
  if (cost === undefined) {
    log.warn('Unknown operation for credit check', { operation });
    return {
      allowed: false,
      reason: 'Unknown operation',
    };
  }

  const totalCost = cost * quantity;
  const available = creditsStore.getAvailableCredits();

  if (available >= totalCost) {
    return {
      allowed: true,
      requiredCredits: totalCost,
      availableCredits: available,
    };
  }

  // Suggest upgrade tier
  const currentTier = creditsStore.state.balance.tier;
  const suggestedTier = getSuggestedTier(currentTier);

  return {
    allowed: false,
    reason: 'Insufficient credits',
    requiredCredits: totalCost,
    availableCredits: available,
    suggestedTier,
  };
}

/**
 * Check if user has access to a feature based on tier
 */
export function checkFeatureAccess(feature: string): CreditGateResult {
  const hasAccess = creditsStore.hasFeatureAccess(feature);

  if (hasAccess) {
    return { allowed: true };
  }

  const currentTier = creditsStore.state.balance.tier;
  const suggestedTier = getSuggestedTier(currentTier);

  return {
    allowed: false,
    reason: `Feature '${feature}' not available in '${currentTier}' tier`,
    suggestedTier,
  };
}

/**
 * Reserve credits for an operation
 * Throws InsufficientCreditsError if not enough credits
 * Returns an operation ID that must be used to confirm or cancel
 */
export function reserveCredits(operation: GatedOperation, quantity: number = 1): string {
  const cost = CREDIT_COSTS[operation];
  if (cost === undefined) {
    throw new Error(`Unknown operation: ${operation}`);
  }

  const totalCost = cost * quantity;
  const operationId = generateId();

  const success = creditsStore.reserveCredits(operationId, totalCost);

  if (!success) {
    const available = creditsStore.getAvailableCredits();
    throw new InsufficientCreditsError(totalCost, available, operation);
  }

  log.info('Credits reserved', { operationId, operation, credits: totalCost });
  return operationId;
}

/**
 * Confirm credit usage after successful operation
 */
export function confirmCredits(
  operationId: string,
  operation: GatedOperation,
  relatedId?: string,
  actualCreditsUsed?: number
): void {
  creditsStore.confirmUsage(operationId, actualCreditsUsed);

  // Record usage in history
  const cost = actualCreditsUsed ?? CREDIT_COSTS[operation];
  creditsStore.recordUsage({
    operation: mapOperationToUsageType(operation),
    creditsUsed: cost,
    relatedId,
    description: getOperationDescription(operation),
  });

  log.info('Credits confirmed', { operationId, operation, credits: cost });
}

/**
 * Cancel credit reservation if operation failed
 */
export function cancelCredits(operationId: string): void {
  creditsStore.cancelReservation(operationId);
  log.info('Credit reservation cancelled', { operationId });
}

/**
 * Wrapper for async operations with automatic credit management
 * Reserves credits before operation, confirms on success, cancels on failure
 */
export async function withCredits<T>(
  operation: GatedOperation,
  fn: () => Promise<T>,
  quantity: number = 1,
  relatedId?: string
): Promise<T> {
  const operationId = reserveCredits(operation, quantity);

  try {
    const result = await fn();
    confirmCredits(operationId, operation, relatedId);
    return result;
  } catch (error) {
    cancelCredits(operationId);
    throw error;
  }
}

/**
 * Show upgrade modal with context
 */
export function showUpgradePrompt(operation: GatedOperation, quantity: number = 1): void {
  const cost = CREDIT_COSTS[operation];
  const totalCost = cost * quantity;
  const available = creditsStore.getAvailableCredits();
  const currentTier = creditsStore.state.balance.tier;
  const suggestedTier = getSuggestedTier(currentTier);

  creditsStore.showUpgrade({
    requiredCredits: totalCost,
    currentBalance: available,
    suggestedTier,
    operation: getOperationDescription(operation),
  });
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function getSuggestedTier(currentTier: CreditTier): CreditTier {
  switch (currentTier) {
    case 'free':
      return 'starter';
    case 'starter':
      return 'pro';
    case 'pro':
      return 'enterprise';
    case 'enterprise':
      return 'enterprise';
    default:
      return 'starter';
  }
}

function getOperationDescription(operation: GatedOperation): string {
  switch (operation) {
    case 'portal_scan':
      return 'Portal scan';
    case 'job_evaluation':
      return 'Full job evaluation (6 blocks)';
    case 'quick_evaluation':
      return 'Quick job evaluation (A+B)';
    case 'resume_mutation':
      return 'Resume mutation/tailoring';
    case 'cover_letter':
      return 'Cover letter generation';
    case 'ats_pdf':
      return 'ATS-optimized PDF export';
    case 'batch_discount':
      return 'Batch operation discount';
    default:
      return operation;
  }
}

function mapOperationToUsageType(
  operation: GatedOperation
): 'scan' | 'evaluate' | 'quick_evaluate' | 'resume_gen' | 'cover_letter' | 'ats_pdf' {
  switch (operation) {
    case 'portal_scan':
      return 'scan';
    case 'job_evaluation':
      return 'evaluate';
    case 'quick_evaluation':
      return 'quick_evaluate';
    case 'resume_mutation':
      return 'resume_gen';
    case 'cover_letter':
      return 'cover_letter';
    case 'ats_pdf':
      return 'ats_pdf';
    default:
      return 'evaluate';
  }
}

// ============================================================================
// CONVENIENCE FUNCTIONS (for common operations)
// ============================================================================

/**
 * Gate a resume mutation operation
 */
export async function gateResumeMutation<T>(fn: () => Promise<T>, variantId?: string): Promise<T> {
  return withCredits('resume_mutation', fn, 1, variantId);
}

/**
 * Gate a cover letter generation
 */
export async function gateCoverLetter<T>(fn: () => Promise<T>, jobId?: string): Promise<T> {
  return withCredits('cover_letter', fn, 1, jobId);
}

/**
 * Gate a job evaluation
 */
export async function gateJobEvaluation<T>(
  fn: () => Promise<T>,
  jobId: string,
  isQuick: boolean = false
): Promise<T> {
  const operation = isQuick ? 'quick_evaluation' : 'job_evaluation';
  return withCredits(operation, fn, 1, jobId);
}

/**
 * Gate an ATS PDF export
 */
export async function gateATSPDF<T>(fn: () => Promise<T>, resumeId?: string): Promise<T> {
  return withCredits('ats_pdf', fn, 1, resumeId);
}

/**
 * Gate a portal scan
 */
export async function gatePortalScan<T>(fn: () => Promise<T>, targetId?: string): Promise<T> {
  return withCredits('portal_scan', fn, 1, targetId);
}
