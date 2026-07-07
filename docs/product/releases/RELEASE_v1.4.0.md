# TACo v1.4.0 Buildbook — Schema Evolution + Delta Sync + Cleanup + Table Engine

> **Status**: Buildbook (specification — not yet implemented)
> **Target release**: 2026-06-04 (estimated)
> **Scope**: Schema migration system, delta sync protocol, structured error codes, dead code removal, naming cleanup, Web Worker groundwork, WASM headless table engine, granular domain stores, WASM field-level encryption, storage notification cleanup
> **Prior release**: v1.2.4 (tombstones, engine split, unified sync API, dead code removal)
> **Motivation**: Judge report action items — `docs/judge-reports/v1.3.0-local-first.md` P2 + `docs/judge-reports/v1.3.0-code-quality.md` P1/P3. Major release combining two evolution milestones to preserve tertiary version space for hotfixes.

---

## Executive Summary

v1.2.4 stabilized the sync system with tombstones, engine file split, unified sync API, and clean file boundaries. v1.4.0 is a **major evolution release** — it adds the infrastructure for schema changes, delta sync, structured error diagnostics, dead code removal, naming cleanup, and lays groundwork for v1.5.0 (Web Worker isolation, real-time sync). These are prerequisites for long-term maintainability and performance.

1. **Schema migration** — When `TacoDocument` schema changes, existing IDB data auto-migrates instead of failing to load
2. **Delta sync** — `DiffEngine` (already in WASM) wires to the sync protocol so only changed fields traverse the network
3. **Structured sync errors** — `SyncState.lastError` becomes `{ code, message, retryable }` instead of a plain string
4. **Field-level merge** — WASM three-way merge at the JSON path level for concurrent edits to different fields
5. **Dead code removal** — Remove all v1.2.x era dead code (`SyncManager.ts`, `InitialSyncOverlay.tsx`, orphaned types)
6. **Naming cleanup** — Remove redundant "Taco" prefix from sync APIs (`useSync`, `getSyncEngine`)
7. **Engine file split** — Actually split `wasm-sync.ts` into focused modules
8. **Web Worker groundwork** — Type interfaces and stubs for off-thread WASM diff/merge
9. **Real-time sync infrastructure** — Durable Objects + WebSocket plumbing (disabled until v1.5.0)
10. **v1.2.x backup cleanup** — Remove 90-day migration safety-net keys
11. **WASM headless table engine** — `taco-table` crate provides sort, filter, paginate, select, and virtual scroll. TypeScript adapter `createTable()` exposes SolidJS signals. App wrappers `tenure-table` and `tempo-table` migrate all existing inline tables (HitListView, AccomplishmentsTable, SalaryDataTable, DebriefsListView)
12. **Granular domain stores** — Split monolithic sync document into per-domain IndexedDB stores for performance and DevTools visibility
13. **WASM field-level encryption** — Encrypt sensitive fields at rest using AES-256-GCM in Rust
14. **Storage notification cleanup** — Remove legacy `notifyTenureDataChanged()` calls and migration shims

**This release touches the sync protocol** — it requires a server deployment coordinated with the client rollout. Plan a maintenance window or use feature flags.

---

## Deliverables

### D1. Schema Migration System (P2)

**Problem**: The `TacoDocument` has a `schema_version: u16` field, but there is zero migration logic. If we add a new field (e.g., `device_fingerprint` to `DocumentHeader`), existing IDB documents with `schema_version = 1` fail to deserialize in Rust, causing `JSON.parse` errors or missing fields.

**Solution**: Forward-only migration pipeline.

```
loadDocumentFromIdb():
  stored = await idb.get(userId)
  if stored.header.schemaVersion < TARGET_SCHEMA_VERSION:
    migrated = runMigrations(stored, stored.header.schemaVersion, TARGET_SCHEMA_VERSION)
    await saveDocumentToIdb(migrated)
    return migrated
  else:
    return stored
```

**Migration registry** (Rust + JS):

```rust
// wasm/crates/taco-sync/src/schema/migrations.rs
lazy_static! {
    static ref MIGRATIONS: Vec<Box<dyn Fn(&mut TacoDocument)>> = vec![
        Box::new(|doc| {
            // v1 → v2: Add device_fingerprint to header
            if doc.header.device_fingerprint.is_none() {
                doc.header.device_fingerprint = Some(generate_device_id());
            }
        }),
        Box::new(|doc| {
            // v2 → v3: Ensure all units have created_at
            for unit in &mut doc.units {
                if unit.created_at == 0 {
                    unit.created_at = unit.modified_at;
                }
            }
        }),
    ];
}
```

**JS equivalent** (for clients that load before WASM is ready):

```typescript
// src/lib/sync/sync-storage.ts
const JS_MIGRATIONS: Array<(doc: TacoDocument) => void> = [
  (doc) => {
    if (!doc.header.deviceFingerprint) {
      doc.header.deviceFingerprint = generateDeviceId();
    }
  },
];
```

