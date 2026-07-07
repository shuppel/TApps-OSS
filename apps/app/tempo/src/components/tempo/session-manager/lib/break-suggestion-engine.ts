/**
 * Break Suggestion Engine
 *
 * Handles selection, rotation, and scheduling of break suggestions.
 * Ensures no repeats within a break, balanced category distribution,
 * and appropriate pacing for short vs long breaks.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  type BreakSuggestion,
  type BreakCategory,
  getSuggestionsForBreak,
} from './break-suggestions';

/** Rotation timing configuration */
export const ROTATION_CONFIG = {
  /** Delay before first suggestion appears (ms) - let user settle in */
  INITIAL_DELAY_MS: 3000,
  /** How long each suggestion is displayed during short breaks (ms) */
  SHORT_BREAK_INTERVAL_MS: 60_000,
  /** How long each suggestion is displayed during long breaks (ms) */
  LONG_BREAK_INTERVAL_MS: 90_000,
  /** Duration of crossfade transition between suggestions (ms) */
  FADE_DURATION_MS: 2000,
} as const;

/**
 * Creates a shuffled rotation of suggestions for a break session.
 * Uses Fisher-Yates shuffle with category balancing - ensures categories
 * are interleaved rather than clustered.
 *
 * @param breakType - 'short' or 'long'
 * @param enabledCategories - Optional set of enabled categories
 * @returns Array of suggestions in display order
 */
export function createBreakRotation(
  breakType: 'short' | 'long',
  enabledCategories?: Set<BreakCategory>
): BreakSuggestion[] {
  const available = getSuggestionsForBreak(breakType, enabledCategories);

  if (available.length === 0) return [];

  // Group by category
  const byCategory = new Map<BreakCategory, BreakSuggestion[]>();
  for (const suggestion of available) {
    const existing = byCategory.get(suggestion.category) ?? [];
    existing.push(suggestion);
    byCategory.set(suggestion.category, existing);
  }

  // Shuffle within each category
  for (const [, suggestions] of byCategory) {
    shuffleInPlace(suggestions);
  }

  // Interleave categories: round-robin through categories, picking one from each
  const result: BreakSuggestion[] = [];
  const categories = [...byCategory.keys()];
  shuffleInPlace(categories); // Randomize category order too

  let exhaustedCount = 0;
  const categoryIndices = new Map<BreakCategory, number>();
  categories.forEach((cat) => categoryIndices.set(cat, 0));

  while (exhaustedCount < categories.length) {
    exhaustedCount = 0;
    for (const cat of categories) {
      const catSuggestions = byCategory.get(cat)!;
      const idx = categoryIndices.get(cat)!;
      if (idx < catSuggestions.length) {
        result.push(catSuggestions[idx]);
        categoryIndices.set(cat, idx + 1);
      } else {
        exhaustedCount++;
      }
    }
  }

  return result;
}

/**
 * Calculate how many suggestions will be shown during a break.
 *
 * @param breakDurationSeconds - Break duration in seconds
 * @param breakType - 'short' or 'long'
 * @returns Expected number of suggestions
 */
export function estimateSuggestionCount(
  breakDurationSeconds: number,
  breakType: 'short' | 'long'
): number {
  const intervalMs =
    breakType === 'short'
      ? ROTATION_CONFIG.SHORT_BREAK_INTERVAL_MS
      : ROTATION_CONFIG.LONG_BREAK_INTERVAL_MS;

  const availableMs = breakDurationSeconds * 1000 - ROTATION_CONFIG.INITIAL_DELAY_MS;

  if (availableMs <= 0) return 1;

  // First suggestion + subsequent rotations
  return 1 + Math.floor(availableMs / intervalMs);
}

/**
 * Fisher-Yates shuffle, mutates array in place.
 */
function shuffleInPlace<T>(arr: T[]): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}
