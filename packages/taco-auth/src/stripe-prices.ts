/**
 * Stripe Price IDs for Frontend
 *
 * Price IDs are fetched at runtime from the backend API (/api/billing/prices).
 * The backend reads them from its own environment variables (STRIPE_PRICE_*).
 *
 * This eliminates the need for duplicate VITE_STRIPE_PRICE_* environment variables.
 * Price IDs are set ONCE in Cloudflare Pages backend env vars and served to both
 * backend and frontend from a single source of truth.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from './logger';

// ============================================================================
// TYPES
// ============================================================================

export interface StripePrices {
  TACO_CLUB_MONTHLY: string;
  TACO_CLUB_YEARLY: string;
  TACO_CLUB_LIFETIME: string;
  SYNC_MONTHLY: string;
  SYNC_YEARLY: string;
  TEMPO_EXTRAS_MONTHLY: string;
  TEMPO_EXTRAS_YEARLY: string;
  TENURE_EXTRAS_MONTHLY: string;
  TENURE_EXTRAS_YEARLY: string;
  TEMPO_EXTRAS_MONTHLY_CLUB: string;
  TEMPO_EXTRAS_YEARLY_CLUB: string;
  TENURE_EXTRAS_MONTHLY_CLUB: string;
  TENURE_EXTRAS_YEARLY_CLUB: string;
  BRAIN_GATE_MONTHLY: string;
  BRAIN_GATE_YEARLY: string;
  CELANDER_EXTRAS_MONTHLY: string;
  CELANDER_EXTRAS_YEARLY: string;
  CELANDER_EXTRAS_MONTHLY_CLUB: string;
  CELANDER_EXTRAS_YEARLY_CLUB: string;
}

// ============================================================================
// PRICE CACHE
// ============================================================================

let cachedPrices: StripePrices | null = null;
let cacheTimestamp = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes (matches server Cache-Control)

const EMPTY_PRICES: StripePrices = {
  TACO_CLUB_MONTHLY: '',
  TACO_CLUB_YEARLY: '',
  TACO_CLUB_LIFETIME: '',
  SYNC_MONTHLY: '',
  SYNC_YEARLY: '',
  TEMPO_EXTRAS_MONTHLY: '',
  TEMPO_EXTRAS_YEARLY: '',
  TENURE_EXTRAS_MONTHLY: '',
  TENURE_EXTRAS_YEARLY: '',
  TEMPO_EXTRAS_MONTHLY_CLUB: '',
  TEMPO_EXTRAS_YEARLY_CLUB: '',
  TENURE_EXTRAS_MONTHLY_CLUB: '',
  TENURE_EXTRAS_YEARLY_CLUB: '',
  BRAIN_GATE_MONTHLY: '',
  BRAIN_GATE_YEARLY: '',
  CELANDER_EXTRAS_MONTHLY: '',
  CELANDER_EXTRAS_YEARLY: '',
  CELANDER_EXTRAS_MONTHLY_CLUB: '',
  CELANDER_EXTRAS_YEARLY_CLUB: '',
};

// ============================================================================
// FETCH PRICES FROM BACKEND
// ============================================================================

/**
 * Fetch Stripe price IDs from the backend API.
 *
 * Caches the result for 5 minutes. Falls back to cached data on network errors.
 * This is the primary way to get price IDs - always use this for checkout flows.
 */
export async function fetchStripePrices(): Promise<StripePrices> {
  // Return cached if fresh
  if (cachedPrices && Date.now() - cacheTimestamp < CACHE_TTL) {
    return cachedPrices;
  }

  try {
    const response = await fetch('/api/billing/prices');

    if (!response.ok) {
      logger.billing.error('Failed to fetch prices from API', {
        status: response.status,
      });
      // Return cached prices if available, otherwise empty
      return cachedPrices || EMPTY_PRICES;
    }

    const data = await response.json();
    const prices = data.prices as StripePrices;

    // Validate the response has the expected shape
    if (!prices || typeof prices !== 'object' || !prices.SYNC_MONTHLY) {
      logger.billing.warn('Invalid prices response from API', { data });
      return cachedPrices || EMPTY_PRICES;
    }

    cachedPrices = prices;
    cacheTimestamp = Date.now();

    logger.billing.debug('Stripe prices loaded from API');
    return prices;
  } catch (error) {
    logger.billing.error('Network error fetching prices', error);
    // Return cached prices if available, otherwise empty
    return cachedPrices || EMPTY_PRICES;
  }
}

/**
 * Get cached prices synchronously.
 *
 * Returns cached prices if available, otherwise empty prices.
 * Call fetchStripePrices() first to populate the cache.
 *
 * Use this only when you need synchronous access and have already
 * called fetchStripePrices() earlier (e.g., on page load).
 */
export function getCachedStripePrices(): StripePrices {
  return cachedPrices || EMPTY_PRICES;
}

/**
 * Clear the price cache (e.g., on environment change).
 */
export function clearPriceCache(): void {
  cachedPrices = null;
  cacheTimestamp = 0;
}

// ============================================================================
// FEATURE TO PRICE MAPPING
// ============================================================================

export type PaywallFeature =
  | 'tenure_extras'
  | 'tempo_extras'
  | 'echoprax_extras'
  | 'brain_gate'
  | 'sync'
  | 'backup'
  | 'feedback_request'
  | 'celander_extras';

/**
 * Get the Stripe price ID for a given feature (defaults to monthly).
 *
 * Fetches prices from the backend API if not cached.
 * Use this in checkout flows where async is acceptable.
 */
export async function getPriceIdForFeature(feature: PaywallFeature): Promise<string> {
  const prices = await fetchStripePrices();

  switch (feature) {
    case 'tenure_extras':
      return prices.TENURE_EXTRAS_MONTHLY;
    case 'tempo_extras':
      return prices.TEMPO_EXTRAS_MONTHLY;
    case 'echoprax_extras':
      // Echoprax not launched yet - falls through to default
      return prices.SYNC_MONTHLY;
    case 'brain_gate':
      return prices.BRAIN_GATE_MONTHLY;
    case 'feedback_request':
      return prices.TENURE_EXTRAS_MONTHLY;
    case 'celander_extras':
      return prices.CELANDER_EXTRAS_MONTHLY;
    case 'sync':
    case 'backup':
      return prices.SYNC_MONTHLY;
    default:
      return prices.SYNC_MONTHLY;
  }
}