**Key principles**:
- Migrations are **idempotent** — running them twice is a no-op
- Migrations are **additive only** — never remove fields (backward compatibility with old clients)
- Migrations run **lazily** — only when a document is loaded, not at boot
- `TARGET_SCHEMA_VERSION` is a compile-time constant, bumped when a new migration is added

**Tests**:
- `src/test/wasm-sync-schema-migration.test.ts` — v1→v2, v2→v3, chained, idempotent

---

### D2. Delta Sync Protocol (P3)

**Problem**: `callPush()` sends the **entire unit value** as inline JSON for every changed unit. A 200KB resume pushes 200KB even if only the `summary` field changed. This is wasteful for metered connections and slow on weak networks.

**Solution**: Wire the existing `DiffEngine` (WASM) to the push/pull protocol.

**DiffEngine already exists** in `wasm/crates/taco-sync/src/lib.rs`:

```rust
pub fn diff_json(base: &str, target: &str) -> Result<String, JsValue>
pub fn patch_json(base: &str, patch: &str) -> Result<String, JsValue>
```

**Protocol changes**:

| Before (v1.2.3–v1.2.4) | After (v1.4.0) |
|------------------------|----------------|
| Push sends `UnitData::Inline { value: <full JSON> }` | Push sends `UnitData::Delta { base_version: N, ops: <diff patch> }` |
| Pull receives `UnitData::Inline` | Pull receives `UnitData::Inline` or `UnitData::Delta` |
| Server stores full JSON in `sync_units.value` | Server stores full JSON AND caches `base_version → diff` in R2 |
| Conflict resolution sends full merged value | Conflict resolution sends diff patch (if merge is small) or full value (fallback) |

**Server-side diff cache**:

- R2 key: `diffs/{user_id}/{unit_path}/v{base}_to_v{target}.json`
- TTL: 7 days (diffs are cheap to recompute)
- On pull: server checks if client has `base_version`. If yes, serve delta. If no, serve full inline.

**Client-side diff application**:

```typescript
// In callPull() when receiving UnitData::Delta
const base = engine.read(unit.path);
const patched = wasm.DiffEngine.patch_json(JSON.stringify(base), unit.delta);
engine.applyPatch(unit.path, JSON.parse(patched));
```

**Fallback**: If diff application fails (e.g., base mismatch), client falls back to requesting a full inline pull.

**Tests**:
- `src/test/wasm-sync-delta.test.ts` — diff + patch roundtrip, fallback on mismatch
- `functions/test/api/sync-v2-delta.test.ts` — server serves delta when base known, inline when base unknown

---

### D3. Structured Sync Error Codes (P3)

**Problem**: `SyncState.lastError` is a `string | null`. The UI cannot distinguish between "network timeout" (retryable) and "auth token expired" (not retryable until re-login). The `SyncStatusBar` shows a generic "Sync failed" for all errors.

**Solution**: Typed error with `code` and `retryable` fields.

```typescript
// src/lib/sync/types.ts
export interface SyncError {
  code: 'network' | 'auth' | 'conflict' | 'server' | 'storage' | 'quota';
  message: string;
  retryable: boolean;
  path?: string;       // Which unit caused the error (if unit-level)
  requestId?: string;  // For server-side log correlation
}

export interface SyncState {
  status: SyncStatus;
  lastError: SyncError | null;
  pendingChanges: boolean;
  // ... existing fields
}
```

**Error mapping**:

| Server response | Client code | Retryable | UI action |
|-----------------|-------------|-----------|-----------|
| 401 Unauthorized | `auth` | false | Show "Session expired — please log in again" |
| 408 / fetch timeout | `network` | true | Auto-retry with exponential backoff |
| 409 Conflict (push) | `conflict` | true | Set `status = 'conflict'`, show resolve UI |
| 422 Validation failed | `server` | false | Log to Sentry, show "Server error — contact support" |
| 500 + `DB_ERROR` | `server` | true (limited) | Retry 3×, then show persistent error |
| IDB quota exceeded | `quota` | false | Show "Storage full — export data" |
| IDB DataError (key mismatch) | `storage` | false | Log to Sentry, show "Data corruption detected" |

**UI impact**:

- `SyncStatusBar` shows different colors per code:
  - `network` → amber (retrying automatically)
  - `auth` → red with "Log in" button
  - `quota` → red with "Export" button
- `lastError` transitions from `string` → `SyncError` — this is a **breaking type change** for any component reading `lastError`. We provide a backward-compat getter: `getLastErrorMessage(): string | undefined`.

**Tests**:
- `src/test/wasm-sync-errors.test.ts` — each error code maps correctly from server response

