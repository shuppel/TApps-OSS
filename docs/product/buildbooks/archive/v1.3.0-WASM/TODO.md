# TACo v1.3.0 WASM Implementation Checklist

> **For**: Implementation agents  
> **Scope**: v1.3.0 WASM-First Internal Platform  
> **Source**: `docs/core/SYNC_ARCHITECTURE_v1.3.0.md`
>
> **v1.2.3 Status**: COMPLETED — all stop-bleeding hotfixes applied. See `RELEASE_v1.2.3.md`.

---

## P0: taco-sync — Unified Rust/WASM Sync Engine

> **Priority**: CRITICAL — this is the v1.3.0 primary deliverable  
> **Context**: `docs/core/SYNC_ARCHITECTURE_v1.3.0.md`  
> **Driver**: Replace dual `tempo-sync.ts` + `tenure-sync.ts` with single `taco-sync` crate

### P0.1 Schema Definition (Rust)

Define all TACo data types in Rust. Single source of truth.

- [x] **Create `wasm/crates/taco-sync/src/schema/` module**
  - [x] `document.rs` — `TacoDocument`, `DocumentHeader`, `DomainData`, `SyncUnit`, `PushRecord`, `ConflictRecord`, `MergeStrategy`, `SyncState`
  - [x] `tenure.rs` — `TenureData`, `PipelineData`, `PrepareData`, `ProsperData`, `DiscoverData`, `ApplyData` + all nested types
  - [x] `tempo.rs` — `TempoData`, `SessionsData`, `QueueData`, `LedgerData`, `YourTempoData`, `TempoSettings`, `TempoProfile` + all nested types
  - [x] `common.rs` — `CommonData`, `UserIdentity`, `GlobalPreferences` + sub-types
  - [x] `mod.rs` — re-exports
- [ ] **Add `ts-rs` or custom TS generation** to emit TypeScript types at build time
  - [ ] Output: `src/schemas/generated/sync.types.ts`
  - [ ] Build step in CI: `cargo run --bin generate-ts-types`
- [x] **Validate all existing Zod schemas map cleanly to Rust types**
  - [x] `tenure/prospect.schema.ts` → `PipelineData` (JobApplication, UserProfile, ProspectSettings, TenureFeatureFlags)
  - [x] `tenure/prepare.schema.ts` → `PrepareData` (MasterResume, ResumeVariant, WizardState, MutationHistoryEntry, etc.)
  - [x] `tenure/prosper.schema.ts` → `ProsperData` (SalaryHistory, QuarterlyCheckIn, AccomplishmentEntry, etc.)
  - [x] `queue.schema.ts` → `QueueData` (QueueTask, QueueSettings, SortMode, GroupMode)
  - [x] `ledger.schema.ts` → `LedgerData` (LedgerEntry, Cadence, Relation, Composition, Collection)

### P0.2 Expand `taco-sync` Crate — Storage Backends

Add storage backend implementations to the existing crate.

- [x] **Storage trait definition** (`src/storage/backend.rs`)
  - [x] `StorageBackend` async trait: `read_document`, `write_document`, `read_unit`, `write_unit`, `list_units`, `get_document_meta`
- [x] **IndexedDB backend** (`src/storage/idb_backend.rs`)
  - [x] Use `web-sys` IndexedDB features
  - [x] Two object stores: `taco_sync_documents`, `taco_sync_units`
  - [x] Compound keys, cursors, transactions, Promise bridge
- [x] **LocalStorage backend** (`src/storage/localstorage_backend.rs`)
  - [x] Fallback for v1.3.0 compatibility
  - [x] Unit index key, path encoding, quota detection
- [ ] **Field-level encryption** (`src/crypto/field_cipher.rs`)
  - [ ] `FieldLevelCipher` struct
  - [ ] Encrypt fields marked with `#[sensitive]` attribute
  - [ ] Use BLAKE3 for checksums, AES-256-GCM for encryption

### P0.3 Expand `taco-sync` Crate — Sync Protocol

Add protocol types and HTTP client to the crate.

- [x] **Protocol types** (`src/protocol/`)
  - [x] `meta.rs` — `MetaRequest`, `MetaResponse`, `ClientUnitMeta`, `ServerUnitMeta`, `UnitConflict`
  - [x] `pull.rs` — `PullRequest`, `PullResponse`, `PullUnitRef`, `PulledUnit`, `UnitData`
  - [x] `push.rs` — `PushRequest`, `PushResponse`, `PushedUnit`, `PushUnitData`, `PushConflict`
  - [x] `delta.rs` — `Delta`, `DeltaSummary`, `CompressedDelta`, `CompressionAlgorithm`
  - [x] `error.rs` — `SyncError`, `SyncErrorCode`, `SyncResult`
