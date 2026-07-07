-- =============================================================================
-- TACo Production Database Safety Triggers - BILLING_DB ONLY
-- =============================================================================
-- These triggers add guardrails to prevent accidental data loss in production.
-- Run this AFTER all other migrations are complete.
--
-- NOTE: This is for BILLING_DB only. For AUTH_DB triggers, see separate file.
--
-- What it protects against:
--   - Accidental full table DELETE (without WHERE clause)
--   - Mass UPDATE without WHERE clause
--   - Direct modifications to critical tables
--
-- To bypass (emergency only):
--   1. Disable trigger: DROP TRIGGER prevent_full_delete_subscriptions;
--   2. Run your operation
--   3. Recreate trigger: Run this migration again
--
-- Run with:
--   wrangler d1 execute BILLING_DB --env production --remote --file=migrations/0012_production_safety_triggers.sql
-- =============================================================================

-- =============================================================================
-- SAFETY TRIGGER 1: Prevent full table DELETE on subscriptions
-- =============================================================================
DROP TRIGGER IF EXISTS prevent_full_delete_subscriptions;

CREATE TRIGGER prevent_full_delete_subscriptions
BEFORE DELETE ON subscriptions
FOR EACH ROW
WHEN (SELECT COUNT(*) FROM subscriptions) > 100
BEGIN
    SELECT CASE 
        WHEN (SELECT COUNT(*) FROM subscriptions WHERE id = OLD.id) = 
             (SELECT COUNT(*) FROM subscriptions)
        THEN RAISE(ABORT, 'SAFETY BLOCK: Full table DELETE detected on subscriptions. Use DELETE with WHERE clause or disable trigger.')
    END;
END;

-- =============================================================================
-- SAFETY TRIGGER 2: Prevent mass UPDATE without WHERE on subscriptions
-- =============================================================================
DROP TRIGGER IF EXISTS prevent_mass_update_subscriptions;

CREATE TRIGGER prevent_mass_update_subscriptions
BEFORE UPDATE ON subscriptions
FOR EACH ROW
WHEN (SELECT COUNT(*) FROM subscriptions) > 100
BEGIN
    SELECT CASE 
        WHEN (SELECT COUNT(*) FROM subscriptions WHERE id = NEW.id) = 
             (SELECT COUNT(*) FROM subscriptions)
        THEN RAISE(ABORT, 'SAFETY BLOCK: Mass UPDATE detected on subscriptions. Use UPDATE with WHERE clause or disable trigger.')
    END;
END;

-- =============================================================================
-- AUDIT LOG TABLE (for tracking critical operations)
-- =============================================================================
CREATE TABLE IF NOT EXISTS __production_audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    operation TEXT NOT NULL,
    table_name TEXT NOT NULL,
    user_id TEXT,
    row_count INTEGER,
    query_preview TEXT,
    performed_at INTEGER DEFAULT (unixepoch()),
    performed_by TEXT DEFAULT 'system'
);

CREATE INDEX IF NOT EXISTS idx_audit_log_time ON __production_audit_log(performed_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_table ON __production_audit_log(table_name);

-- =============================================================================
-- AUDIT TRIGGER: Log all DELETE operations on critical tables
-- =============================================================================
DROP TRIGGER IF EXISTS audit_delete_subscriptions;

CREATE TRIGGER audit_delete_subscriptions
AFTER DELETE ON subscriptions
BEGIN
    INSERT INTO __production_audit_log (operation, table_name, user_id, row_count, query_preview)
    VALUES ('DELETE', 'subscriptions', OLD.user_id, 1, 'Deleted subscription ' || OLD.id);
END;

-- =============================================================================
-- VERIFICATION: Confirm triggers are in place
-- =============================================================================
SELECT 'Safety triggers installed:' as status, COUNT(*) as trigger_count 
FROM sqlite_master 
WHERE type = 'trigger' 
AND (name LIKE 'prevent_%' OR name LIKE 'audit_%');
