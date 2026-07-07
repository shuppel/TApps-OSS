/**
 * Sync v2 Helpers — Shared utilities for unified sync API endpoints
 *
 * Matches the Rust protocol types in `wasm/crates/taco-sync/src/protocol/`.
 * All v2 endpoints operate on sync units, not whole documents.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createLogger } from './logger';
import { CORS_HEADERS } from './sync-helpers';

export const syncV2Log = createLogger('SyncV2');

// ============================================================================
// CONSTANTS
// ============================================================================

export const MAX_SYNC_SIZE = 10 * 1024 * 1024; // 10MB
export const MAX_UNIT_SIZE = 64 * 1024; // 64KB — threshold for inline vs blob
export const MAX_VERSIONS = 5;
export const BLOB_URL_TTL_SECONDS = 300; // 5 minutes

// ============================================================================
// PROTOCOL TYPES (TypeScript mirrors of Rust types)
// ============================================================================

export type Version = number;
export type UnitPath = string;
export type DeviceId = string;
export type Checksum = string;

export interface ClientUnitMeta {
  path: UnitPath;
  version: Version;
  checksum: Checksum;
}

export interface ServerUnitMeta {
  path: UnitPath;
  version: Version;
  checksum: Checksum;
  modifiedAt: number; // Unix millis
  deviceId: DeviceId;
  r2Key: string | null;
  size: number;
  deletedAt: number | null; // Unix millis if tombstoned, null if live
}

export type ConflictType =
  | 'concurrent_modification'
  | 'delete_update'
  | 'key_collision'
  | 'array_index'
  | 'no_base';

export interface UnitConflict {
  path: UnitPath;
  conflictType: ConflictType;
  clientVersion: Version;
  serverVersion: Version;
  baseVersion: Version | null;
  recommendedStrategy: MergeStrategy;
  autoResolvable: boolean;
}

export type MergeStrategy =
  | 'local_wins'
  | 'remote_wins'
  | 'merge'
  | 'timestamp'
  | 'manual';

// ---------------------------------------------------------------------------
// Meta
// ---------------------------------------------------------------------------

export interface MetaRequest {
  deviceId: DeviceId;
  clientVersion: Version;
  units: ClientUnitMeta[];
  pathsFilter?: UnitPath[];
}

export interface MetaResponse {
  serverVersion: Version;
  serverDeviceId: DeviceId;
  serverModifiedAt: number; // Unix millis
  outdated: ServerUnitMeta[];
  missing: ServerUnitMeta[];
  current: ClientUnitMeta[];
  conflicts: UnitConflict[];
  schemaVersion: number;
}

// ---------------------------------------------------------------------------
// Pull
// ---------------------------------------------------------------------------

export interface PullRequest {
  deviceId: DeviceId;
  clientVersion: Version;
  units: PullUnitRef[];
}

export interface PullUnitRef {
  path: UnitPath;
  expectedVersion: Version;
  clientVersion?: Version;
}

export interface PullResponse {
  serverVersion: Version;
  units: PulledUnit[];
  failed: PullFailure[];
  complete: boolean;
}

export type UnitData =
  | { type: 'inline'; json: unknown }
  | { type: 'blobRef'; r2Key: string; downloadUrl: string; size: number; checksum: Checksum }
  | { type: 'delta'; baseVersion: Version; targetVersion: Version; ops: unknown[]; summary: DeltaSummary }
  | { type: 'tombstone' };

export interface DeltaSummary {
  additions: number;
  modifications: number;
  removals: number;
}

export interface PulledUnit {
  path: UnitPath;
  version: Version;
  checksum: Checksum;
  data: UnitData;
  modifiedAt: number;
}

export type PullFailureCode =
  | 'not_found'
  | 'version_mismatch'
  | 'blob_required'
  | 'storage_error'
  | 'delta_not_available';

export interface PullFailure {
  path: UnitPath;
  code: PullFailureCode;
  message: string;
  serverVersion?: Version;
}

// ---------------------------------------------------------------------------
// Push
// ---------------------------------------------------------------------------

export interface PushRequest {
  deviceId: DeviceId;
  baseVersion: Version;
  newVersion: Version;
  checksum: Checksum;
  compressedSize: number;
  units: PushedUnit[];
  changeSummary: ChangeSummary;
}

export interface PushedUnit {
  path: UnitPath;
  baseVersion: Version;
  newVersion: Version;
  checksum: Checksum;
  data: PushUnitData;
  size: number;
}

export type PushUnitData =
  | { type: 'inline'; json: unknown }
  | { type: 'delta'; ops: unknown[]; summary: DeltaSummary };

export interface ChangeSummary {
  added: UnitPath[];
  modified: UnitPath[];
  removed: UnitPath[];
}

export interface PushResponse {
  success: boolean;
  serverVersion: Version;
  checksum: Checksum;
  unitsAccepted: number;
  accepted: AcceptedUnit[];
  conflicts: PushConflict[];
  failed: PushFailure[];
  r2Key: string;
  compressedSize: number;
}

export interface AcceptedUnit {
  path: UnitPath;
  version: Version;
  checksum: Checksum;
  mergeStrategy?: MergeStrategy;
}

export type PushConflictType =
  | 'concurrent_modification'
  | 'update_delete'
  | 'delete_update'
  | 'key_collision';

export interface PushConflict {
  path: UnitPath;
  conflictType: PushConflictType;
  baseVersion: Version;
  clientVersion: Version;
  serverVersion: Version;
  recommendedStrategy: MergeStrategy;
  autoResolved: boolean;
  mergedData?: unknown;
}

export type PushFailureCode =
  | 'unit_not_found'
  | 'base_version_mismatch'
  | 'delta_apply_failed'
  | 'invalid_data'
  | 'too_large'
  | 'storage_error';

export interface PushFailure {
  path: UnitPath;
  code: PushFailureCode;
  message: string;
}

// ---------------------------------------------------------------------------
// Error
// ---------------------------------------------------------------------------

export type SyncErrorCode =
  | 'unauthorized'
  | 'subscription_required'
  | 'invalid_request'
  | 'version_not_found'
  | 'unit_not_found'
  | 'conflict'
  | 'payload_too_large'
  | 'server_error'
  | 'rate_limited'
  | 'service_unavailable';

export interface SyncError {
  code: SyncErrorCode;
  message: string;
  requestId: string;
  userMessage?: string;
  details?: unknown;
}

export type SyncResult<T> =
  | { status: 'success'; data: T }
  | { status: 'error'; error: SyncError };

// ============================================================================
// D1 QUERY HELPERS
// ============================================================================

interface D1Env {
  BILLING_DB: D1Database;
}

/**
 * Get the current document metadata for a user.
 */