- [ ] **HTTP client** (`src/protocol/client.rs`)
  - [ ] `SyncClient` struct
  - [ ] Methods: `meta()`, `pull()`, `push()`, `resolve()`
  - [ ] Auth header injection
  - [ ] Retry logic with exponential backoff
- [ ] **Delta sync integration**
  - [ ] Wire existing `DiffEngine` into sync pipeline
  - [ ] Compute deltas on client before push
  - [ ] Apply deltas on server (Cloudflare Functions call WASM)

### P0.4 JS Integration — `wasm-sync.ts`

Replace dual sync files with unified wrapper.

- [ ] **Create `src/lib/sync/wasm-sync.ts`**
  - [ ] `TacoSyncEngine` class wrapping WASM `taco_sync::SyncEngine`
  - [ ] `init(userId, deviceId)` — initializes IDB backend
  - [ ] `loadDocument()` — loads full document from IDB
  - [ ] `read(path)` — reads specific domain path
  - [ ] `write(path, value)` — writes + triggers diff + debounced sync
  - [ ] `sync()` — force immediate sync
  - [ ] `onStatusChange(callback)` — sync status subscription
  - [ ] `onChange(path, callback)` — reactive change subscription
  - [ ] `exportDocument()` / `importDocument()` — backup/restore
- [ ] **Deprecate (keep as shims)**
  - [ ] `src/lib/sync/tempo-sync.ts` — thin shim calling `wasm-sync.ts`
  - [ ] `src/lib/sync/tenure-sync.ts` — thin shim calling `wasm-sync.ts`
  - [ ] `src/lib/sync/SyncManager.ts` — keep for v1.3.0, remove in v1.3.5
- [ ] **Update `src/lib/sync/index.ts`**
  - [ ] Export `getTacoSyncEngine` as primary API
  - [ ] Keep `getTempoSyncManager` / `getTenureSyncManager` as deprecated aliases

### P0.5 Server-Side — D1 + R2 Integration

- [ ] **D1 migration: `migrations/0018_sync_schema.sql`**
  - [ ] `sync_documents` table
  - [ ] `sync_units` table
  - [ ] `sync_history` table
  - [ ] Indexes for fast meta queries
- [ ] **New API endpoints: `/api/sync/v2/*`**
  - [ ] `POST /api/sync/v2/meta` — queries D1 `sync_units`, returns outdated/missing/current
  - [ ] `POST /api/sync/v2/pull` — fetches from R2 by key, returns decrypted document
  - [ ] `POST /api/sync/v2/push` — validates, merges, writes to R2 + D1
  - [ ] `POST /api/sync/v2/resolve` — conflict resolution endpoint
  - [ ] `POST /api/backup/v2/create` — point-in-time backup (R2 copy)
  - [ ] `POST /api/backup/v2/restore` — restore from backup (R2 copy back)
- [ ] **Update `functions/lib/sync-helpers.ts`**
  - [ ] Add unified sync helpers (not app-specific)
  - [ ] Remove `VALID_APPS = ['tenure', 'tempo']` — sync is app-agnostic
- [ ] **Deploy alongside existing endpoints**
  - [ ] v1.3.0: `/api/sync/v2/*` deployed, `/api/sync/tenure/*` and `/api/sync/tempo/*` kept active
  - [ ] v1.3.5: remove old endpoints

### P0.6 Client-Side Migration — Unified IDB

- [ ] **Create `src/lib/storage/taco-sync-idb.ts`**
  - [ ] Single IDB store: `taco_sync_v1`
  - [ ] Version: bump `TACO_IDB_VERSION`
  - [ ] `createTacoSyncIdbStore()` factory
- [ ] **Migration utility: `src/lib/storage/migrate-to-unified-idb.ts`**
  - [ ] Read all localStorage keys (Tenure + Tempo)
  - [ ] Map to unified schema paths
  - [ ] Write to `taco_sync_v1` store via WASM engine
  - [ ] Set `taco_v1_3_0_migration_completed` flag
  - [ ] Keep localStorage as read-only backup for 90 days
- [ ] **Update all store consumers**
  - [ ] `pipeline/store.ts` → use `createDomainSignal('tenure.pipeline')`
  - [ ] `prepare/store-idb.ts` → use `createDomainSignal('tenure.prepare')` ✅ DONE — migrated to direct `engine.write()` in v1.2.4
  - [ ] `prosper/store.ts` → use `createDomainSignal('tenure.prosper')`
  - [x] `apply/store.ts` → use `createDomainSignal('tenure.apply')` ✅ DONE — migrated to `engine-solidjs-storage`
  - [x] Tempo stores → use `createDomainSignal('tempo.*')` ✅ DONE — sessionStorage migrated to engine

