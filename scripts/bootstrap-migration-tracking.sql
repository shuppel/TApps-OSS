-- ============================================================================
-- Bootstrap Migration Tracking
-- ============================================================================
-- Run this AFTER applying 0000_migrations_tracking.sql to record migrations
-- that were already applied before tracking existed.
--
-- Usage:
--   wrangler d1 execute taco-billing-staging --remote --file=scripts/bootstrap-migration-tracking.sql
-- ============================================================================

INSERT OR IGNORE INTO schema_migrations (filename, applied_at, checksum)
VALUES
  ('0001_auth_schema.sql',             strftime('%s','now') * 1000, NULL),
  ('0002_billing_schema.sql',          strftime('%s','now') * 1000, NULL),
  ('0003_credits_schema.sql',          strftime('%s','now') * 1000, NULL),
  ('0004a_add_taco_club_columns.sql',  strftime('%s','now') * 1000, NULL),
  ('0004_multi_item_subscriptions.sql',strftime('%s','now') * 1000, NULL),
  ('0005_add_taco_club_columns.sql',   strftime('%s','now') * 1000, NULL),
  ('0006_brain_gate_schema.sql',       strftime('%s','now') * 1000, NULL),
  ('0007_accountability_schema.sql',   strftime('%s','now') * 1000, NULL),
  ('0008_feedback_requests.sql',       strftime('%s','now') * 1000, NULL),
  ('0009_brain_gate_analytics.sql',    strftime('%s','now') * 1000, NULL),
  ('0010_feedback_add_client_source.sql',strftime('%s','now') * 1000, NULL),
  ('0011_labor_market_cache.sql',      strftime('%s','now') * 1000, NULL),
  ('0012a_auth_safety_triggers.sql',   strftime('%s','now') * 1000, NULL),
  ('0012_production_safety_triggers.sql',strftime('%s','now') * 1000, NULL),
  ('0013_apply_batches.sql',           strftime('%s','now') * 1000, NULL),
  ('0014_apply_jobs_evaluations.sql',  strftime('%s','now') * 1000, NULL),
  ('0015_apply_applications.sql',      strftime('%s','now') * 1000, NULL),
  ('0016_apply_user_credits.sql',        strftime('%s','now') * 1000, NULL),
  ('0017_apply_jobs_search_support.sql',strftime('%s','now') * 1000, NULL),
  ('0018_sync_schema.sql',               strftime('%s','now') * 1000, NULL);