export async function getDocumentMeta(
  db: D1Database,
  userId: string
): Promise<{ version: number; checksum: string; compressedSize: number; r2Key: string; modifiedAt: number; deviceId: string; schemaVersion: number } | null> {
  const row = await db
    .prepare(
      `SELECT version, checksum, compressed_size, r2_key, modified_at, device_id, schema_version
       FROM sync_documents WHERE user_id = ? AND is_deleted = 0`
    )
    .bind(userId)
    .first<{ version: number; checksum: string; compressed_size: number; r2_key: string; modified_at: number; device_id: string; schema_version: number }>();

  if (!row) return null;

  return {
    version: row.version,
    checksum: row.checksum,
    compressedSize: row.compressed_size,
    r2Key: row.r2_key,
    modifiedAt: row.modified_at,
    deviceId: row.device_id,
    schemaVersion: row.schema_version,
  };
}

/**
 * Get all unit metadata for a user.
 */
export async function getAllUnitMeta(
  db: D1Database,
  userId: string,
  includeTombstones = false
): Promise<ServerUnitMeta[]> {
  const tombstoneFilter = includeTombstones ? '' : 'AND deleted_at IS NULL';
  const result = await db
    .prepare(
      `SELECT path, version, checksum, size, modified_at, device_id, r2_key, deleted_at
       FROM sync_units WHERE user_id = ? ${tombstoneFilter}`
    )
    .bind(userId)
    .all<{
      path: string;
      version: number;
      checksum: string;
      size: number;
      modified_at: number;
      device_id: string;
      r2_key: string | null;
      deleted_at: number | null;
    }>();

  return (result.results || []).map((row) => ({
    path: row.path,
    version: row.version,
    checksum: row.checksum,
    size: row.size,
    modifiedAt: row.modified_at,
    deviceId: row.device_id,
    r2Key: row.r2_key,
    deletedAt: row.deleted_at ?? null,
  }));
}

