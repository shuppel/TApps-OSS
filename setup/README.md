# TACo Production Setup

Complete setup and deployment toolkit for TACo production environment.

## Quick Start

```bash
# One-command production setup
./setup/setup-production.sh

# Or step by step:
./setup/scripts/production/apply-production-migrations.sh
./setup/scripts/production/install-safety-triggers.sh
./setup/scripts/production/verify-production-db.cjs
```

---

## Directory Structure

```
setup/
├── README.md                          # This file
├── setup-production.sh               # Master setup script
├── scripts/
│   ├── production/                   # Production-only scripts
│   │   ├── apply-production-migrations.sh    # Run all DB migrations
│   │   ├── install-safety-triggers.sh        # Install DB protections
│   │   ├── verify-production-db.cjs          # Verify schema
│   │   └── test-production-sync.sh           # Test sync system
│   └── development/                  # Development scripts
│       ├── validate-env.js           # Validate environment variables
│       ├── test-apis.js              # Test API integrations
│       └── test-api-integrations.js  # Test external APIs
├── docs/
│   ├── MIGRATIONS.md                 # Migration reference
│   └── SAFETY.md                     # Safety features guide
└── migrations/                       # (Symlink to root migrations)
    ├── 0001_auth_schema.sql
    ├── 0002_billing_schema.sql
    └── ... (all 12 migrations)
```

---

## Production Scripts

### 1. Master Setup Script

**File:** `setup-production.sh`

One-command deployment that orchestrates everything:

```bash
# Full setup (recommended)
./setup/setup-production.sh

# Skip steps if already done
./setup/setup-production.sh --skip-migrations --skip-tests

# Just verify current state
./setup/setup-production.sh --skip-migrations --skip-safety --skip-tests
```

**What it does:**

1. Applies all 11 database migrations
2. Installs safety triggers
3. Verifies database schema
4. Tests sync/backup system (optional)

### 2. Database Migrations

**File:** `scripts/production/apply-production-migrations.sh`

Applies all migrations to production D1 databases:

```bash
# Apply all migrations
./setup/scripts/production/apply-production-migrations.sh

# Verify only (no changes)
./setup/scripts/production/apply-production-migrations.sh --verify-only
```

**Migration Registry:**

| #     | File                                  | Database   | Purpose                 |
| ----- | ------------------------------------- | ---------- | ----------------------- |
| 0001  | `0001_auth_schema.sql`                | AUTH_DB    | Users table             |
| 0002  | `0002_billing_schema.sql`             | BILLING_DB | Subscriptions & usage   |
| 0003  | `0003_credits_schema.sql`             | BILLING_DB | Credit system           |
| 0004a | `0004a_add_taco_club_columns.sql`     | BILLING_DB | Add TACo Club columns   |
| 0004  | `0004_multi_item_subscriptions.sql`   | BILLING_DB | Multi-item subs (no-op) |
| 0006  | `0006_brain_gate_schema.sql`          | BILLING_DB | BrainGate tables        |
| 0007  | `0007_accountability_schema.sql`      | BILLING_DB | Accountability system   |
| 0008  | `0008_feedback_requests.sql`          | BILLING_DB | 360 feedback            |
| 0009  | `0009_brain_gate_analytics.sql`       | BILLING_DB | Analytics tables        |
| 0010  | `0010_feedback_add_client_source.sql` | BILLING_DB | Add 'client' source     |
| 0011  | `0011_labor_market_cache.sql`         | BILLING_DB | BLS data cache          |
| 0012  | `0012_production_safety_triggers.sql` | BILLING_DB | **Safety triggers**     |

### 3. Safety Triggers

**File:** `scripts/production/install-safety-triggers.sh`

Installs database-level protections:

```bash
./setup/scripts/production/install-safety-triggers.sh
```

**What it protects against:**

| Protection        | Trigger                             | When Active           |
| ----------------- | ----------------------------------- | --------------------- |
| Full table DELETE | `prevent_full_delete_subscriptions` | Table > 100 rows      |
| Full table DELETE | `prevent_full_delete_users`         | Table > 10 rows       |
| Mass UPDATE       | `prevent_mass_update_subscriptions` | Table > 100 rows      |
| Mass UPDATE       | `prevent_mass_update_users`         | Table > 10 rows       |
| Audit logging     | `audit_delete_*`                    | All DELETE operations |