**Already implemented (v1.2.4 HOTFIX)**:
- `SyncError` interface, `getLastErrorMessage()`, `mapHttpError()`, `mapGenericError()` — all in `src/lib/sync/types.ts` and `src/lib/sync/wasm-sync.ts`
- `SyncErrorMessage` component — user-friendly mapping with per-code messages and actions
- `Sidebar.tsx` wires `SyncErrorMessage` below `SyncStatusIndicator`
- Remaining: `SyncStatusIndicator` itself should accept `lastError` prop and show per-code colors (amber for network, red for auth, etc.)

---

### D4. Field-Level Merge Strategy (P2)

**Problem**: Conflict resolution is whole-document. If Device A edits `masterResume.summary` and Device B edits `masterResume.experience[0].title`, the merge picks one device's full document. One edit is silently lost.

**Solution**: WASM `DiffEngine` three-way merge at the JSON path level.

**Implementation**:
1. Extend `SyncUnit` with `created_at` per path (already in Rust schema, unused)
2. In `callResolve()`, load base document from history (R2: `sync/{userId}/history/v{baseVersion}.json`)
3. Call `wasm.SyncEngine.merge_json(base, local, remote)` which returns `{merged, conflicts}`
4. Apply merged value to local document
5. For conflicting paths, use `modified_at` timestamp winner (last-write-wins at field level)

**Scope**: Start with `tenure.prepare.master_resume` only. Other domains use existing document-level merge.

**Tests**:
- `src/test/wasm-sync-field-merge.test.ts` — concurrent edits to different paths → both preserved
- `src/test/wasm-sync-field-conflict.test.ts` — concurrent edits to same path → timestamp wins

**Defer to**: v1.5.0 if scope grows. v1.4.0 ships with error codes only.

---

### D5. Performance Improvements (Opportunistic)

| Improvement | Target | File |
|-------------|--------|------|
| `requestIdleCallback` for IDB writes | Defer heavy serialization to idle time | `sync-storage.ts` |
| Batch tombstone cleanup query | Single `UPDATE` instead of per-unit deletes | `functions/api/sync/v2/push.ts` |
| Diff cache warming | Precompute diff between last 2 versions on server | `functions/api/sync/v2/push.ts` |

---

### D6. Remove Dead SyncManager Code (P1)

**Confirmed dead files** (zero consumers after v1.3.1):

| File | Lines | Action |
|------|-------|--------|
| `src/lib/sync/SyncManager.ts` | 1,393 | Delete |
| `src/test/sync-initial-sync.test.ts` | 475 | Delete |
| `src/components/common/sync/InitialSyncOverlay.tsx` | 215 | Delete |

**Confirmed dead types** (only used by dead SyncManager):

| Type | Location | Action |
|------|----------|--------|
| `MetaResponse` | `src/lib/sync/types.ts` | Delete |
| `PullResponse` | `src/lib/sync/types.ts` | Delete |
| `PushResponse` | `src/lib/sync/types.ts` | Delete |
| `ConflictResponse` | `src/lib/sync/types.ts` | Delete |
| `SyncManagerOptions` | `src/lib/sync/types.ts` | Delete |
| `GetDataCallback` | `src/lib/sync/types.ts` | Delete |
| `SetDataCallback` | `src/lib/sync/types.ts` | Delete |
| `SyncApp` enum | `src/lib/sync/types.ts` | Delete |

**Audit required** (may have hidden consumers):

| Type | Location | Action |
|------|----------|--------|
| `EngineFactory` | `src/lib/sync/engines/types.ts` | Verify usage by `SnapshotHistoryEngine`; delete if unused |

**Impact**: Removing 1,393 lines of dead code reduces bundle size by ~12KB gzipped. Faster compile times, faster type-checking.

---

### D7. Naming Cleanup (P3)

**Problem**: "Taco" prefix is redundant in a TACo codebase. `useTacoSync` and `getTacoSyncEngine` are longer than necessary.

**Renames**:

| Old name | New name | File |
|----------|----------|------|
| `useTacoSync` | `useSync` | `sync-reactivity.ts` |
| `getTacoSyncEngine` | `getSyncEngine` | `sync-engine.ts` |
| `TacoSyncEngine` | `SyncEngine` | `sync-engine.ts` |
| `TacoSyncOptions` | `SyncOptions` | `sync-engine.ts` |
| `TacoDocument` | `SyncDocument` | `wasm/crates/taco-sync/src/schema/document.rs` (Rust) |

**Migration strategy**:

Phase 1 (v1.4.0): Add aliases — export both old and new names
```typescript
export { useSync as useTacoSync }; // backward compat
```

Phase 2 (v1.5.0): Remove aliases — search/replace all imports, delete old names

This gives downstream branches and external consumers a full release cycle to migrate.

---

### D8. Import Path Migration (Opportunistic)

After v1.2.4 splits `wasm-sync.ts` into 6 files, update all imports to point directly at the correct file:

