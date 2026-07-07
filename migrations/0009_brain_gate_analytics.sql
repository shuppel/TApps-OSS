-- Brain Gate Analytics Schema - Dashboard analytics, streaks, and domain tracking
--
-- Run against BILLING_DB in each environment:
--   Local:      wrangler d1 execute taco-billing-staging --local --file=migrations/0008_brain_gate_analytics.sql
--   Staging:    wrangler d1 execute taco-billing-staging --remote --file=migrations/0008_brain_gate_analytics.sql
--   Production: wrangler d1 execute taco-billing --remote --file=migrations/0008_brain_gate_analytics.sql

CREATE TABLE IF NOT EXISTS brain_gate_analytics (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  date TEXT NOT NULL,
  sites_blocked INTEGER NOT NULL DEFAULT 0,
  puzzles_solved INTEGER NOT NULL DEFAULT 0,
  puzzles_failed INTEGER NOT NULL DEFAULT 0,
  time_saved_ms INTEGER NOT NULL DEFAULT 0,
  porn_blocks INTEGER NOT NULL DEFAULT 0,
  social_blocks INTEGER NOT NULL DEFAULT 0,
  entertainment_blocks INTEGER NOT NULL DEFAULT 0,
  fatigue_events INTEGER NOT NULL DEFAULT 0,
  access_granted INTEGER NOT NULL DEFAULT 0,
  synced_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_bg_analytics_user_device_date ON brain_gate_analytics(user_id, device_id, date);
CREATE INDEX IF NOT EXISTS idx_bg_analytics_user_date ON brain_gate_analytics(user_id, date DESC);

CREATE TABLE IF NOT EXISTS brain_gate_streaks (
  user_id TEXT PRIMARY KEY,
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  last_active_date TEXT,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS brain_gate_top_domains (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  domain TEXT NOT NULL,
  category TEXT NOT NULL,
  block_count INTEGER NOT NULL DEFAULT 0,
  last_blocked_at INTEGER NOT NULL,
  date TEXT NOT NULL,
  synced_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_bg_domains_user_device_domain_date ON brain_gate_top_domains(user_id, device_id, domain, date);
CREATE INDEX IF NOT EXISTS idx_bg_domains_user ON brain_gate_top_domains(user_id);
