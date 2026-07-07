/**
 * Schema Health Check - Verify Database Migrations
 *
 * Returns the status of all expected database tables across AUTH_DB and BILLING_DB.
 * Useful for verifying migrations ran successfully in each environment.
 *
 * GET /api/health/schema
 * Requires: Authentication
 *
 * Copyright (c) 2025 Thoughtful App Co. All rights reserved.
 */

import { validateAuth, type AuthEnv } from '../../lib/auth-middleware';
import { createLogger } from '../../lib/logger';

const log = createLogger('SchemaHealth');

interface Env extends AuthEnv {
  AUTH_DB: any;
  BILLING_DB: any;
}

const CORS_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// Expected tables from migrations
// AUTH_DB (0001_auth_schema.sql)
const EXPECTED_AUTH_TABLES = ['users', 'magic_link_requests', 'sessions'];

// BILLING_DB (0002 through 0010)
const EXPECTED_BILLING_TABLES = [
  // 0002_billing_schema.sql
  'customers',
  'subscriptions',
  'subscription_items',
  'invoices',
  'webhook_events',
  // 0003_credits_schema.sql
  'credit_balances',
  'credit_transactions',
  // 0004_multi_item_subscriptions.sql - modifies existing tables
  // 0005_add_taco_club_columns.sql - modifies existing tables
  // 0006_brain_gate_schema.sql
  'brain_gate_codes',
  // 0007_accountability_schema.sql
  'accountability_buddies',
  'device_heartbeats',
  'accountability_events',
  'history_report_settings',
  'site_access_history',
  // 0008_feedback_requests.sql
  'feedback_requests',
  'feedback_responses',
  // 0009_brain_gate_analytics.sql
  'brain_gate_analytics',
  'brain_gate_streaks',
  'brain_gate_top_domains',
  // 0010_feedback_add_client_source.sql - modifies existing tables
];

interface TableStatus {
  name: string;
  exists: boolean;
}

interface SchemaHealthResponse {
  healthy: boolean;
  environment: string;
  timestamp: number;
  auth_db: {
    healthy: boolean;
    tables: TableStatus[];
    missing: string[];
  };
  billing_db: {
    healthy: boolean;
    tables: TableStatus[];
    missing: string[];
  };
}

async function getExistingTables(db: any): Promise<string[]> {
  const result = await db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name"
    )
    .all();
  return (result.results || []).map((row: any) => row.name);
}

export async function onRequestGet(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;

  try {
    // Validate authentication
    const authResult = await validateAuth(request, env);
    if (!authResult.success) return authResult.response;

    const [authTables, billingTables] = await Promise.all([
      getExistingTables(env.AUTH_DB),
      getExistingTables(env.BILLING_DB),
    ]);

    // Check AUTH_DB tables
    const authTableStatus: TableStatus[] = EXPECTED_AUTH_TABLES.map((name) => ({
      name,
      exists: authTables.includes(name),
    }));
    const authMissing = authTableStatus.filter((t) => !t.exists).map((t) => t.name);

    // Check BILLING_DB tables
    const billingTableStatus: TableStatus[] = EXPECTED_BILLING_TABLES.map((name) => ({
      name,
      exists: billingTables.includes(name),
    }));
    const billingMissing = billingTableStatus.filter((t) => !t.exists).map((t) => t.name);

    const response: SchemaHealthResponse = {
      healthy: authMissing.length === 0 && billingMissing.length === 0,
      environment: env.TACO_ENV || 'unknown',
      timestamp: Date.now(),
      auth_db: {
        healthy: authMissing.length === 0,
        tables: authTableStatus,
        missing: authMissing,
      },
      billing_db: {
        healthy: billingMissing.length === 0,
        tables: billingTableStatus,
        missing: billingMissing,
      },
    };

    // Log if unhealthy
    if (!response.healthy) {
      log.warn('Schema health check failed', {
        authMissing,
        billingMissing,
        environment: env.TACO_ENV,
      });
    } else {
      log.info('Schema health check passed', { environment: env.TACO_ENV });
    }

    return new Response(JSON.stringify(response, null, 2), {
      status: response.healthy ? 200 : 503,
      headers: CORS_HEADERS,
    });
  } catch (error) {
    log.error('Schema health check error:', error);
    return new Response(
      JSON.stringify({
        healthy: false,
        error: 'Failed to check schema health',
        message: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}