| Current import | Target import |
|----------------|---------------|
| `import { getTacoSyncEngine } from '@/lib/sync/wasm-sync'` | `import { getSyncEngine } from '@/lib/sync/sync-engine'` |
| `import { useTacoSync } from '@/lib/sync/wasm-sync'` | `import { useSync } from '@/lib/sync/sync-reactivity'` |
| `import { notifyPathChanged } from '@/lib/sync/wasm-sync'` | `import { notifyPathChanged } from '@/lib/sync/sync-bridge'` |

**Count**: ~40 imports across the codebase. Automated with a codemod.

---

### D9. Web Worker Groundwork (P3)

**Not implementing** — just laying groundwork for v1.5.0.

**Changes**:

1. Extract `WASM_DIFF_WORKER` interface:
   ```typescript
   // src/lib/sync/worker-interface.ts
   export interface DiffWorkerRequest {
     type: 'diff' | 'patch' | 'merge';
     base: string;
     target?: string;
     patch?: string;
     remote?: string;
   }
   ```

2. Make `TacoSyncEngine.sync()` accept a `useWorker: boolean` option (default `false` in v1.4.0, default `true` in v1.5.0).

3. Add `worker-pool.ts` stub — empty implementation, just the type interface.

---

### D10. Real-Time Sync Infrastructure (P3 — Foundation Only)

**Problem**: 5-second polling is the fastest possible sync. Users expect near-instant cross-device updates (WebSocket/SSE latency <500ms).

**Solution**: Cloudflare Durable Objects + WebSocket for sync events.

**v1.4.0 scope** (infrastructure only, not wired):
1. Create `functions/durable-objects/sync-room.ts` — WebSocket hub per user
2. On `push.ts` success: `syncRoom.broadcast(userId, {type: 'sync', version})`
3. Client `wasm-sync.ts`: `onMount` subscribes to WebSocket, on `sync` message triggers `sync()`
4. **Not in v1.4.0**: Actual WebSocket connection (kept disabled with `false` flag)

**Rationale**: Lay plumbing now. Enable in v1.5.0 when scale testing complete.

---

### D11. Engine File Split Completion (P1)

**Problem**: `wasm-sync.ts` was 1,730 lines despite D2 in previous buildbooks. File needed split.

**Solution**: Split into 6 specialized modules was completed in v1.2.4.

| File | Current Lines | Target Lines |
|------|---------------|--------------|
| `wasm-sync.ts` | 1,730 | 100 (barrel only) |
| `sync-engine.ts` | — | 400 (new) |
| `sync-storage.ts` | — | 300 (new) |
| `sync-reactivity.ts` | — | 200 (new) |
| `sync-bridge.ts` | — | 250 (new) |

**Note**: If not done by v1.4.0, escalate to P0 and block v1.5.0.

---

### D12. Remove v1.2.x Migration Backups (P2)

**Context**: v1.2.0 created `*_pre_v1_2_0_backup` localStorage keys as a safety net. The 90-day monitoring window ends with v1.4.0.

**Action**: Add a one-time cleanup in `initPrepareStore()`:
```typescript
if (!localStorage.getItem('v1_4_0_backup_cleanup_done')) {
  const backupKeys = Object.keys(localStorage).filter(k => k.endsWith('_pre_v1_2_0_backup'));
  backupKeys.forEach(k => localStorage.removeItem(k));
  localStorage.setItem('v1_4_0_backup_cleanup_done', 'true');
  log.info(`Cleaned up ${backupKeys.length} v1.2.0 backup keys`);
}
```

---

### D13. Storage Quota Recovery Verification (P1)

**Context**: Storage quota recovery for iOS Safari 256MB limit was planned. Before v1.4.0 ships, verify this actually landed in the codebase or implement if deferred.

**Action**: 
1. Grep `sync-storage.ts` and `sync-engine.ts` for quota detection (`navigator.storage?.estimate`, `QuotaExceededError` handling)
2. If missing, add as a hotfix deliverable to v1.4.0
3. If present, verify it has tests and document the behavior here

**Acceptance Criteria**:
- [ ] Quota detection code exists and is wired to the sync engine
- [ ] `SyncState.lastError` can emit `code: 'quota'` when `QuotaExceededError` is caught
- [ ] UI shows "Storage full — export data" message (already in D3 error codes)

---

### D14. Granular Domain Stores (P1 — Architecture)

**Problem**: The sync engine stores all data as a single JSON document in `taco_sync_v1.documents`. Editing one application note rewrites the entire ~200KB+ document to IndexedDB. Cross-tab sync triggers a full document reload. Memory pressure grows unbounded as more domains are added.

**Solution**: Split the monolithic document into per-domain object stores in `taco-db`.

