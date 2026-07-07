-- Apply Batches Table
-- Stores batch processing jobs for the Tenure Apply module.
-- Persisted in BILLING_DB alongside credits/subscriptions.
--
-- Migration: 0013_apply_batches.sql

CREATE TABLE IF NOT EXISTS apply_batches (
  id           TEXT    NOT NULL PRIMARY KEY,
  user_id      TEXT    NOT NULL,
  type         TEXT    NOT NULL CHECK (type IN ('scan', 'evaluate', 'generate_resume', 'generate_cover_letter')),
  config       TEXT    NOT NULL DEFAULT '{}',   -- JSON
  status       TEXT    NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'paused', 'failed')),
  progress     INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  items        TEXT    NOT NULL DEFAULT '[]',   -- JSON array of BatchItem
  credits_reserved INTEGER NOT NULL DEFAULT 0,
  credits_used     INTEGER NOT NULL DEFAULT 0,
  checkpoint   TEXT,                            -- JSON checkpoint for resumability
  created_at   INTEGER NOT NULL,
  started_at   INTEGER,
  completed_at INTEGER,
  updated_at   INTEGER
);

-- Index for fast user lookups and status filtering
CREATE INDEX IF NOT EXISTS idx_apply_batches_user_id  ON apply_batches (user_id);
CREATE INDEX IF NOT EXISTS idx_apply_batches_status   ON apply_batches (user_id, status);
CREATE INDEX IF NOT EXISTS idx_apply_batches_created  ON apply_batches (user_id, created_at DESC);
