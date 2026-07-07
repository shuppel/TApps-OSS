/**
 * Search History and Favorites for Apply module
 *
 * Stores recent searches and favorite searches for quick access.
 * Synced via the tenure sync system.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { loadFromEngine, saveWithBackupEngine } from '@shared/sync'

/**
 * Single search entry in history
 */
export const SearchHistoryEntrySchema = z.object({
  id: z.string(), // UUID
  query: z.string(),
  location: z.string().optional(),
  remoteOnly: z.boolean().optional(),
  datePosted: z.enum(['all', 'today', '3days', 'week', 'month']).optional(),
  employmentType: z.enum(['all', 'fulltime', 'parttime', 'contract', 'intern']).optional(),
  timestamp: z.string(), // ISO date
  resultCount: z.number().optional(),
});

export type SearchHistoryEntry = z.infer<typeof SearchHistoryEntrySchema>;

/**
 * Favorite search with user-defined name
 */
export const FavoriteSearchSchema = z.object({
  id: z.string(), // UUID
  name: z.string(), // User-defined name
  query: z.string(),
  location: z.string().optional(),
  remoteOnly: z.boolean().optional(),
  datePosted: z.enum(['all', 'today', '3days', 'week', 'month']).optional(),
  employmentType: z.enum(['all', 'fulltime', 'parttime', 'contract', 'intern']).optional(),
  createdAt: z.string(), // ISO date
});

export type FavoriteSearch = z.infer<typeof FavoriteSearchSchema>;

const ENGINE_PATHS = {
  searchHistory: 'tenure.apply.searchHistory',
  favoriteSearches: 'tenure.apply.favoriteSearches',
  appliedJobs: 'tenure.apply.appliedJobs',
} as const;

/**
 * Load search history from engine storage
 */
export function loadSearchHistory(): SearchHistoryEntry[] {
  const raw = loadFromEngine<unknown[]>(ENGINE_PATHS.searchHistory, [], false);
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      const result = SearchHistoryEntrySchema.safeParse(entry);
      return result.success ? result.data : null;
    })
    .filter((entry): entry is SearchHistoryEntry => entry !== null);
}

/**
 * Save search history to storage
 */
export function saveSearchHistory(history: SearchHistoryEntry[]): void {
  saveWithBackupEngine(ENGINE_PATHS.searchHistory, history);
}

/**
 * Add a search to history (maintains max 50 entries, removes duplicates)
 */
export function addToSearchHistory(
  query: string,
  location: string | undefined,
  remoteOnly: boolean,
  datePosted: 'all' | 'today' | '3days' | 'week' | 'month',
  employmentType: 'all' | 'fulltime' | 'parttime' | 'contract' | 'intern',
  resultCount?: number
): void {
  const history = loadSearchHistory();

  // Create new entry
  const newEntry: SearchHistoryEntry = {
    id: crypto.randomUUID(),
    query,
    location: location || undefined,
    remoteOnly,
    datePosted,
    employmentType,
    timestamp: new Date().toISOString(),
    resultCount,
  };

  // Remove duplicate (same query + location)
  const filtered = history.filter(
    (h) => !(h.query === query && h.location === (location || undefined))
  );

  // Add to front and limit to 50
  const updated = [newEntry, ...filtered].slice(0, 50);

  saveSearchHistory(updated);
}

/**
 * Load favorite searches from engine storage
 */
export function loadFavoriteSearches(): FavoriteSearch[] {
  const raw = loadFromEngine<unknown[]>(ENGINE_PATHS.favoriteSearches, [], false);
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      const result = FavoriteSearchSchema.safeParse(entry);
      return result.success ? result.data : null;
    })
    .filter((entry): entry is FavoriteSearch => entry !== null);
}

/**
 * Save favorite searches
 */
export function saveFavoriteSearches(favorites: FavoriteSearch[]): void {
  saveWithBackupEngine(ENGINE_PATHS.favoriteSearches, favorites);
}

/**
 * Add a favorite search
 */
export function addFavoriteSearch(
  name: string,
  query: string,
  location: string | undefined,
  remoteOnly: boolean,
  datePosted: 'all' | 'today' | '3days' | 'week' | 'month',
  employmentType: 'all' | 'fulltime' | 'parttime' | 'contract' | 'intern'
): FavoriteSearch {
  const favorites = loadFavoriteSearches();

  const newFavorite: FavoriteSearch = {
    id: crypto.randomUUID(),
    name,
    query,
    location: location || undefined,
    remoteOnly,
    datePosted,
    employmentType,
    createdAt: new Date().toISOString(),
  };

  saveFavoriteSearches([...favorites, newFavorite]);
  return newFavorite;
}

/**
 * Remove a favorite search
 */
export function removeFavoriteSearch(id: string): void {
  const favorites = loadFavoriteSearches();
  saveFavoriteSearches(favorites.filter((f) => f.id !== id));
}

/**
 * Load applied jobs set from engine storage
 */
export function loadAppliedJobs(): Set<string> {
  const raw = loadFromEngine<unknown[]>(ENGINE_PATHS.appliedJobs, [], false);
  if (!Array.isArray(raw)) return new Set();
  return new Set(raw.filter((id): id is string => typeof id === 'string'));
}

/**
 * Save applied jobs
 */
export function saveAppliedJobs(appliedJobs: Set<string>): void {
  saveWithBackupEngine(ENGINE_PATHS.appliedJobs, [...appliedJobs]);
}

/**
 * Mark a job as applied
 */
export function markJobAsApplied(jobId: string): void {
  const applied = loadAppliedJobs();
  applied.add(jobId);
  saveAppliedJobs(applied);
}

/**
 * Check if a job has been applied to
 */
export function isJobApplied(jobId: string): boolean {
  return loadAppliedJobs().has(jobId);
}
