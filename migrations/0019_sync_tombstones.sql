-- ============================================================================
-- TACo Sync Tombstone Support
-- Migration: 0019_sync_tombstones.sql
-- ============================================================================
--
-- Purpose: Add soft-delete (tombstone) support to sync_units so deleted units
-- do not resurrect on cross-device sync.
--
-- Problem: When a user deletes data on Device A, the sync_units row was
-- hard-deleted from D1. Device B, which synced before the deletion, still
-- has the unit locally. On its next push, Device B re-creates the row —
-- the deletion is undone.
--
-- Solution: Mark units as deleted with a timestamp instead of removing rows.
-- All queries filter `deleted_at IS NULL` by default. Tombstoned units are
-- included in pull/meta responses so stale clients can converge.
--
-- Run with:
--   Local:      wrangler d1 execute taco-billing-staging --local --file=migrations/0019_sync_tombstones.sql
--   Staging:    wrangler d1 execute taco-billing-staging --remote --file=migrations/0019_sync_tombstones.sql
--   Production: wrangler d1 execute taco-billing --remote --file=migrations/0019_sync_tombstones.sql
--
-- Dependencies: 0018_sync_schema.sql (sync_units table must exist)
-- ============================================================================

-- ============================================================================
-- STEP 1: Add deleted_at column to sync_units
-- ============================================================================
-- SQLite (D1) supports ALTER TABLE ADD COLUMN with limitations:
--   - Must have a default or be nullable
--   - Cannot add PRIMARY KEY, UNIQUE, or NOT NULL without default
--
-- deleted_at is nullable (NULL = alive, INTEGER = Unix millis tombstone)

ALTER TABLE sync_units ADD COLUMN deleted_at INTEGER;

-- ============================================================================
-- STEP 2: Replace index on (user_id, path) with partial index excluding tombstones
-- ============================================================================
-- The original index idx_sync_units_user covers user_id lookups.
-- We add a partial index for "live units only" to speed up the common case.

CREATE INDEX IF NOT EXISTS idx_sync_units_live ON sync_units(user_id, path)
  WHERE deleted_at IS NULL;

-- Keep the original index for admin queries that need tombstones too
-- CREATE INDEX IF NOT EXISTS idx_sync_units_user_all ON sync_units(user_id, path);
-- ^ Only needed if we frequently query tombstoned units. Skip for now.

-- ============================================================================
-- STEP 3: Add partial index for "live units modified since" (incremental sync)
-- ============================================================================
-- The original idx_sync_units_modified includes tombstones, which wastes
-- space and slows incremental sync queries.

CREATE INDEX IF NOT EXISTS idx_sync_units_modified_live ON sync_units(user_id, modified_at DESC)
  WHERE deleted_at IS NULL;

-- ============================================================================
-- STEP 4: Backfill: no rows are tombstoned yet (migration is additive only)
-- ============================================================================
-- All existing rows have deleted_at = NULL (live). No backfill needed.

-- ============================================================================
-- MIGRATION NOTES
-- ============================================================================
--
-- 1. Query migration checklist for consumers:
--    [ ] SELECT FROM sync_units → add `WHERE deleted_at IS NULL` (or keep
--        tombstones if intentional, e.g. pull/meta endpoints)
--    [ ] DELETE FROM sync_units → change to `UPDATE ... SET deleted_at = ?`
--    [ ] INSERT/UPSERT sync_units → ensure deleted_at is NULL (alive)
--
-- 2. The `deleted_at` timestamp enables:
--    - Cross-device convergence: stale clients see tombstone in meta/pull
--    - Audit: know *when* a unit was deleted
--    - Recovery: unset deleted_at to restore a unit (future feature)
--
-- 3. Cleanup:
--    - After 90 days, a server-side worker can permanently delete tombstoned
--      units and their R2 blobs to reclaim storage.
--    - D1 row limit: 500MB per DB. At ~50 bytes per tombstone, >10M tombstones
--      fit comfortably. Monitor and add cleanup cron in v1.3.5.
--
-- 4. R2 blob handling:
--    - The tombstoned unit's data is removed from the document blob on next push
--    - The old R2 blob with the unit's data remains in history (sync_history)
--    - History lifecycle rules (90 days) will eventually purge it
