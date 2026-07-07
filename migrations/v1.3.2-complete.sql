-- ============================================================================
-- TACo v1.3.2 Database Migration Script
-- ============================================================================
-- 
-- THIS IS THE COMPLETE MIGRATION SET FOR v1.3.2
-- Run these in order on production D1 before deploying code
--
-- Estimated time: 2 minutes
-- Downtime required: None (additive changes only)
-- Rollback: See rollback.sql in same directory
--
-- ============================================================================

-- ============================================================================
-- STEP 1: Migration Tracking Table
-- ============================================================================
-- Purpose: Track which migrations have been applied
-- Dependencies: None

CREATE TABLE IF NOT EXISTS schema_migrations (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  filename    TEXT NOT NULL UNIQUE,
  applied_at  INTEGER NOT NULL,  -- Unix milliseconds
  checksum    TEXT               -- SHA-256 of file content
);

-- Record this migration
INSERT OR IGNORE INTO schema_migrations (filename, applied_at, checksum)
VALUES ('0000_migrations_tracking.sql', CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER), NULL);

-- ============================================================================
-- STEP 2: Base Sync Schema (v2 Protocol)
-- ============================================================================
-- Purpose: Store sync metadata in D1, document blobs in R2
-- Dependencies: 0000_migrations_tracking.sql

-- Sync Documents (one row per user, tracks current version)
CREATE TABLE IF NOT EXISTS sync_documents (
  user_id               TEXT    NOT NULL PRIMARY KEY,
  version               INTEGER NOT NULL DEFAULT 0,
  checksum              TEXT    NOT NULL,
  compressed_size       INTEGER NOT NULL,
  device_id             TEXT    NOT NULL,
  modified_at           INTEGER NOT NULL,   -- Unix milliseconds
  schema_version        INTEGER NOT NULL DEFAULT 1,
  r2_key                TEXT    NOT NULL,    -- e.g., "sync/{user_id}/v157.zst"
  is_deleted            INTEGER NOT NULL DEFAULT 0,
  deleted_at            INTEGER              -- Unix millis when marked deleted
);

CREATE INDEX IF NOT EXISTS idx_sync_docs_checksum ON sync_documents(checksum);
CREATE INDEX IF NOT EXISTS idx_sync_docs_deleted ON sync_documents(is_deleted, deleted_at)
  WHERE is_deleted = 1;

-- Sync Units (per-path metadata for partial sync)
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

CREATE INDEX IF NOT EXISTS idx_sync_units_user ON sync_units(user_id, path);
CREATE INDEX IF NOT EXISTS idx_sync_units_modified ON sync_units(user_id, modified_at DESC);

-- Sync History (audit trail, keeps last 20 versions)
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

CREATE INDEX IF NOT EXISTS idx_sync_history_user ON sync_history(user_id, pushed_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_history_version ON sync_history(user_id, version DESC);
CREATE INDEX IF NOT EXISTS idx_sync_history_r2 ON sync_history(r2_key);

-- Sync Conflicts (manual resolution tracking)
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
  resolved_by_device    TEXT                  -- Device that performed resolution
);

CREATE INDEX IF NOT EXISTS idx_sync_conflicts_user ON sync_conflicts(user_id, detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_conflicts_pending ON sync_conflicts(user_id, resolved_at)
  WHERE resolved_at IS NULL;

-- Record this migration
INSERT OR IGNORE INTO schema_migrations (filename, applied_at, checksum)
VALUES ('0018_sync_schema.sql', CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER), NULL);

-- ============================================================================
-- STEP 3: Tombstone Support (CRITICAL for v1.3.2)
-- ============================================================================
-- Purpose: Soft-delete support to prevent deleted data resurrection on sync
-- Dependencies: 0018_sync_schema.sql

-- Add deleted_at column to sync_units
ALTER TABLE sync_units ADD COLUMN deleted_at INTEGER;

-- Partial index for live units only (common case)
CREATE INDEX IF NOT EXISTS idx_sync_units_live ON sync_units(user_id, path)
  WHERE deleted_at IS NULL;

-- Partial index for live units modified since (incremental sync)
CREATE INDEX IF NOT EXISTS idx_sync_units_modified_live ON sync_units(user_id, modified_at DESC)
  WHERE deleted_at IS NULL;

-- Record this migration
INSERT OR IGNORE INTO schema_migrations (filename, applied_at, checksum)
VALUES ('0019_sync_tombstones.sql', CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER), NULL);

-- ============================================================================
-- VERIFICATION QUERIES (Run after migration)
-- ============================================================================

-- Verify all tables exist
-- SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'sync_%';
-- Expected: sync_documents, sync_units, sync_history, sync_conflicts, schema_migrations

-- Verify tombstone column added
-- PRAGMA table_info(sync_units);
-- Expected: deleted_at column present

-- Verify partial indexes exist
-- SELECT name FROM sqlite_master WHERE type='index' AND name LIKE 'idx_sync_units_%live%';
-- Expected: idx_sync_units_live, idx_sync_units_modified_live

-- ============================================================================
-- NOTES
-- ============================================================================
-- 
-- 1. All existing data remains intact (additive changes only)
-- 2. sync_units rows will have deleted_at = NULL (live) after migration
-- 3. R2 lifecycle rules should delete history blobs after 90 days
-- 4. Tombstoned units cleanup deferred to v1.3.5 (monitoring storage)
-- 5. D1 row limit: 500MB per DB (~10M tombstones at 50 bytes each)
--
-- Performance expectations:
-- - sync_documents: 1 row per user → ~100K rows at scale
-- - sync_units: ~20 units per user × 100K users → ~2M rows
-- - sync_history: ~100 pushes/user/year × 100K users → ~10M rows/year
-- - sync_conflicts: rare → negligible size
--
-- ============================================================================
