#!/usr/bin/env node
/**
 * =============================================================================
 * TACo Production Database Verification Script
 * =============================================================================
 * Verifies that all expected tables and indexes exist in production databases
 *
 * Usage:
 *   node scripts/verify-production-db.js [--verbose]
 *
 * Options:
 *   --verbose    Show detailed information about each table/index
 *
 * Prerequisites:
 *   - wrangler CLI authenticated
 *   - Access to production D1 databases
 *
 * Exit codes:
 *   0 - All verifications passed
 *   1 - Authentication or connection error
 *   2 - Database verification failed
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 * =============================================================================
 */

const { execSync } = require('child_process');

// ============================================================================
// Configuration
// ============================================================================

const CONFIG = {
  authDb: 'AUTH_DB',
  billingDb: 'BILLING_DB',
  envFlag: '--env production',
  verbose: process.argv.includes('--verbose'),
};

// ============================================================================
// Expected Schema
// ============================================================================

const EXPECTED_SCHEMA = {
  AUTH_DB: {
    tables: {
      users: {
        columns: [
          'id',
          'email',
          'stripe_customer_id',
          'created_at',
          'last_login_at',
          'timezone',
          'is_deleted',
          'deleted_at',
        ],
        indexes: ['idx_users_email', 'idx_users_stripe'],
      },
    },
  },
  BILLING_DB: {
    tables: {
      subscriptions: {
        columns: [
          'id',
          'user_id',
          'product',
          'status',
          'stripe_customer_id',
          'stripe_subscription_id',
          'stripe_price_id',
          'current_period_start',
          'current_period_end',
          'cancel_at_period_end',
          'total_payments',
          'max_payments',
          'lifetime_access',
          'total_paid_cents',
          'created_at',
          'updated_at',
          'cancelled_at',
        ],
        indexes: [
          'idx_subscriptions_user',
          'idx_subscriptions_stripe',
          'idx_subscriptions_status',
          'idx_subscriptions_product',
        ],
      },
      usage: {
        columns: [
          'id',
          'user_id',
          'resource',
          'count',
          'cost_cents',
          'month',
          'created_at',
          'metadata',
        ],
        indexes: ['idx_usage_user_month', 'idx_usage_resource'],
      },
      credits: {
        columns: [
          'id',
          'user_id',
          'balance',
          'lifetime_purchased',
          'lifetime_used',
          'created_at',
          'updated_at',
        ],
        indexes: ['idx_credits_user'],
      },
      credit_transactions: {
        columns: [
          'id',
          'user_id',
          'type',
          'amount',
          'balance_after',
          'description',
          'stripe_payment_id',
          'metadata',
          'created_at',
        ],
        indexes: ['idx_credit_transactions_user', 'idx_credit_transactions_type'],
      },
      deletion_codes: {
        columns: ['id', 'user_id', 'code_hash', 'expires_at', 'used_at', 'created_at'],
        indexes: ['idx_deletion_codes_user', 'idx_deletion_codes_expires'],
      },
      brain_gate_journals: {
        columns: [
          'id',
          'user_id',
          'prompt',
          'response',
          'word_count',
          'created_at',
          'synced_from_device',
        ],
        indexes: ['idx_bg_journals_user', 'idx_bg_journals_created'],
      },
      accountability_buddies: {
        columns: [
          'id',
          'user_id',
          'name',
          'email',
          'relationship',
          'added_at',
          'verified',
          'verification_token',
          'verification_sent_at',
          'last_notified_at',
          'created_at',
          'updated_at',
        ],
        indexes: ['idx_buddies_user_id', 'idx_buddies_email', 'idx_buddies_verification_token'],
      },
      device_heartbeats: {
        columns: [
          'id',
          'user_id',
          'device_id',
          'device_type',
          'browser_name',
          'browser_version',
          'os_name',
          'os_version',
          'extension_version',
          'user_agent',
          'last_heartbeat_at',
          'first_seen_at',
          'is_active',
          'deletion_detected_at',
          'deletion_notified_at',
          'created_at',
          'updated_at',
        ],
        indexes: ['idx_heartbeats_user_device', 'idx_heartbeats_last', 'idx_heartbeats_active'],
      },
      accountability_events: {
        columns: [
          'id',
          'user_id',
          'event_type',
          'device_id',
          'metadata',
          'buddies_notified',
          'created_at',
        ],
        indexes: ['idx_events_user', 'idx_events_type', 'idx_events_created'],
      },
      history_report_settings: {
        columns: [
          'user_id',
          'enabled',
          'frequency',
          'include_time_spent',
          'include_site_names',
          'opted_in_at',
          'last_report_sent_at',
          'created_at',
          'updated_at',
        ],
        indexes: [],
      },
      site_access_history: {
        columns: [
          'id',
          'user_id',
          'device_id',
          'category',
          'domain',
          'access_date',
          'total_time_seconds',
          'access_count',
          'synced_at',
        ],
        indexes: ['idx_history_unique', 'idx_history_user_date', 'idx_history_domain'],
      },
      feedback_requests: {
        columns: [
          'id',
          'user_id',
          'review_cycle_id',
          'link_token',
          'access_code',
          'encrypted_context',
          'encryption_iv',
          'recipient_email',
          'recipient_name',
          'source',
          'status',
          'created_at',
          'expires_at',
          'sent_at',
          'viewed_at',
          'submitted_at',
          'resend_count',
          'last_resend_at',
        ],
        indexes: [
          'idx_feedback_requests_link_token',
          'idx_feedback_requests_access_code',
          'idx_feedback_requests_user_id',
          'idx_feedback_requests_user_cycle',
          'idx_feedback_requests_status',
          'idx_feedback_requests_expires',
          'idx_feedback_requests_user_year',
        ],
      },
      feedback_responses: {
        columns: [
          'id',
          'feedback_request_id',
          'encrypted_response',
          'encryption_iv',
          'submitter_name',
          'is_anonymous',
          'source',
          'submitted_at',
          'viewed_by_user',
          'viewed_at',
        ],
        indexes: ['idx_feedback_responses_request'],
      },
      brain_gate_analytics: {
        columns: [
          'id',
          'user_id',
          'device_id',
          'date',
          'sites_blocked',
          'puzzles_solved',
          'puzzles_failed',
          'time_saved_ms',
          'porn_blocks',
          'social_blocks',
          'entertainment_blocks',
          'fatigue_events',
          'access_granted',
          'synced_at',
          'created_at',
          'updated_at',
        ],
        indexes: ['idx_bg_analytics_user_device_date', 'idx_bg_analytics_user_date'],
      },
      brain_gate_streaks: {
        columns: ['user_id', 'current_streak', 'longest_streak', 'last_active_date', 'updated_at'],
        indexes: [],
      },
      brain_gate_top_domains: {
        columns: [
          'id',
          'user_id',
          'device_id',
          'domain',
          'category',
          'block_count',
          'last_blocked_at',
          'date',
          'synced_at',
        ],
        indexes: ['idx_bg_domains_user_device_domain_date', 'idx_bg_domains_user'],
      },
      labor_market_snapshots: {
        columns: [
          'id',
          'period',
          'national_unemployment_rate',
          'unemployment_rate_change',
          'total_employment',
          'monthly_job_change',
          'labor_force_participation_rate',
          'job_openings',
          'quits_rate',
          'inflation',
          'market_condition',
          'highlights',
          'bls_data_period',
          'fetched_at',
          'created_at',
          'is_current',
        ],
        indexes: ['idx_labor_market_current', 'idx_labor_market_period'],
      },
      bls_series_cache: {
        columns: [
          'id',
          'series_id',
          'year',
          'period',
          'period_name',
          'value',
          'fetched_at',
          'created_at',
        ],
        indexes: ['idx_bls_series_lookup'],
      },
      labor_market_fetch_log: {
        columns: [
          'id',
          'started_at',
          'completed_at',
          'success',
          'series_fetched',
          'error_message',
          'series_ids',
          'created_at',
        ],
        indexes: ['idx_fetch_log_recent'],
      },
    },
  },
};

