# TACo v1.5.0 Buildbook — Cleanup + Polish + Sync Prioritization + Real-Time Infrastructure

> **Status**: Buildbook (specification — not yet implemented)  
> **Target release**: 2026-06-18 (estimated)  
> **Scope**: Dead code removal, naming cleanup, import path migration, Web Worker groundwork, real-time sync infrastructure, engine file split completion  
> **Prior release**: v1.4.0 (schema migration, delta sync, structured errors)  
> **Motivation**: Judge report action items — `docs/judge-reports/v1.3.0-code-quality.md` P1/P3 + final cleanup of v1.3.x series

---

## Executive Summary

v1.5.0 is the **final cleanup release** of the v1.3.x sync series. No new sync features. The goal is to remove all dead code from the v1.2.x era, standardize naming, and lay groundwork for v1.6.0 (Web Worker isolation, real-time sync). Also includes real-time sync infrastructure (WebSocket plumbing), engine file split completion, sync prioritization, and TypeScript type generation from Rust.

This is a **pure refactoring release** — zero behavioral changes, zero risk to user data.

---

## Deliverables

### D1. Remove Dead SyncManager Code (P1)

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

### D2. Naming Cleanup (P3)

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

Phase 1 (v1.5.0): Add aliases — export both old and new names
```typescript
export { useSync as useTacoSync }; // backward compat
```

Phase 2 (v1.6.0): Remove aliases — search/replace all imports, delete old names

This gives downstream branches and external consumers a full release cycle to migrate.

---

### D3. Import Path Migration (Opportunistic)

After v1.2.4 splits `wasm-sync.ts` into 6 files, update all imports to point directly at the correct file:

| Current import | Target import |
|----------------|---------------|
| `import { getTacoSyncEngine } from '@/lib/sync/wasm-sync'` | `import { getSyncEngine } from '@/lib/sync/sync-engine'` |
| `import { useTacoSync } from '@/lib/sync/wasm-sync'` | `import { useSync } from '@/lib/sync/sync-reactivity'` |
| `import { notifyPathChanged } from '@/lib/sync/wasm-sync'` | `import { notifyPathChanged } from '@/lib/sync/sync-bridge'` |

**Count**: ~40 imports across the codebase. Automated with a codemod.

---

### D4. Web Worker Groundwork (P3)

**Not implementing** — just laying groundwork for v1.6.0.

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

2. Make `TacoSyncEngine.sync()` accept a `useWorker: boolean` option (default `false` in v1.5.0, default `true` in v1.6.0).

3. Add `worker-pool.ts` stub — empty implementation, just the type interface.

---

### D5. Real-Time Sync Infrastructure (P3 — Foundation Only)

**Problem**: 5-second polling is the fastest possible sync. Users expect near-instant cross-device updates (WebSocket/SSE latency <500ms).

**Solution**: Cloudflare Durable Objects + WebSocket for sync events.

**v1.5.0 scope** (infrastructure only, not wired):
1. Create `functions/durable-objects/sync-room.ts` — WebSocket hub per user
2. On `push.ts` success: `syncRoom.broadcast(userId, {type: 'sync', version})`
3. Client `wasm-sync.ts`: `onMount` subscribes to WebSocket, on `sync` message triggers `sync()`
4. **Not in v1.5.0**: Actual WebSocket connection (kept disabled with `false` flag)

**Rationale**: Lay plumbing now. Enable in v1.6.0 when scale testing complete.

---

### D6. Engine File Split Completion (P1)

**Problem**: `wasm-sync.ts` was 1,730 lines despite D2 in previous buildbooks. File needed split.

**Solution**: Split into 6 specialized modules was completed in v1.2.4.

| File | Current Lines | Target Lines |
|------|---------------|--------------|
| `wasm-sync.ts` | 1,730 | 100 (barrel only) |
| `sync-engine.ts` | — | 400 (new) |
| `sync-storage.ts` | — | 300 (new) |
| `sync-reactivity.ts` | — | 200 (new) |
| `sync-bridge.ts` | — | 250 (new) |

