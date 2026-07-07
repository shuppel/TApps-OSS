/**
 * Labor Market Cron Worker
 *
 * Scheduled worker that fetches BLS (Bureau of Labor Statistics) data daily
 * and caches it in D1 for the Labor Market API. This prevents each user from
 * hitting the BLS API directly (limited to 500 requests/day).
 *
 * Schedule: 5am EST (10am UTC) on weekdays (Mon-Fri)
 *
 * Series fetched:
 * - LNS14000000: Unemployment rate (seasonally adjusted)
 * - LNS12000000: Employed persons (thousands, seasonally adjusted)
 * - LNS11000000: Civilian labor force (thousands, seasonally adjusted)
 * - JTS00000000JOL: JOLTS job openings (thousands, seasonally adjusted)
 * - JTS00000000QUR: JOLTS quits rate (seasonally adjusted)
 * - CUUR0000SA0: CPI-U all items (not seasonally adjusted, 12-mo change)
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

interface Env {
  BILLING_DB: D1Database;
  BLS_API_KEY: string;
  TACO_ENV?: string;
}

// =============================================================================
// BLS SERIES CONFIGURATION
// =============================================================================

/**
 * BLS series IDs for the labor market snapshot.
 * These are universal data points - same for all users.
 */
const BLS_SERIES_IDS = {
  // Current Population Survey (CPS) - Employment Situation
  unemploymentRate: 'LNS14000000', // Unemployment rate, seasonally adjusted
  employedPersons: 'LNS12000000', // Employed persons (thousands), seasonally adjusted
  laborForce: 'LNS11000000', // Civilian labor force (thousands), seasonally adjusted
  unemployedPersons: 'LNS13000000', // Unemployed persons (thousands), seasonally adjusted

  // Job Openings and Labor Turnover Survey (JOLTS)
  jobOpenings: 'JTS000000000000000JOL', // Job openings level (thousands)
  quitsRate: 'JTS000000000000000QUR', // Quits rate

  // Consumer Price Index (CPI)
  cpiAllItems: 'CUUR0000SA0', // CPI-U all items, US city average
} as const;

const ALL_SERIES_IDS = Object.values(BLS_SERIES_IDS);

// =============================================================================
// BLS API TYPES
// =============================================================================

interface BlsApiResponse {
  status: string;
  responseTime: number;
  message: string[];
  Results?: {
    series: BlsSeriesResult[];
  };
}

interface BlsSeriesResult {
  seriesID: string;
  data: BlsDataPoint[];
}

interface BlsDataPoint {
  year: string;
  period: string;
  periodName: string;
  value: string;
  footnotes: Array<{ code: string; text: string }>;
  calculations?: {
    pct_changes?: Record<string, string>;
  };
}

// =============================================================================
// WORKER EXPORT
// =============================================================================

