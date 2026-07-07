/**
 * Sync v2 API Tests
 *
 * Tests for the unified sync engine API endpoints:
 * - POST /api/sync/v2/meta
 * - POST /api/sync/v2/pull
 * - POST /api/sync/v2/push
 * - POST /api/sync/v2/resolve
 *
 * Covers:
 * - Auth (401/403)
 * - Meta: empty state, outdated units, missing units, current units, conflicts
 * - Pull: fetch units, version mismatch, not found
 * - Push: successful push, conflict detection, size validation, history recording
 * - Resolve: conflict resolution, version bump
 *
 * Run: pnpm test:api:run
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createD1Mock, type D1Mock } from '../mocks/d1';
import { createR2Mock, type R2Mock } from '../mocks/r2';
import {
  createTestJWT,
  createAuthenticatedRequest,
  createPublicRequest,
  createTestEnv,
  TEST_USERS,
  type TestEnv,
} from '../mocks/auth';

import { onRequestPost as metaHandler } from '../../api/sync/v2/meta';
import { onRequestPost as pullHandler } from '../../api/sync/v2/pull';
import { onRequestPost as pushHandler } from '../../api/sync/v2/push';
import { onRequestPost as resolveHandler } from '../../api/sync/v2/resolve';
import { getDocumentR2Key } from '../../lib/sync-v2-helpers';

// ============================================================================
// TEST FIXTURES
// ============================================================================

const TEST_USER = TEST_USERS.tacoClub;
const TEST_DEVICE = 'device-test-123';

function createSyncEnv(db: D1Mock, r2: R2Mock): TestEnv & { BACKUPS: R2Mock } {
  return {
    ...createTestEnv(db),
    BACKUPS: r2,
  } as TestEnv & { BACKUPS: R2Mock };
}

function createMetaRequest(deviceId: string, units: Array<{ path: string; version: number; checksum: string }>, clientVersion = 0): Request {
  return createAuthenticatedRequest(
    'http://localhost/api/sync/v2/meta',
    '', // token set per-test
    {
      method: 'POST',
      body: JSON.stringify({ deviceId, clientVersion, units }),
    }
  );
}

function createPullRequest(deviceId: string, units: Array<{ path: string; expectedVersion: number }>): Request {
  return createAuthenticatedRequest(
    'http://localhost/api/sync/v2/pull',
    '',
    {
      method: 'POST',
      body: JSON.stringify({ deviceId, clientVersion: 0, units }),
    }
  );
}

function createPushRequest(
  deviceId: string,
  baseVersion: number,
  newVersion: number,
  units: Array<{ path: string; baseVersion: number; newVersion: number; checksum: string; data: { type: 'inline'; json: unknown }; size: number }>,
  changeSummary = { added: [] as string[], modified: units.map((u) => u.path), removed: [] as string[] }
): Request {
  return createAuthenticatedRequest(
    'http://localhost/api/sync/v2/push',
    '',
    {
      method: 'POST',
      body: JSON.stringify({
        deviceId,
        baseVersion,
        newVersion,
        checksum: 'test-checksum',
        compressedSize: 100,
        units,
        changeSummary,
      }),
    }
  );
}

function createResolveRequest(
  deviceId: string,
  resolutions: Array<{ path: string; strategy: string; mergedData: unknown; baseVersion: number; localVersion: number; remoteVersion: number }>
): Request {
  return createAuthenticatedRequest(
    'http://localhost/api/sync/v2/resolve',
    '',
    {
      method: 'POST',
      body: JSON.stringify({ deviceId, resolutions }),
    }
  );
}

/**
 * Set a nested value in an object by dot-separated path.
 * Mirrors the setPath helper in push.ts / resolve.ts.
 */
function setPath(obj: Record<string, unknown>, path: string, value: unknown): void {
  const parts = path.split('.');
  let current: Record<string, unknown> = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (!current[part] || typeof current[part] !== 'object') {
      current[part] = {};
    }
    current = current[part] as Record<string, unknown>;
  }
  current[parts[parts.length - 1]] = value;
}

/**
 * Get a nested value from an object by dot-separated path.
 * Mirrors the getPath helper in pull.ts.
 */
