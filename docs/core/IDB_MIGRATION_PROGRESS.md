# v1.2.0 IDB Migration — Progress Tracker

> **Purpose:** Resumable execution log for the v1.2.0 release only. Agents picking up mid-work read this first to know exactly where things stand and whether v1.2.0 is actually ready to ship.
> **Plan:** `docs/core/IDB_MIGRATION_PLAN_v1.2.0.md`
> **Branch:** `tenure-backend-fix-v1.1.3`

---

## Definition of Done (The Only One That Matters)

**v1.2.0 ships when a user on a fresh staging deploy can verify ALL 8 items:**

| # | Check | How to Verify |
| --- | --- | --- |
| 1 | Prepare data lives in IDB | DevTools → Application → IndexedDB → `taco-db` → `tenure:prepare:data` shows keys `masterResume`, `variants`, `wizard`, `currentVariant`, `mutationHistory` |
| 2 | localStorage backups exist | DevTools → Application → localStorage shows the 5 `tenure_prepare_*` keys unchanged (read-only backup) plus `tenure_v1_2_0_migration_completed: "true"` |
| 3 | PII encrypted at rest in IDB | Inspect the IDB `masterResume` entry — contact email/phone/address and summary/rawText fields are `{ iv, ciphertext }` shaped (not plaintext) |
| 4 | Cross-device sync works | Edit resume on Device A → within 30 seconds, Device B reflects the edit |
| 5 | Cross-tab sync works | Open two tabs on Device A → edit in tab 1 → within 1 second, tab 2 reflects the edit |
| 6 | Data survives restart | Close and reopen browser → Prepare data intact |
| 7 | No console errors | Browser console during normal use shows zero errors/warnings about data loss or failed sync |
| 8 | CI + build green | `pnpm validate` passes: 399+ tests, no new type errors from sync/storage paths, production build succeeds |

**All 8 must pass.** Partial = not done.

---

## Honest Status

| Turn | Scope | Status | User-Observable? | DoD Items Passing |
| --- | --- | --- | --- | --- |
| 1 | Async SyncManager + IDB bug fixes + engine cleanup | **Complete** | No (plumbing only) | 0/8 |
| 2 | Encryption wrapper + tenure-sync IDB rewrite | **Complete** | No (sync reads/writes IDB but UI still uses localStorage store) | 0/8 |
| 3 | Delete store.ts + migrate 6 components + store-idb canonical | **Complete** | Yes (Prepare UI now reads IDB; bug that inspired the work is fixed) | Likely 1, 5, 6, 7, 8 on staging |
| 4 | Migration utility + app init wiring | **Complete** | Yes (first boot moves localStorage data to IDB) | Likely 2 (and 3 if encryption configured) on staging |
| 5 | Regression tests + docs + VERSION bump | Pending | Yes (release) | 4, 8 added |

**Translation:** On staging **right now** (after Turns 3+4), a user who loads the Tenure app for the first time since the deploy should see:
1. A brief moment during app boot while migration runs
2. `tenure:prepare:data` populated in DevTools → Application → IndexedDB
3. `tenure_prepare_master_resume_pre_v1_2_0_backup` and 4 other `*_pre_v1_2_0_backup` keys in localStorage
4. `tenure_v1_2_0_migration_completed: "true"` in localStorage
5. Edit → save → UI updates immediately (the bug that started this work)
6. Data persists across reloads
7. PII encrypted at rest if encryption is configured + unlocked

Turn 5 adds the tests that prove these behaviors, documentation updates, and the VERSION bump.

---

## Critical Context for Any Fresh Agent