export default {
  /**
   * Scheduled handler - runs on cron trigger (5am EST weekdays)
   */
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    console.log(`[Labor Market Cron] Starting BLS data fetch at ${new Date().toISOString()}`);

    try {
      const result = await fetchAndCacheLaborMarketData(env);
      console.log(
        `[Labor Market Cron] Completed: ${result.seriesFetched} series fetched, snapshot ${result.snapshotCreated ? 'created' : 'failed'}`
      );
    } catch (error) {
      console.error('[Labor Market Cron] Error:', error);
      throw error;
    }
  },

  /**
   * HTTP handler - for manual testing only
   * In production, this worker only responds to scheduled triggers
   */
  async fetch(request: Request, env: Env): Promise<Response> {
    // Only allow in development/staging
    if (env.TACO_ENV !== 'development' && env.TACO_ENV !== 'staging') {
      return new Response('Not found', { status: 404 });
    }

    try {
      const result = await fetchAndCacheLaborMarketData(env);
      return new Response(JSON.stringify(result, null, 2), {
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (error) {
      return new Response(
        JSON.stringify({
          error: error instanceof Error ? error.message : 'Unknown error',
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
  },
};

// =============================================================================
// CORE LOGIC
// =============================================================================

interface FetchResult {
  seriesFetched: number;
  snapshotCreated: boolean;
  snapshotId: string | null;
  errors: string[];
  rawData?: Record<string, BlsDataPoint>;
}

async function fetchAndCacheLaborMarketData(env: Env): Promise<FetchResult> {
  const now = Date.now();
  const logId = crypto.randomUUID();

  // Start fetch log entry
  await env.BILLING_DB.prepare(
    `INSERT INTO labor_market_fetch_log (id, started_at, series_ids)
     VALUES (?, ?, ?)`
  )
    .bind(logId, now, JSON.stringify(ALL_SERIES_IDS))
    .run();

  const errors: string[] = [];
  let seriesFetched = 0;
  let snapshotCreated = false;
  let snapshotId: string | null = null;
  const rawData: Record<string, BlsDataPoint> = {};

  try {
    // Validate BLS API key
    if (!env.BLS_API_KEY) {
      throw new Error('BLS_API_KEY not configured');
    }

    // Fetch data from BLS API
    const currentYear = new Date().getFullYear();
    const blsResponse = await fetchFromBls(
      env.BLS_API_KEY,
      ALL_SERIES_IDS,
      currentYear - 1,
      currentYear
    );

    if (!blsResponse.Results?.series) {
      throw new Error('No series data in BLS response');
    }

    // Process each series
    for (const series of blsResponse.Results.series) {
      try {
        const latestPoint = getMostRecentDataPoint(series.data);
        if (!latestPoint) {
          errors.push(`No data for series ${series.seriesID}`);
          continue;
        }

        rawData[series.seriesID] = latestPoint;

        // Cache the raw series data
        await cacheSeries(env.BILLING_DB, series.seriesID, latestPoint, now);
        seriesFetched++;
      } catch (seriesError) {
        errors.push(
          `Series ${series.seriesID}: ${seriesError instanceof Error ? seriesError.message : 'Unknown error'}`
        );
      }
    }

    // Build and cache the snapshot if we have enough data
    if (seriesFetched >= 4) {
      // Need at least unemployment, employment, JOLTS, CPI
      snapshotId = await createSnapshot(env.BILLING_DB, rawData, now);
      snapshotCreated = snapshotId !== null;
    } else {
      errors.push(`Insufficient data: only ${seriesFetched} series fetched`);
    }

    // Update fetch log with success
    await env.BILLING_DB.prepare(
      `UPDATE labor_market_fetch_log 
       SET completed_at = ?, success = 1, series_fetched = ?, error_message = ?
       WHERE id = ?`
    )
      .bind(Date.now(), seriesFetched, errors.length > 0 ? errors.join('; ') : null, logId)
      .run();
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    errors.push(errorMessage);

    // Update fetch log with failure
    await env.BILLING_DB.prepare(
      `UPDATE labor_market_fetch_log 
       SET completed_at = ?, success = 0, series_fetched = ?, error_message = ?
       WHERE id = ?`
    )
      .bind(Date.now(), seriesFetched, errorMessage, logId)
      .run();
  }

  return {
    seriesFetched,
    snapshotCreated,
    snapshotId,
    errors,
    rawData: env.TACO_ENV === 'staging' ? rawData : undefined, // Only include in staging for debugging
  };
}

// =============================================================================
// BLS API COMMUNICATION
// =============================================================================

async function fetchFromBls(
  apiKey: string,
  seriesIds: string[],
  startYear: number,
  endYear: number
): Promise<BlsApiResponse> {
  const BLS_API_URL = 'https://api.bls.gov/publicAPI/v2/timeseries/data/';

  const response = await fetch(BLS_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      seriesid: seriesIds,
      startyear: String(startYear),
      endyear: String(endYear),
      registrationkey: apiKey,
      calculations: true,
      annualaverage: false,
    }),
  });

  if (!response.ok) {
    throw new Error(`BLS API returned HTTP ${response.status}`);
  }

  const data: BlsApiResponse = await response.json();

  if (data.status === 'REQUEST_FAILED' || data.status === 'REQUEST_NOT_PROCESSED') {
    throw new Error(`BLS API error: ${data.message?.join(' ') || 'Unknown error'}`);
  }

  return data;
}

// =============================================================================
// DATA PROCESSING
// =============================================================================

function getMostRecentDataPoint(dataPoints: BlsDataPoint[]): BlsDataPoint | null {
  if (!dataPoints || dataPoints.length === 0) return null;

  // Sort by year and period descending (M12 > M01)
  const sorted = [...dataPoints].sort((a, b) => {
    const yearDiff = parseInt(b.year) - parseInt(a.year);
    if (yearDiff !== 0) return yearDiff;
    return b.period.localeCompare(a.period);
  });

  return sorted[0];
}

function parseBlsValue(value: string | undefined): number | null {
  if (!value || value === '-' || value === '*' || value === '#') {
    return null;
  }
  const parsed = parseFloat(value.replace(/,/g, ''));
  return isNaN(parsed) ? null : parsed;
}

// =============================================================================
// DATABASE OPERATIONS
// =============================================================================

async function cacheSeries(
  db: D1Database,
  seriesId: string,
  dataPoint: BlsDataPoint,
  fetchedAt: number
): Promise<void> {
  const id = crypto.randomUUID();

  // Use INSERT OR REPLACE to handle duplicates
  await db
    .prepare(
      `INSERT INTO bls_series_cache (id, series_id, year, period, period_name, value, fetched_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(series_id, year, period) DO UPDATE SET
         value = excluded.value,
         fetched_at = excluded.fetched_at`
    )
    .bind(
      id,
      seriesId,
      dataPoint.year,
      dataPoint.period,
      dataPoint.periodName,
      dataPoint.value,
      fetchedAt
    )
    .run();
}

async function createSnapshot(
  db: D1Database,
  rawData: Record<string, BlsDataPoint>,
  fetchedAt: number
): Promise<string | null> {
  // Extract values from raw data
  const getValue = (seriesId: string): number => {
    const point = rawData[seriesId];
    return point ? (parseBlsValue(point.value) ?? 0) : 0;
  };

  const getChange = (seriesId: string): number => {
    const point = rawData[seriesId];
    if (!point?.calculations?.pct_changes) return 0;
    // Get 1-month change if available
    const change = point.calculations.pct_changes['1'];
    return change ? parseFloat(change) : 0;
  };

  // Get the reference period from unemployment data (most reliable)
  const unemploymentPoint = rawData[BLS_SERIES_IDS.unemploymentRate];
  const period = unemploymentPoint
    ? `${unemploymentPoint.periodName} ${unemploymentPoint.year}`
    : 'Unknown';
  const blsDataPeriod = unemploymentPoint
    ? `${unemploymentPoint.period} ${unemploymentPoint.year}`
    : 'Unknown';

  // Calculate metrics
  const unemploymentRate = getValue(BLS_SERIES_IDS.unemploymentRate);
  const employedPersons = getValue(BLS_SERIES_IDS.employedPersons) * 1000; // Reported in thousands
  const laborForce = getValue(BLS_SERIES_IDS.laborForce) * 1000;
  const jobOpenings = getValue(BLS_SERIES_IDS.jobOpenings); // Already in thousands
  const quitsRate = getValue(BLS_SERIES_IDS.quitsRate);

  // CPI change (12-month percent change)
  const cpiPoint = rawData[BLS_SERIES_IDS.cpiAllItems];
  let inflation = 0;
  if (cpiPoint?.calculations?.pct_changes?.['12']) {
    inflation = parseFloat(cpiPoint.calculations.pct_changes['12']);
  }

  // Calculate employment change (month-over-month in thousands)
  const employmentChange = getChange(BLS_SERIES_IDS.employedPersons) * 1000;

  // Calculate unemployment rate change
  const unemploymentRateChange = getChange(BLS_SERIES_IDS.unemploymentRate);

  // Calculate labor force participation rate
  const laborForceParticipationRate = laborForce > 0 ? (employedPersons / laborForce) * 100 : 0;

  // Determine market condition
  let marketCondition: 'strong' | 'moderate' | 'weak' | 'uncertain' = 'moderate';
  const highlights: string[] = [];

  if (unemploymentRate < 4 && jobOpenings > 8000) {
    marketCondition = 'strong';
    highlights.push('Low unemployment indicates tight labor market');
    highlights.push('High job openings suggest employer demand exceeds supply');
  } else if (unemploymentRate > 6) {
    marketCondition = 'weak';
    highlights.push('Elevated unemployment signals economic challenges');
  } else {
    highlights.push('Labor market conditions are balanced');
  }

  if (inflation > 3) {
    highlights.push(`Inflation at ${inflation.toFixed(1)}% may impact real wages`);
  }

  if (quitsRate > 2.5) {
    highlights.push('High quit rate suggests worker confidence in job prospects');
  }

  // Mark previous snapshots as not current
  await db.prepare(`UPDATE labor_market_snapshots SET is_current = 0 WHERE is_current = 1`).run();

  // Create new snapshot
  const snapshotId = crypto.randomUUID();

  await db
    .prepare(
      `INSERT INTO labor_market_snapshots (
        id, period, national_unemployment_rate, unemployment_rate_change,
        total_employment, monthly_job_change, labor_force_participation_rate,
        job_openings, quits_rate, inflation, market_condition, highlights,
        bls_data_period, fetched_at, is_current
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .bind(
      snapshotId,
      period,
      unemploymentRate,
      unemploymentRateChange,
      employedPersons,
      employmentChange,
      laborForceParticipationRate,
      jobOpenings,
      quitsRate,
      inflation,
      marketCondition,
      JSON.stringify(highlights),
      blsDataPeriod,
      fetchedAt
    )
    .run();

  console.log(`[Labor Market Cron] Created snapshot ${snapshotId} for period ${period}`);

  return snapshotId;
}
