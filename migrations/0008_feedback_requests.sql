-- Feedback Requests Schema for Tenure Prosper 360 Reviews
-- Run with:
--   Local:      wrangler d1 execute taco-billing-staging --local --file=migrations/0007_feedback_requests.sql
--   Staging:    wrangler d1 execute taco-billing-staging --remote --file=migrations/0007_feedback_requests.sql
--   Production: wrangler d1 execute taco-billing --remote --file=migrations/0007_feedback_requests.sql
--
-- Supports external feedback collection with 6-digit access codes,
-- status tracking, and email notifications via Resend.
-- Premium feature: requires tenure_extras or taco_club subscription.

-- ============================================================================
-- FEEDBACK REQUESTS
-- Tracks feedback requests sent to external reviewers (managers, peers, etc.)
-- ============================================================================

CREATE TABLE IF NOT EXISTS feedback_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  review_cycle_id TEXT NOT NULL,

  -- Access control: two-factor approach
  -- link_token: long URL-safe hash for the public route (like Google Forms ID)
  link_token TEXT NOT NULL UNIQUE,
  -- access_code: 6-digit code sent via email, required to unlock the form
  access_code TEXT NOT NULL UNIQUE,
  
  -- Encrypted context: questions, period, reviewer name (AES-256-GCM encrypted JSON)
  encrypted_context TEXT NOT NULL,
  -- IV used for AES encryption (hex-encoded)
  encryption_iv TEXT NOT NULL,

  -- Recipient info
  recipient_email TEXT,
  recipient_name TEXT,
  source TEXT NOT NULL CHECK(source IN ('manager', 'peer', 'direct-report', 'other')),

  -- Status tracking
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'sent', 'viewed', 'submitted', 'expired')),

  -- Timestamps (ISO 8601 strings)
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  sent_at TEXT,
  viewed_at TEXT,
  submitted_at TEXT,

  -- Resend tracking
  resend_count INTEGER NOT NULL DEFAULT 0,
  last_resend_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_feedback_requests_link_token ON feedback_requests(link_token);
CREATE INDEX IF NOT EXISTS idx_feedback_requests_access_code ON feedback_requests(access_code);
CREATE INDEX IF NOT EXISTS idx_feedback_requests_user_id ON feedback_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_feedback_requests_user_cycle ON feedback_requests(user_id, review_cycle_id);
CREATE INDEX IF NOT EXISTS idx_feedback_requests_status ON feedback_requests(status);
CREATE INDEX IF NOT EXISTS idx_feedback_requests_expires ON feedback_requests(expires_at);

-- ============================================================================
-- FEEDBACK RESPONSES
-- Stores submitted feedback from external reviewers
-- Encrypted at rest, decrypted by the requesting user's client
-- ============================================================================

CREATE TABLE IF NOT EXISTS feedback_responses (
  id TEXT PRIMARY KEY,
  feedback_request_id TEXT NOT NULL UNIQUE,
  
  -- Encrypted response data (AES-256-GCM encrypted JSON containing ratings, text responses)
  encrypted_response TEXT NOT NULL,
  -- IV used for AES encryption (hex-encoded)
  encryption_iv TEXT NOT NULL,

  -- Non-sensitive metadata (for display without decryption)
  submitter_name TEXT,
  is_anonymous INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL CHECK(source IN ('manager', 'peer', 'direct-report', 'other')),

  -- Timestamps
  submitted_at TEXT NOT NULL,
  viewed_by_user INTEGER NOT NULL DEFAULT 0,
  viewed_at TEXT,

  FOREIGN KEY (feedback_request_id) REFERENCES feedback_requests(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_feedback_responses_request ON feedback_responses(feedback_request_id);