/**
 * Get unit metadata for specific paths.
 */
export async function getUnitMetaForPaths(
  db: D1Database,
  userId: string,
  paths: string[],
  includeTombstones = false
): Promise<ServerUnitMeta[]> {
  if (paths.length === 0) return [];

  const tombstoneFilter = includeTombstones ? '' : 'AND deleted_at IS NULL';
  const placeholders = paths.map(() => '?').join(',');
  const stmt = db
    .prepare(
      `SELECT path, version, checksum, size, modified_at, device_id, r2_key, deleted_at
       FROM sync_units WHERE user_id = ? AND path IN (${placeholders}) ${tombstoneFilter}`
    )
    .bind(userId, ...paths);

  const result = await stmt.all<{
    path: string;
    version: number;
    checksum: string;
    size: number;
    modified_at: number;
    device_id: string;
    r2_key: string | null;
    deleted_at: number | null;
  }>();

  return (result.results || []).map((row) => ({
    path: row.path,
    version: row.version,
    checksum: row.checksum,
    size: row.size,
    modifiedAt: row.modified_at,
    deviceId: row.device_id,
    r2Key: row.r2_key,
    deletedAt: row.deleted_at ?? null,
  }));
}

/**
 * Get a single unit metadata.
 */
export async function getSingleUnitMeta(
  db: D1Database,
  userId: string,
  path: string,
  includeTombstones = false
): Promise<ServerUnitMeta | null> {
  const tombstoneFilter = includeTombstones ? '' : 'AND deleted_at IS NULL';
  const row = await db
    .prepare(
      `SELECT path, version, checksum, size, modified_at, device_id, r2_key, deleted_at
       FROM sync_units WHERE user_id = ? AND path = ? ${tombstoneFilter}`
    )
    .bind(userId, path)
    .first<{
      path: string;
      version: number;
      checksum: string;
      size: number;
      modified_at: number;
      device_id: string;
      r2_key: string | null;
      deleted_at: number | null;
    }>();

  if (!row) return null;

  return {
    path: row.path,
    version: row.version,
    checksum: row.checksum,
    size: row.size,
    modifiedAt: row.modified_at,
    deviceId: row.device_id,
    r2Key: row.r2_key,
    deletedAt: row.deleted_at ?? null,
  };
}

/**
 * Insert or replace a unit row.
 */
