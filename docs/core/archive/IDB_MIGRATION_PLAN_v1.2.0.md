# IndexedDB Migration Plan — v1.2.0

> **Status:** Planning — awaiting sign-off before execution
> **Target release:** v1.2.0 (IDB commitment release)
> **Direction:** Commit to IDB as the source of truth for synced data. Redesign `SyncManager` around async data providers. Keep Cloudflare R2 + Workers backend unchanged.
> **Supersedes:** Prior rollback proposal. Prior TACoSync Platform section of `docs/core/SYNC_ARCHITECTURE.md`.

**Key files:**
- `src/lib/sync/SyncManager.ts` — sync engine to be made async (1259 LOC, 6 `getData`/`setData` callsites)
- `src/lib/sync/types.ts` — callback type signatures to be updated
- `src/lib/sync/tenure-sync.ts` — data provider to be rewritten against IDB
- `src/lib/storage/idb.ts` — IDB layer (foundation; needs bug fixes)
- `src/lib/crypto/sensitive-fields.ts` — encryption config to extend to IDB
- `src/components/tenure/prepare/store.ts` — legacy store to be removed
- `src/components/tenure/prepare/store-idb.ts` — IDB-backed store, remains the canonical Prepare store
- `src/components/tenure/prepare/repository/resume-repository.ts` — Resume Repository (no behavior change, latent bug fixes only)

**Related:**
- `docs/core/SYNC_ARCHITECTURE.md` — master architecture doc (requires post-1.2.0 rewrite)
- `AGENTS.md` — User Data Protection + contract rules (requires post-1.2.0 update)

---

## Quick Reference

| Area | State Today | State After v1.2.0 |
| --- | --- | --- |
| `SyncManager<T>` callbacks | Synchronous (`() => T`, `(T) => void`) | **Asynchronous** (`() => Promise<T>`, `(T) => Promise<void>`) |
| Prepare data location | Split (localStorage via `store.ts` + IDB via `store-idb.ts`) | **IDB only** (`store-idb.ts` is canonical; `store.ts` removed) |
| Sync data provider for Prepare | Reads localStorage (stale post-migration) | Reads IDB |
| Sync push payload for Prepare | Stale / empty depending on which component user touched last | Correct: reads IDB, returns to server |
| Cross-tab IDB changes | Not propagated (BroadcastChannel round-trips localStorage) | Propagated via BroadcastChannel `DATA_CHANGED` + other tabs re-read IDB |
| Other Tenure datasets (Pipeline, Prosper, Discover, Apply) | localStorage | **Still localStorage** — migrated in v1.2.4+ (staged) |
| Tempo datasets | localStorage | **Still localStorage** — migrated in v1.2.6+ (staged) |
| Resume Repository | Works, has 3 latent init bugs | Works, bugs fixed |
| Dead IDB enum values (6) | Present, will throw on first use | Removed |
| Encryption of `masterResume` PII | Bypassed when data lives in IDB | **Restored** via new `createEncryptedIdbStore<T>()` wrapper |
| `isIdbAvailable()` / `isPrivateBrowsing()` | Broken (use un-created store) | Fixed |

---

## 1. Why This Plan Exists

A planning review on 2026-04-23 found that the IDB migration for Tenure's Prepare store is in a broken half-state: edits go to IDB, sync reads localStorage, pulls write localStorage, and the IDB-backed UI never re-reads after a pull. Ten confirmed issues, six risk scenarios, and a plausible data-loss path on fresh devices.

Two directions were considered:
1. **Rollback** — revert to localStorage, defer IDB work to v1.3+
2. **Commit forward** — make `SyncManager` async so IDB can be the source of truth

This plan follows direction 2. The rationale: the current half-state was caused by migrating storage without migrating the sync callback contract. Rolling back leaves the same architectural debt and re-introduces the bugs next time anyone touches IDB. Committing forward removes the debt permanently.

### 1.1 The Core Architectural Mismatch (To Be Eliminated)

`SyncManager<T>` uses synchronous callbacks:

```typescript
// File: src/lib/sync/types.ts (current)
export type GetDataCallback<T> = () => T;
export type SetDataCallback<T> = (data: T) => void;
```

IndexedDB is async. Six callsites in `SyncManager.ts` invoke these callbacks (327, 328, 521, 577, 844, 1016). All six must become awaitable. The `pushWithBeacon` path (line 840), which fires during `beforeunload`, is the hardest case — it cannot await. See §4.4.

---

## 2. Confirmed Issues (Findings Baseline)

Every issue below has a file:line reference and a mapping to a work item in §5.

| # | Issue | File:Line | Work Item |
| --- | --- | --- | --- |
| 2.1 | Sync reads localStorage while Prepare writes IDB | `tenure-sync.ts:152, 265`; `store-idb.ts:142, 329` | WI-2.1, WI-3.2 |
| 2.2 | Two live Prepare stores (localStorage + IDB) | `store.ts` + `store-idb.ts` both auto-init | WI-3.1, WI-3.2, WI-3.3 |
| 2.3 | localStorage never cleared post-IDB migration | `store-idb.ts:172-242` | WI-3.5 |
| 2.4 | `isRepositoryAvailable()` doesn't await `initIdb()` | `resume-repository.ts:512-531` | WI-6.1 |
| 2.5 | `isIdbAvailable()` / `isPrivateBrowsing()` use un-created store | `idb.ts:303, 464` | WI-6.2 |
| 2.6 | Six enum values declare un-created object stores | `idb.ts:37-43, 248-254` | WI-6.3 |
| 2.7 | BroadcastChannel handler round-trips localStorage | `SyncManager.ts:320-331` | WI-2.3 |
| 2.8 | `mutationHistory` lives in localStorage only (never written to IDB post-migration) | `store-idb.ts:172-242` | WI-3.4 |
| 2.9 | Master resume PII unencrypted when in IDB | `sensitive-fields.ts:85` | WI-5.1, WI-5.2 |
| 2.10 | AGENTS.md documents a "legacy localStorage bridge" that doesn't exist | `AGENTS.md` IDB table | WI-7.1 |