- [x] **Migrate store write paths to engine.write()** (Critical — P0) ✅ DONE
  - [x] `pipeline/store.ts` — prospect applications, profile, settings ✅ DONE
  - [x] `prosper/store.ts` — salary, check-ins, accomplishments, review cycles ✅ DONE
  - [x] `credits.store.ts` — credit balance, usage history ✅ DONE
  - [x] `apply/store.ts` — search history, favorite searches, applied jobs ✅ DONE
  - [x] `tempo/sessionStorage.ts` — sessions by date ✅ DONE
  - [x] `tempo/queue.service.ts` — tasks, settings ✅ DONE (already engine-backed)
  - [x] `tempo/ledger-storage.service.ts` — ledger entries, cadences, relations ✅ DONE (already engine-backed)
  - [x] `tempo/debrief-storage.service.ts` — debriefs ✅ DONE (already engine-backed)
  - [x] `tempo/tempo-settings.service.ts` — app settings ✅ DONE (already engine-backed)
  - [x] `tempo/tempo-profile.service.ts` — user profile ✅ DONE (already engine-backed)
  - [x] `solidjs-storage.ts` (legacy module) deleted ✅ DONE
  - [x] Remove `migrateTempoStores()` from `TempoApp.tsx` onMount ✅ DONE
  - [x] Remove `migrateTenureStores()` from `TenureApp.tsx` onMount ✅ DONE
  - [ ] Remove remaining `notifyTenureDataChanged()` calls from `pipeline/store.ts`, `prepare/store-idb.ts`, `assessment-store.ts` — **deferred, not critical**
  - [ ] Delete `engine-bridge.ts` `migrateSignalFromLocalStorage()` / `migrateSignalsBatch()` once verified unused — **deferred**

### P0.7 Verification

- [ ] `cargo test` passes in `wasm/crates/taco-sync` (all new tests)
- [ ] `wasm-pack build --profile wasm-release` succeeds
- [ ] `npm run validate` passes (no TS errors from generated types)
- [ ] DevTools: `getTacoSyncEngine()` initializes in <500ms
- [ ] DevTools: `document().domains.tenure.pipeline.applications` returns data
- [ ] DevTools: `document().domains.tempo.queue.tasks` returns data
- [ ] Cross-app smoke test: Tenure → Tempo → Tenure → all data intact
- [ ] Sync test: edit in Tab A → sync → Tab B sees change within 5s
- [ ] Backup test: create backup → restore → data identical
- [ ] Conflict test: edit same field in Tab A and Tab B → merge resolves correctly

---

## P1: taco-text Expansion (Continued)

> **Note**: Independent of taco-sync. Can proceed in parallel.

### P1.1 Complete Stopword Expansion

- [ ] Add tech resume domain stopwords to `wasm/crates/taco-text/src/keywords.rs`
- [ ] Add `add_stopwords()`, `remove_stopwords()` methods
- [ ] Add unit tests

### P1.2 Integration with Keyword Extraction Service

- [ ] Wire WASM `extractEntities` + `extractPhrases` into `keyword-extraction.service.ts`
- [ ] Primary path: WASM, fallback: JS
- [ ] Monitor for 2 weeks, then remove fallback

### P1.3 Benchmarking

- [ ] Compare WASM vs JS extraction speed on 10 sample resumes
- [ ] Target: 5–10× faster
- [ ] Document results in `docs/core/WASM_BENCHMARKS.md`

---

## P2: Internal Package Documentation

| Package | Doc Target | Status |
|---------|-----------|--------|
| `taco-sync` | `docs/core/SYNC_ARCHITECTURE_v1.3.0.md` | Architecture complete |
| `taco-text` | `docs/core/TACO_WASM_V130_PRD.md` | PRD exists |
| `taco-core` | `docs/core/WASM_CRATE_GUIDE.md` | TODO |
| `taco-compress` | Inline docs + examples | TODO |

---

## Deferred to v1.3.2+