export async function upsertUnit(
  db: D1Database,
  userId: string,
  unit: ServerUnitMeta
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO sync_units (user_id, path, version, checksum, size, modified_at, device_id, r2_key, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, path) DO UPDATE SET
         version = excluded.version,
         checksum = excluded.checksum,
         size = excluded.size,
         modified_at = excluded.modified_at,
         device_id = excluded.device_id,
         r2_key = excluded.r2_key,
         deleted_at = excluded.deleted_at`
    )
    .bind(
      userId,
      unit.path,
      unit.version,
      unit.checksum,
      unit.size,
      unit.modifiedAt,
      unit.deviceId,
      unit.r2Key,
      unit.deletedAt
    )
    .run();
}

/**
 * Soft-delete (tombstone) a unit by setting deleted_at.
 * The row remains in D1 so stale clients can converge on the deletion.
 */
export async function tombstoneUnit(
  db: D1Database,
  userId: string,
  path: string,
  deviceId: string,
  timestamp = Date.now()
): Promise<void> {
  await db
    .prepare(
      `UPDATE sync_units
       SET deleted_at = ?, device_id = ?, modified_at = ?, version = version + 1
       WHERE user_id = ? AND path = ? AND deleted_at IS NULL`
    )
    .bind(timestamp, deviceId, timestamp, userId, path)
    .run();
}

/**
 * Hard-delete a unit row. Only use for GDPR cleanup or tombstone compaction.
 * Normal deletions should use tombstoneUnit() to prevent cross-device resurrection.
 */
export async function deleteUnit(
  db: D1Database,
  userId: string,
  path: string
): Promise<void> {
  await db
    .prepare(`DELETE FROM sync_units WHERE user_id = ? AND path = ?`)
    .bind(userId, path)
    .run();
}

/**
 * Update document metadata after a push.
 */
export async function upsertDocumentMeta(
  db: D1Database,
  userId: string,
  meta: {
    version: number;
    checksum: string;
    compressedSize: number;
    deviceId: string;
    modifiedAt: number;
    r2Key: string;
    schemaVersion?: number;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO sync_documents (user_id, version, checksum, compressed_size, device_id, modified_at, r2_key, schema_version)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         version = excluded.version,
         checksum = excluded.checksum,
         compressed_size = excluded.compressed_size,
         device_id = excluded.device_id,
         modified_at = excluded.modified_at,
         r2_key = excluded.r2_key,
         schema_version = excluded.schema_version,
         is_deleted = 0,
         deleted_at = NULL`
    )
    .bind(
      userId,
      meta.version,
      meta.checksum,
      meta.compressedSize,
      meta.deviceId,
      meta.modifiedAt,
      meta.r2Key,
      meta.schemaVersion ?? 1
    )
    .run();
}

/**
 * Insert a history record.
 */
export async function insertHistory(
  db: D1Database,
  record: {
    id: string;
    userId: string;
    version: number;
    deviceId: string;
    pushedAt: number;
    r2Key: string;
    sizeBefore: number;
    sizeAfter: number;
    changeSummary?: ChangeSummary;
    conflictCount?: number;
    mergeStrategy?: MergeStrategy;
    errorMessage?: string;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO sync_history
       (id, user_id, version, device_id, pushed_at, r2_key, size_before, size_after, change_summary, conflict_count, merge_strategy, error_message)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      record.id,
      record.userId,
      record.version,
      record.deviceId,
      record.pushedAt,
      record.r2Key,
      record.sizeBefore,
      record.sizeAfter,
      record.changeSummary ? JSON.stringify(record.changeSummary) : null,
      record.conflictCount ?? 0,
      record.mergeStrategy ?? null,
      record.errorMessage ?? null
    )
    .run();
}

// ============================================================================
// HISTORY CONSOLIDATION
// ============================================================================

/** Minimum time between history entries for the same device (5 minutes) */
export const MIN_HISTORY_INTERVAL_MS = 5 * 60 * 1000;

/**
 * Get the most recent history entry for a user.
 * Used for snapshot consolidation — if a push happens within
 * MIN_HISTORY_INTERVAL_MS of the last entry from the same device,
 * we update the existing entry instead of creating a new one.
 */
