#!/usr/bin/env node
/**
 * Apply Module Test Seed Script
 *
 * Seeds a local or staging D1 database with everything needed to test
 * the Tenure Apply feature end-to-end:
 *   1. A user record in AUTH_DB
 *   2. A tenure_extras subscription in BILLING_DB
 *   3. 100 tokens in BILLING_DB credits table
 *   4. The apply_jobs + apply_evaluations + apply_batches tables (via migration)
 *
 * Usage:
 *   # Local (uses .wrangler/state/v3/d1):
 *   node scripts/testing/seed-apply-test-user.js local
 *
 *   # Staging:
 *   node scripts/testing/seed-apply-test-user.js staging
 *
 * After running this, log into the app with the test email below,
 * then open Tenure → Apply.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

const { execSync } = require('child_process');

const ENV = process.argv[2] || 'local';
const REMOTE = ENV !== 'local' ? '--remote' : '--local';

// ── Test user ──────────────────────────────────────────────────────────────
const USER_ID = 'test-apply-user-001';
const USER_EMAIL = 'apply-test@thoughtfulapp.co';
const NOW = Date.now();
const SUB_ID = `sub_apply_test_${Date.now()}`;

// ── Helpers ────────────────────────────────────────────────────────────────
function sql(db, statement) {
  const dbName = db === 'auth' ? 'taco-auth-staging' : 'taco-billing-staging';
  const cmd = `wrangler d1 execute ${dbName} ${REMOTE} --command "${statement.replace(/"/g, '\\"')}"`;
  try {
    execSync(cmd, { stdio: 'pipe' });
    process.stdout.write('.');
  } catch (err) {
    console.error(`\nFailed: ${statement.slice(0, 80)}`);
    console.error(err.stderr?.toString() || err.message);
  }
}

// ── Run migrations (idempotent) ────────────────────────────────────────────
function runMigrations() {
  const billingDb = 'taco-billing-staging';
  const migrations = [
    'migrations/0013_apply_batches.sql',
    'migrations/0014_apply_jobs_evaluations.sql',
  ];
  for (const f of migrations) {
    try {
      execSync(`wrangler d1 execute ${billingDb} ${REMOTE} --file=${f}`, { stdio: 'pipe' });
      process.stdout.write('M');
    } catch {
      // Already applied — fine
      process.stdout.write('m');
    }
  }
}

// ── Seed ───────────────────────────────────────────────────────────────────
console.log(`\nSeeding Apply test user → ${ENV} (${REMOTE})\n`);

// Run migrations
process.stdout.write('Migrations: ');
runMigrations();
console.log(' done');

// 1. User in AUTH_DB
process.stdout.write('Auth user:  ');
sql(
  'auth',
  `INSERT OR REPLACE INTO users (id, email, created_at, updated_at) VALUES ('${USER_ID}', '${USER_EMAIL}', ${NOW}, ${NOW})`
);
console.log(' done');

// 2. Subscription in BILLING_DB
process.stdout.write('Sub:        ');
sql(
  'billing',
  `INSERT OR REPLACE INTO subscriptions (id, user_id, product, status, created_at, updated_at) VALUES ('${SUB_ID}', '${USER_ID}', 'tenure_extras', 'active', ${NOW}, ${NOW})`
);
console.log(' done');

// 3. Token credits in BILLING_DB
process.stdout.write('Credits:    ');
sql(
  'billing',
  `INSERT OR REPLACE INTO credits (id, user_id, balance, lifetime_purchased, lifetime_used, created_at, updated_at) VALUES ('credits-${USER_ID}', '${USER_ID}', 100, 100, 0, ${NOW}, ${NOW})`
);
console.log(' done');

// 4. Seed 5 realistic discovered jobs in apply_jobs
const JOBS = [
  {
    id: 'job-001',
    title: 'Senior AI Engineer',
    company: 'Anthropic',
    source: 'greenhouse_api',
    url: 'https://boards.greenhouse.io/anthropic/jobs/001',
    desc: 'Build production LLM systems, RAG pipelines, and agentic workflows. 5+ years ML experience required. Python, PyTorch, distributed systems.',
  },
  {
    id: 'job-002',
    title: 'Staff Software Engineer',
    company: 'OpenAI',
    source: 'greenhouse_api',
    url: 'https://boards.greenhouse.io/openai/jobs/002',
    desc: 'Lead technical design of AI infrastructure. Deep experience with large-scale distributed systems, Kubernetes, observability.',
  },
  {
    id: 'job-003',
    title: 'AI Product Manager',
    company: 'Google',
    source: 'websearch_broad',
    url: 'https://careers.google.com/jobs/003',
    desc: 'Define roadmap for AI-powered products. Work with LLM teams. Strong technical background + PM experience with data products.',
  },
  {
    id: 'job-004',
    title: 'ML Platform Engineer',
    company: 'Meta',
    source: 'greenhouse_api',
    url: 'https://boards.greenhouse.io/meta/jobs/004',
    desc: 'Build ML training infrastructure at scale. PyTorch, CUDA, C++, distributed training. PhD preferred but not required.',
  },
  {
    id: 'job-005',
    title: 'Solutions Architect - AI/ML',
    company: 'AWS',
    source: 'websearch_broad',
    url: 'https://aws.amazon.com/jobs/005',
    desc: 'Pre-sales technical role. Help enterprise customers adopt Bedrock, SageMaker. Customer-facing, 40% travel. SA background required.',
  },
];

process.stdout.write('Jobs:       ');
for (const j of JOBS) {
  sql(
    'billing',
    `INSERT OR IGNORE INTO apply_jobs (id, user_id, scan_session_id, source, title, company, location, location_type, job_url, job_description_text, dedupe_key, evaluated, added_to_pipeline, is_bookmarked, is_dismissed, discovered_at, created_at) VALUES ('${j.id}', '${USER_ID}', 'seed-session-001', '${j.source}', '${j.title}', '${j.company}', 'San Francisco, CA', 'hybrid', '${j.url}', '${j.desc}', '${j.company.toLowerCase()}_${j.title.toLowerCase().replace(/[^a-z0-9]/g, '_')}', 0, 0, 0, 0, ${NOW}, ${NOW})`
  );
}
console.log(' done');

console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅  Apply test user seeded!

  User ID : ${USER_ID}
  Email   : ${USER_EMAIL}
  Sub     : tenure_extras (active)
  Credits : 100 tokens
  Jobs    : 5 discovered jobs in apply_jobs

Next steps:
  1. pnpm run dev
  2. Open browser → trigger magic link for: ${USER_EMAIL}
  3. Go to Tenure → Apply tab
  4. Scanner view should show 5 seeded jobs
  5. Click Evaluate on any job (costs 1 token quick / 3 tokens full)
  6. Check Credits meter updates after eval
  7. Try ATS-PDF export on any evaluated job
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);