| Feature | Target Version | Reason | Status |
|---------|---------------|--------|--------|
| Delta sync optimization | v1.4.0 | DiffEngine exists but needs protocol integration | Specified in RELEASE_v1.4.0.md |
| Store migration to engine.write() | v1.2.4 | Critical for sync correctness — was missing from buildbook | ✅ **ADDED to RELEASE_v1.2.4.md D4** |
| Tombstone support for deletes | v1.2.4 | Deleted units resurrect on cross-device sync | Specified in RELEASE_v1.2.4.md D1 |
| Engine file split | v1.2.4 | wasm-sync.ts 1,730 lines exceeds threshold | Specified in RELEASE_v1.2.4.md D2 |
| Storage quota recovery | v1.2.4 | iOS Safari 256MB limit causes crashes | ✅ **ADDED to RELEASE_v1.2.4.md D5** |
| Sync prioritization | v1.5.0 | Large resume blocks task sync on slow networks | ✅ **ADDED to RELEASE_v1.2.4.md D6, deferred to v1.5.0** |
| Per-field sync (not per-document) | v1.5.0 | Requires server-side delta merge + CRDTs | Specified in RELEASE_v1.5.0.md |
| Field-level merge strategy | v1.4.0 or v1.5.0 | Concurrent edits to different paths both lost | ✅ **ADDED to RELEASE_v1.4.0.md D4** |
| Real-time sync (WebSocket) | v1.5.0 (foundation only) | 5s polling is max speed | ✅ **ADDED to RELEASE_v1.5.0.md D5** |
| D1Backend in Rust | v1.4.0 | Needs `web-sys` or custom HTTP client in Functions | Deferred — low priority |
| Remove v1.2.x sync shims | v1.3.5 | Must wait for 100% WASM adoption | Scheduled |
| taco-search crate (tantivy) | v1.3.6 | Independent feature, not blocked | Scheduled |
| taco-pdf crate expansion | v1.3.6 | Resume parsing improvements | Scheduled |
| Aurora GPU optimization | v1.2.4 | CSS-only fix, low impact | Ready to implement |
| `currentTheme` memoization | v1.2.4 | 5-minute fix, low impact | Ready to implement |

---

## Appendix: v1.2.3 Hotfix Status (COMPLETED)

All v1.2.3 items are done. Included here for reference only:

- [x] `useMobile()` singleton shared signal (71 → 1 resize listener)
- [x] `useTempoSync()` / `useTenureSync()` singleton shared state
- [x] `SyncManager` listener dedup + activity spam fix
- [x] Pipeline store persistence gated behind `usePipelineStorePersistence()`
- [x] Prepare store persistence gated behind `PrepareApp` mount
- [x] Prepare store cross-tab sync moved to `startPrepareStoreSync()`
- [x] Prepare store lazy-init (removed module-load auto-init)
- [x] Prosper store persistence gated behind `ProsperView` mount
- [x] Apply store persistence gated behind `ApplyView` mount
- [x] `StorageEventBus` centralized (10 → 1 storage listener)
- [x] All 10 Tempo components migrated to `StorageEventBus`
- [x] NotificationBell polling removed (30s interval deleted)

---

## Appendix: v1.2.4 Hotfix Details (2026-05-17)

### Store Module-Load Race Condition Fix

**Status**: ✅ COMPLETED — hotfix deployed 2026-05-17

**Problem**: Pipeline/Prospect/Apply cards disappeared on page refresh. Root cause: stores loaded from `localStorage` at module-import time before `TacoSyncEngine` completed `init()`. This created a dual source of truth (IDB vs localStorage). Persistence effects then saved the empty defaults back, overwriting real data.

**Fix Applied**:
- [x] `src/lib/sync/sync-bridge.ts` — Added `onEngineReady()` callback (fires after `init()` completes)
- [x] `src/lib/sync/sync-engine.ts` — Added public `isInitialized` getter
- [x] `src/lib/storage/engine-solidjs-storage.ts` — Removed localStorage fallback (engine is sole source of truth)
- [x] `src/components/tenure/pipeline/store.ts` — Starts empty; loads lazily via `onEngineReady()`; merges with newer `updatedAt` winning
- [x] `src/components/tenure/prosper/store.ts` — Same lazy-loading fix
- [x] `src/components/tenure/apply/store.ts` — Same lazy-loading fix
- [x] `src/components/tenure/pipeline/store/notification-interactions.ts` — Same lazy-loading fix
- [x] `src/components/tenure/apply/stores/credits.store.ts` — Same lazy-loading fix
- [x] `src/components/tenure/TenureApp.tsx` — Removed premature `reloadFromStorage()` call
- [x] `CHANGELOG.md` — Added v1.2.4 section documenting fix
- [x] `docs/product/releases/RELEASE_v1.2.4.md` — Added Hotfix appendix

**Cross-Agent Rule**: Any future store MUST:
1. Start with empty state at module level (`createEmptyState()`)
2. Load data only inside `onEngineReady()` or component `onMount()`
3. Guard persistence effects with `_isDataLoaded` flag
4. Never fall back to `localStorage` — engine (IndexedDB) is the sole source of truth

**Remaining Stores Audited**: The following stores use `loadFromEngine` inside functions (not at module level) and are NOT affected by the race condition:
- `tempo/ledger/services/ledger.service.ts` — `getStorage()` called inside static methods
- `tempo/services/debrief-storage.service.ts` — `getAllDebriefs()` called inside instance methods
- `tempo/your-tempo/services/your-tempo-storage.service.ts` — `getStorage()` called inside static methods
- `tenure/apply/search-storage.ts` — loaded inside `ApplyView` `onMount()`
- `tenure/discover/RiasecAssessment.tsx` — loaded inside `onMount()` hook
- `tenure/prosper/services/salary-benchmark.service.ts` — loaded inside user-triggered functions
