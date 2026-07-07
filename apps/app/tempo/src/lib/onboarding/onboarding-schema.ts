/**
 * Onboarding Schema - Zod validation for persisted onboarding state
 *
 * Follows existing StorageService validation patterns:
 * - Zod schema for all persisted data
 * - Default values for new installations
 * - Migration support for schema evolution
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import type { OnboardingState } from './onboarding-types';

// =============================================================================
// SCHEMAS
// =============================================================================

export const StepStateSchema = z.object({
  completed: z.boolean(),
  completedAt: z.string().optional(),
  dismissed: z.boolean(),
  dismissedAt: z.string().optional(),
  viewCount: z.number().int().min(0),
});

export const PremiumSpotlightStateSchema = z.object({
  seen: z.boolean(),
  dismissed: z.boolean(),
  convertedAt: z.string().optional(),
});

export const OnboardingStateSchema = z.object({
  version: z.number().int().min(1),
  walkthroughOffered: z.boolean(),
  walkthroughAccepted: z.boolean(),
  steps: z.record(z.string(), StepStateSchema),
  milestones: z.record(z.string(), z.number().int().min(0)),
  premiumSpotlights: z.record(z.string(), PremiumSpotlightStateSchema),
  completedAt: z.string().optional(),
  skippedAt: z.string().optional(),
  groupWalkthroughs: z.record(z.string(), z.boolean()),
});

// =============================================================================
// DEFAULTS
// =============================================================================

export const CURRENT_ONBOARDING_VERSION = 1;

export function createDefaultOnboardingState(): OnboardingState {
  return {
    version: CURRENT_ONBOARDING_VERSION,
    walkthroughOffered: false,
    walkthroughAccepted: false,
    steps: {},
    milestones: {},
    premiumSpotlights: {},
    groupWalkthroughs: {},
  };
}

/**
 * Create a state object representing an existing user who should skip onboarding.
 * All steps are pre-marked as completed, milestones start at 0.
 */
export function createExistingUserState(): OnboardingState {
  return {
    version: CURRENT_ONBOARDING_VERSION,
    walkthroughOffered: true,
    walkthroughAccepted: false,
    steps: {},
    milestones: {},
    premiumSpotlights: {},
    completedAt: new Date().toISOString(),
    skippedAt: new Date().toISOString(),
    groupWalkthroughs: {},
  };
}

// =============================================================================
// MIGRATIONS
// =============================================================================

/**
 * Migration pipeline for onboarding state.
 * Add new migrations here as the schema evolves.
 *
 * Each migration receives the raw parsed data and the stored version number,
 * and returns the migrated version. Migrations run in order.
 */
export const onboardingMigrations: Array<(data: unknown, version?: number) => unknown> = [
  // Migration 1→2 would go here when needed:
  // (data, version) => {
  //   if (version && version >= 2) return data;
  //   const migrated = { ...(data as Record<string, unknown>) };
  //   migrated.newField = 'default';
  //   migrated.version = 2;
  //   return migrated;
  // },
];