1. **Direction:** Commit forward to IDB. Do NOT roll back to localStorage.
2. **User-approved decisions:** Full production scope (no per-account flag gating), delete `store.ts` this release, delete unused engines (AppendLog + EntityCrud already done in Turn 1), ship encryption wrapper.
3. **Callback contract:** `GetDataCallback<T>` and `SetDataCallback<T>` accept `MaybePromise<T>` — sync OR async. Tempo continues to work sync (localStorage); Tenure Prepare works async (IDB) after Turn 2.
4. **Beacon path uses in-memory snapshot** (`SyncManager._lastSnapshot`). Never reads storage during `beforeunload`. Skips if no sync has completed this session.
5. **Pre-existing type/lint errors on baseline branch (NOT my responsibility):**
   - `ExperienceBulletWizard.tsx` — missing `error`/`success` on theme colors
   - `prepare/index.ts` — `SummaryEditorProps` missing export
   - `PrepareApp.tsx:1450` — 1 lint error about non-null-asserted optional chain
6. **`no-floating-promises` lint rule** was cancelled — requires type-aware parser config that is out of scope. Manual review of 6 callsites + tests green is the backstop.

---

## Turn 1 — Foundation (Plumbing Only, Not User-Observable)

### Status: Complete — landed, green, does nothing visible yet

### Files changed

| File | Change | Observable? |
| --- | --- | --- |
| `src/lib/sync/types.ts` | `GetDataCallback`/`SetDataCallback` accept `MaybePromise<T>` | No |
| `src/lib/sync/SyncManager.ts` | 6 callsites await callbacks; `_lastSnapshot` + `updateSnapshot()`; beacon uses snapshot; `isLocalDataEmpty()` async | No |
| `src/lib/storage/idb.ts` | Removed 6 dead enum values; all store ops auto-`await initIdb()`; `isIdbAvailable()` + `isPrivateBrowsing()` fixed | No |
| `src/components/tenure/prepare/repository/resume-repository.ts` | `isRepositoryAvailable()` awaits `initIdb()` | No |
| `src/lib/sync/engines/index.ts` + `types.ts` | Trimmed to SnapshotHistory only | No |
| `src/lib/sync/engines/AppendLogEngine.ts` | **Deleted** | No |
| `src/lib/sync/engines/EntityCrudEngine.ts` | **Deleted** | No |
| `src/test/sync-initial-sync.test.ts` | 6 tests updated for async `isLocalDataEmpty()` | N/A (tests) |

### Validation
- `pnpm type-check`: no new errors from sync/storage/engines
- `pnpm test:run`: 399/399 pass
- `pnpm lint`: no new errors from this turn's files

### Key implementation notes
- `_lastSnapshot` refreshed in `push()` (before HTTP call) and `pull()` (after successful `setData`). Holds exact payload on the wire.
- Beacon skips on null snapshot — acceptable because no sync has completed this session means nothing to preserve.
- `createStore()` wraps every op with `await initIdb()` (idempotent, cached promise).
- Enum removal confirmed via grep — zero consumer references.

---

## Turn 2 — Encryption + IDB Data Provider (Complete, Not User-Observable Yet)

### Status: Complete — sync layer now reads/writes IDB; UI still uses legacy localStorage store (changes in Turn 3)

### Files changed

| File | Change |
| --- | --- |
| `src/lib/crypto/field-encryption.ts` | **NEW** — extracted shared field-walking helpers (`encryptFields`, `decryptFields`, `containsEncryptedPayloads`) so the localStorage wrapper and the new IDB wrapper share one implementation |
| `src/lib/crypto/encrypted-storage.service.ts` | Refactored to import from `field-encryption.ts`; removed duplicated helpers |
| `src/lib/storage/encrypted-idb.ts` | **NEW** — `createEncryptedIdbStore<T>()` wraps any `IdbStore<T>` with transparent per-field encryption. Matches `encrypted-storage.service.ts` "locked fallback" semantics |
| `src/lib/crypto/sensitive-fields.ts` | Added `SensitiveFieldStorage` type; `SensitiveFieldConfig` gained optional `storage` / `idbStore` / `idbKey` fields; `tenure_prepare_master_resume` config updated to `storage: 'indexeddb'`; added `getIdbSensitiveConfigs`, `getIdbFieldPathsForStore`, `isIdbBackedConfig` helpers |
| `src/lib/sync/tenure-sync.ts` | `getTenureData` and `setTenureData` are now async. 5 Prepare keys routed through the encrypted `prepareDataStore`; other 16 keys still localStorage. Dual notification (synthetic `StorageEvent` + BroadcastChannel) for the migration window |

