#!/bin/bash
# =============================================================================
# TACo Production Database Migration Script
# =============================================================================
# Applies all migrations to production D1 databases
# 
# Usage:
#   ./scripts/apply-production-migrations.sh [--verify-only]
#
# Options:
#   --verify-only    Skip migrations, only verify current state
#
# Prerequisites:
#   - wrangler CLI authenticated (run: wrangler login)
#   - Access to production databases
#
# Exit codes:
#   0 - All migrations applied/verified successfully
#   1 - Authentication or connection error
#   2 - Migration failed
#   3 - Verification failed
#
# Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
# =============================================================================

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
VERIFY_ONLY=false
AUTH_DB="AUTH_DB"
BILLING_DB="BILLING_DB"
ENV_FLAG="--env production"

# Migration registry (add new migrations here)
declare -a AUTH_MIGRATIONS=(
    "migrations/0001_auth_schema.sql"
    "migrations/0012a_auth_safety_triggers.sql"
)

declare -a BILLING_MIGRATIONS=(
    "migrations/0002_billing_schema.sql"
    "migrations/0003_credits_schema.sql"
    "migrations/0004a_add_taco_club_columns.sql"
    "migrations/0004_multi_item_subscriptions.sql"
    # SKIP 0005 - obsolete
    "migrations/0006_brain_gate_schema.sql"
    "migrations/0007_accountability_schema.sql"
    "migrations/0008_feedback_requests.sql"
    "migrations/0009_brain_gate_analytics.sql"
    "migrations/0010_feedback_add_client_source.sql"
    "migrations/0011_labor_market_cache.sql"
    "migrations/0012_production_safety_triggers.sql"
)

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --verify-only)
            VERIFY_ONLY=true
            shift
            ;;
        --help|-h)
            echo "Usage: $0 [--verify-only]"
            echo ""
            echo "Options:"
            echo "  --verify-only    Skip migrations, only verify current state"
            echo "  --help, -h       Show this help message"
            exit 0
            ;;
        *)
            echo -e "${RED}Unknown option: $1${NC}"
            echo "Use --help for usage information"
            exit 1
            ;;
    esac
done

# =============================================================================
# Helper Functions
# =============================================================================

print_header() {
    echo ""
    echo "============================================================================="
    echo "$1"
    echo "============================================================================="
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

# =============================================================================
# Pre-flight Checks
# =============================================================================

print_header "TACo Production Database Migration"

# Check if we're in the right directory
if [ ! -f "wrangler.toml" ]; then
    print_error "Must run from project root directory (where wrangler.toml is located)"
    exit 1
fi

# Check if wrangler is available (via npx or global)
if ! npx wrangler --version &> /dev/null; then
    print_error "wrangler CLI not found. Install with: npm install -g wrangler"
    exit 1
fi

# Verify authentication
print_info "Verifying Cloudflare authentication..."
if ! npx wrangler whoami &> /dev/null; then
    print_error "Not authenticated to Cloudflare. Run: npx wrangler login"
    exit 1
fi
print_success "Authenticated to Cloudflare"

# Check migration files exist
print_info "Checking migration files..."
for migration in "${AUTH_MIGRATIONS[@]}" "${BILLING_MIGRATIONS[@]}"; do
    if [ ! -f "$migration" ]; then
        print_error "Migration file not found: $migration"
        exit 2
    fi
done
print_success "All migration files present"

# =============================================================================
# Apply Migrations
# =============================================================================

apply_migration() {
    local db=$1
    local file=$2
    local name=$(basename "$file")
    
    echo ""
    print_info "Applying $name to $db..."
    
    if npx wrangler d1 execute "$db" $ENV_FLAG --remote --file="$file" 2>&1; then
        print_success "$name applied successfully"
        return 0
    else
        print_error "Failed to apply $name"
        return 1
    fi
}

if [ "$VERIFY_ONLY" = false ]; then
    print_header "Applying Migrations"
    
    # Apply AUTH_DB migrations
    print_info "Processing AUTH_DB migrations..."
    for migration in "${AUTH_MIGRATIONS[@]}"; do
        apply_migration "$AUTH_DB" "$migration" || exit 2
    done
    
    # Apply BILLING_DB migrations
    print_info "Processing BILLING_DB migrations..."
    for migration in "${BILLING_MIGRATIONS[@]}"; do
        apply_migration "$BILLING_DB" "$migration" || exit 2
    done
    
    print_success "All migrations applied"
else
    print_info "Skipping migrations (--verify-only mode)"
fi

# =============================================================================
# Verification
# =============================================================================

print_header "Verifying Production Database Schema"

# Expected tables
AUTH_TABLES=("users")

BILLING_TABLES=(
    "accountability_buddies"
    "accountability_events"
    "bls_series_cache"
    "brain_gate_analytics"
    "brain_gate_journals"
    "brain_gate_streaks"
    "brain_gate_top_domains"
    "credit_transactions"
    "credits"
    "deletion_codes"
    "device_heartbeats"
    "feedback_requests"
    "feedback_responses"
    "history_report_settings"
    "labor_market_fetch_log"
    "labor_market_snapshots"
    "site_access_history"
    "subscriptions"
    "usage"
)

# Verify tables in a database
verify_tables() {
    local db=$1
    shift
    local expected_tables=("$@")
    local all_good=true
    
    print_info "Verifying tables in $db..."
    
    # Get actual tables from wrangler JSON output
    local raw_output=$(npx wrangler d1 execute "$db" $ENV_FLAG --remote --command="SELECT name FROM sqlite_master WHERE type='table';" 2>/dev/null)
    
    # Extract table names from JSON (handle both formats)
    local actual_tables=""
    if echo "$raw_output" | grep -q '"name"'; then
        # JSON format - extract name values
        actual_tables=$(echo "$raw_output" | grep '"name"' | sed 's/.*"name":\s*"\([^"]*\)".*/\1/' | sort)
    else
        # Text format fallback
        actual_tables=$(echo "$raw_output" | grep -E '^\s*\w+\s*$' | tr -d ' ' | sort)
    fi
    
    for table in "${expected_tables[@]}"; do
        if echo "$actual_tables" | grep -q "^${table}$"; then
            echo "  ✅ $table"
        else
            echo "  ❌ $table (MISSING)"
            all_good=false
        fi
    done
    
    $all_good
}

# Run verification
verification_passed=true

if ! verify_tables "$AUTH_DB" "${AUTH_TABLES[@]}"; then
    verification_passed=false
fi

if ! verify_tables "$BILLING_DB" "${BILLING_TABLES[@]}"; then
    verification_passed=false
fi

# =============================================================================
# Summary
# =============================================================================

print_header "Migration Summary"

echo "Environment: Production"
echo "Databases: $AUTH_DB, $BILLING_DB"
echo ""

if [ "$VERIFY_ONLY" = false ]; then
    echo "Migrations Applied: ${#AUTH_MIGRATIONS[@]} (AUTH_DB), ${#BILLING_MIGRATIONS[@]} (BILLING_DB)"
else
    echo "Mode: Verify Only (no migrations applied)"
fi

echo ""
echo "Expected Tables:"
echo "  AUTH_DB: ${#AUTH_TABLES[@]} tables"
echo "  BILLING_DB: ${#BILLING_TABLES[@]} tables"
echo ""

if [ "$verification_passed" = true ]; then
    print_success "ALL VERIFICATIONS PASSED"
    print_info "Production database is ready for use"
    exit 0
else
    print_error "VERIFICATION FAILED"
    print_warning "Some tables are missing. Check migration status above."
    exit 3
fi