---

## 3. Scope Boundary: What v1.2.0 IS and IS NOT

### v1.2.0 IS
- **Async SyncManager.** `GetDataCallback<T>` and `SetDataCallback<T>` become `Promise`-returning. All 6 internal callsites await them.
- **IDB-backed Prepare data provider.** `tenure-sync.ts` reads/writes IDB for the 5 Prepare keys (`masterResume`, `variants`, `wizard`, `currentVariant`, `mutationHistory`).
- **`store.ts` deletion.** Legacy localStorage Prepare store removed. All 6 importing components switched to `store-idb.ts`.
- **Encryption wrapper for IDB.** `createEncryptedIdbStore<T>(store, sensitiveFields)` decorator. `tenure_prepare_master_resume` protected exactly as before.
- **Forward migration.** On first v1.2.0 boot: read all 5 Prepare keys from localStorage, write to IDB if newer, keep localStorage as read-only backup for 90 days.
- **Cross-tab IDB sync.** BroadcastChannel `DATA_CHANGED` message, receiving tabs await `getData()` which reads IDB.
- **Half-state resolution.** Users mid-migration today have split data. Per-key `updatedAt` merge: IDB wins if it has newer timestamps, else localStorage.
- **Latent IDB bug fixes.** WI-6.1, WI-6.2, WI-6.3.
- **Documentation rewrite.** `SYNC_ARCHITECTURE.md`, `AGENTS.md`, new `RELEASE_v1.2.0.md`.
- **Regression tests.** End-to-end, cross-tab, cross-device, encryption, rollout migration.

