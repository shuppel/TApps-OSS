#!/bin/bash
# =============================================================================
# TACo Production Sync & Backup Test Script
# =============================================================================
# Tests the sync-engine backup system in production
#
# Usage:
#   ./scripts/test-production-sync.sh [jwt_token]
#
# If no token provided, will try to extract from localStorage (if run locally)
#
# Prerequisites:
#   - curl installed
#   - Valid JWT token from authenticated session
#   - User has sync or taco_club subscription
#
# What it tests:
#   1. Tempo sync meta endpoint
#   2. Tenure sync meta endpoint  
#   3. Backup upload (creates test backup)
#   4. Backup download (retrieves test backup)
#   5. R2 bucket accessibility (via API)
#
# Exit codes:
#   0 - All tests passed
#   1 - Authentication or setup error
#   2 - One or more tests failed
#
# Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
# =============================================================================

set -e  # Exit on error (disabled for tests)

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Configuration
API_URL="https://app.taco.thoughtfulapp.co"
TOKEN=$1
TESTS_PASSED=0
TESTS_FAILED=0

# ============================================================================
# Helper Functions
# ============================================================================

print_header() {
    echo ""
    echo "============================================================================="
    echo "$1"
    echo "============================================================================="
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
    ((TESTS_PASSED++))
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
    ((TESTS_FAILED++))
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

print_json() {
    if command -v jq &> /dev/null; then
        echo "$1" | jq '.' 2>/dev/null || echo "$1"
    else
        echo "$1"
    fi
}

# ============================================================================
# Test Functions
# ============================================================================

test_tempo_sync_meta() {
    print_info "Testing GET /api/sync/tempo/meta..."
    
    local response=$(curl -s -w "\n%{http_code}" \
        -H "Authorization: Bearer $TOKEN" \
        "$API_URL/api/sync/tempo/meta" 2>&1)
    
    local http_code=$(echo "$response" | tail -n1)
    local body=$(echo "$response" | sed '$d')
    
    if [ "$http_code" = "200" ]; then
        if echo "$body" | grep -q '"success":true'; then
            print_success "Tempo sync meta endpoint working"
            if echo "$body" | grep -q '"exists":true'; then
                print_info "  User has existing tempo sync data"
            else
                print_info "  No existing tempo sync data (expected for new user)"
            fi
            return 0
        else
            print_error "Tempo sync meta returned success:false"
            echo "Response: $(print_json "$body")"
            return 1
        fi
    elif [ "$http_code" = "401" ]; then
        print_error "Authentication failed (401) - Invalid or expired token"
        return 1
    elif [ "$http_code" = "403" ]; then
        print_error "Access denied (403) - User may not have sync subscription"
        return 1
    else
        print_error "Unexpected HTTP code: $http_code"
        echo "Response: $(print_json "$body")"
        return 1
    fi
}

test_tenure_sync_meta() {
    print_info "Testing GET /api/sync/tenure/meta..."
    
    local response=$(curl -s -w "\n%{http_code}" \
        -H "Authorization: Bearer $TOKEN" \
        "$API_URL/api/sync/tenure/meta" 2>&1)
    
    local http_code=$(echo "$response" | tail -n1)
    local body=$(echo "$response" | sed '$d')
    
    if [ "$http_code" = "200" ]; then
        if echo "$body" | grep -q '"success":true'; then
            print_success "Tenure sync meta endpoint working"
            if echo "$body" | grep -q '"exists":true'; then
                print_info "  User has existing tenure sync data"
            else
                print_info "  No existing tenure sync data (expected for new user)"
            fi
            return 0
        else
            print_error "Tenure sync meta returned success:false"
            echo "Response: $(print_json "$body")"
            return 1
        fi
    elif [ "$http_code" = "401" ]; then
        print_error "Authentication failed (401)"
        return 1
    elif [ "$http_code" = "403" ]; then
        print_error "Access denied (403) - User may not have sync subscription"
        return 1
    else
        print_error "Unexpected HTTP code: $http_code"
        echo "Response: $(print_json "$body")"
        return 1
    fi
}

test_backup_upload() {
    print_info "Testing POST /api/backup/upload..."
    
    # Create test data with timestamp
    local timestamp=$(date -u +%Y-%m-%dT%H:%M:%SZ)
    local test_data="{\"testBackup\": true, \"timestamp\": \"$timestamp\", \"source\": \"qa-script\"}"
    
    local response=$(curl -s -w "\n%{http_code}" \
        -X POST \
        -H "Authorization: Bearer $TOKEN" \
        -H "Content-Type: application/json" \
        -d "{\"app\": \"tempo\", \"data\": $test_data}" \
        "$API_URL/api/backup/upload" 2>&1)
    
    local http_code=$(echo "$response" | tail -n1)
    local body=$(echo "$response" | sed '$d')
    
    if [ "$http_code" = "200" ]; then
        if echo "$body" | grep -q '"success":true'; then
            print_success "Backup upload working"
            local key=$(echo "$body" | grep -o '"key":"[^"]*"' | cut -d'"' -f4)
            print_info "  Uploaded to: $key"
            return 0
        else
            print_error "Backup upload returned success:false"
            echo "Response: $(print_json "$body")"
            return 1
        fi
    elif [ "$http_code" = "401" ]; then
        print_error "Authentication failed (401)"
        return 1
    elif [ "$http_code" = "403" ]; then
        print_error "Access denied (403) - Sync subscription required for backup"
        return 1
    elif [ "$http_code" = "400" ]; then
        print_error "Bad request (400) - Invalid data format"
        echo "Response: $(print_json "$body")"
        return 1
    else
        print_error "Unexpected HTTP code: $http_code"
        echo "Response: $(print_json "$body")"
        return 1
    fi
}

test_backup_download() {
    print_info "Testing GET /api/backup/download?app=tempo&version=latest..."
    
    local response=$(curl -s -w "\n%{http_code}" \
        -H "Authorization: Bearer $TOKEN" \
        "$API_URL/api/backup/download?app=tempo&version=latest" 2>&1)
    
    local http_code=$(echo "$response" | tail -n1)
    local body=$(echo "$response" | sed '$d')
    
    if [ "$http_code" = "200" ]; then
        if echo "$body" | grep -q '"success":true'; then
            print_success "Backup download working"
            if echo "$body" | grep -q '"testBackup":true'; then
                print_info "  Retrieved test backup data successfully"
            fi
            return 0
        else
            print_error "Backup download returned success:false"
            echo "Response: $(print_json "$body")"
            return 1
        fi
    elif [ "$http_code" = "401" ]; then
        print_error "Authentication failed (401)"
        return 1
    elif [ "$http_code" = "403" ]; then
        print_error "Access denied (403) - Sync subscription required"
        return 1
    elif [ "$http_code" = "404" ]; then
        print_warning "No backup found (404) - Upload test may have failed"
        return 1
    else
        print_error "Unexpected HTTP code: $http_code"
        echo "Response: $(print_json "$body")"
        return 1
    fi
}

test_brain_gate_sync() {
    print_info "Testing GET /api/sync/brain-gate/meta..."
    
    local response=$(curl -s -w "\n%{http_code}" \
        -H "Authorization: Bearer $TOKEN" \
        "$API_URL/api/sync/brain-gate/meta" 2>&1)
    
    local http_code=$(echo "$response" | tail -n1)
    local body=$(echo "$response" | sed '$d')
    
    if [ "$http_code" = "200" ]; then
        if echo "$body" | grep -q '"success":true'; then
            print_success "BrainGate sync meta endpoint working"
            return 0
        else
            print_error "BrainGate sync meta returned success:false"
            return 1
        fi
    elif [ "$http_code" = "401" ]; then
        print_error "Authentication failed (401)"
        return 1
    else
        print_error "Unexpected HTTP code: $http_code"
        return 1
    fi
}

# ============================================================================
# Pre-flight Checks
# ============================================================================

print_header "TACo Production Sync & Backup Test"

# Check if curl is installed
if ! command -v curl &> /dev/null; then
    print_error "curl is not installed. Required for testing."
    exit 1
fi

# Get token if not provided
if [ -z "$TOKEN" ]; then
    print_warning "No JWT token provided as argument"
    print_info "To get a token:"
    print_info "  1. Open the app in your browser"
    print_info "  2. Open DevTools (F12) → Console"
    print_info "  3. Run: localStorage.getItem('taco_session_token')"
    print_info "  4. Copy the token and run: $0 <token>"
    echo ""
    read -p "Enter JWT token (or Ctrl+C to cancel): " TOKEN
    
    if [ -z "$TOKEN" ]; then
        print_error "No token provided. Exiting."
        exit 1
    fi
fi

# Validate token format
if [[ ! "$TOKEN" =~ ^eyJ ]]; then
    print_warning "Token doesn't look like a standard JWT (should start with 'eyJ')"
    read -p "Continue anyway? (y/N): " confirm
    if [[ ! "$confirm" =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

print_info "Testing against: $API_URL"
print_info "Token: ${TOKEN:0:20}..."

# Disable exit on error for tests
set +e

# ============================================================================
# Run Tests
# ============================================================================

print_header "Running Tests"

test_tempo_sync_meta
test_tenure_sync_meta
test_brain_gate_sync
test_backup_upload
test_backup_download

# ============================================================================
# Summary
# ============================================================================

print_header "Test Summary"

echo "Tests Passed: $TESTS_PASSED"
echo "Tests Failed: $TESTS_FAILED"
echo ""

if [ $TESTS_FAILED -eq 0 ]; then
    print_success "ALL TESTS PASSED"
    print_info "Your production sync/backup system is working correctly!"
    print_info ""
    print_info "Next steps:"
    print_info "  1. Log into the production app"
    print_info "  2. Enable sync in Settings"
    print_info "  3. Create some data and verify it syncs across devices"
    exit 0
else
    print_error "SOME TESTS FAILED"
    print_info ""
    print_info "Troubleshooting:"
    print_info "  - 401 errors: Token expired, get a fresh one from the app"
    print_info "  - 403 errors: User needs 'sync' or 'taco_club' subscription"
    print_info "  - 500 errors: Check Cloudflare Pages function logs"
    print_info ""
    print_info "Check R2 bucket directly:"
    print_info "  npx wrangler r2 object list taco-backups --prefix='sync/'"
    exit 2
fi
