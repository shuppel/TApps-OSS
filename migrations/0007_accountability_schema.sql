-- Accountability System Schema for Brain Gate
-- Run with: wrangler d1 execute taco-billing --file=migrations/0006_accountability_schema.sql
--
-- Supports accountability buddies, device heartbeats, and usage history
-- for the Brain Gate browser extension.

-- ============================================================================
-- ACCOUNTABILITY BUDDIES
-- Users who receive notifications about account activity
-- ============================================================================

CREATE TABLE IF NOT EXISTS accountability_buddies (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  relationship TEXT,
  added_at INTEGER NOT NULL,
  verified INTEGER NOT NULL DEFAULT 0,
  verification_token TEXT,
  verification_sent_at INTEGER,
  last_notified_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_buddies_user_id ON accountability_buddies(user_id);
CREATE INDEX IF NOT EXISTS idx_buddies_email ON accountability_buddies(email);
CREATE INDEX IF NOT EXISTS idx_buddies_verification_token ON accountability_buddies(verification_token);

-- ============================================================================
-- DEVICE HEARTBEATS
-- Track active extension installations for deletion detection
-- ============================================================================

CREATE TABLE IF NOT EXISTS device_heartbeats (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  device_type TEXT NOT NULL DEFAULT 'chrome_extension',
  browser_name TEXT,
  browser_version TEXT,
  os_name TEXT,
  os_version TEXT,
  extension_version TEXT,
  user_agent TEXT,
  last_heartbeat_at INTEGER NOT NULL,
  first_seen_at INTEGER NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  deletion_detected_at INTEGER,
  deletion_notified_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_heartbeats_user_device ON device_heartbeats(user_id, device_id);
CREATE INDEX IF NOT EXISTS idx_heartbeats_last ON device_heartbeats(last_heartbeat_at);
CREATE INDEX IF NOT EXISTS idx_heartbeats_active ON device_heartbeats(is_active);

-- ============================================================================
-- ACCOUNTABILITY EVENTS
-- Audit log of all accountability-related events
-- ============================================================================

CREATE TABLE IF NOT EXISTS accountability_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  device_id TEXT,
  metadata TEXT NOT NULL DEFAULT '{}',
  buddies_notified TEXT DEFAULT '[]',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_user ON accountability_events(user_id);
CREATE INDEX IF NOT EXISTS idx_events_type ON accountability_events(event_type);
CREATE INDEX IF NOT EXISTS idx_events_created ON accountability_events(created_at);

-- ============================================================================
-- HISTORY REPORT SETTINGS
-- User preferences for usage history reporting
-- ============================================================================

CREATE TABLE IF NOT EXISTS history_report_settings (
  user_id TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 0,
  frequency TEXT NOT NULL DEFAULT 'weekly',
  include_time_spent INTEGER NOT NULL DEFAULT 1,
  include_site_names INTEGER NOT NULL DEFAULT 1,
  opted_in_at INTEGER,
  last_report_sent_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- ============================================================================
-- SITE ACCESS HISTORY
-- Aggregated history for usage reports (only if history reporting enabled)
-- ============================================================================

CREATE TABLE IF NOT EXISTS site_access_history (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  category TEXT NOT NULL,
  domain TEXT NOT NULL,
  access_date TEXT NOT NULL,
  total_time_seconds INTEGER NOT NULL DEFAULT 0,
  access_count INTEGER NOT NULL DEFAULT 0,
  synced_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_history_unique ON site_access_history(user_id, device_id, domain, access_date);
CREATE INDEX IF NOT EXISTS idx_history_user_date ON site_access_history(user_id, access_date);
CREATE INDEX IF NOT EXISTS idx_history_domain ON site_access_history(domain);
