-- Labor Market Cache
-- Stores pre-fetched BLS data that's shared across all users
-- Updated daily by the labor-market-cron worker
--
-- Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.

-- =============================================================================
-- LABOR MARKET SNAPSHOTS
-- Stores the daily national labor market snapshot
-- =============================================================================

CREATE TABLE IF NOT EXISTS labor_market_snapshots (
  id TEXT PRIMARY KEY,
  
  -- Reference period (e.g., "January 2026")
  period TEXT NOT NULL,
  
  -- Core metrics
  national_unemployment_rate REAL NOT NULL,
  unemployment_rate_change REAL NOT NULL,
  total_employment REAL NOT NULL,
  monthly_job_change REAL NOT NULL,
  labor_force_participation_rate REAL NOT NULL,
  job_openings REAL NOT NULL,
  quits_rate REAL NOT NULL,
  inflation REAL NOT NULL,
  
  -- Overall assessment
  market_condition TEXT NOT NULL CHECK (market_condition IN ('strong', 'moderate', 'weak', 'uncertain')),
  
  -- Key observations (JSON array of strings)
  highlights TEXT NOT NULL DEFAULT '[]',
  
  -- Data freshness
  bls_data_period TEXT NOT NULL,  -- e.g., "M01 2026" - the actual BLS period
  fetched_at INTEGER NOT NULL,    -- Unix timestamp when we fetched from BLS
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  
  -- Only keep one "current" snapshot active
  is_current INTEGER NOT NULL DEFAULT 1
);

-- Index for quick lookup of current snapshot
CREATE INDEX IF NOT EXISTS idx_labor_market_current ON labor_market_snapshots(is_current) WHERE is_current = 1;

-- Index for historical lookups
CREATE INDEX IF NOT EXISTS idx_labor_market_period ON labor_market_snapshots(bls_data_period);

-- =============================================================================
-- RAW BLS SERIES DATA
-- Stores individual series for debugging and historical tracking
-- =============================================================================

CREATE TABLE IF NOT EXISTS bls_series_cache (
  id TEXT PRIMARY KEY,
  
  -- Series identifier (e.g., "LNS14000000")
  series_id TEXT NOT NULL,
  
  -- Latest data point
  year TEXT NOT NULL,
  period TEXT NOT NULL,      -- e.g., "M01" for January
  period_name TEXT NOT NULL, -- e.g., "January"
  value TEXT NOT NULL,       -- BLS returns as string
  
  -- Metadata
  fetched_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  
  UNIQUE(series_id, year, period)
);

-- Index for series lookups
CREATE INDEX IF NOT EXISTS idx_bls_series_lookup ON bls_series_cache(series_id, year DESC, period DESC);

-- =============================================================================
-- FETCH LOG
-- Tracks cron job executions for monitoring
-- =============================================================================

CREATE TABLE IF NOT EXISTS labor_market_fetch_log (
  id TEXT PRIMARY KEY,
  
  -- Execution details
  started_at INTEGER NOT NULL,
  completed_at INTEGER,
  
  -- Results
  success INTEGER NOT NULL DEFAULT 0,
  series_fetched INTEGER DEFAULT 0,
  error_message TEXT,
  
  -- Which series were fetched (JSON array)
  series_ids TEXT,
  
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);

-- Index for recent logs
CREATE INDEX IF NOT EXISTS idx_fetch_log_recent ON labor_market_fetch_log(started_at DESC);
