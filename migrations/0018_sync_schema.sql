-- ============================================================================
-- TACo Unified Sync Metadata Schema
-- Migration: 0018_sync_schema.sql
-- ============================================================================
--
-- Purpose: Store sync metadata in D1 while actual document blobs live in R2.
-- This enables fast meta queries ("what changed?") without reading full blobs.
--
-- Architecture:
--   - D1: metadata (versions, checksums, paths, history)
--   - R2: compressed + encrypted document blobs (sync/{user_id}/v{version}.zst)
--
-- Run with:
--   Local:      wrangler d1 execute taco-billing-staging --local --file=migrations/0018_sync_schema.sql
--   Staging:    wrangler d1 execute taco-billing-staging --remote --file=migrations/0018_sync_schema.sql
--   Production: wrangler d1 execute taco-billing --remote --file=migrations/0018_sync_schema.sql
--
-- Dependencies: None (new tables, no FKs to existing tables)
-- ============================================================================

-- ============================================================================
-- SYNC DOCUMENTS
-- ============================================================================
-- One row per user. Tracks the current document version.
-- The actual document blob is in R2 at r2_key.
--
-- Design rationale:
--   - user_id is NOT a FK to users table (sync must work even if user row
--     is temporarily inconsistent during auth operations)
--   - version is INTEGER (not TEXT) for range queries and ordering
--   - modified_at is Unix millis (not ISO string) for arithmetic comparisons
--   - schema_version enables forward migration of document format

CREATE TABLE IF NOT EXISTS sync_documents (
  user_id               TEXT    NOT NULL PRIMARY KEY,
  version               INTEGER NOT NULL DEFAULT 0,
  checksum              TEXT    NOT NULL,
  compressed_size       INTEGER NOT NULL,
  device_id             TEXT    NOT NULL,
  modified_at           INTEGER NOT NULL,   -- Unix milliseconds
  schema_version        INTEGER NOT NULL DEFAULT 1,
  r2_key                TEXT    NOT NULL,    -- e.g., "sync/{user_id}/v157.zst"

  -- Soft delete support (user requests account deletion)
  is_deleted            INTEGER NOT NULL DEFAULT 0,
  deleted_at            INTEGER              -- Unix millis when marked deleted
);

-- Fast lookup by user (primary key covers this, but explicit for clarity)
-- CREATE INDEX IF NOT EXISTS idx_sync_docs_user ON sync_documents(user_id);
-- ^ Covered by PRIMARY KEY

-- Query: "has this user ever synced?"
-- CREATE INDEX IF NOT EXISTS idx_sync_docs_version ON sync_documents(user_id, version DESC);
-- ^ Covered by PRIMARY KEY + version is in the table

-- Query: "find document by checksum" (integrity verification, dedup)
CREATE INDEX IF NOT EXISTS idx_sync_docs_checksum ON sync_documents(checksum);

-- Query: "find stale documents for cleanup"
CREATE INDEX IF NOT EXISTS idx_sync_docs_deleted ON sync_documents(is_deleted, deleted_at)
  WHERE is_deleted = 1;

-- ============================================================================
-- SYNC UNITS
-- ============================================================================
-- Per-path metadata for partial sync.
-- Each row represents a "unit" within the document — a path-addressable slice.
--
-- Examples of paths:
--   "tenure.prepare.master_resume"
--   "tempo.queue.tasks"
--   "common.user"
--
-- The sync protocol operates on units, not whole documents.
-- This table enables the server to answer meta requests quickly:
--   "Client has version 42 of tenure.prepare.master_resume.
--    Server has version 43. Client needs to pull."
--
-- Design rationale:
--   - Primary key is (user_id, path) — one row per user per path
--   - version is independent of document.version (units evolve at different rates)
--   - checksum is unit-level (for integrity, not dedup)
--   - size is uncompressed bytes (for monitoring, not functional)
--   - r2_key is optional — if null, unit is embedded in the main document blob

CREATE TABLE IF NOT EXISTS sync_units (
  user_id               TEXT    NOT NULL,
  path                  TEXT    NOT NULL,
  version               INTEGER NOT NULL DEFAULT 0,
  checksum              TEXT    NOT NULL,
  size                  INTEGER NOT NULL,     -- Uncompressed size in bytes
  modified_at           INTEGER NOT NULL,     -- Unix milliseconds
  device_id             TEXT    NOT NULL,
  r2_key                TEXT,                 -- NULL if embedded in main document

  PRIMARY KEY (user_id, path)
);

-- Query: "all units for user" (meta request)
CREATE INDEX IF NOT EXISTS idx_sync_units_user ON sync_units(user_id, path);

-- Query: "units modified since timestamp" (incremental sync)
CREATE INDEX IF NOT EXISTS idx_sync_units_modified ON sync_units(user_id, modified_at DESC);