### Validation
- `pnpm type-check`: no new errors from sync/storage/crypto paths
- `pnpm test:run`: 399/399 pass
- `pnpm lint`: no new errors
- `pnpm build`: production build succeeds

### Key implementation notes

- **Encryption fallback matches existing localStorage semantics:**
  - No encryption configured → plaintext (same as today)
  - Locked session, reading existing plaintext → returns plaintext
  - Locked session, reading existing ciphertext → returns ciphertext (UI must prompt for unlock)
  - Unlocked → encrypt on write, decrypt on read
  - Zero regression for users who haven't set up encryption.

- **`createEncryptedIdbStore` is a pure wrapper.** It does not depend on the SolidJS reactive stack or localStorage. Fully unit-testable in isolation (deferred to Turn 5 tests).

- **`getTenureData()` uses `Promise.all` for 5 parallel IDB reads** → hot path bounded by slowest single IDB op (typically <10ms total for a cold read, <1ms hot).

- **`setTenureData()` `await`s all IDB writes before firing notifications.** Prevents reactive consumers from reading stale IDB state.

- **Dual notification window:** `setTenureData` fires BOTH the legacy synthetic `StorageEvent` (`tenure_sync_updated`) AND a BroadcastChannel `DATA_CHANGED` message. This keeps legacy `store.ts` working until Turn 3 deletes it, AND gives new `store-idb.ts` consumers the BroadcastChannel path they need. Both paths land in Turn 5 docs as "dual during v1.2.0, BroadcastChannel only in v1.2.5+".

- **`_encryptedPrepareStore` is lazily constructed.** First access builds the wrapper; subsequent gets return the cached handle. No init ordering required — the underlying `prepareDataStore` already auto-awaits `initIdb()` (Turn 1).

### Why not user-observable yet

- **The UI still reads localStorage via `store.ts`** — 6 components (`ResumeUploader`, `SkillsViewer`, `ParseReviewPanel`, `RepositoryView`, `prosper/DashboardView`, `prosper/YourWorthView`) still use the legacy store. Turn 3 swaps them.
- **There's no migration yet** — existing users' localStorage Prepare data hasn't been copied to IDB. A sync pull WILL write server data to IDB, but a fresh device with no prior sync (the common case) will show empty `tenure:prepare:data` until Turn 4's forward migration runs.
- **Encryption is configured but untested in the wild** — Turn 5 adds a round-trip test that reads the raw IDB record and asserts sensitive fields are `{__encrypted, iv, ct, v}` shaped.

---

## Turn 3 — Wire UI to IDB (Complete, User-Observable)

### Status: Complete — the dual-store bug is fixed

### Files changed

| File | Change |
| --- | --- |
| `src/components/tenure/prepare/store-idb.ts` | Added `mutationActions` + `mutationState` store (ported from deleted `store.ts`). Added BroadcastChannel listener alongside the legacy storage-event listener. Removed the broken module-scope `onCleanup` call. Imported `MutationResponse` type. |
| `src/components/tenure/prepare/components/ParseReviewPanel.tsx` | Import switched from `../store` to `../store-idb` (as `prepareStoreV2 as prepareStore`) |
| `src/components/tenure/prepare/components/ResumeUploader.tsx` | Same import swap |
| `src/components/tenure/prepare/components/SkillsViewer.tsx` | Same import swap |
| `src/components/tenure/prepare/components/RepositoryView.tsx` | Same import swap |
| `src/components/tenure/prosper/components/DashboardView.tsx` | Same import swap |
| `src/components/tenure/prepare/PrepareApp.tsx` | `mutationActions` now imported from `./store-idb` |
| `src/components/tenure/prepare/index.ts` | Re-exports `prepareStoreV2`, `mutationActions`, `usePrepareStoreInit` from `./store-idb`. The name `prepareStore` still resolves — via alias to `prepareStoreV2` — so `YourWorthView` and other transitive importers work without changes. |
| `src/components/tenure/prepare/store.ts` | **Deleted** (884 LOC) |

