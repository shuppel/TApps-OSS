-- Add 'client' to feedback_requests source CHECK constraint
-- Run with:
--   Local:      wrangler d1 execute taco-billing-staging --local --file=migrations/0010_feedback_add_client_source.sql
--   Staging:    wrangler d1 execute taco-billing-staging --remote --file=migrations/0010_feedback_add_client_source.sql
--   Production: wrangler d1 execute taco-billing --remote --file=migrations/0010_feedback_add_client_source.sql
--
-- SQLite CHECK constraints cannot be modified with ALTER TABLE.
-- This migration recreates the tables with the updated constraint.

-- ============================================================================
-- FEEDBACK REQUESTS - Add 'client' source type
-- ============================================================================

-- Step 1: Create new table with updated CHECK constraint
CREATE TABLE feedback_requests_new (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  review_cycle_id TEXT NOT NULL,

  -- Access control: two-factor approach
  link_token TEXT NOT NULL UNIQUE,
  access_code TEXT NOT NULL UNIQUE,
  
  -- Encrypted context
  encrypted_context TEXT NOT NULL,
  encryption_iv TEXT NOT NULL,

  -- Recipient info (now includes 'client')
  recipient_email TEXT,
  recipient_name TEXT,
  source TEXT NOT NULL CHECK(source IN ('manager', 'peer', 'direct-report', 'client', 'other')),

  -- Status tracking
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'sent', 'viewed', 'submitted', 'expired')),

  -- Timestamps
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  sent_at TEXT,
  viewed_at TEXT,
  submitted_at TEXT,

  -- Resend tracking
  resend_count INTEGER NOT NULL DEFAULT 0,
  last_resend_at TEXT
);

-- Step 2: Copy existing data
INSERT INTO feedback_requests_new 
SELECT * FROM feedback_requests;

-- Step 3: Drop old table
DROP TABLE feedback_requests;

-- Step 4: Rename new table
ALTER TABLE feedback_requests_new RENAME TO feedback_requests;

-- Step 5: Recreate indexes
CREATE INDEX idx_feedback_requests_link_token ON feedback_requests(link_token);
CREATE INDEX idx_feedback_requests_access_code ON feedback_requests(access_code);
CREATE INDEX idx_feedback_requests_user_id ON feedback_requests(user_id);
CREATE INDEX idx_feedback_requests_user_cycle ON feedback_requests(user_id, review_cycle_id);
CREATE INDEX idx_feedback_requests_status ON feedback_requests(status);
CREATE INDEX idx_feedback_requests_expires ON feedback_requests(expires_at);

-- Add index for yearly count queries (used for 5/year free limit)
CREATE INDEX idx_feedback_requests_user_year ON feedback_requests(user_id, created_at);

-- ============================================================================
-- FEEDBACK RESPONSES - Add 'client' source type
-- ============================================================================

-- Step 1: Create new table with updated CHECK constraint
CREATE TABLE feedback_responses_new (
  id TEXT PRIMARY KEY,
  feedback_request_id TEXT NOT NULL UNIQUE,
  
  encrypted_response TEXT NOT NULL,
  encryption_iv TEXT NOT NULL,

  -- Non-sensitive metadata (now includes 'client')
  submitter_name TEXT,
  is_anonymous INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL CHECK(source IN ('manager', 'peer', 'direct-report', 'client', 'other')),

  -- Timestamps
  submitted_at TEXT NOT NULL,
  viewed_by_user INTEGER NOT NULL DEFAULT 0,
  viewed_at TEXT,

  FOREIGN KEY (feedback_request_id) REFERENCES feedback_requests(id) ON DELETE CASCADE
);

-- Step 2: Copy existing data
INSERT INTO feedback_responses_new 
SELECT * FROM feedback_responses;

-- Step 3: Drop old table
DROP TABLE feedback_responses;

-- Step 4: Rename new table
ALTER TABLE feedback_responses_new RENAME TO feedback_responses;

-- Step 5: Recreate indexes
CREATE INDEX idx_feedback_responses_request ON feedback_responses(feedback_request_id);