-- ============================================================================
-- SYNC HISTORY
-- ============================================================================
-- Audit trail of every push. Enables point-in-time recovery and debugging.
--
-- Design rationale:
--   - id is a UUID (TEXT) — every push gets a unique history entry
--   - version references sync_documents.version (not a strict FK for performance)
--   - change_summary is JSON: { "added": [paths], "modified": [paths], "removed": [paths] }
--   - size_before / size_after enable growth monitoring
--   - r2_key points to the historical blob (kept for 90 days, then R2 lifecycle rules delete)

CREATE TABLE IF NOT EXISTS sync_history (
  id                    TEXT    NOT NULL PRIMARY KEY,
  user_id               TEXT    NOT NULL,
  version               INTEGER NOT NULL,
  device_id             TEXT    NOT NULL,
  pushed_at             INTEGER NOT NULL,     -- Unix milliseconds
  r2_key                TEXT    NOT NULL,     -- e.g., "sync/{user_id}/history/v157_20260504_123456.zst"
  size_before           INTEGER NOT NULL,       -- Compressed bytes before this push
  size_after            INTEGER NOT NULL,       -- Compressed bytes after this push
  change_summary        TEXT,                 -- JSON: { "added": [], "modified": [], "removed": [] }
  conflict_count        INTEGER NOT NULL DEFAULT 0,
  merge_strategy        TEXT                  -- "local_wins", "remote_wins", "merge", "timestamp", "manual"
    CHECK (merge_strategy IN ('local_wins','remote_wins','merge','timestamp','manual',NULL)),
  error_message         TEXT                  -- NULL on success, error text on failure
);

-- Query: "history for user, newest first"
CREATE INDEX IF NOT EXISTS idx_sync_history_user ON sync_history(user_id, pushed_at DESC);

-- Query: "history for specific document version"
CREATE INDEX IF NOT EXISTS idx_sync_history_version ON sync_history(user_id, version DESC);

-- Query: "find history entry by R2 key" (cleanup, restore)
CREATE INDEX IF NOT EXISTS idx_sync_history_r2 ON sync_history(r2_key);

-- ============================================================================
-- SYNC CONFLICTS (optional, for manual resolution tracking)
-- ============================================================================
-- When conflicts occur and are resolved manually, this table records the
-- resolution for audit purposes.

CREATE TABLE IF NOT EXISTS sync_conflicts (
  id                    TEXT    NOT NULL PRIMARY KEY,
  user_id               TEXT    NOT NULL,
  path                  TEXT    NOT NULL,       -- e.g., "tenure.prepare.master_resume"
  detected_at           INTEGER NOT NULL,     -- Unix millis when conflict was detected
  resolved_at           INTEGER,                -- Unix millis when resolved (NULL if pending)
  base_version          INTEGER NOT NULL,     -- Common ancestor version
  local_version         INTEGER NOT NULL,     -- Client version at time of conflict
  remote_version        INTEGER NOT NULL,     -- Server version at time of conflict
  resolution_strategy   TEXT    NOT NULL
    CHECK (resolution_strategy IN ('local_wins','remote_wins','merge','timestamp','manual')),
  resolution_summary    TEXT,                 -- JSON: { "local_fields": [], "remote_fields": [], "merged_fields": [] }
  device_id             TEXT    NOT NULL,
  resolved_by_device    TEXT                  -- Device that performed resolution (may differ from conflict device)
);

CREATE INDEX IF NOT EXISTS idx_sync_conflicts_user ON sync_conflicts(user_id, detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_conflicts_pending ON sync_conflicts(user_id, resolved_at)
  WHERE resolved_at IS NULL;

-- ============================================================================
-- MIGRATION NOTES
-- ============================================================================
--
-- 1. This migration creates NEW tables. No existing tables are modified.
-- 2. The sync system reads/writes these tables independently of auth/billing.
-- 3. R2 lifecycle rules should be configured to delete history blobs after 90 days.
-- 4. sync_documents.is_deleted is used for GDPR compliance — when a user deletes
--    their account, set is_deleted=1. A cleanup worker purges R2 blobs + D1 rows
--    after a retention period.
--
-- Performance expectations (based on D1 limits):
--   - sync_documents: 1 row per user → ~100K rows at scale → no performance concern
--   - sync_units: ~20 units per user × 100K users → ~2M rows → D1 handles fine
--   - sync_history: ~100 pushes/user/year × 100K users → ~10M rows/year →
--     Consider partitioning by year or purging old entries
--   - sync_conflicts: rare (hopefully) → negligible size
--
-- Future migrations may add:
--   - sync_devices table (track registered devices per user)
--   - sync_quotas table (track storage limits per subscription tier)
--   - sync_webhooks table (push notifications for sync events)
