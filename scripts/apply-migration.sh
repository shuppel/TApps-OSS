#!/bin/bash
# ============================================================================
# Apply a Single Migration + Record It
# ============================================================================
# Usage:
#   ./scripts/apply-migration.sh <filename> [local|staging|prod]
#
# Example:
#   ./scripts/apply-migration.sh 0018_sync_schema.sql staging
# ============================================================================

FILENAME=$1
ENV=${2:-local}

if [ -z "$FILENAME" ]; then
  echo "Usage: $0 <filename> [local|staging|prod]"
  echo "Example: $0 0018_sync_schema.sql staging"
  exit 1
fi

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
    echo "Invalid environment: $ENV"
    exit 1
    ;;
esac

echo "Applying $FILENAME to $ENV ($DB)..."

# Apply the migration
wrangler d1 execute "$DB" $REMOTE_FLAG --file="migrations/$FILENAME"

# Record it
wrangler d1 execute "$DB" $REMOTE_FLAG --command="
  INSERT OR IGNORE INTO schema_migrations (filename, applied_at, checksum)
  VALUES ('$FILENAME', (strftime('%s','now') * 1000), NULL)
"

echo "Done. Applied and recorded."
