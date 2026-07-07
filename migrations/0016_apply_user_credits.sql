/**
 * Apply Module - User Credits & Refunds Schema
 *
 * Migration: 0016_apply_user_credits.sql
 *
 * This migration adds:
 * 1. user_credits table with monthly allocation tracking
 * 2. credit_refunds table for failed application refunds
 * 3. notifications table for user notifications
 * 4. Updates to apply_applications for refund tracking
 */

-- ============================================================================
-- USER CREDITS TABLE (Monthly Allocation System)
-- ============================================================================

CREATE TABLE IF NOT EXISTS user_credits (
  user_id TEXT NOT NULL PRIMARY KEY,
  
  -- Monthly allocation tracking
  monthly_allocation INTEGER NOT NULL DEFAULT 0,  -- e.g., 100 for tenure_extras
  monthly_used INTEGER NOT NULL DEFAULT 0,        -- Tokens used this month
  monthly_reset INTEGER NOT NULL,                 -- Timestamp when month resets
  
  -- Bonus credits (refunds, referrals, promotions)
  bonus_credits INTEGER NOT NULL DEFAULT 0,
  
  -- Legacy balance field (for backwards compatibility)
  balance INTEGER NOT NULL DEFAULT 0,
  
  -- Tracking
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_user_credits_reset ON user_credits(monthly_reset);

-- ============================================================================
-- CREDIT REFUNDS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS credit_refunds (
  id TEXT NOT NULL PRIMARY KEY,
  user_id TEXT NOT NULL,
  batch_id TEXT,                    -- FK to apply_batches (null if single)
  application_id TEXT,              -- FK to apply_applications (null if batch)
  amount INTEGER NOT NULL,          -- Number of tokens refunded
  reason TEXT NOT NULL,             -- 'failed_application', 'batch_cancelled', 'manual_adjustment'
  processed_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_credit_refunds_user ON credit_refunds(user_id);
CREATE INDEX IF NOT EXISTS idx_credit_refunds_batch ON credit_refunds(batch_id);
CREATE INDEX IF NOT EXISTS idx_credit_refunds_created ON credit_refunds(created_at DESC);

-- ============================================================================
-- NOTIFICATIONS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT NOT NULL PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,               -- 'bulk_apply_complete', 'application_failed', 'refund_processed'
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  data TEXT,                        -- JSON with additional context
  read INTEGER NOT NULL DEFAULT 0,  -- 0 = unread, 1 = read
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(user_id, read);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON notifications(user_id, type);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(user_id, created_at DESC);

-- ============================================================================
-- UPDATE APPLY_APPLICATIONS FOR REFUND TRACKING
-- ============================================================================

-- Add columns if they don't exist
ALTER TABLE apply_applications ADD COLUMN include_cover_letter INTEGER DEFAULT 0;
ALTER TABLE apply_applications ADD COLUMN prospect_id TEXT;
ALTER TABLE apply_applications ADD COLUMN refunded_at INTEGER;
ALTER TABLE apply_applications ADD COLUMN refund_amount INTEGER DEFAULT 0;

-- ============================================================================
-- UPDATE APPLY_BATCHES FOR IDEMPOTENCY
-- ============================================================================

ALTER TABLE apply_batches ADD COLUMN idempotency_key TEXT;
ALTER TABLE apply_batches ADD COLUMN credits_refunded INTEGER DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_apply_batches_idempotency ON apply_batches(user_id, idempotency_key);

-- ============================================================================
-- VIEW: USER CREDIT SUMMARY
-- ============================================================================

CREATE VIEW IF NOT EXISTS v_user_credit_summary AS
SELECT 
  user_id,
  monthly_allocation,
  monthly_used,
  (monthly_allocation - monthly_used) as monthly_remaining,
  bonus_credits,
  (monthly_allocation - monthly_used + bonus_credits) as total_available,
  monthly_reset,
  updated_at
FROM user_credits;

-- ============================================================================
-- FUNCTION: RESET MONTHLY CREDITS (Run at start of each month)
-- ============================================================================

-- This should be run via a scheduled job (Cloudflare Cron Trigger)
-- Moves remaining credits to bonus (or forfeits them), resets monthly_used

/*
UPDATE user_credits 
SET 
  bonus_credits = bonus_credits + MAX(0, monthly_allocation - monthly_used),  -- Roll over unused
  monthly_used = 0,
  monthly_reset = strftime('%s', 'now', 'start of month', '+1 month') * 1000,
  updated_at = strftime('%s', 'now') * 1000
WHERE monthly_reset < strftime('%s', 'now') * 1000;
*/

-- ============================================================================
-- SEED DATA FOR TESTING (Optional - remove in production)
-- ============================================================================

-- To give a test user 100 credits:
-- INSERT OR REPLACE INTO user_credits (user_id, monthly_allocation, monthly_used, monthly_reset, bonus_credits, balance, updated_at)
-- VALUES ('TEST_USER_ID', 100, 0, strftime('%s', 'now', 'start of month', '+1 month') * 1000, 0, 100, strftime('%s', 'now') * 1000);