// ============================================================================
// Helper Functions
// ============================================================================

function runWranglerCommand(db, query) {
  try {
    const result = execSync(
      `npx wrangler d1 execute ${db} ${CONFIG.envFlag} --remote --command="${query}"`,
      { encoding: 'utf-8', stdio: 'pipe', timeout: 30000 }
    );
    return result;
  } catch (error) {
    if (error.message.includes('not authenticated')) {
      console.error('❌ Not authenticated to Cloudflare. Run: npx wrangler login');
      process.exit(1);
    }
    throw error;
  }
}

function extractJsonFromOutput(output) {
  // Find the JSON array in the output (starts with [ and ends with ])
  const jsonMatch = output.match(/\[[\s\S]*\]/);
  if (jsonMatch) {
    try {
      return JSON.parse(jsonMatch[0]);
    } catch {
      return null;
    }
  }
  return null;
}

function parseTableList(output) {
  const tables = [];

  // Extract JSON from wrangler output
  const parsed = extractJsonFromOutput(output);
  if (parsed?.[0]?.results) {
    for (const row of parsed[0].results) {
      if (row.name) tables.push(row.name);
    }
  }

  return tables;
}

function parsePragmaOutput(output) {
  const items = [];

  // Extract JSON from wrangler output
  const parsed = extractJsonFromOutput(output);
  if (parsed?.[0]?.results) {
    for (const row of parsed[0].results) {
      if (row.name) items.push(row.name);
    }
  }

  return items;
}

// ============================================================================
// Verification Functions
// ============================================================================

