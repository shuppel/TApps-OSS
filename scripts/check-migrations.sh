#!/bin/bash
# ============================================================================
# Check D1 Migration Status
# ============================================================================
# Usage:
#   ./scripts/check-migrations.sh [local|staging|prod]
#
# Shows which migrations have been applied and which are pending.
# ============================================================================

ENV=${1:-local}
DB=""
REMOTE_FLAG=""

case $ENV in
  local)
    DB="taco-billing-staging"
    REMOTE_FLAG="--local"
    ;;
  staging)
    DB="taco-billing-staging"
    REMOTE_FLAG="--remote"
    ;;
  prod|production)
    DB="taco-billing"
    REMOTE_FLAG="--remote"
    ;;
  *)
    echo "Usage: $0 [local|staging|prod]"
    exit 1
    ;;
esac

echo "========================================"
echo "Migration Status: $ENV ($DB)"
echo "========================================"

# Check if tracking table exists
echo ""
echo "--- Applied Migrations ---"
wrangler d1 execute "$DB" $REMOTE_FLAG --command="
  SELECT filename, datetime(applied_at / 1000, 'unixepoch') as applied_at
  FROM schema_migrations
  ORDER BY applied_at DESC
" 2>/dev/null || echo "  (schema_migrations table not found — run 0000_migrations_tracking.sql first)"

echo ""
echo "--- Local Migration Files ---"
ls -1 migrations/*.sql | while read f; do
  basename "$f"
done

echo ""
echo "--- Tables in Database ---"
wrangler d1 execute "$DB" $REMOTE_FLAG --command="
  SELECT name FROM sqlite_master WHERE type='table' ORDER BY name
" 2>/dev/null | grep -E '^\s*(sync_|subscriptions|users|feedback|brain_gate|apply_|prospect_|credits_)' || echo "  (could not list tables)"

echo ""
echo "========================================"
