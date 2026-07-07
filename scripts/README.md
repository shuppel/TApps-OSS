# D1 Migration Scripts

Quick helpers for managing D1 schema across environments.

## Check Migration Status

```bash
./scripts/check-migrations.sh local    # Local dev database
./scripts/check-migrations.sh staging  # Staging (remote)
./scripts/check-migrations.sh prod     # Production (remote)
```

Shows:
- Applied migrations (from `schema_migrations` table)
- Local migration files (in `migrations/`)
- Tables currently in the database

## Apply a Single Migration

```bash
./scripts/apply-migration.sh 0018_sync_schema.sql staging
```

Applies the SQL file AND records it in `schema_migrations`.

## Dump Current Schema

```bash
./scripts/dump-schema.sh staging
```

Shows all `CREATE TABLE` and `CREATE INDEX` statements.

## First-Time Setup

1. **Create tracking table** (one-time per environment):
   ```bash
   wrangler d1 execute taco-billing-staging --remote --file=migrations/0000_migrations_tracking.sql
   ```

2. **Bootstrap existing migrations** (one-time, for environments that already have migrations applied):
   ```bash
   wrangler d1 execute taco-billing-staging --remote --file=scripts/bootstrap-migration-tracking.sql
   ```

3. **Check status**:
   ```bash
   ./scripts/check-migrations.sh staging
   ```

## Adding a New Migration

1. Create file: `migrations/0019_something_new.sql`
2. Apply: `./scripts/apply-migration.sh 0019_something_new.sql staging`
3. Verify: `./scripts/check-migrations.sh staging`