**To bypass (emergency only):**

```bash
# Disable trigger temporarily
npx wrangler d1 execute BILLING_DB --env production --remote \
  --command="DROP TRIGGER prevent_full_delete_subscriptions;"

# Run your operation...

# Re-enable trigger
./setup/scripts/production/install-safety-triggers.sh
```

**Check audit log:**

```bash
npx wrangler d1 execute BILLING_DB --env production --remote \
  --command="SELECT * FROM __production_audit_log ORDER BY performed_at DESC LIMIT 10;"
```

### 4. Database Verification

**File:** `scripts/production/verify-production-db.cjs`

Verifies all tables and indexes exist:

```bash
# Quick check
node setup/scripts/production/verify-production-db.cjs

# Detailed (columns & indexes)
node setup/scripts/production/verify-production-db.cjs --verbose
```

**Expected output:**

```
✅ ALL VERIFICATIONS PASSED
Production database is fully configured and ready.
```

### 5. Sync System Test

**File:** `scripts/production/test-production-sync.sh`

Tests the sync/backup endpoints:

```bash
# Get JWT token from app first
# DevTools Console: localStorage.getItem('taco_session_token')

./setup/scripts/production/test-production-sync.sh eyJhbGciOiJIUzI1NiIs...
```

**Tests performed:**

1. Tempo sync meta endpoint
2. Tenure sync meta endpoint
3. BrainGate sync meta endpoint
4. Backup upload
5. Backup download

---

## Development Scripts

### Validate Environment Variables

```bash
node setup/scripts/development/validate-env.js production
```

Checks all required secrets are set for production.

### Test API Integrations

```bash
# Test all external APIs
node setup/scripts/development/test-api-integrations.js

# Test specific APIs
node setup/scripts/development/test-apis.js
```

---

## Manual Verification Commands

### Check Tables

```bash
# AUTH_DB
npx wrangler d1 execute AUTH_DB --env production --remote \
  --command="SELECT name FROM sqlite_master WHERE type='table';"

# BILLING_DB
npx wrangler d1 execute BILLING_DB --env production --remote \
  --command="SELECT name FROM sqlite_master WHERE type='table';"
```

### Check R2 Bucket

```bash
# List all sync data
npx wrangler r2 object list taco-backups --prefix="sync/"

# List specific user's data
npx wrangler r2 object list taco-backups --prefix="sync/{userId}/"
```

### Test Endpoints

```bash
# Health check
curl https://app.taco.thoughtfulapp.co/api/health

# Sync meta (requires token)
curl -H "Authorization: Bearer {token}" \
  https://app.taco.thoughtfulapp.co/api/sync/tempo/meta
```

---

## Troubleshooting

### Migration Failed

```bash
# Check which migration failed
npx wrangler d1 execute BILLING_DB --env production --remote \
  --command="SELECT name FROM sqlite_master WHERE type='table';"

# Apply single migration
npx wrangler d1 execute BILLING_DB --env production --remote \
  --file=migrations/000X_specific_migration.sql
```

### Authentication Issues

```bash
# Re-authenticate
npx wrangler login

# Verify
npx wrangler whoami
```

### Database Locked

D1 databases become unavailable during migrations. If stuck:

1. Wait 30 seconds
2. Check Cloudflare status: https://www.cloudflarestatus.com/
3. Retry the migration

---

## Security Checklist

Before production cutover:

- [ ] All migrations applied and verified
- [ ] Safety triggers installed
- [ ] R2 bucket `taco-backups` configured
- [ ] D1 databases accessible
- [ ] Stripe webhooks configured for live mode
- [ ] Environment variables set in Cloudflare dashboard
- [ ] JWT secrets different for prod vs staging
- [ ] Simple Analytics active
- [ ] Domain SSL certificate valid

---

## Support

- **Cloudflare Dashboard:** https://dash.cloudflare.com
- **Stripe Dashboard:** https://dashboard.stripe.com
- **Simple Analytics:** https://simpleanalytics.com/app.taco.thoughtfulapp.co

**Emergency Contacts:**

- Database issues: Check Cloudflare D1 status page
- Payment issues: Check Stripe status page
- Critical bugs: Rollback via git revert + redeploy