export async function getLastHistoryEntry(
  db: D1Database,
  userId: string
): Promise<HistoryEntry | null> {
  const result = await db
    .prepare(
      `SELECT id, version, device_id, pushed_at, r2_key,
              size_before, size_after, change_summary,
              conflict_count, merge_strategy, error_message
       FROM sync_history
       WHERE user_id = ?
       ORDER BY pushed_at DESC
       LIMIT 1`
    )
    .bind(userId)
    .first();

  if (!result) return null;

  return {
    id: result.id as string,
    version: result.version as number,
    deviceId: result.device_id as string,
    pushedAt: result.pushed_at as number,
    r2Key: result.r2_key as string,
    sizeBefore: result.size_before as number,
    sizeAfter: result.size_after as number,
    changeSummary: result.change_summary
      ? (JSON.parse(result.change_summary as string) as ChangeSummary)
      : undefined,
    conflictCount: (result.conflict_count as number) ?? 0,
    mergeStrategy: (result.merge_strategy as string) ?? undefined,
    errorMessage: (result.error_message as string) ?? undefined,
  };
}

/**
 * Update an existing history entry in-place (consolidation).
 * Overwrites size, change_summary, and pushed_at while keeping the same version.
 */
export async function updateHistoryEntry(
  db: D1Database,
  entryId: string,
  updates: {
    pushedAt: number;
    sizeAfter: number;
    changeSummary?: ChangeSummary;
    conflictCount?: number;
    mergeStrategy?: string;
    errorMessage?: string;
  }
): Promise<void> {
  await db
    .prepare(
      `UPDATE sync_history
       SET pushed_at = ?,
           size_after = ?,
           change_summary = ?,
           conflict_count = ?,
           merge_strategy = ?,
           error_message = ?
       WHERE id = ?`
    )
    .bind(
      updates.pushedAt,
      updates.sizeAfter,
      updates.changeSummary ? JSON.stringify(updates.changeSummary) : null,
      updates.conflictCount ?? 0,
      updates.mergeStrategy ?? null,
      updates.errorMessage ?? null,
      entryId
    )
    .run();
}

/**
 * Insert a conflict record.
 */