**New stores**:
| Store Name | Domain | Keys | Current Location (pre-v1.4.0) |
|-----------|--------|------|---------------------------|
| `tenure:pipeline:data` | Pipeline | `applications`, `profile`, `settings` | `taco_sync_v1.documents.*.tenure.pipeline.*` |
| `tenure:prosper:data` | Prosper | `salaryHistory`, `checkIns`, `accomplishments` | `taco_sync_v1.documents.*.tenure.prosper.*` |
| `tenure:discover:data` | Discover | `riasecAnswers`, `archetypeResults` | `taco_sync_v1.documents.*.tenure.discover.*` |
| `tenure:apply:data` | Apply | `searchHistory`, `favoriteSearches`, `appliedJobs` | `taco_sync_v1.documents.*.tenure.apply.*` |
| `tempo:sessions:data` | Tempo | `sessions:{date}`, `brainDumps` | `taco_sync_v1.documents.*.tempo.sessions.*` |
| `tempo:queue:data` | Tempo | `tasks`, `settings` | `taco_sync_v1.documents.*.tempo.queue.*` |
| `tempo:ledger:data` | Tempo | `entries`, `cadences`, `relations` | `taco_sync_v1.documents.*.tempo.ledger.*` |

**Sync protocol changes**:
- Each store is a separate `SyncUnit` with its own version and checksum
- `MetaRequest` returns per-unit metadata instead of single document metadata
- Push/pull operate on unit subsets, not the entire document
- Cross-tab propagation is per-store: Pipeline change only reloads Pipeline store

**Migration strategy**:
1. v1.4.0 boot: read monolithic document from `taco_sync_v1`
2. Extract each domain into its new granular store
3. Write to new stores, set `v1_4_0_granular_migration_completed` flag
4. Keep monolithic document as read-only backup for 90 days
5. v1.5.0: delete monolithic document store entirely

**Acceptance Criteria**:
- [ ] Editing one application only writes to `tenure:pipeline:data`, not the entire document
- [ ] DevTools shows separate object stores per domain
- [ ] Cross-tab sync for Pipeline does not reload Tempo data
- [ ] Rollback to v1.3.x works by reading the monolithic backup

**Source**: Originally planned for v1.2.4–v1.2.6 staged rollout, abandoned when unified engine shipped. Re-introduced as the correct long-term architecture.

---

### D15. WASM Field-Level Encryption (P0 — Security)

**Problem**: The sync document is encrypted as a whole blob, but when loaded into memory all fields are plaintext. PII (contact email, phone, resume raw text) is exposed in memory and in granular stores unless each field is encrypted individually.

**Solution**: Encrypt sensitive fields at rest using Rust `FieldLevelCipher`.

**Implementation**:
1. Rust crate: `wasm/crates/taco-sync/src/crypto/field_cipher.rs`
2. `FieldLevelCipher` struct with AES-256-GCM + BLAKE3 checksums
3. Attribute macro `#[sensitive]` marks fields for auto-encryption
4. Encryption happens at the storage boundary: values are encrypted before `idb.set()` and decrypted after `idb.get()`
5. Master key derived from user password via Argon2id

**Fields to encrypt** (from `sensitive-fields.ts` registry):
- `masterResume.parsedSections.contact.email`
- `masterResume.parsedSections.contact.phone`
- `masterResume.parsedSections.contact.address`
- `masterResume.rawText`
- `profile.email`
- `profile.phone`

**Acceptance Criteria**:
- [ ] Raw IDB inspection shows encrypted payloads for sensitive fields
- [ ] Non-sensitive fields (experience titles, company names) remain plaintext
- [ ] Encryption/decryption is transparent to UI code
- [ ] Performance: <5ms overhead per field on M1 Mac, <15ms on mid-tier Android

**Source**: Originally planned for v1.3.0 P0.2 (`FieldLevelCipher` in Rust), deferred.

---

### D16. Unified Sync Notification API (P3) — COMPLETED in v1.2.4

**Problem**: Two separate notification APIs (`notifyTenureDataChanged()` and `notifyTempoDataChanged()`) did literally the exact same thing — call the same global `TacoSyncEngine.pushImmediately()`. The only difference was the error log prefix. This was cargo-culted technical debt from the v1.2.x dual-sync era that misled agents into thinking sync was split by app tenant.

**Solution**: Single canonical API `notifyDataChanged(path, immediate)` with domain-scoped paths.

**Completed in v1.2.4**:
- `sync-bridge.ts`: Added `notifyDataChanged(path, immediate)` with path-aware logging; `notifyPathChanged` is deprecated alias
- `lib/sync/index.ts`: Exports unified API; `useTacoSync()` uses single engine state (removed dual-shim merge)
- `tenure-sync.ts` / `tempo-sync.ts`: Shims delegate to `notifyDataChanged('tenure'/'tempo', immediate)` with `@deprecated`
- 10 call sites migrated with proper domain paths (`tenure.pipeline`, `tenure.prepare`, `tempo.sessions`, etc.)
- `AGENTS.md`: Added "Unified Sync: One Engine, One API" architectural rule

