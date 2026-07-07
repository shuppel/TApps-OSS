/**
 * API Integration Tests for TACo Sync v2
 *
 * Tests the real HTTP endpoints (local or staging) with a live D1 database.
 * This complements the unit tests (which use in-memory mocks) by verifying
 * the actual Cloudflare Pages Functions + D1 + R2 stack.
 *
 * Usage:
 *   # Against local wrangler dev server (default):
 *   pnpm test:api:integrations
 *
 *   # Against staging:
 *   API_BASE=https://staging.taco.app pnpm test:api:integrations
 *
 *   # With a specific auth token:
 *   API_TOKEN=<jwt> pnpm test:api:integrations
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { SignJWT } from 'jose';

// =============================================================================
// CONFIG
// =============================================================================

const API_BASE = (process.env.API_BASE || 'http://localhost:8787').replace(/\/$/, '');
const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'test-jwt-secret-for-api-testing-32chars!'
);

const TEST_USER = {
  userId: 'integration-test-user-' + Date.now(),
  email: 'integration@test.com',
  subscriptions: ['taco_club'],
};

const DEVICE_A = 'integration-device-a';
const DEVICE_B = 'integration-device-b';

// =============================================================================
// UTILS
// =============================================================================

async function createToken(payload) {
  return new SignJWT({
    userId: payload.userId,
    email: payload.email,
    subscriptions: payload.subscriptions || [],
    type: 'session',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(JWT_SECRET);
}

async function api(path, token, body) {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });

  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // Not JSON
  }

  return { status: res.status, json, text };
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`ASSERT FAILED: ${message}`);
  }
}

// =============================================================================
// TESTS
// =============================================================================

const tests = [];

function test(name, fn) {
  tests.push({ name, fn });
}

// ---------------------------------------------------------------------------
// T1: Basic auth + meta flow
// ---------------------------------------------------------------------------
test('POST /api/sync/v2/meta returns 401 without auth', async () => {
  const res = await fetch(`${API_BASE}/api/sync/v2/meta`, { method: 'POST' });
  assert(res.status === 401, `Expected 401, got ${res.status}`);
});

test('POST /api/sync/v2/meta returns success for authenticated user', async () => {
  const token = await createToken(TEST_USER);
  const res = await api('/api/sync/v2/meta', token, {
    deviceId: DEVICE_A,
    clientVersion: 0,
    units: [],
  });
  assert(res.status === 200, `Expected 200, got ${res.status} — ${res.text}`);
  assert(res.json?.status === 'success', `Expected success, got ${res.json?.status}`);
  assert(res.json?.data?.serverVersion === 0, 'Fresh user should have serverVersion 0');
});

// ---------------------------------------------------------------------------
// T2: Push → Meta → Pull round-trip
// ---------------------------------------------------------------------------
test('Push a unit, then pull it back', async () => {
  const token = await createToken(TEST_USER);

  // 1. Push
  const pushRes = await api('/api/sync/v2/push', token, {
    deviceId: DEVICE_A,
    baseVersion: 0,
    newVersion: 1,
    checksum: 'test-checksum',
    compressedSize: 100,
    units: [
      {
        path: 'tempo.queue.tasks',
        baseVersion: 0,
        newVersion: 1,
        checksum: 'unit-checksum',
        data: { type: 'inline', json: [{ id: 't1', title: 'Task 1' }] },
        size: 50,
      },
    ],
    changeSummary: { added: ['tempo.queue.tasks'], modified: [], removed: [] },
  });
  assert(pushRes.status === 200, `Push failed: ${pushRes.status} — ${pushRes.text}`);
  assert(pushRes.json?.data?.success === true, 'Push should succeed');

  // 2. Meta from Device B (should show missing unit)
  const metaRes = await api('/api/sync/v2/meta', token, {
    deviceId: DEVICE_B,
    clientVersion: 0,
    units: [],
  });
  assert(metaRes.status === 200, `Meta failed: ${metaRes.status}`);
  assert(metaRes.json?.data?.missing?.length === 1, 'Device B should see unit as missing');

  // 3. Pull from Device B
  const pullRes = await api('/api/sync/v2/pull', token, {
    deviceId: DEVICE_B,
    clientVersion: 0,
    units: [{ path: 'tempo.queue.tasks', expectedVersion: 1 }],
  });
  assert(pullRes.status === 200, `Pull failed: ${pullRes.status}`);
  assert(pullRes.json?.data?.units?.length === 1, 'Pull should return 1 unit');
  assert(
    pullRes.json?.data?.units[0]?.data?.type === 'inline',
    'Pulled unit should be inline'
  );
  assert(
    pullRes.json?.data?.units[0]?.data?.json?.[0]?.title === 'Task 1',
    'Pulled data should match'
  );
});

// ---------------------------------------------------------------------------
// T3: Tombstone flow — delete on Device A, Device B sees tombstone
// ---------------------------------------------------------------------------
test('Tombstone: delete on Device A, Device B pulls tombstone', async () => {
  const userId = 'tombstone-test-user-' + Date.now();
  const token = await createToken({ ...TEST_USER, userId });

  // 1. Push a unit
  await api('/api/sync/v2/push', token, {
    deviceId: DEVICE_A,
    baseVersion: 0,
    newVersion: 1,
    checksum: 'cs',
    compressedSize: 100,
    units: [
      {
        path: 'tenure.pipeline.applications',
        baseVersion: 0,
        newVersion: 1,
        checksum: 'cs',
        data: { type: 'inline', json: [{ id: 'app1' }] },
        size: 30,
      },
    ],
    changeSummary: { added: ['tenure.pipeline.applications'], modified: [], removed: [] },
  });

  // 2. Device A pushes deletion (removes the unit)
  const pushDeleteRes = await api('/api/sync/v2/push', token, {
    deviceId: DEVICE_A,
    baseVersion: 1,
    newVersion: 2,
    checksum: 'cs2',
    compressedSize: 50,
    units: [],
    changeSummary: { added: [], modified: [], removed: ['tenure.pipeline.applications'] },
  });
  assert(pushDeleteRes.status === 200, `Delete push failed: ${pushDeleteRes.status}`);

  // 3. Device B calls meta — should show unit as outdated (server has tombstone)
  const metaRes = await api('/api/sync/v2/meta', token, {
    deviceId: DEVICE_B,
    clientVersion: 1,
    units: [{ path: 'tenure.pipeline.applications', version: 1, checksum: 'cs' }],
  });
  assert(metaRes.status === 200, `Meta after delete failed: ${metaRes.status}`);

  const outdated = metaRes.json?.data?.outdated || [];
  const tombstoned = outdated.find((u) => u.path === 'tenure.pipeline.applications');
  assert(tombstoned !== undefined, 'Device B should see unit in outdated');
  assert(tombstoned.deletedAt !== null, 'Unit should be flagged as tombstoned');

  // 4. Device B pulls the tombstone
  const pullRes = await api('/api/sync/v2/pull', token, {
    deviceId: DEVICE_B,
    clientVersion: 1,
    units: [{ path: 'tenure.pipeline.applications', expectedVersion: 2 }],
  });
  assert(pullRes.status === 200, `Pull tombstone failed: ${pullRes.status}`);
  assert(pullRes.json?.data?.units?.length === 1, 'Should return 1 unit');
  assert(
    pullRes.json?.data?.units[0]?.data?.type === 'tombstone',
    'Pulled unit should be a tombstone'
  );
});

// ---------------------------------------------------------------------------
// T4: Conflict detection
// ---------------------------------------------------------------------------
test('Conflict detected on stale base version', async () => {
  const userId = 'conflict-test-user-' + Date.now();
  const token = await createToken({ ...TEST_USER, userId });

  // 1. Push v1
  await api('/api/sync/v2/push', token, {
    deviceId: DEVICE_A,
    baseVersion: 0,
    newVersion: 1,
    checksum: 'cs',
    compressedSize: 100,
    units: [
      {
        path: 'tempo.settings',
        baseVersion: 0,
        newVersion: 1,
        checksum: 'cs',
        data: { type: 'inline', json: { theme: 'dark' } },
        size: 30,
      },
    ],
    changeSummary: { added: ['tempo.settings'], modified: [], removed: [] },
  });

  // 2. Push v2 from Device A
  await api('/api/sync/v2/push', token, {
    deviceId: DEVICE_A,
    baseVersion: 1,
    newVersion: 2,
    checksum: 'cs2',
    compressedSize: 100,
    units: [
      {
        path: 'tempo.settings',
        baseVersion: 1,
        newVersion: 2,
        checksum: 'cs2',
        data: { type: 'inline', json: { theme: 'light' } },
        size: 30,
      },
    ],
    changeSummary: { added: [], modified: ['tempo.settings'], removed: [] },
  });

  // 3. Device B pushes with stale baseVersion=1
  const conflictRes = await api('/api/sync/v2/push', token, {
    deviceId: DEVICE_B,
    baseVersion: 1,
    newVersion: 2,
    checksum: 'cs-stale',
    compressedSize: 100,
    units: [
      {
        path: 'tempo.settings',
        baseVersion: 1,
        newVersion: 2,
        checksum: 'cs-stale',
        data: { type: 'inline', json: { theme: 'blue' } },
        size: 30,
      },
    ],
    changeSummary: { added: [], modified: ['tempo.settings'], removed: [] },
  });
  assert(conflictRes.status === 200, `Conflict push failed: ${conflictRes.status}`);
  assert(conflictRes.json?.data?.success === false, 'Should report conflict');
  assert(
    conflictRes.json?.data?.conflicts?.length > 0,
    'Should return conflict details'
  );
});

// =============================================================================
// RUNNER
// =============================================================================

async function run() {
  console.log(`\n🌮 TACo Sync v2 API Integration Tests`);
  console.log(`   Target: ${API_BASE}\n`);

  const results = { pass: 0, fail: 0, errors: [] };

  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  ✅ ${name}`);
      results.pass++;
    } catch (err) {
      console.log(`  ❌ ${name}`);
      console.log(`     ${err.message}`);
      results.fail++;
      results.errors.push({ test: name, error: err.message });
    }
  }

  console.log(`\n────────────────────────────────────────`);
  console.log(`  Passed: ${results.pass}`);
  console.log(`  Failed: ${results.fail}`);
  console.log(`────────────────────────────────────────\n`);

  if (results.fail > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Runner error:', err);
  process.exit(1);
});
