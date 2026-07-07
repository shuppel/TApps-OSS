-- Brain Gate Schema
-- Run with: wrangler d1 execute taco-billing --file=migrations/0005_brain_gate_schema.sql
--
-- Supports deletion code management and journal entry storage
-- for the Brain Gate browser extension.

-- Deletion codes for Brain Gate settings changes
CREATE TABLE IF NOT EXISTS deletion_codes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_deletion_codes_user ON deletion_codes(user_id);
CREATE INDEX IF NOT EXISTS idx_deletion_codes_expires ON deletion_codes(expires_at);

-- Brain Gate journal entries (structured storage for queries)
CREATE TABLE IF NOT EXISTS brain_gate_journals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  prompt TEXT NOT NULL,
  response TEXT NOT NULL,
  word_count INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL,
  synced_from_device TEXT
);

CREATE INDEX IF NOT EXISTS idx_bg_journals_user ON brain_gate_journals(user_id);
CREATE INDEX IF NOT EXISTS idx_bg_journals_created ON brain_gate_journals(created_at);
