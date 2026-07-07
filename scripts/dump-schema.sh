#!/bin/bash
# ============================================================================
# Dump Current Database Schema
# ============================================================================
# Usage:
#   ./scripts/dump-schema.sh [local|staging|prod]
#
# Shows CREATE TABLE statements for all tables.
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

echo "=== Schema for $ENV ($DB) ==="
echo ""

wrangler d1 execute "$DB" $REMOTE_FLAG --command="
  SELECT sql FROM sqlite_master
  WHERE type='table' AND sql IS NOT NULL
  ORDER BY name
" 2>/dev/null | grep -v '^$' | grep -v 'sql' | grep -v '---'

echo ""
echo "=== Indexes ==="
wrangler d1 execute "$DB" $REMOTE_FLAG --command="
  SELECT name, tbl_name, sql FROM sqlite_master
  WHERE type='index' AND sql IS NOT NULL
  ORDER BY tbl_name, name
" 2>/dev/null | grep -v '^$' | grep -v 'name' | grep -v '---'
