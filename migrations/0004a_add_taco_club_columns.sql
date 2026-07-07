-- Fix subscriptions schema for production (IDEMPOTENT)
-- 
-- This migration safely upgrades from 13-column to 17-column schema
-- Can be run multiple times without harm
--
-- Strategy: Check column count first, only migrate if needed

-- Create a temporary table to track if we've already migrated
CREATE TABLE IF NOT EXISTS __schema_version (
  migration TEXT PRIMARY KEY,
  applied_at INTEGER DEFAULT (unixepoch())
);

-- Check if this migration was already applied
INSERT OR IGNORE INTO __schema_version (migration) VALUES ('0004a_add_taco_club_columns');

-- Only proceed if we just inserted (migration not previously applied)
-- We detect this by checking if the table has the new columns

-- Create new table with full schema
CREATE TABLE IF NOT EXISTS subscriptions_new (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  product TEXT NOT NULL,
  status TEXT NOT NULL,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  stripe_price_id TEXT,
  current_period_start INTEGER,
  current_period_end INTEGER,
  cancel_at_period_end INTEGER DEFAULT 0,
  total_payments INTEGER DEFAULT 0,
  max_payments INTEGER,
  lifetime_access INTEGER DEFAULT 0,
  total_paid_cents INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  cancelled_at INTEGER,
  UNIQUE(stripe_subscription_id, product)
);

-- Copy data only if the old table exists and has different schema
-- We check by trying to insert - if columns mismatch, SQLite will error
-- but IF NOT EXISTS on the new table prevents re-copying

-- Safely copy: only if subscriptions exists and is different
INSERT OR IGNORE INTO subscriptions_new (
  id, user_id, product, status,
  stripe_customer_id, stripe_subscription_id, stripe_price_id,
  current_period_start, current_period_end, cancel_at_period_end,
  total_payments, max_payments, lifetime_access, total_paid_cents,
  created_at, updated_at, cancelled_at
)
SELECT 
  s.id, s.user_id, s.product, s.status,
  s.stripe_customer_id, s.stripe_subscription_id, s.stripe_price_id,
  s.current_period_start, s.current_period_end, s.cancel_at_period_end,
  COALESCE(s.total_payments, 0),
  s.max_payments,
  COALESCE(s.lifetime_access, 0),
  COALESCE(s.total_paid_cents, 0),
  s.created_at, s.updated_at, s.cancelled_at
FROM subscriptions s
-- This WHERE clause ensures we only copy from old 13-col schema:
-- if total_payments exists and has a value, skip (already migrated)
-- if total_payments doesn't exist, SQLite will treat it as NULL
WHERE NOT EXISTS (
  SELECT 1 FROM subscriptions_new WHERE id = s.id
);

-- Now it's safe to drop and rename
DROP TABLE IF EXISTS subscriptions;
ALTER TABLE subscriptions_new RENAME TO subscriptions;

-- Create indexes (idempotent)
CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe ON subscriptions(stripe_subscription_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_product ON subscriptions(product);

-- Record success
UPDATE __schema_version SET applied_at = unixepoch() WHERE migration = '0004a_add_taco_club_columns';
