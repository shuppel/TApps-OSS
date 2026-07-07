/**
 * MilestoneToast - Achievement celebration notifications
 *
 * Uses the existing tempoToast infrastructure to show milestone celebrations.
 * This file provides a helper function to trigger milestone toasts with
 * appropriate styling — it's not a component itself, but a function called
 * by the TempoOnboardingProvider when milestones are reached.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { tempoToast } from '../ui/toast-store';

// =============================================================================
// TYPES
// =============================================================================

interface MilestoneToastConfig {
  title: string;
  description: string;
}

// =============================================================================
// MILESTONE TOAST FUNCTION
// =============================================================================

/**
 * Show a milestone celebration toast.
 *
 * Uses the existing Tempo toast system with a success type
 * and extended duration for milestone achievements.
 * Formats title + description into a single message string.
 */
export function showMilestoneToast(config: MilestoneToastConfig): void {
  tempoToast.show({
    type: 'success',
    message: `${config.title} — ${config.description}`,
    duration: 6000, // Longer than default for milestone celebration
  });
}