export async function insertConflict(
  db: D1Database,
  record: {
    id: string;
    userId: string;
    path: string;
    detectedAt: number;
    baseVersion: number;
    localVersion: number;
    remoteVersion: number;
    resolutionStrategy: MergeStrategy;
    deviceId: string;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO sync_conflicts
       (id, user_id, path, detected_at, base_version, local_version, remote_version, resolution_strategy, device_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      record.id,
      record.userId,
      record.path,
      record.detectedAt,
      record.baseVersion,
      record.localVersion,
      record.remoteVersion,
      record.resolutionStrategy,
      record.deviceId
    )
    .run();
}

// ============================================================================
// HISTORY QUERIES
// ============================================================================

export interface HistoryEntry {
  id: string;
  version: number;
  deviceId: string;
  pushedAt: number;
  r2Key: string;
  sizeBefore: number;
  sizeAfter: number;
  changeSummary?: ChangeSummary;
  conflictCount: number;
  mergeStrategy?: string;
  errorMessage?: string;
}

/**
 * Get sync history entries for a user, newest first.
 */
export async function getSyncHistory(
  db: D1Database,
  userId: string,
  limit = 20
): Promise<HistoryEntry[]> {
  const result = await db
    .prepare(
      `SELECT id, version, device_id, pushed_at, r2_key,
              size_before, size_after, change_summary,
              conflict_count, merge_strategy, error_message
       FROM sync_history
       WHERE user_id = ?
       ORDER BY pushed_at DESC
       LIMIT ?`
    )
    .bind(userId, limit)
    .all();

  if (!result.results || result.results.length === 0) {
    return [];
  }

  return result.results.map((row) => ({
    id: row.id as string,
    version: row.version as number,
    deviceId: row.device_id as string,
    pushedAt: row.pushed_at as number,
    r2Key: row.r2_key as string,
    sizeBefore: row.size_before as number,
    sizeAfter: row.size_after as number,
    changeSummary: row.change_summary
      ? (JSON.parse(row.change_summary as string) as ChangeSummary)
      : undefined,
    conflictCount: (row.conflict_count as number) ?? 0,
    mergeStrategy: (row.merge_strategy as string) ?? undefined,
    errorMessage: (row.error_message as string) ?? undefined,
  }));
}

/**
 * Get a specific history entry by user + version.
 */
export async function getHistoryEntryByVersion(
  db: D1Database,
  userId: string,
  version: number
): Promise<HistoryEntry | null> {
  const result = await db
    .prepare(
      `SELECT id, version, device_id, pushed_at, r2_key,
              size_before, size_after, change_summary,
              conflict_count, merge_strategy, error_message
       FROM sync_history
       WHERE user_id = ? AND version = ?
       LIMIT 1`
    )
    .bind(userId, version)
    .first();

  if (!result) return null;

  return {
    id: result.id as string,
    version: result.version as number,
    deviceId: result.device_id as string,
    pushedAt: result.pushed_at as number,
    r2Key: result.r2_key as string,
    sizeBefore: result.size_before as number,
    sizeAfter: result.size_after as number,
    changeSummary: result.change_summary
      ? (JSON.parse(result.change_summary as string) as ChangeSummary)
      : undefined,
    conflictCount: (result.conflict_count as number) ?? 0,
    mergeStrategy: (result.merge_strategy as string) ?? undefined,
    errorMessage: (result.error_message as string) ?? undefined,
  };
}

// ============================================================================
// R2 HELPERS
// ============================================================================

export function getDocumentR2Key(userId: string, version: number): string {
  return `sync/${userId}/v${version}.json`;
}

export function getHistoryR2Key(userId: string, version: number, timestamp: number): string {
  return `sync/${userId}/history/v${version}_${timestamp}.json`;
}

/**
 * Generate a presigned URL for downloading an R2 blob.
 * In Cloudflare Workers R2, we can serve via public bucket or signed URL.
 * For now, return a direct R2 public URL (bucket must be public or use Workers proxy).
 */
export async function getBlobDownloadUrl(
  _bucket: R2Bucket,
  _key: string,
  _ttlSeconds = BLOB_URL_TTL_SECONDS
): Promise<string> {
  // Cloudflare R2 in Workers doesn't have presigned URLs via API.
  // In production, you would use a custom signed URL or serve via Worker.
  // For v1.3.0, we proxy the download through the pull endpoint.
  return '';
}

// ============================================================================
// RESPONSE HELPERS
// ============================================================================

function generateRequestId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${ts}-${rand}`;
}

export function syncError(
  code: SyncErrorCode,
  message: string,
  status: number,
  extra?: Record<string, unknown>
): Response {
  const body: SyncResult<never> = {
    status: 'error',
    error: {
      code,
      message,
      requestId: generateRequestId(),
      userMessage: extra?.userMessage as string | undefined,
      details: extra?.details,
    },
  };

  return new Response(JSON.stringify(body), {
    status,
    headers: CORS_HEADERS,
  });
}

export function syncSuccess<T>(data: T, cacheSeconds?: number): Response {
  const body: SyncResult<T> = { status: 'success', data };
  const headers: Record<string, string> = { ...CORS_HEADERS };

  if (cacheSeconds !== undefined && cacheSeconds > 0) {
    headers['Cache-Control'] = `public, max-age=${cacheSeconds}`;
  }

  return new Response(JSON.stringify(body), { status: 200, headers });
}

export function syncCors(): Response {
  return new Response(null, { headers: CORS_HEADERS });
}

// ============================================================================
// SUBSCRIPTION
// ============================================================================

/**
 * Check if user has sync subscription.
 * Sync is a single product covering all apps.
 */
export function hasSyncSubscription(subscriptions: string[]): boolean {
  return subscriptions.includes('taco_club') || subscriptions.includes('sync');
}

// ============================================================================
// UTILITIES
// ============================================================================

/**
 * Generate a SHA-256 checksum (first 16 bytes as hex).
 */
export async function generateChecksum(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray
    .slice(0, 16)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Deep equality for unit data comparison (JSON-level).
 */
export function jsonEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
