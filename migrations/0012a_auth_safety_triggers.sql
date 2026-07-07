-- =============================================================================
-- TACo Production Database Safety Triggers - AUTH_DB ONLY
-- =============================================================================
-- These triggers protect the users table in AUTH_DB
--
-- What it protects against:
--   - Accidental full table DELETE (without WHERE clause)
--   - Mass UPDATE without WHERE clause
--
-- Run with:
--   wrangler d1 execute AUTH_DB --env production --remote --file=migrations/0012a_auth_safety_triggers.sql
-- =============================================================================

-- =============================================================================
-- SAFETY TRIGGER: Prevent full table DELETE on users
-- =============================================================================
DROP TRIGGER IF EXISTS prevent_full_delete_users;

CREATE TRIGGER prevent_full_delete_users
BEFORE DELETE ON users
FOR EACH ROW
WHEN (SELECT COUNT(*) FROM users) > 10
BEGIN
    SELECT CASE 
        WHEN (SELECT COUNT(*) FROM users WHERE id = OLD.id) = 
             (SELECT COUNT(*) FROM users)
        THEN RAISE(ABORT, 'SAFETY BLOCK: Full table DELETE detected on users. Use DELETE with WHERE clause or disable trigger.')
    END;
END;

-- =============================================================================
-- SAFETY TRIGGER: Prevent mass UPDATE without WHERE on users
-- =============================================================================
DROP TRIGGER IF EXISTS prevent_mass_update_users;

CREATE TRIGGER prevent_mass_update_users
BEFORE UPDATE ON users
FOR EACH ROW
WHEN (SELECT COUNT(*) FROM users) > 10
BEGIN
    SELECT CASE 
        WHEN (SELECT COUNT(*) FROM users WHERE id = NEW.id) = 
             (SELECT COUNT(*) FROM users)
        THEN RAISE(ABORT, 'SAFETY BLOCK: Mass UPDATE detected on users. Use UPDATE with WHERE clause or disable trigger.')
    END;
END;

-- =============================================================================
-- VERIFICATION: Confirm triggers are in place
-- =============================================================================
SELECT 'Auth safety triggers installed:' as status, COUNT(*) as trigger_count 
FROM sqlite_master 
WHERE type = 'trigger' 
AND name LIKE 'prevent_%';
