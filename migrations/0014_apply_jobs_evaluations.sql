-- Apply Jobs Table
-- Stores discovered jobs from portal scans (all 3 levels).
-- Source of truth for job data consumed by evaluations and batches.
--
-- Migration: 0014_apply_jobs_evaluations.sql

CREATE TABLE IF NOT EXISTS apply_jobs (
  id                   TEXT    NOT NULL PRIMARY KEY,
  user_id              TEXT    NOT NULL,
  scan_session_id      TEXT    NOT NULL,
  source               TEXT    NOT NULL CHECK (source IN ('playwright_direct', 'greenhouse_api', 'websearch_broad')),
  external_id          TEXT,
  title                TEXT    NOT NULL,
  company              TEXT    NOT NULL,
  location             TEXT,
  location_type        TEXT    CHECK (location_type IN ('remote', 'hybrid', 'onsite')),
  department           TEXT,
  job_url              TEXT    NOT NULL,
  job_description_text TEXT,
  posted_at            INTEGER,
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

CREATE INDEX IF NOT EXISTS idx_apply_jobs_user      ON apply_jobs (user_id);
CREATE INDEX IF NOT EXISTS idx_apply_jobs_scan      ON apply_jobs (scan_session_id);
CREATE INDEX IF NOT EXISTS idx_apply_jobs_dedupe    ON apply_jobs (user_id, dedupe_key);
CREATE INDEX IF NOT EXISTS idx_apply_jobs_company   ON apply_jobs (user_id, company);
CREATE INDEX IF NOT EXISTS idx_apply_jobs_evaluated ON apply_jobs (user_id, evaluated);
CREATE INDEX IF NOT EXISTS idx_apply_jobs_created   ON apply_jobs (user_id, created_at DESC);

-- Apply Evaluations Table
-- Stores full 6-block Claude evaluations for discovered jobs.
-- Referenced by apply_jobs.evaluation_id.

CREATE TABLE IF NOT EXISTS apply_evaluations (
  id                    TEXT    NOT NULL PRIMARY KEY,
  user_id               TEXT    NOT NULL,
  job_id                TEXT    NOT NULL,
  job_title             TEXT    NOT NULL,
  company               TEXT    NOT NULL,
  job_description_text  TEXT    NOT NULL,
  -- 6 blocks stored as JSON
  role_summary          TEXT    NOT NULL,  -- Block A JSON
  cv_match              TEXT    NOT NULL,  -- Block B JSON
  level_strategy        TEXT,             -- Block C JSON (null in quick mode)
  comp_research         TEXT,             -- Block D JSON (null in quick mode)
  personalization       TEXT,             -- Block E JSON (null in quick mode)
  interview_prep        TEXT,             -- Block F JSON (null in quick mode)
  -- Scores
  fit_score             REAL    NOT NULL DEFAULT 0,
  recommendation        TEXT    NOT NULL CHECK (recommendation IN ('strong_apply', 'apply', 'consider', 'skip')),
  ai_confidence         REAL    NOT NULL DEFAULT 0.7,
  is_quick_mode         INTEGER NOT NULL DEFAULT 0,
  tokens_used           INTEGER NOT NULL DEFAULT 0,
  -- User layer (never overwritten on re-eval)
  user_notes            TEXT,
  user_star_additions   TEXT,  -- JSON array of extra STAR stories
  created_at            INTEGER NOT NULL,
  updated_at            INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_apply_evals_user     ON apply_evaluations (user_id);
CREATE INDEX IF NOT EXISTS idx_apply_evals_job      ON apply_evaluations (job_id);
CREATE INDEX IF NOT EXISTS idx_apply_evals_score    ON apply_evaluations (user_id, fit_score DESC);
CREATE INDEX IF NOT EXISTS idx_apply_evals_created  ON apply_evaluations (user_id, created_at DESC);
