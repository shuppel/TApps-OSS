-- Apply Jobs - Search Support
-- Updates apply_jobs table to support jobs from search APIs (not just portal scans)
--
-- Migration: 0017_apply_jobs_search_support.sql

-- Make scan_session_id optional (NULL for jobs from search APIs)
-- SQLite doesn't support ALTER COLUMN, so we can't drop NOT NULL
-- But we can add new columns and create a view/trigger for compatibility

-- Add salary columns that were missing
ALTER TABLE apply_jobs ADD COLUMN salary_min REAL;
ALTER TABLE apply_jobs ADD COLUMN salary_max REAL;
ALTER TABLE apply_jobs ADD COLUMN salary_currency TEXT DEFAULT 'USD';
ALTER TABLE apply_jobs ADD COLUMN salary_period TEXT DEFAULT 'yearly' CHECK (salary_period IN ('yearly', 'monthly', 'hourly'));

-- Update source enum to include search sources
-- SQLite doesn't support ALTER TYPE, so we'll create a new table and migrate data

-- Create new table with updated schema
CREATE TABLE IF NOT EXISTS apply_jobs_new (
  id                   TEXT    NOT NULL PRIMARY KEY,
  user_id              TEXT    NOT NULL,
  scan_session_id      TEXT,  -- Now OPTIONAL (NULL for search jobs)
  source               TEXT    NOT NULL CHECK (source IN (
    'playwright_direct', 
    'greenhouse_api', 
    'websearch_broad',
    'jsearch',
    'adzuna',
    'remoteok',
    'greenhouse_ats',
    'lever_ats',
    'ashby_ats',
    'serpapi'
  )),
  external_id          TEXT,  -- Search result ID (e.g., "jsearch_abc123")
  title                TEXT    NOT NULL,
  company              TEXT    NOT NULL,
  location             TEXT,
  location_type        TEXT    CHECK (location_type IN ('remote', 'hybrid', 'onsite')),
  department           TEXT,
  job_url              TEXT    NOT NULL,
  job_description_text TEXT,
  posted_at            INTEGER,
  
  -- Salary fields
  salary_min           REAL,
  salary_max           REAL,
  salary_currency      TEXT DEFAULT 'USD',
  salary_period        TEXT DEFAULT 'yearly' CHECK (salary_period IN ('yearly', 'monthly', 'hourly')),
  
  dedupe_key           TEXT    NOT NULL,
  evaluated            INTEGER NOT NULL DEFAULT 0,
  evaluation_id        TEXT,
  added_to_pipeline    INTEGER NOT NULL DEFAULT 0,
  pipeline_app_id      TEXT,
  user_notes           TEXT,
  user_rating          REAL,
  is_bookmarked        INTEGER NOT NULL DEFAULT 0,
  is_dismissed         INTEGER NOT NULL DEFAULT 0,
  discovered_at        INTEGER NOT NULL,
  created_at           INTEGER NOT NULL
);

-- Migrate existing data
INSERT INTO apply_jobs_new 
SELECT 
  id, user_id, scan_session_id, source, external_id, title, company, 
  location, location_type, department, job_url, job_description_text, posted_at,
  NULL as salary_min, NULL as salary_max, 'USD' as salary_currency, 'yearly' as salary_period,
  dedupe_key, evaluated, evaluation_id, added_to_pipeline, pipeline_app_id,
  user_notes, user_rating, is_bookmarked, is_dismissed, discovered_at, created_at
FROM apply_jobs;

-- Drop old table and rename new one
DROP TABLE apply_jobs;
ALTER TABLE apply_jobs_new RENAME TO apply_jobs;

-- Recreate indexes
CREATE INDEX IF NOT EXISTS idx_apply_jobs_user      ON apply_jobs (user_id);
CREATE INDEX IF NOT EXISTS idx_apply_jobs_scan      ON apply_jobs (scan_session_id);
CREATE INDEX IF NOT EXISTS idx_apply_jobs_dedupe    ON apply_jobs (user_id, dedupe_key);
CREATE INDEX IF NOT EXISTS idx_apply_jobs_company   ON apply_jobs (user_id, company);
CREATE INDEX IF NOT EXISTS idx_apply_jobs_evaluated ON apply_jobs (user_id, evaluated);
CREATE INDEX IF NOT EXISTS idx_apply_jobs_created   ON apply_jobs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_apply_jobs_external  ON apply_jobs (user_id, external_id);
CREATE INDEX IF NOT EXISTS idx_apply_jobs_source    ON apply_jobs (user_id, source);