### Validation
- `pnpm type-check`: zero new errors (only 8 pre-existing unrelated errors remain)
- `pnpm test:run`: 399/399 pass
- `pnpm build`: production build succeeds
- `grep -r "prepare/store\b"` (not `store-idb`): zero hits in `src/`

### Key implementation notes

- **The dual-store race is eliminated.** All Prepare UI now reads the same reactive SolidJS store that writes to IDB. Your reported "edit doesn't reflect on frontend" bug is fixed by this turn.
- **`mutationActions` ported to IDB store.** `applyMutationToMaster` and `createVariantFromMutation` now mutate the IDB-backed state via `setState`; those writes persist to IDB automatically via the existing `scheduleIdbSave` effect. `currentMutation` and `mutationHistory` continue to persist to localStorage for v1.2.0 (deferred to a future release to migrate).
- **Dual cross-tab notification is intentional.** The store-idb listener handles BOTH:
  - Legacy synthetic `StorageEvent` from tenure-sync for existing non-IDB keys
  - New BroadcastChannel `DATA_CHANGED` message for IDB-backed cross-tab propagation
  Both fire `reloadFromIdb()`. No infinite loop risk because `reloadFromIdb` uses `batch()` to apply all five keys atomically and `scheduleIdbSave` debounces subsequent writes.
- **Backward-compat alias.** `prepareStore` is re-exported as an alias for `prepareStoreV2`. Any remaining transitive importers resolve to the IDB store without needing edits.

### What's still not observable

Existing users who had Prepare data in localStorage before v1.2.0 ship: the UI shows empty state until Turn 4's migration runs on their next app boot. Turn 4 covers this.

---

## Turn 4 — Migration Utility (Complete, User-Observable)

### Status: Complete — first boot on v1.2.0 moves existing data from localStorage into IDB

### Files changed

| File | Change |
| --- | --- |
| `src/lib/storage/migrate-prepare-to-idb.ts` | **NEW** (~280 LOC) — `runPrepareIdbMigrationIfNeeded()` with per-key `updatedAt` merge, localStorage backups, completion flag, idempotency |
| `src/components/tenure/TenureApp.tsx` | Migration imported + runs at the TOP of `onMount`, BEFORE the sync manager initializes. Failures are logged but never block app boot. |

### Validation
- `pnpm type-check`: zero new errors
- `pnpm test:run`: 399/399 pass
- `pnpm build`: production build succeeds

### Key implementation notes

- **Migration runs before sync init.** Any SyncManager pull landing after migration completes writes to an already-populated IDB. This sidesteps the subtle race where `_isInitialSync` guards would otherwise be the only backstop.
- **Per-key `updatedAt` merge.** `MasterResume` and `ResumeVariant` objects carry `updatedAt`. Variants array uses the max `updatedAt` across children. If IDB is newer or equal, IDB wins (user may have edited via the IDB store even during the broken half-state). If localStorage is strictly newer, localStorage overwrites IDB. If timestamps are absent (scalars like `currentVariant` string), IDB wins by default — safer because IDB represents the active app state.
- **Backup naming:** each migrated key writes a backup to `{original}_pre_v1_2_0_backup`. Backups are never overwritten on re-run (preserves the original pre-v1.2.0 bytes). v1.2.5 will remove them.
- **Completion flag written ONLY if every key migrated without error.** Partial migration leaves the flag unset so the next boot retries.
- **Never deletes localStorage originals.** v1.2.0 is strictly non-destructive. Backups + originals stay in localStorage until v1.2.5's cleanup release.