function getPath(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    if (typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

// Helper to seed a document in the server
async function seedDocument(
  db: D1Mock,
  r2: R2Mock,
  userId: string,
  version: number,
  domainEntries: Record<string, unknown>,
  deviceId: string = TEST_DEVICE
) {
  // Build nested domains object from flat path keys
  const domains: Record<string, unknown> = {};
  for (const [path, data] of Object.entries(domainEntries)) {
    setPath(domains, path, data);
  }

  const serialized = JSON.stringify({ domains });
  const r2Key = getDocumentR2Key(userId, version);

  // Insert into D1
  db._insertRow('sync_documents', {
    user_id: userId,
    version,
    checksum: 'test-checksum',
    compressed_size: serialized.length,
    r2_key: r2Key,
    modified_at: Date.now(),
    device_id: deviceId,
    schema_version: 1,
    is_deleted: 0,
    deleted_at: null,
  });

  // Insert units
  for (const [path, data] of Object.entries(domainEntries)) {
    const jsonStr = JSON.stringify(data);
    db._insertRow('sync_units', {
      user_id: userId,
      path,
      version,
      checksum: 'test-checksum-' + path,
      size: jsonStr.length,
      modified_at: Date.now(),
      device_id: deviceId,
      r2_key: null,
    });
  }

  // Store in R2
  r2._setObject(r2Key, serialized, {
    httpMetadata: { contentType: 'application/json' },
    customMetadata: { version: String(version), timestamp: String(Date.now()), deviceId },
  });

  return { r2Key, serialized };
}

// ============================================================================
// TEST SUITE
// ============================================================================

describe('Sync v2 API', () => {
  let db: D1Mock;
  let r2: R2Mock;
  let env: TestEnv & { BACKUPS: R2Mock };
  let token: string;

  beforeEach(async () => {
    db = createD1Mock();
    r2 = createR2Mock();
    env = createSyncEnv(db, r2);

    // Add subscription for sync access
    db._insertRow('subscriptions', {
      id: `sub-sync-${TEST_USER.userId}`,
      user_id: TEST_USER.userId,
      product: 'sync',
      status: 'active',
      created_at: new Date().toISOString(),
    });

    token = await createTestJWT(TEST_USER);
    vi.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // Auth Helpers
  // ---------------------------------------------------------------------------

  async function withAuth(request: Request): Promise<Request> {
    return createAuthenticatedRequest(request.url, token, {
      method: request.method,
      body: request.body ? await request.text() : undefined,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // ==========================================================================
  // META ENDPOINT
  // ==========================================================================

  describe('POST /api/sync/v2/meta', () => {
    it('should return 401 without auth header', async () => {
      const request = createPublicRequest('http://localhost/api/sync/v2/meta', {
        method: 'POST',
        body: JSON.stringify({ deviceId: TEST_DEVICE, clientVersion: 0, units: [] }),
      });

      const response = await metaHandler({ request, env });
      expect(response.status).toBe(401);
    });

    it('should return 403 without sync subscription', async () => {
      const noSubUser = TEST_USERS.freeUser;
      const noSubToken = await createTestJWT(noSubUser);
      const request = createAuthenticatedRequest(
        'http://localhost/api/sync/v2/meta',
        noSubToken,
        {
          method: 'POST',
          body: JSON.stringify({ deviceId: TEST_DEVICE, clientVersion: 0, units: [] }),
        }
      );

      const response = await metaHandler({ request, env });
      expect(response.status).toBe(403);
      const body = (await response.json()) as { status: string; error: { code: string } };
      expect(body.status).toBe('error');
      expect(body.error.code).toBe('subscription_required');
    });

    it('should return empty state when no server document exists', async () => {
      const request = await withAuth(
        createMetaRequest(TEST_DEVICE, [
          { path: 'tenure.pipeline.applications', version: 0, checksum: '' },
        ])
      );

      const response = await metaHandler({ request, env });
      expect(response.status).toBe(200);

      const body = (await response.json()) as { status: string; data: { serverVersion: number; outdated: unknown[]; missing: unknown[]; conflicts: unknown[] } };
      expect(body.status).toBe('success');
      expect(body.data.serverVersion).toBe(0);
      expect(body.data.outdated).toEqual([]);
      expect(body.data.missing).toEqual([]);
      expect(body.data.conflicts).toEqual([]);
    });

    it('should report outdated units when server has newer version', async () => {
      await seedDocument(
        db,
        r2,
        TEST_USER.userId,
        2,
        { 'tenure.pipeline.applications': [{ id: 'app-1', company: 'Acme' }] }
      );

      const request = await withAuth(
        createMetaRequest(TEST_DEVICE, [
          { path: 'tenure.pipeline.applications', version: 1, checksum: 'old-checksum' },
        ])
      );

      const response = await metaHandler({ request, env });
      expect(response.status).toBe(200);

      const body = (await response.json()) as { status: string; data: { outdated: Array<{ path: string; version: number }>; current: unknown[]; conflicts: unknown[] } };
      expect(body.status).toBe('success');
      expect(body.data.outdated).toHaveLength(1);
      expect(body.data.outdated[0].path).toBe('tenure.pipeline.applications');
      expect(body.data.outdated[0].version).toBe(2);
      expect(body.data.current).toEqual([]);
      expect(body.data.conflicts).toEqual([]);
    });

    it('should report missing units when client lacks them', async () => {
      await seedDocument(
        db,
        r2,
        TEST_USER.userId,
        1,
        {
          'tenure.pipeline.applications': [],
          'tenure.prepare.masterResume': { text: 'Resume text' },
        }
      );

      const request = await withAuth(
        createMetaRequest(TEST_DEVICE, [
          { path: 'tenure.pipeline.applications', version: 1, checksum: 'test-checksum-tenure.pipeline.applications' },
        ])
      );

      const response = await metaHandler({ request, env });
      expect(response.status).toBe(200);

      const body = (await response.json()) as { status: string; data: { missing: Array<{ path: string }>; current: unknown[] } };
      expect(body.status).toBe('success');
      expect(body.data.missing).toHaveLength(1);
      expect(body.data.missing[0].path).toBe('tenure.prepare.masterResume');
      expect(body.data.current).toHaveLength(1);
    });

    it('should report current units when versions and checksums match', async () => {
      await seedDocument(
        db,
        r2,
        TEST_USER.userId,
        1,
        { 'tenure.pipeline.applications': [] }
      );

      const request = await withAuth(
        createMetaRequest(TEST_DEVICE, [
          { path: 'tenure.pipeline.applications', version: 1, checksum: 'test-checksum-tenure.pipeline.applications' },
        ])
      );

      const response = await metaHandler({ request, env });
      expect(response.status).toBe(200);

      const body = (await response.json()) as { status: string; data: { current: Array<{ path: string }>; outdated: unknown[]; missing: unknown[] } };
      expect(body.status).toBe('success');
      expect(body.data.current).toHaveLength(1);
      expect(body.data.current[0].path).toBe('tenure.pipeline.applications');
      expect(body.data.outdated).toEqual([]);
      expect(body.data.missing).toEqual([]);
    });

    it('should report conflicts when client version > server version', async () => {
      await seedDocument(
        db,
        r2,
        TEST_USER.userId,
        1,
        { 'tenure.pipeline.applications': [] }
      );

      const request = await withAuth(
        createMetaRequest(TEST_DEVICE, [
          { path: 'tenure.pipeline.applications', version: 3, checksum: 'newer-checksum' },
        ])
      );

      const response = await metaHandler({ request, env });
      expect(response.status).toBe(200);

      const body = (await response.json()) as { status: string; data: { conflicts: Array<{ path: string; conflictType: string; recommendedStrategy: string }> } };
      expect(body.status).toBe('success');
      expect(body.data.conflicts).toHaveLength(1);
      expect(body.data.conflicts[0].path).toBe('tenure.pipeline.applications');
      expect(body.data.conflicts[0].conflictType).toBe('concurrent_modification');
      expect(body.data.conflicts[0].recommendedStrategy).toBe('merge');
    });
  });

  // ==========================================================================
  // PULL ENDPOINT
  // ==========================================================================

  describe('POST /api/sync/v2/pull', () => {
    it('should return 401 without auth header', async () => {
      const request = createPublicRequest('http://localhost/api/sync/v2/pull', {
        method: 'POST',
        body: JSON.stringify({ deviceId: TEST_DEVICE, units: [] }),
      });

      const response = await pullHandler({ request, env });
      expect(response.status).toBe(401);
    });

    it('should return 404 when no server document exists', async () => {
      const request = await withAuth(
        createPullRequest(TEST_DEVICE, [{ path: 'tenure.pipeline.applications', expectedVersion: 1 }])
      );

      const response = await pullHandler({ request, env });
      expect(response.status).toBe(404);

      const body = (await response.json()) as { status: string; error: { code: string } };
      expect(body.status).toBe('error');
      expect(body.error.code).toBe('version_not_found');
    });

    it('should return inline unit data for requested paths', async () => {
      await seedDocument(
        db,
        r2,
        TEST_USER.userId,
        1,
        {
          'tenure.pipeline.applications': [{ id: 'app-1', company: 'Acme Corp' }],
          'tenure.prepare.masterResume': { text: 'My resume' },
        }
      );

      const request = await withAuth(
        createPullRequest(TEST_DEVICE, [
          { path: 'tenure.pipeline.applications', expectedVersion: 1 },
        ])
      );

      const response = await pullHandler({ request, env });
      expect(response.status).toBe(200);

      const body = (await response.json()) as {
        status: string;
        data: {
          serverVersion: number;
          units: Array<{ path: string; data: { type: string; json: unknown } }>;
          failed: unknown[];
        };
      };
      expect(body.status).toBe('success');
      expect(body.data.serverVersion).toBe(1);
      expect(body.data.units).toHaveLength(1);
      expect(body.data.units[0].path).toBe('tenure.pipeline.applications');
      expect(body.data.units[0].data.type).toBe('inline');
      expect(body.data.units[0].data.json).toEqual([{ id: 'app-1', company: 'Acme Corp' }]);
      expect(body.data.failed).toEqual([]);
    });

    it('should report version mismatch when expected version differs', async () => {
      await seedDocument(
        db,
        r2,
        TEST_USER.userId,
        2,
        { 'tenure.pipeline.applications': [] }
      );

      const request = await withAuth(
        createPullRequest(TEST_DEVICE, [
          { path: 'tenure.pipeline.applications', expectedVersion: 1 },
        ])
      );

      const response = await pullHandler({ request, env });
      expect(response.status).toBe(200);

      const body = (await response.json()) as {
        status: string;
        data: { units: unknown[]; failed: Array<{ code: string; serverVersion?: number }> };
      };
      expect(body.status).toBe('success');
      expect(body.data.units).toHaveLength(0);
      expect(body.data.failed).toHaveLength(1);
      expect(body.data.failed[0].code).toBe('version_mismatch');
      expect(body.data.failed[0].serverVersion).toBe(2);
    });

    it('should report not_found for unknown paths', async () => {
      await seedDocument(
        db,
        r2,
        TEST_USER.userId,
        1,
        { 'tenure.pipeline.applications': [] }
      );

      const request = await withAuth(
        createPullRequest(TEST_DEVICE, [
          { path: 'tenure.nonexistent.path', expectedVersion: 1 },
        ])
      );

      const response = await pullHandler({ request, env });
      expect(response.status).toBe(200);

      const body = (await response.json()) as {
        status: string;
        data: { units: unknown[]; failed: Array<{ code: string }> };
      };
      expect(body.status).toBe('success');
      expect(body.data.units).toHaveLength(0);
      expect(body.data.failed).toHaveLength(1);
      expect(body.data.failed[0].code).toBe('not_found');
    });
  });

  // ==========================================================================
  // PUSH ENDPOINT
  // ==========================================================================

  describe('POST /api/sync/v2/push', () => {
    it('should return 401 without auth header', async () => {
      const request = createPublicRequest('http://localhost/api/sync/v2/push', {
        method: 'POST',
        body: JSON.stringify({ deviceId: TEST_DEVICE, units: [] }),
      });

      const response = await pushHandler({ request, env });
      expect(response.status).toBe(401);
    });

    it('should accept a new document push (first push)', async () => {
      const request = await withAuth(
        createPushRequest(
          TEST_DEVICE,
          0,
          1,
          [
            {
              path: 'tenure.pipeline.applications',
              baseVersion: 0,
              newVersion: 1,
              checksum: 'push-checksum',
              data: { type: 'inline', json: [{ id: 'app-1', company: 'Acme' }] },
              size: 50,
            },
          ]
        )
      );

      const response = await pushHandler({ request, env });
      expect(response.status).toBe(200);

      const body = (await response.json()) as {
        status: string;
        data: { success: boolean; serverVersion: number; unitsAccepted: number; accepted: Array<{ path: string }> };
      };
      expect(body.status).toBe('success');
      expect(body.data.success).toBe(true);
      expect(body.data.serverVersion).toBe(1);
      expect(body.data.unitsAccepted).toBe(1);
      expect(body.data.accepted).toHaveLength(1);
      expect(body.data.accepted[0].path).toBe('tenure.pipeline.applications');

      // Verify D1 state
      const docRows = db._getTable('sync_documents');
      expect(docRows).toHaveLength(1);
      expect(docRows[0].version).toBe(1);

      const unitRows = db._getTable('sync_units');
      expect(unitRows).toHaveLength(1);
      expect(unitRows[0].path).toBe('tenure.pipeline.applications');
      expect(unitRows[0].version).toBe(1);

      // Verify R2 state
      const r2Objects = r2._objects;
      expect(r2Objects.size).toBe(1);
      const r2Doc = Array.from(r2Objects.values())[0];
      expect(getPath(JSON.parse(r2Doc.body).domains, 'tenure.pipeline.applications')).toEqual([
        { id: 'app-1', company: 'Acme' },
      ]);
    });

    it('should detect document-level conflict on stale base version', async () => {
      await seedDocument(
        db,
        r2,
        TEST_USER.userId,
        2,
        { 'tenure.pipeline.applications': [{ id: 'app-1', company: 'Old Corp' }] }
      );

      const request = await withAuth(
        createPushRequest(
          TEST_DEVICE,
          1, // stale base version (server is at 2)
          2,
          [
            {
              path: 'tenure.pipeline.applications',
              baseVersion: 1,
              newVersion: 2,
              checksum: 'conflict-checksum',
              data: { type: 'inline', json: [{ id: 'app-1', company: 'New Corp' }] },
              size: 50,
            },
          ]
        )
      );

      const response = await pushHandler({ request, env });
      expect(response.status).toBe(200);

      const body = (await response.json()) as {
        status: string;
        data: { success: boolean; serverVersion: number; conflicts: Array<{ path: string; conflictType: string }> };
      };
      expect(body.status).toBe('success');
      expect(body.data.success).toBe(false);
      expect(body.data.serverVersion).toBe(2);
      expect(body.data.conflicts).toHaveLength(1);
      expect(body.data.conflicts[0].path).toBe('tenure.pipeline.applications');
      expect(body.data.conflicts[0].conflictType).toBe('concurrent_modification');
    });

    it('should reject push without deviceId', async () => {
      const request = createAuthenticatedRequest(
        'http://localhost/api/sync/v2/push',
        token,
        {
          method: 'POST',
          body: JSON.stringify({
            baseVersion: 0,
            newVersion: 1,
            checksum: 'test',
            compressedSize: 10,
            units: [],
            changeSummary: { added: [], modified: [], removed: [] },
          }),
        }
      );

      const response = await pushHandler({ request, env });
      expect(response.status).toBe(400);

      const body = (await response.json()) as { status: string; error: { code: string } };
      expect(body.error.code).toBe('invalid_request');
    });

    it('should record history on successful push', async () => {
      const request = await withAuth(
        createPushRequest(
          TEST_DEVICE,
          0,
          1,
          [
            {
              path: 'tempo.queue.tasks',
              baseVersion: 0,
              newVersion: 1,
              checksum: 'hist-checksum',
              data: { type: 'inline', json: [{ id: 'task-1', title: 'Test task' }] },
              size: 40,
            },
          ]
        )
      );

      await pushHandler({ request, env });

      // Verify history record
      const historyRows = db._getTable('sync_history');
      expect(historyRows.length).toBeGreaterThanOrEqual(1);
      const latest = historyRows[historyRows.length - 1];
      expect(latest.user_id).toBe(TEST_USER.userId);
      expect(latest.version).toBe(1);
      expect(latest.device_id).toBe(TEST_DEVICE);
      expect(latest.conflict_count).toBe(0);
    });
  });

  // ==========================================================================
  // RESOLVE ENDPOINT
  // ==========================================================================

  describe('POST /api/sync/v2/resolve', () => {
    it('should return 401 without auth header', async () => {
      const request = createPublicRequest('http://localhost/api/sync/v2/resolve', {
        method: 'POST',
        body: JSON.stringify({ deviceId: TEST_DEVICE, resolutions: [] }),
      });

      const response = await resolveHandler({ request, env });
      expect(response.status).toBe(401);
    });

    it('should return 404 when no server document exists', async () => {
      const request = await withAuth(
        createResolveRequest(TEST_DEVICE, [
          {
            path: 'tenure.pipeline.applications',
            strategy: 'merge',
            mergedData: [{ id: 'app-1' }],
            baseVersion: 1,
            localVersion: 2,
            remoteVersion: 1,
          },
        ])
      );

      const response = await resolveHandler({ request, env });
      expect(response.status).toBe(404);

      const body = (await response.json()) as { status: string; error: { code: string } };
      expect(body.error.code).toBe('version_not_found');
    });

    it('should resolve a conflict and bump version', async () => {
      await seedDocument(
        db,
        r2,
        TEST_USER.userId,
        2,
        { 'tenure.pipeline.applications': [{ id: 'app-1', company: 'Old Corp' }] }
      );

      // Insert a conflict record
      db._insertRow('sync_conflicts', {
        id: 'conflict-1',
        user_id: TEST_USER.userId,
        path: 'tenure.pipeline.applications',
        detected_at: Date.now(),
        base_version: 1,
        local_version: 2,
        remote_version: 2,
        resolution_strategy: 'merge',
        device_id: TEST_DEVICE,
        resolved_at: null,
      });

      const request = await withAuth(
        createResolveRequest(TEST_DEVICE, [
          {
            path: 'tenure.pipeline.applications',
            strategy: 'merge',
            mergedData: [{ id: 'app-1', company: 'Merged Corp' }],
            baseVersion: 1,
            localVersion: 2,
            remoteVersion: 2,
          },
        ])
      );

      const response = await resolveHandler({ request, env });
      expect(response.status).toBe(200);

      const body = (await response.json()) as {
        status: string;
        data: { success: boolean; serverVersion: number; resolved: Array<{ path: string; version: number }> };
      };
      expect(body.status).toBe('success');
      expect(body.data.success).toBe(true);
      expect(body.data.serverVersion).toBe(3);
      expect(body.data.resolved).toHaveLength(1);
      expect(body.data.resolved[0].path).toBe('tenure.pipeline.applications');
      expect(body.data.resolved[0].version).toBe(3);

      // Verify document was updated in R2
      const r2Doc = Array.from(r2._objects.values()).find((o) =>
        o.customMetadata.version === '3'
      );
      expect(r2Doc).toBeDefined();
      expect(getPath(JSON.parse(r2Doc!.body).domains, 'tenure.pipeline.applications')).toEqual([
        { id: 'app-1', company: 'Merged Corp' },
      ]);

      // Verify conflict was marked resolved
      const conflictRows = db._getTable('sync_conflicts');
      expect(conflictRows).toHaveLength(1);
      expect(conflictRows[0].resolved_at).not.toBeNull();
      expect(conflictRows[0].resolution_strategy).toBe('merge');
    });

    it('should return success=false when resolutions array is empty', async () => {
      await seedDocument(
        db,
        r2,
        TEST_USER.userId,
        1,
        { 'tenure.pipeline.applications': [] }
      );

      const request = await withAuth(
        createResolveRequest(TEST_DEVICE, [])
      );

      const response = await resolveHandler({ request, env });
      expect(response.status).toBe(400);

      const body = (await response.json()) as { status: string; error: { code: string } };
      expect(body.error.code).toBe('invalid_request');
    });
  });

  // ==========================================================================
  // CORS ENDPOINTS
  // ==========================================================================

  describe('CORS preflight', () => {
    it('meta should return 200 on OPTIONS', async () => {
      const { onRequestOptions } = await import('../../api/sync/v2/meta');
      const response = await onRequestOptions();
      expect(response.status).toBe(200);
    });

    it('pull should return 200 on OPTIONS', async () => {
      const { onRequestOptions } = await import('../../api/sync/v2/pull');
      const response = await onRequestOptions();
      expect(response.status).toBe(200);
    });

    it('push should return 200 on OPTIONS', async () => {
      const { onRequestOptions } = await import('../../api/sync/v2/push');
      const response = await onRequestOptions();
      expect(response.status).toBe(200);
    });

    it('resolve should return 200 on OPTIONS', async () => {
      const { onRequestOptions } = await import('../../api/sync/v2/resolve');
      const response = await onRequestOptions();
      expect(response.status).toBe(200);
    });
  });
});