### v1.2.0 IS NOT
- IDB migration for Tenure Pipeline / Prosper / Discover / Apply (that's v1.2.4+)
- IDB migration for Tempo (that's v1.2.6+)
- Removal of the legacy localStorage backup (happens in v1.2.5)
- A new IDB versioning / migration framework (deferred until ≥3 stores need it)
- Changes to the R2 backend, Workers endpoints, or payload shape
- CRDT, field-level merge, or multiplayer sync (still future)

---

## 4. Architecture: The Async SyncManager

### 4.1 New Callback Signatures

```typescript
// File: src/lib/sync/types.ts (post-v1.2.0)
export type GetDataCallback<T> = () => Promise<T>;
export type SetDataCallback<T> = (data: T) => Promise<void>;
```

Both callbacks now return promises. All internal callsites in `SyncManager` await them. This is an **internal breaking change** — external `useTenureSync()` / `useTempoSync()` hook APIs do not change.

### 4.2 The Six Internal Callsites

Each must be updated:

| Line | Context | Update |
| --- | --- | --- |
| 327 | `handleBroadcastMessage` receives `DATA_CHANGED`, calls `getData()` then `setData()` | `async handleBroadcastMessage(...)`; `await this.getData()`; `await this.setData(freshData)` |
| 328 | Same as above | Same |
| 521 | `pull()` applies `result.data` via `setData()` | `await this.setData(result.data as T)` — already inside async method |
| 577 | `push()` reads snapshot via `getData()` | `const data = await this.getData()` — already inside async method |
| 844 | `pushWithBeacon()` reads data for `beforeunload` | **Special case — see §4.4** |
| 1016 | `isLocalDataEmpty()` reads data | Becomes `async isLocalDataEmpty(): Promise<boolean>` — see §4.3 |

### 4.3 `isLocalDataEmpty()` Goes Async (Contract-Critical)

This method is a **data-loss prevention gate** (per AGENTS.md Rule 3). It's called from three places that must handle async:

- `push()` line 598 — before auto-pulling on 409 conflict
- `resolveConflict()` line 884 — safety override when user picks "local" with empty data
- `checkAndSync()` line 439 — skip push on fresh device with empty local

All three call sites are already inside async methods, so awaiting is mechanically trivial. The functional risk: while `isLocalDataEmpty()` is awaiting IDB, another tab could write data. This introduces a TOCTOU (time-of-check-to-time-of-use) window. Mitigation:

1. The 409 auto-pull path (line 598) reads `isLocalDataEmpty()` once and acts. If the state changes mid-check, worst case is an unnecessary pull — never data loss.
2. The `resolveConflict` path (line 884) is user-initiated. UI should disable buttons during resolution.
3. The `checkAndSync` path (line 439) runs during poll. A concurrent write racing with this check would have been queued for the next poll anyway.

**Conclusion:** TOCTOU risks in the async rewrite are not user-visible data-loss risks. The existing `_isInitialSync` guard plus per-callsite analysis covers them.

### 4.4 `pushWithBeacon()`: The Unload Problem

`pushWithBeacon()` (line 840) fires on `beforeunload`. Browser constraints:
- `beforeunload` handlers cannot await
- `navigator.sendBeacon` doesn't support custom headers (we use `fetch({ keepalive: true })` instead)
- IDB reads inside an unload handler may or may not complete depending on browser

**Strategy: Maintain an in-memory snapshot.**

- `SyncManager` keeps a private `_lastSnapshot: T | null` field.
- After every successful `push()` and `pull()`, the snapshot is updated with the data that was actually synced.
- `pushWithBeacon()` uses `_lastSnapshot` (plus any dirty edits tracked via a separate `_pendingSinceLastSnapshot: Partial<T>` field populated by reactive effects).
- On unload, the beacon push sends `{..._lastSnapshot, ..._pendingSinceLastSnapshot}`.

This preserves the "push on blur" reliability without blocking on IDB. Complexity cost: ~80 LOC added to `SyncManager`. Alternative considered and rejected: skip beacon push entirely (acceptable data loss = last 30s of edits — unacceptable per AGENTS.md).

### 4.5 BroadcastChannel for IDB Writes

**Current behavior:** Writer broadcasts `LOCAL_DATA_CHANGED`. Receiver calls `getData()` (sync, reads localStorage) → `setData(freshData)` (sync, writes localStorage). Round-trip writes the same localStorage to localStorage — meaningless for IDB.

**New behavior:**
- Writer broadcasts `DATA_CHANGED` after every successful IDB write (done by the data provider, not `SyncManager` directly).
- Receiver in another tab has its reactive store (`store-idb.ts`) listen to BroadcastChannel. On receipt, it calls `reloadFromIdb()` which reads IDB and updates the SolidJS store.
- `SyncManager` continues to broadcast after its own pulls so other tabs pick up server data without each polling independently.

**Implementation detail:** The `store-idb.ts` storage-event listener for `tenure_sync_updated` is replaced by a BroadcastChannel listener on `taco-sync-tenure`. The synthetic `window.dispatchEvent(new StorageEvent(...))` in `tenure-sync.ts:338` is removed; BroadcastChannel replaces it.

### 4.6 Data Provider Shape

New `tenure-sync.ts` (simplified):

```typescript
// Mix of IDB (Prepare) and localStorage (everything else) during staged rollout
async function getTenureData(): Promise<TenureSyncData> {
  const [
    // Prepare (IDB)
    masterResume,
    variants,
    wizardState,
    currentVariantId,
    mutationHistory,
  ] = await Promise.all([
    prepareIdb.get('masterResume'),
    prepareIdb.get('variants'),
    prepareIdb.get('wizard'),
    prepareIdb.get('currentVariant'),
    prepareIdb.get('mutationHistory'),
  ]);

  // Everything else still localStorage (until v1.2.4+)
  return {
    masterResume, variants, wizardState, currentVariantId, mutationHistory,
    applications: loadFromStorage(STORAGE_KEYS.applications, []),
    profile: loadFromStorage(STORAGE_KEYS.profile, null),
    // ...remaining 14 localStorage-backed fields
  };
}

async function setTenureData(raw: TenureSyncData): Promise<void> {
  const data = validateTenureSyncData(raw);  // existing Zod layer

  // Prepare → IDB
  const prepareWrites: Promise<void>[] = [];
  if (data.masterResume !== undefined) prepareWrites.push(prepareIdb.set('masterResume', data.masterResume));
  if (data.variants !== undefined) prepareWrites.push(prepareIdb.set('variants', data.variants));
  // ...etc for 5 Prepare keys
  await Promise.all(prepareWrites);

  // Everything else → localStorage (existing saveToStorage calls)
  if (data.applications !== undefined) saveToStorage(STORAGE_KEYS.applications, data.applications);
  // ...etc for remaining fields

  // Cross-tab notification (replaces synthetic StorageEvent)
  broadcastChannel.postMessage({ type: 'DATA_CHANGED', source: 'pull' });
}
```

Note: Zod validation stays at the sync boundary. It still runs on the pulled payload before any write. No behavior change there.

### 4.7 Encryption Wrapper for IDB

New file: `src/lib/storage/encrypted-idb.ts`.

```typescript
export function createEncryptedIdbStore<T>(
  store: IdbStore<T>,
  sensitiveFieldPaths: string[]  // same dot-notation as sensitive-fields.ts
): IdbStore<T> {
  return {
    async get(key) {
      const raw = await store.get(key);
      if (raw === undefined) return undefined;
      return decryptFieldsByPath(raw, sensitiveFieldPaths);  // existing crypto lib
    },
    async set(key, value) {
      const encrypted = await encryptFieldsByPath(value, sensitiveFieldPaths);
      await store.set(key, encrypted);
    },
    // ...delegate rest to `store` with encrypt/decrypt as needed
  };
}
```

The `sensitive-fields.ts` registry gains a field indicating whether the config applies to `localStorage` or `indexeddb` (or both during transition). For v1.2.0, the `tenure_prepare_master_resume` config applies to IDB (key `masterResume` in `TenurePrepareData` store). LocalStorage-backed keys keep their existing wrapper via `solidjs-storage.ts`.

### 4.8 Beacon Path + Encryption

Because `pushWithBeacon` uses an in-memory snapshot (§4.4), and the snapshot was decrypted when read from IDB via `getData()`, the payload to R2 is plaintext JSON — same as today. No encryption-over-the-wire issue introduced.

---

## 5. Key Decisions (With Defaults)

These are load-bearing. If any default is wrong, the plan must be re-scoped.

| # | Decision | Default | Why Default | Impact if Changed |
| --- | --- | --- | --- | --- |
| D1 | Scope: all synced data or Prepare only | **Prepare only** | Proving async SyncManager on one domain first; Tempo/Pipeline/etc. migrate one per release | Big-bang = 3-4x scope, higher regression surface |
| D2 | Cross-tab mechanism | **BroadcastChannel** | Already used; designed for this; no localStorage coupling | `storage` event = extra localStorage write per IDB mutation |
| D3 | Migration strategy | **Forward-only with 90-day backup** | localStorage becomes read-only backup; deleted in v1.2.5. Clean source-of-truth cutover. | Dual-write = two sources of truth = new divergence class of bugs |
| D4 | Half-state user resolution | **IDB wins per-key on `updatedAt`** | Symmetric to rollback plan's merge logic; preserves work from both paths | "Server wins" loses user work done while bugs were present |
| D5 | IDB encryption | **Wrapper + ships in v1.2.0** | Data-at-rest regression is unacceptable per AGENTS.md | Ship plaintext on-device = regression worse than fixed bug |

---

## 6. Execution Plan (Ordered Work Items)

Each work item has a file target, a done definition, and explicit dependencies.

### Phase 1 — SyncManager Async Rewrite (P0, foundation)

#### WI-1.1: Update callback type signatures
- **File:** `src/lib/sync/types.ts`
- **Change:** `GetDataCallback<T> = () => Promise<T>`; `SetDataCallback<T> = (data: T) => Promise<void>`.
- **Done when:** Type definitions updated; type-check fails across codebase (expected — next WIs fix).
- **LOC:** ~4
- **Risk:** Zero (type-only).

#### WI-1.2: Rewrite `SyncManager` internal callsites
- **File:** `src/lib/sync/SyncManager.ts`
- **Changes:**
  - Line 327-328 (`handleBroadcastMessage`): make handler async, await both calls. Log and ignore errors (non-critical path).
  - Line 521 (`pull`): already async, add `await`.
  - Line 577 (`push`): already async, add `await`.
  - Line 1016 (`isLocalDataEmpty`): make method async, update callers at 439, 598, 884.
  - Line 844 (`pushWithBeacon`): replace with snapshot-based impl — see WI-1.3.
- **Done when:** All 6 callsites await the async callbacks. `pnpm type-check` passes. Existing sync tests pass against synchronous stub data providers (for backward-compat testing).
- **LOC:** ~50 modified
- **Risk:** Medium — changing async contracts in 6 places can leak promise-not-awaited bugs. Lint rule `@typescript-eslint/no-floating-promises` must be enforced.

#### WI-1.3: Implement in-memory snapshot for beacon path
- **File:** `src/lib/sync/SyncManager.ts`
- **Add:** Private fields `_lastSnapshot: T | null`, `_pendingSinceLastSnapshot: Partial<T> | null`. Update `_lastSnapshot` after successful `push()` and `pull()`. Expose `markDirty(partial: Partial<T>)` method called by data providers on every write.
- **Replace:** `pushWithBeacon()` reads `{..._lastSnapshot, ..._pendingSinceLastSnapshot}` synchronously — no IDB access.
- **Done when:**
  - Beacon path no longer calls `getData()` (does not await IDB during unload)
  - Unit test: write to IDB, trigger `beforeunload`, verify beacon payload contains the write
  - Unit test: snapshot empty before first sync → no beacon fires
- **LOC:** ~80 new
- **Risk:** Medium — snapshot drift from IDB is a new failure mode. Monitor in Phase 8.

#### WI-1.4: Rewrite `handleBroadcastMessage` for IDB
- **File:** `src/lib/sync/SyncManager.ts:320-343`
- **Change:**
  - Receiver path: `await this.getData()` then `await this.setData(freshData)` — BUT only if the broadcast carries `source: 'pull'`. If `source: 'local-write'`, the receiver does NOT re-apply via `setData` (which would no-op or write the same IDB again). Instead it just re-reads for its local reactive stores.
  - Actually simpler: `handleBroadcastMessage` no longer calls `setData`. It broadcasts to the app's `store-idb.ts` layer (via the existing reactive listener) and lets the UI re-read IDB directly.
- **Done when:** BroadcastChannel messages propagate cross-tab; verified by two-tab integration test.
- **LOC:** ~30 modified
- **Risk:** Medium — simplest fix is to remove the round-trip entirely.

#### WI-1.5: Enforce `no-floating-promises` lint rule
- **File:** `.eslintrc.*` / `eslint.config.*`
- **Change:** Add `@typescript-eslint/no-floating-promises: error` to TypeScript rules. Fix any existing violations.
- **Done when:** Rule active; `pnpm lint` passes with zero floating-promise warnings across `src/lib/sync/**`.
- **LOC:** Config + varies
- **Risk:** Low — should be on anyway; finds real bugs.

### Phase 2 — IDB Layer Bug Fixes (P0, blocks everything)

#### WI-2.1: Fix `isRepositoryAvailable()` init ordering
- **File:** `src/components/tenure/prepare/repository/resume-repository.ts:512-531`
- **Change:** Prepend `await initIdb();` before any store operation.
- **Done when:** Function awaits `initIdb()`; test: call in fresh context, returns `true`.
- **LOC:** ~2
- **Risk:** Zero.

#### WI-2.2: Fix `isIdbAvailable()` / `isPrivateBrowsing()`
- **File:** `src/lib/storage/idb.ts:303, 464`
- **Change:** Both probe against `IdbStoreName.RepositoryMeta` (always registered) with key `__availability_probe__`. Both await `initIdb()` first.
- **Done when:** Both return correct values in private-browsing and normal modes; tests added.
- **LOC:** ~40
- **Risk:** Low.

#### WI-2.3: Remove 6 unused IDB enum values + document contract
- **File:** `src/lib/storage/idb.ts:37-43`
- **Change:**
  - Remove `TenurePipelineData`, `TenureProsperData`, `TenureAssessmentData`, `TempoSessionData`, `TempoQueueData`, `TempoLedgerData`.
  - Add JSDoc comment above `IdbStoreName` enum documenting the three-step contract: (1) enum value, (2) add to `storesToCreate` in `initIdb()`, (3) bump `TACO_IDB_VERSION` if migration needed for existing users.
- **Done when:** Enum has 5 values; grep confirms zero usages of removed values; contract documented.
- **LOC:** ~15
- **Risk:** Zero (verified no consumers).

#### WI-2.4: Add `initIdb()` auto-call to `createStore()`
- **File:** `src/lib/storage/idb.ts:80`
- **Change:** Wrap each store operation (`get`, `set`, `delete`, etc.) to await `initIdb()` before running. Cost: single promise check per op after init completes (negligible).
- **Done when:** Any store op after `createStore()` works without prior explicit `initIdb()` call.
- **LOC:** ~30
- **Risk:** Low — removes a class of "forgot to init" bugs permanently.

### Phase 3 — Prepare Data Provider Rewrite (P0)

#### WI-3.1: Rewrite `tenure-sync.ts` data provider to async + IDB for Prepare
- **File:** `src/lib/sync/tenure-sync.ts`
- **Changes:**
  - `getTenureData` becomes async.
  - 5 Prepare keys (`masterResume`, `variants`, `wizardState`, `currentVariantId`, `mutationHistory`) read from IDB via a new module-level `prepareIdb` handle (wrapping `TenurePrepareData` store with encryption — see WI-5.1).
  - Remaining 16 keys still `loadFromStorage` (localStorage).
  - `setTenureData` becomes async; 5 Prepare keys written to IDB; rest to localStorage.
  - Synthetic `StorageEvent` dispatch at line 338 replaced by `broadcastChannel.postMessage({ type: 'DATA_CHANGED', source: 'pull' })` (channel obtained from `SyncManager`).
- **Done when:**
  - Type-check passes (matches new async callback signatures from WI-1.1)
  - Sync push after Prepare edit contains Prepare data (integration test)
  - Sync pull writes Prepare data to IDB, UI re-renders within 500ms (integration test)
- **LOC:** ~150 modified
- **Risk:** High — this is the critical path. Heavy test coverage required.

#### WI-3.2: Make `store-idb.ts` the canonical Prepare store
- **File:** `src/components/tenure/prepare/store-idb.ts`
- **Changes:**
  - Replace synthetic `StorageEvent` listener at lines 388-398 with BroadcastChannel listener on `taco-sync-tenure` channel.
  - Export the store as `prepareStore` (same name as legacy); deprecate the `prepareStoreV2` alias.
  - Remove the legacy `store.ts` import fallback logic if present.
- **Done when:**
  - BroadcastChannel listener active; cross-tab IDB changes propagate
  - Default export name `prepareStore`; legacy alias present for one release with deprecation warning
- **LOC:** ~40 modified
- **Risk:** Medium.

#### WI-3.3: Switch all components from `store.ts` to `store-idb.ts`
- **Files (6):**
  - `src/components/tenure/prepare/components/ParseReviewPanel.tsx`
  - `src/components/tenure/prepare/components/ResumeUploader.tsx`
  - `src/components/tenure/prepare/components/SkillsViewer.tsx`
  - `src/components/tenure/prepare/components/RepositoryView.tsx`
  - `src/components/tenure/prosper/components/DashboardView.tsx`
  - `src/components/tenure/prosper/components/YourWorthView.tsx`
- **Change:** `import { prepareStore } from '.../prepare/store'` → `import { prepareStore } from '.../prepare/store-idb'` (or through the re-export).
- **Done when:**
  - No component imports from `./store` (the legacy file)
  - Type-check passes (API surface of `store-idb` matches or extends `store`)
  - Manual smoke test of each component: edit, save, verify persistence
- **LOC:** ~12 (imports)
- **Risk:** Medium — subtle behavioral differences between stores may surface.

#### WI-3.4: Extend `store-idb.ts` to own `mutationHistory`
- **File:** `src/components/tenure/prepare/store-idb.ts`
- **Change:** Currently `mutationHistory` is read from localStorage during initial migration but never persisted back to IDB. Add it to:
  - The `IDB_KEYS` map
  - The `initPrepareStore` load sequence
  - The `scheduleIdbSave` write sequence
  - The `reloadFromIdb` reload sequence
  - `resetAll` cleanup
- **Done when:** Mutation history persists to IDB on write; reloads from IDB on init; syncs via new data provider.
- **LOC:** ~30
- **Risk:** Low.

#### WI-3.5: Delete `store.ts`
- **File:** `src/components/tenure/prepare/store.ts` (DELETE)
- **Change:** Remove the file entirely after WI-3.3 is complete.
- **Done when:**
  - File deleted
  - `pnpm type-check && pnpm lint && pnpm test:run` all green
  - No remaining references
- **Dependencies:** WI-3.3 must land first
- **Risk:** Low post-dependency.

### Phase 4 — Forward Migration & Half-State Resolution (P0)

#### WI-4.1: Build per-key `updatedAt` merge migration utility
- **File to create:** `src/lib/storage/migrate-prepare-to-idb.ts`
- **Purpose:** On first v1.2.0 boot: read each of 5 Prepare keys from both localStorage and IDB. For each key:
  - If only localStorage has it → copy to IDB
  - If only IDB has it → no-op (IDB already has canonical data)
  - If both have it → compare `updatedAt` timestamps; newer wins; write winner to IDB
  - Always back up localStorage value to `{key}_pre_v1_2_0_backup` before any change
  - Leave localStorage unchanged (read-only backup until v1.2.5)
- **Add:** Set completion flag `tenure_v1_2_0_migration_completed` with timestamp.
- **Done when:**
  - Function exists, fully tested (see WI-7.3)
  - Backups are made before any write
  - Idempotent (re-running is a no-op)
- **LOC:** ~200 production + ~300 tests
- **Risk:** High — data-preservation gate.

#### WI-4.2: Wire migration into Tenure app init
- **File:** `src/components/tenure/TenureApp.tsx`
- **Change:**
  - In `onMount`, before any store initializes, check `localStorage.getItem('tenure_v1_2_0_migration_completed')`.
  - If null, show blocking overlay "Migrating your data — this happens once." Run migration. Await. Clear overlay.
  - On migration error: log, show toast "Migration couldn't complete — please contact support", **do not set completion flag**, continue app boot with existing data.
- **Done when:**
  - Migration runs exactly once per device
  - Overlay visible during run
  - Failure mode preserves both localStorage and IDB as-is
- **LOC:** ~40
- **Risk:** Medium — must complete before sync init; `_isInitialSync` guard + `isLocalDataEmpty()` in SyncManager covers race cases.

#### WI-4.3: Feature flag the migration
- **File:** `src/lib/feature-flags.ts` (or equivalent)
- **Flag:** `enable_prepare_idb_migration` — default `false` until WI-7.x tests pass; flip to `true` for v1.2.0 release.
- **Done when:** Flag exists; migration is gated behind it.
- **Risk:** Low.

### Phase 5 — IDB Encryption (P0)

#### WI-5.1: Build `createEncryptedIdbStore<T>()` wrapper
- **File to create:** `src/lib/storage/encrypted-idb.ts`
- **Purpose:** Wrap any `IdbStore<T>` with transparent field-level encryption using the same path-based crypto as `sensitive-fields.ts`.
- **Done when:**
  - Function `createEncryptedIdbStore<T>(store, fieldPaths)` exists
  - Reuses existing `encryptFieldsByPath` / `decryptFieldsByPath` from `src/lib/crypto/`
  - All `IdbStore<T>` methods covered (get, set, getMany, setMany, values, entries)
  - Unit tests: round-trip encryption, wrong paths ignored, decrypt failure fails loud (doesn't return plaintext)
- **LOC:** ~180 production + ~200 tests
- **Risk:** High — crypto bugs = silent data loss or plaintext leaks.

#### WI-5.2: Extend `sensitive-fields.ts` to support IDB targets
- **File:** `src/lib/crypto/sensitive-fields.ts`
- **Change:** Add `storage: 'localStorage' | 'indexeddb'` field to `SensitiveFieldConfig`. Default `'localStorage'` for backward compat. `tenure_prepare_master_resume` config gains `storage: 'indexeddb', idbStoreName: 'TenurePrepareData', idbKey: 'masterResume'`.
- **Done when:**
  - Type updated
  - Prepare master resume config points at IDB
  - Test: `sensitive-fields.ts` registry validates that every IDB target actually exists in the enum
- **LOC:** ~30
- **Risk:** Low.

#### WI-5.3: Wire encrypted IDB store into `tenure-sync.ts`
- **File:** `src/lib/sync/tenure-sync.ts` + `src/components/tenure/prepare/store-idb.ts`
- **Change:** The module-level `prepareIdb` handle becomes `createEncryptedIdbStore(rawPrepareStore, ['masterResume.parsedSections.contact.email', ..., 'masterResume.rawText'])` based on the sensitive-fields config.
- **Done when:**
  - All writes to the Prepare IDB store transparently encrypt sensitive fields
  - Reads transparently decrypt
  - Snapshot unit test: write a resume, inspect raw IDB value, verify sensitive fields are encrypted
- **Dependencies:** WI-5.1, WI-5.2, WI-3.1
- **Risk:** Medium — integration point between crypto, IDB, and sync.

### Phase 6 — Resume Repository Stabilization (P1, bundled w/ Phase 2)

#### WI-6.1: Through WI-6.3 — covered in Phase 2 (WI-2.1 through WI-2.3)

(Numbering reserved for Phase 2 cross-reference.)

### Phase 7 — Tests & Validation (P0)

#### WI-7.1: Async SyncManager unit tests
- **File:** `src/test/sync.test.ts`
- **Add scenarios:**
  - Mock async getData/setData, verify push/pull awaits correctly
  - Mock a slow getData (500ms), verify poll doesn't fire a second push concurrently
  - Mock getData that throws, verify error handled without corrupting state
  - Beacon path: write to stubbed IDB, trigger beforeunload, verify snapshot payload
  - `isLocalDataEmpty()` async: empty data → empty; populated data → not empty; error during read → returns false (fail-safe)
- **Done when:** All scenarios pass; coverage of SyncManager.ts > 80%.
- **LOC:** ~400 test.
- **Risk:** Value > risk.

#### WI-7.2: Cross-tab IDB propagation test
- **File:** `src/test/cross-tab-idb.test.ts`
- **Scenario:** Mock two SyncManager instances in the same test (simulating two tabs). Write to Tab A's IDB, broadcast, verify Tab B's store reflects the change within one tick.
- **Done when:** Test passes; <100ms cross-tab propagation.
- **LOC:** ~150 test.

#### WI-7.3: Migration utility tests (5 scenarios)
- **File:** `src/test/prepare-v1.2.0-migration.test.ts`
- **Scenarios:**
  - Fresh device (no data) → migration no-op; completion flag set
  - localStorage populated, IDB empty → IDB populated; backups made; completion flag set
  - localStorage old, IDB newer → IDB unchanged; localStorage backed up; completion flag set
  - localStorage newer, IDB old → IDB updated to match localStorage; backups made; completion flag set
  - Both populated same data → no-op (idempotency); completion flag set
  - IDB throws on read → migration aborts; completion flag **not** set; both data sources untouched
- **Done when:** All 6 scenarios pass.
- **LOC:** ~400 test.

#### WI-7.4: Encryption integration test
- **File:** `src/test/crypto.test.ts`
- **Add scenario:**
  - Save a MasterResume with PII via `prepareStore.updateMasterResume(...)`
  - Read raw IDB value bypassing the wrapper
  - Assert `parsedSections.contact.email`, `.phone`, `.address`, `.linkedin`, `.github`, `.portfolio`, `parsedSections.summary`, and `rawText` are encrypted payloads (match `EncryptedPayload` shape)
  - Assert non-sensitive fields (experience, education) are plaintext
  - Round-trip: read via wrapper, verify plaintext matches original
- **Done when:** Test passes; fails if encryption bypassed.
- **LOC:** ~120 test.

#### WI-7.5: End-to-end cross-device test (manual QA)
- **Owner:** QA
- **Scenario:**
  - Device A: fresh install of v1.2.0, seed Prepare data, sync
  - Device B: log in, verify all Prepare data visible in `PrepareApp`
  - Device A: edit master resume contact email, AI-mutate a variant
  - Device B: within 30s, see updated email and new variant
  - Device B: open two tabs, edit in tab 1, verify tab 2 reflects change within 1s
  - Both devices: verify Resume Repository versions are NOT shared (device-local)
- **Done when:** All checkpoints pass on staging.

### Phase 8 — Documentation (P0)

#### WI-8.1: Rewrite `docs/core/SYNC_ARCHITECTURE.md`
- **File:** `docs/core/SYNC_ARCHITECTURE.md`
- **Changes:**
  - Update section "Two Push Strategies" to describe async callbacks
  - Rewrite "Sync Flow" to show IDB reads/writes for Prepare (localStorage for others)
  - Replace the "TACoSync Platform (Phase 1)" section with an accurate state: SnapshotHistoryEngine powers Resume Repository (device-local). Sync provider is hybrid (IDB for Prepare, localStorage for rest). Staged migration per release.
  - Add new subsection "Async Data Providers" documenting the callback contract.
  - Add new subsection "IDB Encryption" documenting `createEncryptedIdbStore`.
  - Remove claim of "legacy localStorage bridge" — replace with accurate description of forward migration.
- **Done when:** Doc matches shipped reality; no false claims.

#### WI-8.2: Update `AGENTS.md`
- **File:** `AGENTS.md`
- **Changes:**
  - localStorage User Data table: mark 5 Prepare keys as `Synced: No (migrated to IDB in v1.2.0 — see tenure:prepare:data)`. Keep as read-only backup until v1.2.5.
  - IndexedDB User Data table: `tenure:prepare:data` row becomes `Synced: Yes`. Remove footnote about "legacy localStorage bridge" — replace with accurate description.
  - Data-Loss Prevention Contract: Rule 1 "Writer Notifies" clarified to say notify works regardless of IDB or localStorage. Rule 2 "Reader Reactive" clarified to say BroadcastChannel replaces `storage` event for IDB-backed keys.
  - Add new rule 6: "Encryption Follows Storage" — sensitive fields registered in `sensitive-fields.ts` must be encrypted regardless of whether the key lives in localStorage or IDB.
- **Done when:** Doc matches shipped reality.

#### WI-8.3: Create `docs/product/releases/RELEASE_v1.2.0.md`
- **File to create:** `docs/product/releases/RELEASE_v1.2.0.md`
- **Sections:**
  - What's New: Async SyncManager, IDB-backed Prepare data, improved cross-tab sync
  - What's Fixed: Data divergence on pulls, encryption regression, Resume Repository init bugs
  - Migration Notes: One-time automatic migration on first boot. 90-day localStorage backup.
  - Breaking Changes: Internal (`SyncManager<T>` callback types now async). External: none.
  - ~~For Next Release (v1.2.3): Pipeline/Prosper IDB migration.~~
  - **v1.2.3 re-scoped to performance hotfix** — see `docs/product/releases/RELEASE_v1.2.3.md`
  - Pipeline/Prosper IDB migration moved to v1.2.4
- **Done when:** Release doc exists and links from CHANGELOG.md.

### Phase 9 — Monitoring & Cleanup

#### WI-9.1: Post-ship monitoring (first 7 days)
- **Metrics:**
  - Migration completion rate (target: >99% of active users within first session)
  - Migration error rate (target: <0.1%)
  - Sync push success rate post-migration (must match pre-migration baseline ±1%)
  - Sync pull success rate (must match pre-migration baseline ±1%)
  - Client-reported data-loss tickets (target: 0)
- **Failure response:** If error rate >1%, hotfix before expanding scope to v1.2.4.

#### WI-9.2: Remove localStorage backup (v1.2.7, ~90 days later)
- **Action:** Delete the 5 Prepare localStorage keys + backups. Remove migration utility. Remove completion-flag check.
- **Done when:** Users have had 90 days to hit the migration path; monitoring shows zero migration-related issues.

---

## 7. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Async rewrite leaks unawaited promises | Medium | High | `no-floating-promises` lint rule (WI-1.5); code review required on all `SyncManager` changes |
| Beacon path drops data during unload | Low | Medium | In-memory snapshot (§4.4); unit test for unload scenario (WI-7.1) |
| `isLocalDataEmpty` TOCTOU race | Very Low | Medium | Per-callsite analysis (§4.3); fails safe (returns `false` on error) |
| Migration fails mid-flight | Low | High | Backups made before any write (WI-4.1); completion flag only set on success; failure leaves both stores untouched |
| Cross-tab IDB changes don't propagate | Medium | Medium | BroadcastChannel integration test (WI-7.2); manual QA (WI-7.5) |
| Encryption wrapper bug leaks plaintext to IDB | Low | Critical | Unit tests verify raw IDB contents (WI-7.4); crypto path reviewed by 2+ engineers |
| Encryption wrapper decrypt failure returns garbage | Low | High | Fail loud, not silent — decrypt errors throw (WI-5.1) |
| Pull writes to IDB while UI is reading | Medium | Low | SolidJS reactivity re-renders on next microtask; temporary stale UI (<100ms) is acceptable |
| Resume Repository continues to work during async rewrite | High | Low (feature already isolated) | No code changes to Repository API surface; only latent init bug fixes |
| User on staging tests v1.2.0, migration completes, rolls back to v1.1.2 | Low | High | Migration keeps localStorage as read-only backup; rollback to v1.1.2 reads localStorage and works. Documented in RELEASE_v1.2.0 notes. |
| Sync payload size grows (encrypted fields are bigger) | Medium | Low | Field-level encryption adds ~1.3x to encrypted bytes; payload still <1MB; no R2 cost impact |

---

## 8. Staged Rollout Roadmap (Post v1.2.0)

v1.2.0 proves the async pipeline. Subsequent releases migrate one domain at a time:

| Release | Migrates | Owner | Size | Status |
| --- | --- | --- | --- | --- |
| **v1.2.0** | Tenure Prepare (5 keys) | This plan | ~2 weeks eng | **Shipped** |
| **v1.2.3** | **Performance hotfix** — listener accumulation, duplicate sync subscriptions, module-scoped persistence effects | `RELEASE_v1.2.3.md` | ~3 days eng | **In Progress** |
| v1.2.4 | Tenure Pipeline + Prosper (12 keys) | Follow-up plan | ~1.5 weeks | Planned |
| v1.2.5 | Tenure Discover + Apply (5 keys) | Follow-up plan | ~1 week | Planned |
| v1.2.6 | Tempo Session + Queue + Ledger | Follow-up plan | ~2 weeks | Planned |
| v1.2.7 | Remove legacy localStorage backups from v1.2.0 | Cleanup | ~3 days | Planned |
| v1.3.0 | Tempo Profile + Settings + Your Tempo + remaining keys + WASM hot-path integration | Follow-up plan | ~2 weeks | Planned |

**Each release reuses the migration utility pattern from WI-4.1** — one per domain, with per-key `updatedAt` merge. Each adds a new `IdbStoreName` enum value + `storesToCreate` entry + `TACO_IDB_VERSION` bump.

---

## 9. Definition of Done for v1.2.0

All of the following must be true before ship:

- [ ] Phase 1 complete — async SyncManager callbacks; all 6 callsites updated; `no-floating-promises` lint enforced
- [ ] Phase 2 complete — IDB layer bugs fixed; dead enum values removed; `createStore` auto-inits
- [ ] Phase 3 complete — async data provider for Prepare + IDB; `store.ts` deleted; 6 components switched
- [ ] Phase 4 complete — migration utility built, tested, wired into app init, feature-flagged
- [ ] Phase 5 complete — IDB encryption wrapper shipping; Prepare master resume PII encrypted in IDB
- [ ] Phase 7 complete — all regression tests green in CI (`pnpm validate`); manual QA checklist executed on staging
- [ ] Phase 8 complete — `SYNC_ARCHITECTURE.md`, `AGENTS.md`, `RELEASE_v1.2.0.md` all updated
- [ ] No new `console.*` warnings/errors in production build
- [ ] Manual cross-device test passes (WI-7.5)
- [ ] Migration feature flag flipped to `true`
- [ ] CHANGELOG.md updated
- [ ] VERSION bumped to 1.2.0
- [ ] On-call coverage planned for 48hrs post-deploy

---

## 10. Open Questions (Non-Blocking but Tracked)

1. **Should `AppendLogEngine` and `EntityCrudEngine` ship in v1.2.0 docs?** They exist, are tested, but have zero consumers. Options: (a) remove them, (b) keep them undocumented until v1.2.4 when Pipeline could use them, (c) document as "Phase 1, internal only". **Default: (b) — defer documentation to when they have a real consumer.**

2. **Do we need a formal IDB migration framework now or later?** `TACO_IDB_VERSION` is a single integer. No real version-to-version migration logic exists. We'll have ≥3 stores after v1.2.4. **Default: build the framework in v1.2.4 when it becomes necessary.**

3. **Should `SyncManager` expose `onDataLoaded(callback)` for the initial IDB load?** Currently consumers race against the IDB init. The `_isInitialSync` guard covers the push side but not read side. **Default: add in v1.2.4 if races are observed.**

4. **Should `setData` be atomic across all keys it writes?** Currently a pull that writes 5 IDB keys + 16 localStorage keys is not transactional. A failure halfway through leaves data partially updated. **Default: accept for v1.2.0; revisit when all keys are in IDB (then wrap in a single IDB transaction).**

---

## 11. Sign-Off Checklist

Before execution begins:

- [ ] Eng lead approves D1-D5 decisions (§5)
- [ ] Security approves `createEncryptedIdbStore` design (WI-5.1)
- [ ] QA commits to manual checklist owners (WI-7.5)
- [ ] Product approves migration UX (overlay text, release notes)
- [ ] On-call coverage planned

**Execution does not start until all checkboxes above are filled.**