function verifyTables(dbName, expectedTables) {
  console.log(`\n📊 Verifying tables in ${dbName}...`);

  const output = runWranglerCommand(
    dbName,
    "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"
  );
  const actualTables = parseTableList(output);

  if (CONFIG.verbose) {
    console.log('  Found tables:', actualTables.join(', '));
  }

  const expectedNames = Object.keys(expectedTables);
  const missing = expectedNames.filter((t) => !actualTables.includes(t));
  const extra = actualTables.filter((t) => !expectedNames.includes(t));

  let passed = true;

  for (const table of expectedNames) {
    if (actualTables.includes(table)) {
      console.log(`  ✅ ${table}`);
    } else {
      console.log(`  ❌ ${table} (MISSING)`);
      passed = false;
    }
  }

  if (extra.length > 0 && CONFIG.verbose) {
    console.log(`  ⚠️  Extra tables (not in schema): ${extra.join(', ')}`);
  }

  return passed;
}

function verifyColumns(dbName, tableName, expectedColumns) {
  if (!CONFIG.verbose) return true;

  const output = runWranglerCommand(dbName, `PRAGMA table_info(${tableName});`);
  const actualColumns = parsePragmaOutput(output);

  const missing = expectedColumns.filter((c) => !actualColumns.includes(c));

  if (missing.length === 0) {
    console.log(`    ✅ All ${expectedColumns.length} columns present`);
    return true;
  } else {
    console.log(`    ❌ Missing columns: ${missing.join(', ')}`);
    return false;
  }
}

function verifyIndexes(dbName, tableName, expectedIndexes) {
  const output = runWranglerCommand(dbName, `PRAGMA index_list(${tableName});`);
  const actualIndexes = parsePragmaOutput(output);

  if (CONFIG.verbose) {
    console.log(`    Found indexes: ${actualIndexes.join(', ') || '(none)'}`);
  }

  const missing = expectedIndexes.filter((i) => !actualIndexes.includes(i));

  if (missing.length === 0) {
    if (expectedIndexes.length > 0) {
      console.log(`    ✅ All ${expectedIndexes.length} indexes present`);
    }
    return true;
  } else {
    console.log(`    ❌ Missing indexes: ${missing.join(', ')}`);
    return false;
  }
}

function verifyDatabase(dbName, schema) {
  let passed = true;

  // Verify tables
  if (!verifyTables(dbName, schema.tables)) {
    passed = false;
  }

  // Verify columns and indexes for each table
  if (CONFIG.verbose) {
    console.log('\n  Detailed verification:');
    for (const [tableName, tableSchema] of Object.entries(schema.tables)) {
      console.log(`\n    Table: ${tableName}`);

      if (!verifyColumns(dbName, tableName, tableSchema.columns)) {
        passed = false;
      }

      if (!verifyIndexes(dbName, tableName, tableSchema.indexes)) {
        passed = false;
      }
    }
  }

  return passed;
}

// ============================================================================
// Main
// ============================================================================

function printHeader() {
  console.log('=============================================================================');
  console.log('TACo Production Database Verification');
  console.log('=============================================================================');
  console.log(`Mode: ${CONFIG.verbose ? 'Verbose' : 'Standard'}`);
  console.log(`Databases: ${CONFIG.authDb}, ${CONFIG.billingDb}`);
  console.log('');
}

function printSummary(results) {
  console.log('\n=============================================================================');
  console.log('Verification Summary');
  console.log('=============================================================================');

  const totalTables =
    Object.keys(EXPECTED_SCHEMA.AUTH_DB.tables).length +
    Object.keys(EXPECTED_SCHEMA.BILLING_DB.tables).length;

  console.log(`Total expected tables: ${totalTables}`);
  console.log(`  AUTH_DB: ${Object.keys(EXPECTED_SCHEMA.AUTH_DB.tables).length} tables`);
  console.log(`  BILLING_DB: ${Object.keys(EXPECTED_SCHEMA.BILLING_DB.tables).length} tables`);
  console.log('');

  if (results.auth && results.billing) {
    console.log('✅ ALL VERIFICATIONS PASSED');
    console.log('Production database is fully configured and ready.');
    return 0;
  } else {
    console.log('❌ VERIFICATION FAILED');
    console.log('Some tables, columns, or indexes are missing.');
    console.log('Run with --verbose for detailed information.');
    return 2;
  }
}

function main() {
  printHeader();

  // Pre-flight check
  try {
    execSync('npx wrangler --version', { stdio: 'ignore' });
  } catch {
    console.error('❌ wrangler CLI not found. Install with: npm install -g wrangler or use npx');
    process.exit(1);
  }

  const results = {
    auth: false,
    billing: false,
  };

  try {
    results.auth = verifyDatabase(CONFIG.authDb, EXPECTED_SCHEMA.AUTH_DB);
  } catch (error) {
    console.error(`\n❌ AUTH_DB verification failed: ${error.message}`);
    results.auth = false;
  }

  try {
    results.billing = verifyDatabase(CONFIG.billingDb, EXPECTED_SCHEMA.BILLING_DB);
  } catch (error) {
    console.error(`\n❌ BILLING_DB verification failed: ${error.message}`);
    results.billing = false;
  }

  const exitCode = printSummary(results);
  process.exit(exitCode);
}

main();
