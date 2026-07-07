/**
 * Centralized Stripe Configuration
 *
 * Single source of truth for Stripe client initialization, price IDs,
 * and environment-based secret selection.
 *
 * Price IDs are read from environment variables (Cloudflare Workers env).
 *
 * Usage:
 *   import { getStripeClient, getWebhookSecret, getStripePrices } from '../lib/stripe';
 *   const stripe = getStripeClient(env);
 *   const prices = getStripePrices(env);
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import Stripe from 'stripe';
import { billingLog } from './logger';

// ============================================================================
// TYPES
// ============================================================================

export interface StripeEnv {
  TACO_ENV?: string;

  // Same env var name in both environments; different values per Cloudflare Pages env
  // Production: sk_live_xxx / whsec_xxx (live)
  // Staging:    sk_test_xxx / whsec_xxx (test)
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;

  // Price IDs (set in Cloudflare Pages environment variables)
  // Different price IDs per environment (test vs live Stripe products)
  STRIPE_PRICE_TACO_CLUB_MONTHLY?: string;
  STRIPE_PRICE_TACO_CLUB_YEARLY?: string;
  STRIPE_PRICE_TACO_CLUB_LIFETIME?: string;
  STRIPE_PRICE_SYNC_MONTHLY?: string;
  STRIPE_PRICE_SYNC_YEARLY?: string;
  STRIPE_PRICE_TEMPO_EXTRAS_MONTHLY?: string;
  STRIPE_PRICE_TEMPO_EXTRAS_YEARLY?: string;
  STRIPE_PRICE_TENURE_EXTRAS_MONTHLY?: string;
  STRIPE_PRICE_TENURE_EXTRAS_YEARLY?: string;
  STRIPE_PRICE_TEMPO_EXTRAS_MONTHLY_CLUB?: string;
  STRIPE_PRICE_TEMPO_EXTRAS_YEARLY_CLUB?: string;
  STRIPE_PRICE_TENURE_EXTRAS_MONTHLY_CLUB?: string;
  STRIPE_PRICE_TENURE_EXTRAS_YEARLY_CLUB?: string;
  STRIPE_PRICE_BRAIN_GATE_MONTHLY?: string;
  STRIPE_PRICE_BRAIN_GATE_YEARLY?: string;
  STRIPE_PRICE_CELANDER_EXTRAS_MONTHLY?: string;
  STRIPE_PRICE_CELANDER_EXTRAS_YEARLY?: string;
  STRIPE_PRICE_CELANDER_EXTRAS_MONTHLY_CLUB?: string;
  STRIPE_PRICE_CELANDER_EXTRAS_YEARLY_CLUB?: string;
}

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
// ENVIRONMENT HELPERS
// ============================================================================

/**
 * Check if we're in production environment
 */
export function isProduction(env: StripeEnv): boolean {
  return env.TACO_ENV === 'production';
}

/**
 * Get the Stripe secret key from environment.
 *
 * Same env var name (STRIPE_SECRET_KEY) in all environments.
 * Production Cloudflare Pages env has sk_live_xxx, staging has sk_test_xxx.
 */
export function getStripeSecretKey(env: StripeEnv): string {
  if (!env.STRIPE_SECRET_KEY) {
    const envName = isProduction(env) ? 'production' : 'staging';
    throw new Error(`Missing STRIPE_SECRET_KEY for ${envName} environment`);
  }
  return env.STRIPE_SECRET_KEY;
}

/**
 * Get the webhook signing secret from environment.
 *
 * Same env var name (STRIPE_WEBHOOK_SECRET) in all environments.
 * Production Cloudflare Pages env has the live whsec_, staging has the test whsec_.
 */
export function getWebhookSecret(env: StripeEnv): string {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    const envName = isProduction(env) ? 'production' : 'staging';
    throw new Error(`Missing STRIPE_WEBHOOK_SECRET for ${envName} environment`);
  }
  return env.STRIPE_WEBHOOK_SECRET;
}

/**
 * Get configured Stripe client for the current environment
 */
export function getStripeClient(env: StripeEnv): Stripe {
  const secretKey = getStripeSecretKey(env);
  const isProd = isProduction(env);

  billingLog.debug(`Initializing Stripe client for ${isProd ? 'PRODUCTION' : 'TEST'} mode`);

  return new Stripe(secretKey, {
    apiVersion: '2025-12-15.clover',
  });
}

/**
 * Get price IDs from environment variables
 *
 * All price IDs should be set as STRIPE_PRICE_* environment variables
 * in Cloudflare Pages dashboard. Different values for preview vs production.
 */