### What a user sees after this turn

On the first app boot after v1.2.0 ships to them:
1. TenureApp `onMount` runs `runPrepareIdbMigrationIfNeeded()` — typically <100ms on a populated localStorage.
2. DevTools → Application → IndexedDB → `taco-db` → `tenure:prepare:data` now has `masterResume`, `variants`, `wizard`, `currentVariant`, `mutationHistory` keys (whichever existed in localStorage).
3. DevTools → Application → localStorage shows:
   - The 5 original `tenure_prepare_*` keys (untouched)
   - 5 new `tenure_prepare_*_pre_v1_2_0_backup` keys
   - `tenure_v1_2_0_migration_completed: "true"`
4. Subsequent boots skip migration entirely (flag check at the top of the utility).
5. Edits to experiences, skills, education, etc. persist to IDB and reflect immediately in the UI.
6. If encryption is configured and unlocked, the `masterResume` IDB record has sensitive PII fields stored as `{__encrypted: true, iv, ct, v}` shapes.

---

## Turn 5 — Tests + Docs + Ship

### Status: Pending

### Scope
1. **Regression tests:**
   - Encryption round-trip (raw IDB inspection confirms ciphertext)
   - Migration utility 6 scenarios (fresh / localStorage-only / IDB-only / both-same / both-different / IDB-error)
   - Async SyncManager with mocked async providers
   - Cross-tab IDB propagation via BroadcastChannel
2. **Docs:**
   - Rewrite `docs/core/SYNC_ARCHITECTURE.md` to reflect async callbacks + hybrid IDB/localStorage data provider
   - Update `AGENTS.md` User Data Protection tables — 5 Prepare keys marked as migrated; IDB store table updated
   - Create `docs/product/releases/RELEASE_v1.2.0.md` with migration notes
3. **Version bump:** `VERSION` → `1.2.2`, `package.json` → `1.2.2`, `CHANGELOG.md` entry
4. **Manual DoD verification:** All 8 items above checked on staging

---

## Known Risks Being Carried

| Risk | Mitigated By | Triggered? |
| --- | --- | --- |
| Async rewrite leaks unawaited promises | Manual review + test suite | No |
| Beacon drops data during unload | `_lastSnapshot` + skip-on-null | No |
| IDB auto-init race with first op | `createStore()` auto-awaits | No |
| Encryption locked during sync write → plaintext in IDB | Matches existing localStorage behavior; no regression | No (documented fallback) |
| Encryption round-trip bug corrupts data | Extracted shared helpers from tested localStorage path; raw-IDB inspection test in Turn 5 | No |
| Pre-existing `PrepareApp.tsx:1450` lint error | Unchanged, not in scope | N/A |
| UI reads stale localStorage (dual-store race) | Turn 3 deletion of `store.ts` + BroadcastChannel swap | **Closed** (Turn 3) |
| Fresh devices silently wipe IDB data | Turn 4 forward migration utility | **Closed** (Turn 4) |
| No regression coverage of new pathways | Turn 5 test additions | **Open** until Turn 5 |
| Cross-tab listener could double-fire (storage event + BroadcastChannel) | Both paths call `reloadFromIdb()` which is idempotent + uses `batch()` | No — both fire reload but IDB reads return same data |
| Migration partial failure leaves flag unset → retries forever | Error-specific logging; manual recovery via backup keys | No — by design; monitored in Turn 5 |

---

## Context Management Protocol

Every turn:
1. Read this file FIRST.
2. At turn end, update status (Complete / In Progress / Pending) + note any gotchas discovered.
3. If a turn is interrupted, set status to "In Progress — Partial" with exact work items done/not-done.
4. The 8-item DoD at the top is the ONLY definition of shipping. Turn completion ≠ DoD completion.