**Race condition fix included**: Changed from debounced push (`false`) to immediate push (`true`) in Pipeline and Prepare stores. `callPull()` now protects pending paths from being overwritten by stale server data.

**Files changed**:
| File | Action |
|------|--------|
| `src/lib/sync/sync-bridge.ts` | Added `notifyDataChanged()`, deprecated alias |
| `src/lib/sync/index.ts` | Unified exports, fixed `useTacoSync()` |
| `src/lib/sync/tenure-sync.ts` | Shim delegates to unified API |
| `src/lib/sync/tempo-sync.ts` | Shim delegates to unified API |
| `src/lib/sync/sync-protocol.ts` | Pending-path guard in `callPull()` |
| `src/components/tenure/pipeline/store.ts` | `notifyDataChanged('tenure.pipeline', true)` |
| `src/components/tenure/prepare/store-idb.ts` | `notifyDataChanged('tenure.prepare', true)` |
| `src/components/tempo/lib/sessionStorage.ts` | `notifyDataChanged('tempo.sessions', true)` |
| `src/components/tempo/queue/services/queue.service.ts` | `notifyDataChanged('tempo.queue', true)` |
| `src/components/tempo/services/tempo-profile.service.ts` | `notifyDataChanged('tempo.profile', true)` |
| `src/components/tempo/services/tempo-settings.service.ts` | `notifyDataChanged('tempo.settings', true)` |
| `src/components/tempo/services/debrief-storage.service.ts` | `notifyDataChanged('tempo.debriefs', true)` |
| `src/components/tempo/ledger/services/ledger.service.ts` | `notifyDataChanged('tempo.ledger', true)` |
| `src/components/tempo/your-tempo/services/your-tempo-storage.service.ts` | `notifyDataChanged('tempo.yourTempo', true)` |
| `AGENTS.md` | Added architectural rule |

**Acceptance Criteria** (all met):
- [x] Single `notifyDataChanged(path, immediate)` API is canonical
- [x] All stores use path-scoped notifications (`tenure.*`, `tempo.*`)
- [x] Old shim functions exist for backward compat but marked deprecated
- [x] Cross-tab sync works via BroadcastChannel (unchanged)
- [x] Race condition fixed: immediate push prevents stale overwrite

---

### D17. WASM Headless Table Engine — taco-table (P2)

**Problem**: Every table in TACo is hand-rolled inline. HitListView (~930 lines), AccomplishmentsTable (~540 lines), SalaryDataTable, and DebriefsListView each reimplement sort, filter, pagination, and selection logic with inline styles. There is no reusable table primitive. Adding a new table requires copying and modifying hundreds of lines. Performance degrades on large datasets because all computation runs in the JS main thread.

**Solution**: A WASM-powered headless table engine (`taco-table`) with a TypeScript adapter for SolidJS.

**Architecture**:
- **Rust owns the data plane**: `wasm/crates/taco-table/` — sort, filter, search, pagination, row selection, virtual scroll windowing
- **TypeScript owns the DOM plane**: `src/lib/table/createTable.ts` — SolidJS signals, scroll throttling, container refs
- **Zero external dependencies**: No TanStack Table, no solid-virtual. All code is owned.

**Crate structure**:
```
wasm/crates/taco-table/
├── Cargo.toml
└── src/
    ├── lib.rs              # wasm_bindgen exports (WasmTableEngine)
    ├── engine.rs           # TableEngine struct + public API
    ├── row.rs              # Row model (id, data, height)
    ├── column.rs           # ColumnDef (accessor, sortFn, filterFn, meta)
    ├── sort.rs             # Sorting (multi-column, string/number/date/boolean/custom)
    ├── filter.rs           # Filtering (AND logic, per-column, global search)
    ├── paginate.rs         # Pagination state
    ├── select.rs           # Row selection (single/multi/none, checkbox)
    ├── virtual.rs          # Virtual scroll: offset map, window calc, uniform + variable height
    └── state.rs            # TableState snapshot serialization
```

**TypeScript adapter** (`src/lib/table/`):
- `types.ts` — ColumnDef, TableOptions, TableState, TableMetrics, SortConfig, FilterConfig, etc.
- `createTable.ts` — `createTable<TData>(options)` returns SolidJS signals + actions API
- `index.ts` — barrel export

**WASM module registration**:
- Add `Table = 'taco-table'` to `WasmModule` enum in `src/lib/wasm/index.ts`
- Add `taco-table` to `wasm/Cargo.toml` workspace members
- Build script: `wasm/crates/taco-table/build.sh`

