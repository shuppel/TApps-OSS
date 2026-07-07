/**
 * Labor Market Snapshot API
 * Cloudflare Pages Function for GET /api/labor-market/snapshot
 *
 * Returns the current cached labor market snapshot from D1.
 * This data is populated by the labor-market-cron worker daily at 5am EST.
 *
 * Response format matches the LaborMarketSnapshot interface from src/types/bls.types.ts
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createLogger } from '../../lib/logger';

const log = createLogger('LaborMarketSnapshot');

// =============================================================================
// TYPES
// =============================================================================

interface Env {
  BILLING_DB: D1Database;
}

interface SnapshotRow {
  id: string;
  period: string;
  national_unemployment_rate: number;
  unemployment_rate_change: number;
  total_employment: number;
  monthly_job_change: number;
  labor_force_participation_rate: number;
  job_openings: number;
  quits_rate: number;
  inflation: number;
  market_condition: 'strong' | 'moderate' | 'weak' | 'uncertain';
  highlights: string; // JSON array
  bls_data_period: string;
  fetched_at: number;
  created_at: number;
}

interface LaborMarketSnapshot {
  period: string;
  nationalUnemploymentRate: number;
  unemploymentRateChange: number;
  totalEmployment: number;
  monthlyJobChange: number;
  laborForceParticipationRate: number;
  jobOpenings: number;
  quitsRate: number;
  inflation: number;
  marketCondition: 'strong' | 'moderate' | 'weak' | 'uncertain';
  highlights: string[];
}

// =============================================================================
// CORS HEADERS
// =============================================================================

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

// =============================================================================
// REQUEST HANDLERS
// =============================================================================

/**
 * Handles OPTIONS preflight requests for CORS
 */
export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: corsHeaders });
}

/**
 * Handles GET requests to fetch the current labor market snapshot
 */
export async function onRequestGet(context: { request: Request; env: Env }): Promise<Response> {
  const { env } = context;

  log.info('Fetching current labor market snapshot');

  try {
    // Get the current snapshot from D1
    const row = await env.BILLING_DB.prepare(
      `SELECT 
        id, period, national_unemployment_rate, unemployment_rate_change,
        total_employment, monthly_job_change, labor_force_participation_rate,
        job_openings, quits_rate, inflation, market_condition, highlights,
        bls_data_period, fetched_at, created_at
       FROM labor_market_snapshots
       WHERE is_current = 1
       LIMIT 1`
    ).first<SnapshotRow>();

    if (!row) {
      log.warn('No current snapshot found');
      return new Response(
        JSON.stringify({
          success: false,
          error: 'No labor market data available. Data is updated daily at 5am EST on weekdays.',
        }),
        {
          status: 404,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }

    // Transform to camelCase response format
    const snapshot: LaborMarketSnapshot = {
      period: row.period,
      nationalUnemploymentRate: row.national_unemployment_rate,
      unemploymentRateChange: row.unemployment_rate_change,
      totalEmployment: row.total_employment,
      monthlyJobChange: row.monthly_job_change,
      laborForceParticipationRate: row.labor_force_participation_rate,
      jobOpenings: row.job_openings,
      quitsRate: row.quits_rate,
      inflation: row.inflation,
      marketCondition: row.market_condition,
      highlights: JSON.parse(row.highlights || '[]'),
    };

    // Calculate data freshness
    const fetchedAtDate = new Date(row.fetched_at);
    const ageMs = Date.now() - row.fetched_at;
    const ageHours = Math.floor(ageMs / (1000 * 60 * 60));

    log.info('Snapshot retrieved', {
      period: snapshot.period,
      fetchedAt: fetchedAtDate.toISOString(),
      ageHours,
    });

    return new Response(
      JSON.stringify({
        success: true,
        data: snapshot,
        meta: {
          blsDataPeriod: row.bls_data_period,
          fetchedAt: fetchedAtDate.toISOString(),
          ageHours,
          cached: true,
        },
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'public, max-age=3600', // Cache for 1 hour
          ...corsHeaders,
        },
      }
    );
  } catch (error) {
    log.error('Failed to fetch snapshot', error);

    return new Response(
      JSON.stringify({
        success: false,
        error: 'Failed to retrieve labor market data. Please try again later.',
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }
}
