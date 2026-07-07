/**
 * useCreditGate - SolidJS hook for credit gating
 *
 * Provides reactive credit checks and gating for UI components.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createMemo } from 'solid-js';
import { creditsStore } from '../stores/credits.store';
import {
  checkCredits,
  checkFeatureAccess,
  showUpgradePrompt,
  gateResumeMutation,
  gateCoverLetter,
  gateJobEvaluation,
  gateATSPDF,
  gatePortalScan,
  type GatedOperation,
  type CreditGateResult,
} from './credit-gate';

// ============================================================================
// TYPES
// ============================================================================

export interface UseCreditGateReturn {
  // State
  availableCredits: () => number;
  tier: () => string;
  canAfford: (operation: GatedOperation, quantity?: number) => boolean;
  hasFeature: (feature: string) => boolean;

  // Actions
  checkOperation: (operation: GatedOperation, quantity?: number) => CreditGateResult;
  checkFeature: (feature: string) => CreditGateResult;
  promptUpgrade: (operation: GatedOperation, quantity?: number) => void;

  // Gating wrappers
  gateResumeMutation: typeof gateResumeMutation;
  gateCoverLetter: typeof gateCoverLetter;
  gateJobEvaluation: typeof gateJobEvaluation;
  gateATSPDF: typeof gateATSPDF;
  gatePortalScan: typeof gatePortalScan;
}

// ============================================================================
// HOOK
// ============================================================================

/**
 * Hook for credit gating in SolidJS components
 *
 * @example
 * ```tsx
 * const creditGate = useCreditGate();
 *
 * const handleMutate = async () => {
 *   if (!creditGate.canAfford('resume_mutation')) {
 *     creditGate.promptUpgrade('resume_mutation');
 *     return;
 *   }
 *
 *   await creditGate.gateResumeMutation(async () => {
 *     return mutationService.mutateResume(request);
 *   });
 * };
 * ```
 */
export function useCreditGate(): UseCreditGateReturn {
  // Reactive memos
  const availableCredits = createMemo(() => creditsStore.getAvailableCredits());
  const tier = createMemo(() => creditsStore.state.balance.tier);

  // Functions
  const canAfford = (operation: GatedOperation, quantity: number = 1): boolean => {
    return creditsStore.canAfford(operation, quantity);
  };

  const hasFeature = (feature: string): boolean => {
    return creditsStore.hasFeatureAccess(feature);
  };

  const checkOperation = (operation: GatedOperation, quantity: number = 1): CreditGateResult => {
    return checkCredits(operation, quantity);
  };

  const checkFeature = (feature: string): CreditGateResult => {
    return checkFeatureAccess(feature);
  };

  const promptUpgrade = (operation: GatedOperation, quantity: number = 1): void => {
    showUpgradePrompt(operation, quantity);
  };

  return {
    // State
    availableCredits,
    tier,
    canAfford,
    hasFeature,

    // Actions
    checkOperation,
    checkFeature,
    promptUpgrade,

    // Gating wrappers
    gateResumeMutation,
    gateCoverLetter,
    gateJobEvaluation,
    gateATSPDF,
    gatePortalScan,
  };
}

// ============================================================================
// INTEGRATION EXAMPLE
// ============================================================================

/**
 * Example of how to integrate credit gating into existing Prepare components:
 *
 * ```tsx
 * // In PrepareApp.tsx or MutationPanel.tsx
 *
 * import { useCreditGate } from '../apply/utils/use-credit-gate';
 *
 * export const MutationPanel: Component = () => {
 *   const creditGate = useCreditGate();
 *
 *   const handleMutateClick = async (params: MutationParams) => {
 *     // Check before attempting
 *     const check = creditGate.checkOperation('resume_mutation');
 *     if (!check.allowed) {
 *       creditGate.promptUpgrade('resume_mutation');
 *       return;
 *     }
 *
 *     setIsLoading(true);
 *
 *     try {
 *       // Wrap the mutation call with credit gating
 *       const result = await creditGate.gateResumeMutation(async () => {
 *         const request = prepareMutationRequest(resume, params);
 *         return await mutationService.mutateResume(request);
 *       }, variantId);
 *
 *       setMutationResult(result);
 *     } catch (error) {
 *       if (error instanceof InsufficientCreditsError) {
 *         creditGate.promptUpgrade('resume_mutation');
 *       } else {
 *         setError(error.message);
 *       }
 *     } finally {
 *       setIsLoading(false);
 *     }
 *   };
 *
 *   return (
 *     <div>
 *       <CreditMeter
 *         showDetails={true}
 *         currentTheme={theme}
 *         onUpgradeClick={() => creditGate.promptUpgrade('resume_mutation')}
 *       />
 *
 *       <button
 *         onClick={handleMutateClick}
 *         disabled={!creditGate.canAfford('resume_mutation')}
 *       >
 *         Mutate Resume ({CREDIT_COSTS.resume_mutation} credits)
 *       </button>
 *     </div>
 *   );
 * };
 * ```
 *
 * ```tsx
 * // In CoverLetterPanel.tsx
 *
 * import { useCreditGate } from '../apply/utils/use-credit-gate';
 *
 * export const CoverLetterPanel: Component = (props) => {
 *   const creditGate = useCreditGate();
 *
 *   const handleGenerateCoverLetter = async () => {
 *     if (!creditGate.canAfford('cover_letter')) {
 *       creditGate.promptUpgrade('cover_letter');
 *       return;
 *     }
 *
 *     try {
 *       const result = await creditGate.gateCoverLetter(async () => {
 *         return await coverLetterService.generate(params);
 *       }, jobId);
 *
 *       props.onSuccess(result);
 *     } catch (error) {
 *       // Handle error
 *     }
 *   };
 *
 *   return (
 *     <div>
 *       <Show when={!creditGate.canAfford('cover_letter')}>
 *         <UpgradePrompt operation="cover_letter" />
 *       </Show>
 *     </div>
 *   );
 * };
 * ```
 */