**API surface** (Rust → JS via wasm-bindgen):
```rust
#[wasm_bindgen]
impl WasmTableEngine {
    #[wasm_bindgen(constructor)]
    pub fn new(columns_js: JsValue, rows_js: JsValue) -> Self;
    pub fn set_rows(&mut self, rows_js: JsValue) -> Result<JsValue, JsValue>;
    pub fn set_sort(&mut self, sort_js: JsValue) -> Result<JsValue, JsValue>;
    pub fn set_filters(&mut self, filters_js: JsValue) -> Result<JsValue, JsValue>;
    pub fn set_search(&mut self, query: &str, columns_js: JsValue) -> Result<JsValue, JsValue>;
    pub fn set_page(&mut self, page: usize) -> Result<JsValue, JsValue>;
    pub fn set_page_size(&mut self, size: usize) -> Result<JsValue, JsValue>;
    pub fn set_viewport(&mut self, height: f64, row_height: f64, overscan: usize, variable_height: bool) -> Result<JsValue, JsValue>;
    pub fn on_scroll(&mut self, scroll_top: f64) -> Result<JsValue, JsValue>;
    pub fn update_row_heights(&mut self, heights_js: JsValue) -> Result<JsValue, JsValue>;
    pub fn toggle_row_selection(&mut self, row_id: &str) -> Result<JsValue, JsValue>;
    pub fn select_all(&mut self) -> Result<JsValue, JsValue>;
    pub fn clear_selection(&mut self) -> Result<JsValue, JsValue>;
    pub fn enable_virtual_scroll(&mut self, enable: bool) -> Result<JsValue, JsValue>;
    pub fn get_state(&self) -> Result<JsValue, JsValue>;
    pub fn get_metrics(&self) -> Result<JsValue, JsValue>;
}
```

**SolidJS adapter** (`createTable<TData>`):
- Lazy-loads `WasmModule.Table` via `getWasmModule()`
- Converts TS column definitions to Rust column definitions (accessor, sort_fn, filter_fn)
- Batches reactive updates: only calls Rust when source data identity changes
- Throttles scroll events to 16ms (60fps) using `requestAnimationFrame`
- Returns: `state` signal, `metrics` signal, `visibleRows` signal, `setSort`, `setFilter`, `setSearch`, `setPage`, `setPageSize`, `toggleRow`, `selectAll`, `clearSelection`, `containerRef`

**Shared renderer** (`src/components/common/table/TacoTable.tsx`):
- Generic table renderer for non-virtual mode: `<table>` with sortable headers, pagination controls
- Does NOT render virtual scroll — that is handled by each app component using `containerRef` + `visibleWindow`
- Props: `table`, `columns`, `renderCell?`, `renderHeader?`

**App-specific wrappers** (thin composition layers):
- `tenure-table`: `HitListTable` (migrates HitListView desktop table), `SalaryDataTable` (migrates YourWorthView inline table)
- `tempo-table`: `AccomplishmentsTable` (migrates desktop table + mobile list views), `DebriefsListView` (list mode with virtual scroll)

**Migration targets**:

| Existing Component | Lines | Migration |
|---|---|---|
| `HitListView` inline table | ~200 | Replace with `HitListTable` using `createTable` |
| `AccomplishmentsTable` | ~540 | Replace with `createTable` + `TacoTable` (desktop) / custom list (mobile) |
| `SalaryDataTable` (inline in `YourWorthView.tsx`) | ~100 | Extract to `SalaryDataTable.tsx` using `createTable` |
| `DebriefsListView` | ~900 | Replace with `createTable` in list mode + virtual scroll |

**Tests**:
- `wasm/crates/taco-table/src/` — add `#[cfg(test)]` blocks for sort, filter, virtual window
- `src/test/taco-table.test.ts` — integration: initialize engine, set sort, verify visibleRows
- `src/test/taco-table-virtual.test.ts` — virtual scroll: 10K rows, scroll to middle, verify window

**Build steps**:
1. Add `taco-table` to `wasm/Cargo.toml` workspace members
2. Add `chrono` to workspace dependencies (for date sorting)
3. Build: `cd wasm/crates/taco-table && wasm-pack build --target web --out-dir pkg/taco-table`
4. Verify output: `taco_table.js`, `taco_table_bg.wasm`, `package.json`

---

## Verification Checklist

