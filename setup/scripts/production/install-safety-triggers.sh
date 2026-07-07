#!/bin/bash
# =============================================================================
# TACo Production Safety - Install Database-Level Protections
# =============================================================================
# Installs safety triggers that prevent accidental data loss in production
#
# What this does:
#   - Prevents full-table DELETE without WHERE clause
#   - Prevents mass UPDATE without WHERE clause
#   - Creates audit log for all DELETE operations
#   - Blocks operations on tables with >100 rows (subscriptions) or >10 rows (users)
#
# To bypass (emergency only):
#   1. DROP TRIGGER prevent_full_delete_subscriptions;
#   2. Run your operation
#   3. Re-run this script to reinstall triggers
#
# Usage:
#   ./setup/scripts/production/install-safety-triggers.sh
#
# Prerequisites:
#   - All migrations must be applied first
#   - Authentication to Cloudflare
# =============================================================================

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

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

# Check authentication
print_header "TACo Production Safety Triggers"

if ! npx wrangler whoami &> /dev/null; then
    print_error "Not authenticated to Cloudflare"
    echo "Run: npx wrangler login"
    exit 1
fi

print_success "Authenticated"

# Install BILLING_DB triggers
print_info "Installing safety triggers on BILLING_DB..."

if npx wrangler d1 execute BILLING_DB --env production --remote \
    --file=migrations/0012_production_safety_triggers.sql 2>&1; then
    print_success "BILLING_DB safety triggers installed"
else
    print_error "Failed to install BILLING_DB triggers"
    exit 1
fi

# Install AUTH_DB triggers
print_info "Installing safety triggers on AUTH_DB..."

if npx wrangler d1 execute AUTH_DB --env production --remote \
    --file=migrations/0012a_auth_safety_triggers.sql 2>&1; then
    print_success "AUTH_DB safety triggers installed"
else
    print_error "Failed to install AUTH_DB triggers"
    exit 1
fi

# Verify BILLING_DB triggers
print_info "Verifying BILLING_DB triggers..."

BILLING_TRIGGER_COUNT=$(npx wrangler d1 execute BILLING_DB --env production --remote \
    --command="SELECT COUNT(*) as count FROM sqlite_master WHERE type='trigger';" 2>/dev/null | \
    grep -o '"count": [0-9]*' | grep -o '[0-9]*')

if [ "$BILLING_TRIGGER_COUNT" -ge 3 ]; then
    print_success "Found $BILLING_TRIGGER_COUNT BILLING_DB safety triggers"
else
    print_warning "Only found $BILLING_TRIGGER_COUNT BILLING_DB triggers (expected 3+)"
fi

# Verify AUTH_DB triggers
print_info "Verifying AUTH_DB triggers..."

AUTH_TRIGGER_COUNT=$(npx wrangler d1 execute AUTH_DB --env production --remote \
    --command="SELECT COUNT(*) as count FROM sqlite_master WHERE type='trigger';" 2>/dev/null | \
    grep -o '"count": [0-9]*' | grep -o '[0-9]*')

if [ "$AUTH_TRIGGER_COUNT" -ge 2 ]; then
    print_success "Found $AUTH_TRIGGER_COUNT AUTH_DB safety triggers"
else
    print_warning "Only found $AUTH_TRIGGER_COUNT AUTH_DB triggers (expected 2+)"
fi

# Show installed triggers
print_info "Installed BILLING_DB triggers:"
npx wrangler d1 execute BILLING_DB --env production --remote \
    --command="SELECT name FROM sqlite_master WHERE type='trigger' ORDER BY name;" 2>/dev/null | \
    grep '"name"' | sed 's/.*"name": "\([^"]*\)".*/  - \1/'

print_info "Installed AUTH_DB triggers:"
npx wrangler d1 execute AUTH_DB --env production --remote \
    --command="SELECT name FROM sqlite_master WHERE type='trigger' ORDER BY name;" 2>/dev/null | \
    grep '"name"' | sed 's/.*"name": "\([^"]*\)".*/  - \1/'

print_header "Safety Features Active"

echo ""
echo "The following protections are now in place:"
echo ""
echo "BILLING_DB:"
echo "  1. Full-table DELETE blocked on subscriptions (>100 rows)"
echo "  2. Mass UPDATE without WHERE blocked on subscriptions"
echo "  3. Audit log tracks all DELETE operations"
echo ""
echo "AUTH_DB:"
echo "  4. Full-table DELETE blocked on users (>10 rows)"
echo "  5. Mass UPDATE without WHERE blocked on users"
echo ""
echo "To check audit log (BILLING_DB):"
echo "  npx wrangler d1 execute BILLING_DB --env production --remote \\"
echo '    --command="SELECT * FROM __production_audit_log ORDER BY performed_at DESC LIMIT 10;"'
echo ""
echo "To bypass (EMERGENCY ONLY):"
echo "  BILLING_DB:"
echo "    npx wrangler d1 execute BILLING_DB --env production --remote \\"
echo '      --command="DROP TRIGGER prevent_full_delete_subscriptions;"'
echo "  AUTH_DB:"
echo "    npx wrangler d1 execute AUTH_DB --env production --remote \\"
echo '      --command="DROP TRIGGER prevent_full_delete_users;"'
echo ""

print_success "Production databases are now protected"
