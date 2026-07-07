-- ============================================================================
-- Migration Tracking
-- ============================================================================
-- Run this FIRST (before any other migrations) to track what's been applied.
-- This makes it easy to see schema state across staging/prod/local.

CREATE TABLE IF NOT EXISTS schema_migrations (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  filename    TEXT NOT NULL UNIQUE,
  applied_at  INTEGER NOT NULL,  -- Unix milliseconds
  checksum    TEXT               -- SHA-256 of file content (optional verification)
);

-- View: migrations applied, newest first
CREATE VIEW IF NOT EXISTS v_schema_migrations AS
SELECT filename, datetime(applied_at / 1000, 'unixepoch') as applied_at_human
FROM schema_migrations ORDER BY applied_at DESC;