- [ ] Old-schema document (v1) loads and auto-migrates to v3
- [ ] Delta sync reduces push payload by >50% for small edits to large units
- [ ] Delta fallback (base mismatch) succeeds transparently
- [ ] `SyncStatusBar` shows different UI for `network` vs `auth` vs `quota` errors
- [ ] `knip` or `ts-prune` reports zero unused exports in `src/lib/sync/`
- [ ] Bundle size decrease ≥ 10KB gzipped (from dead code removal)
- [ ] All existing tests pass (498+ passing, 0 failing)
- [ ] `pnpm run validate` passes
- [ ] Server v2 endpoints remain backward-compatible with v1.2.4 clients (inline-only fallback)
- [ ] `useTacoSync` alias still works (backward compat test)
- [ ] No behavioral changes — sync, storage, UI all function identically
- [ ] `taco-table` WASM crate builds successfully (`wasm-pack build`)
- [ ] `createTable` initializes lazily and returns correct `visibleRows`
- [ ] Sort by string, number, date all work via Rust engine
- [ ] Filter + search return correct subset
- [ ] Virtual scroll renders only visible window for 10K rows
- [ ] `HitListView` table migrated — sort by rating, filter by industry
- [ ] `AccomplishmentsTable` migrated — desktop table + mobile list
- [ ] `SalaryDataTable` migrated — sort by median salary
- [ ] `DebriefsListView` migrated — scroll through 100+ debriefs
- [ ] Granular stores show in DevTools as separate object stores
- [ ] Sensitive fields are encrypted blobs in raw IDB inspection
- [x] Unified `notifyDataChanged` API replaces legacy `notifyTenureDataChanged` / `notifyTempoDataChanged`

---

## Architecture Decisions

### AD-1: Forward-Only Migrations, No Rollbacks

**Decision**: Migrations only go forward. If a bug is found in migration N→N+1, we add migration N+1→N+2 that fixes it, rather than rolling back the schema version.

**Rationale**: Rollbacks create a forked data state that is impossible to reconcile across devices. Forward-only guarantees monotonic convergence.

### AD-2: Delta Cache in R2, Not D1

**Decision**: Server stores diffs in R2 (object storage), not D1 (SQLite).

**Rationale**: D1 row values are limited to ~1MB. Diff patches are small (typically <1KB) but unbounded in count. R2 is cheaper for high-volume, small-object storage. D1 stores the unit metadata; R2 stores the diff payload.

### AD-3: Graceful Degradation for Old Clients

**Decision**: Server always supports `UnitData::Inline`. Delta is an optimization, not a requirement.

**Rationale**: v1.2.4 and earlier clients send/receive inline only. The server must continue serving them correctly. Delta is negotiated via `clientCapabilities` in `MetaRequest`.

### AD-4: Alias-First Renaming

**Decision**: When renaming a widely-used export, ship the new name + old alias for one full release cycle before removing the alias.

**Rationale**: Prevents broken builds in downstream branches and external consumers. Gives humans and automated tooling time to migrate.

### AD-5: No Web Worker in v1.4.0

**Decision**: Only type interfaces and stub files for Web Worker. No actual Worker implementation.

**Rationale**: Web Worker is a v1.5.0 feature with significant complexity (shared buffer transfers, error propagation, Worker lifecycle). Stubs in v1.4.0 allow parallel development without destabilizing the release.

### AD-6: Rust Owns Table Data Plane, TS Owns DOM Plane

**Decision**: The `taco-table` Rust engine handles all data operations (sort, filter, paginate, select, virtual scroll math). TypeScript handles DOM rendering, scroll event throttling, and SolidJS reactivity.

**Rationale**: Virtual scroll requires DOM measurements (container height, scroll position) that are expensive to cross the WASM boundary at 60fps. Rust receives throttled scroll metrics (every 16ms) and returns the visible window. TS applies `transform: translateY` to a spacer div. This keeps the boundary clean: data crosses once per dataset change, not per frame.

---

## Rollback Plan

This release is **low-risk** for the cleanup components — it only deletes dead code and adds aliases. The schema and delta sync components require coordination:

1. Revert the specific file deletion (restorable from git history)
2. Server endpoints support inline-only fallback for old clients
3. No data migration needed for cleanup; schema migration is forward-only

---

## Coordination Notes

This release requires **server + client simultaneous deployment** because:
- Delta push changes the `PushUnitData` shape
- Schema migration adds a `schema_version` check on load

**Deployment order**:
1. Deploy server first (new endpoints accept both inline and delta; old clients unaffected)
2. Deploy client 24 hours later (new clients negotiate delta with new server)
3. Monitor R2 diff cache hit rate

---

## References

- `docs/judge-reports/v1.3.0-local-first.md` — P2: Schema migration, P3: Delta sync
- `docs/judge-reports/v1.3.0-code-quality.md` — P1: Dead code, P3: Naming, P3: Web Worker
- `CHANGELOG.md` — v1.2.0 backup key notes
- `docs/core/archive/IDB_MIGRATION_PLAN_v1.2.0.md` — 90-day backup window definition (archived)
- `wasm/crates/taco-sync/src/lib.rs` — DiffEngine (existing)
- `migrations/0018_sync_schema.sql` — Base schema
- `docs/product/releases/RELEASE_v1.4.0.md` — This buildbook
- `wasm/crates/taco-table/` — New WASM crate (this deliverable)
- `src/lib/table/` — TypeScript adapter for taco-table
- `src/components/common/table/TacoTable.tsx` — Shared table renderer

---

*Authored: 2026-05-17*
*Status: Buildbook — pending implementation*
