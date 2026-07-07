/**
 * Onboarding Storage - localStorage persistence for onboarding state
 *
 * Uses the existing StorageService pattern (backup before write, Zod validation,
 * never silent reset). Each app creates its own storage instance with its key.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { StorageService } from '@shared/sync/storage/StorageService';
import type { OnboardingState } from './onboarding-types';
import {
  OnboardingStateSchema,
  createDefaultOnboardingState,
  onboardingMigrations,
  CURRENT_ONBOARDING_VERSION,
} from './onboarding-schema';

// =============================================================================
// FACTORY
// =============================================================================

/**
 * Create a StorageService instance for onboarding state.
 *
 * Each app calls this with its own storage key:
 *   const storage = createOnboardingStorage('tempo_onboarding');
 *
 * The storage service provides:
 * - Backup before every write
 * - Zod schema validation on read
 * - Migration pipeline for schema evolution
 * - Never silently resets data
 */
export function createOnboardingStorage(key: string): StorageService<OnboardingState> {
  return new StorageService<OnboardingState>({
    key,
    schema: OnboardingStateSchema,
    defaultValue: createDefaultOnboardingState,
    migrations: onboardingMigrations,
    currentVersion: CURRENT_ONBOARDING_VERSION,
    versionField: 'version',
  });
}