**Note**: If not done by v1.5.0, escalate to P0 and block v1.6.0.

---

### D7. Sync Unit Prioritization (P2)

**Problem**: Large sync units (e.g., 200KB resume) block smaller units (tasks, settings) on slow/metered networks. Users see "Syncing..." for 30s because one big unit is uploading.

**Solution**: Priority queue for sync units based on size and user-perceived latency.

**Priority tiers**:
| Tier | Unit types | Max size | Strategy |
|------|-----------|----------|----------|
| Critical | Settings, auth state | <1KB | Always sync first, bypass queue |
| High | Tasks, pipeline status changes | <10KB | Sync before medium/low |
| Medium | Resume variants, job targets | <100KB | Normal queue |
| Low | Raw text, large attachments | >100KB | Background, can defer to WiFi |

**Implementation**:
1. Add `priority` field to `SyncUnit` metadata (Rust schema)
2. In `push()` sort pending units by priority before serializing
3. Add `syncOnWifiOnly` flag for tier-Low units
4. Expose `navigator.connection?.effectiveType` to adjust strategy

**Tests**:
- `src/test/sync-prioritization.test.ts` — large resume + small task edit, task syncs first

**Source**: Originally scheduled for v1.2.4 D6, deferred to v1.5.0.

---

### D8. TypeScript Type Generation from Rust (P3)

**Problem**: Rust schema changes in `taco-sync` drift from TypeScript types. Manual updates are error-prone and often missed.

**Solution**: Generate TypeScript interfaces from Rust structs at build time.

**Implementation**:
1. Add `ts-rs` dependency to `wasm/crates/taco-sync/Cargo.toml`
2. Derive `TS` on all public structs in `schema/` module
3. Build script: `cargo run --bin generate-ts-types` outputs to `src/schemas/generated/sync.types.ts`
4. CI step: fail build if generated types don't match committed versions

**Acceptance Criteria**:
- [ ] All `schema/*.rs` structs emit TypeScript
- [ ] Generated file is referenced by `src/schemas/index.ts`
- [ ] CI validates generated types are up-to-date

**Source**: Originally planned for v1.3.0 P0.1, deferred.

---

## Verification Checklist

- [ ] `knip` or `ts-prune` reports zero unused exports in `src/lib/sync/`
- [ ] Bundle size decrease ≥ 10KB gzipped (from dead code removal)
- [ ] `pnpm run validate` passes
- [ ] All 498+ tests pass
- [ ] No behavioral changes — sync, storage, UI all function identically
- [ ] `useTacoSync` alias still works (backward compat test)

---

## Architecture Decisions

### AD-1: Alias-First Renaming

**Decision**: When renaming a widely-used export, ship the new name + old alias for one full release cycle before removing the alias.

**Rationale**: Prevents broken builds in downstream branches and external consumers. Gives humans and automated tooling time to migrate.

### AD-2: No Web Worker in v1.5.0

**Decision**: Only type interfaces and stub files for Web Worker. No actual Worker implementation.

**Rationale**: Web Worker is a v1.6.0 feature with significant complexity (shared buffer transfers, error propagation, Worker lifecycle). Stubs in v1.5.0 allow parallel development without destabilizing the release.

---

## Rollback Plan

This release is **zero-risk** — it only deletes dead code and adds aliases. If any issue arises:

1. Revert the specific file deletion (restorable from git history)
2. No data migration needed
3. No server changes

---

## References

- `docs/judge-reports/v1.3.0-code-quality.md` — P1: Dead code, P3: Naming, P3: Web Worker
- `CHANGELOG.md` — v1.2.0 backup key notes
- `docs/core/archive/IDB_MIGRATION_PLAN_v1.2.0.md` — 90-day backup window definition (archived)
- `docs/product/releases/RELEASE_v1.4.0.md` — Prior release (includes granular domain stores, WASM field-level encryption, storage notification cleanup)

---

*Authored: 2026-05-07*  
*Status: Buildbook — pending implementation*