export function getStripePrices(env: StripeEnv): StripePrices {
  return {
    TACO_CLUB_MONTHLY: env.STRIPE_PRICE_TACO_CLUB_MONTHLY || '',
    TACO_CLUB_YEARLY: env.STRIPE_PRICE_TACO_CLUB_YEARLY || '',
    TACO_CLUB_LIFETIME: env.STRIPE_PRICE_TACO_CLUB_LIFETIME || '',
    SYNC_MONTHLY: env.STRIPE_PRICE_SYNC_MONTHLY || '',
    SYNC_YEARLY: env.STRIPE_PRICE_SYNC_YEARLY || '',
    TEMPO_EXTRAS_MONTHLY: env.STRIPE_PRICE_TEMPO_EXTRAS_MONTHLY || '',
    TEMPO_EXTRAS_YEARLY: env.STRIPE_PRICE_TEMPO_EXTRAS_YEARLY || '',
    TENURE_EXTRAS_MONTHLY: env.STRIPE_PRICE_TENURE_EXTRAS_MONTHLY || '',
    TENURE_EXTRAS_YEARLY: env.STRIPE_PRICE_TENURE_EXTRAS_YEARLY || '',
    TEMPO_EXTRAS_MONTHLY_CLUB: env.STRIPE_PRICE_TEMPO_EXTRAS_MONTHLY_CLUB || '',
    TEMPO_EXTRAS_YEARLY_CLUB: env.STRIPE_PRICE_TEMPO_EXTRAS_YEARLY_CLUB || '',
    TENURE_EXTRAS_MONTHLY_CLUB: env.STRIPE_PRICE_TENURE_EXTRAS_MONTHLY_CLUB || '',
    TENURE_EXTRAS_YEARLY_CLUB: env.STRIPE_PRICE_TENURE_EXTRAS_YEARLY_CLUB || '',
    BRAIN_GATE_MONTHLY: env.STRIPE_PRICE_BRAIN_GATE_MONTHLY || '',
    BRAIN_GATE_YEARLY: env.STRIPE_PRICE_BRAIN_GATE_YEARLY || '',
    CELANDER_EXTRAS_MONTHLY: env.STRIPE_PRICE_CELANDER_EXTRAS_MONTHLY || '',
    CELANDER_EXTRAS_YEARLY: env.STRIPE_PRICE_CELANDER_EXTRAS_YEARLY || '',
    CELANDER_EXTRAS_MONTHLY_CLUB: env.STRIPE_PRICE_CELANDER_EXTRAS_MONTHLY_CLUB || '',
    CELANDER_EXTRAS_YEARLY_CLUB: env.STRIPE_PRICE_CELANDER_EXTRAS_YEARLY_CLUB || '',
  };
}

// ============================================================================
// PRICE TO PRODUCT MAPPING
// ============================================================================

/**
 * Map a Stripe price ID to a product name
 *
 * This function dynamically builds the mapping from env vars,
 * so it works with any price IDs configured in the environment.
 */
export function mapPriceToProduct(priceId: string | undefined, env: StripeEnv): string | null {
  if (!priceId) return null;

  const prices = getStripePrices(env);

  const priceMap: Record<string, string> = {
    [prices.TACO_CLUB_MONTHLY]: 'taco_club',
    [prices.TACO_CLUB_YEARLY]: 'taco_club',
    [prices.TACO_CLUB_LIFETIME]: 'taco_club',
    [prices.SYNC_MONTHLY]: 'sync',
    [prices.SYNC_YEARLY]: 'sync',
    [prices.TEMPO_EXTRAS_MONTHLY]: 'tempo_extras',
    [prices.TEMPO_EXTRAS_YEARLY]: 'tempo_extras',
    [prices.TEMPO_EXTRAS_MONTHLY_CLUB]: 'tempo_extras',
    [prices.TEMPO_EXTRAS_YEARLY_CLUB]: 'tempo_extras',
    [prices.TENURE_EXTRAS_MONTHLY]: 'tenure_extras',
    [prices.TENURE_EXTRAS_YEARLY]: 'tenure_extras',
    [prices.TENURE_EXTRAS_MONTHLY_CLUB]: 'tenure_extras',
    [prices.TENURE_EXTRAS_YEARLY_CLUB]: 'tenure_extras',
    [prices.BRAIN_GATE_MONTHLY]: 'brain_gate',
    [prices.BRAIN_GATE_YEARLY]: 'brain_gate',
    [prices.CELANDER_EXTRAS_MONTHLY]: 'celander_extras',
    [prices.CELANDER_EXTRAS_YEARLY]: 'celander_extras',
    [prices.CELANDER_EXTRAS_MONTHLY_CLUB]: 'celander_extras',
    [prices.CELANDER_EXTRAS_YEARLY_CLUB]: 'celander_extras',
  };

  return priceMap[priceId] || null;
}

/**
 * Check if a price ID is for TACo Club lifetime
 */
export function isTacoClubLifetime(priceId: string | undefined, env: StripeEnv): boolean {
  if (!priceId) return false;
  const prices = getStripePrices(env);
  return priceId === prices.TACO_CLUB_LIFETIME;
}

/**
 * Check if a price ID is for TACo Club monthly
 */
export function isTacoClubMonthly(priceId: string | undefined, env: StripeEnv): boolean {
  if (!priceId) return false;
  const prices = getStripePrices(env);
  return priceId === prices.TACO_CLUB_MONTHLY;
}

/**
 * Check if a price ID is for TACo Club yearly
 */
export function isTacoClubYearly(priceId: string | undefined, env: StripeEnv): boolean {
  if (!priceId) return false;
  const prices = getStripePrices(env);
  return priceId === prices.TACO_CLUB_YEARLY;
}
