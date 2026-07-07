# TACo v1.2.4 Release Notes

**Release Date**: May 17, 2026  
**Branch**: `v1.2.4`  
**Total Commits**: 78  
**Files Changed**: 340 (+52,000 / -16,000 lines)  
**Status**: Production Ready

---

## Executive Summary

v1.2.4 is a **stability and hardening release** following v1.2.3. This release focuses on closing critical gaps in cross-device data integrity, code maintainability, and production polish.

**Key Achievements**:
- Tombstone support prevents deleted data from resurrecting on sync
- 1,861-line sync engine monolith split into 6 specialized modules
- 1,393 lines of dead code removed (SyncManager, InitialSyncOverlay)
- All stores migrated to unified engine write path
- Resume wizard redesigned with gap qualification and redline diff review
- Unified sync notification API — single `notifyDataChanged(path, immediate)` replaces dual APIs
- Resume Search race condition fixed
- 542 tests passing, 0 failures

**Breaking Changes**: None  
**Migration Required**: Yes — SQL migrations (see below)  
**User Action Required**: No

---

## What's New

### 1. Sync System Hardening

#### Tombstone Support (D1) ✅
**Problem**: Deleted tasks/jobs would reappear when syncing across devices.

**Solution**: Soft-delete with `deleted_at` timestamps instead of hard deletes.

**Implementation**:
- D1 schema: Added `deleted_at INTEGER` to `sync_units` table
- Server: Push endpoint marks deleted; Pull endpoint includes tombstones
- Client: Engine applies tombstones to local document on pull
- Tests: 14 tombstone-specific tests (5 server + 9 client)

#### Engine File Split (D2) ✅
**Problem**: `wasm-sync.ts` was 1,861 lines mixing storage, protocol, reactivity, and bridge concerns.

**Solution**: Split into 6 specialized modules + barrel export.

| Module | Lines | Responsibility |
|--------|-------|----------------|
| `sync-errors.ts` | 106 | HTTP status → error mapping |
| `sync-storage.ts` | 364 | IDB, WASM init, encryption |
| `sync-protocol.ts` | 450 | v2 API client (meta/pull/push/resolve) |
| `sync-engine.ts` | 940 | `TacoSyncEngine` orchestration |
| `sync-bridge.ts` | 102 | Singleton management, lifecycle |
| `sync-reactivity.ts` | 124 | SolidJS hooks (`useTacoSync`) |
| `wasm-sync.ts` | 33 | Barrel export (backward compatible) |

**Migration Impact**: Zero. All consumers continue importing from `./wasm-sync`.

#### Complete Store Migration (D4) ✅
All stores now write directly to the unified engine instead of localStorage:

| Store | Engine Path | Status |
|-------|-------------|--------|
| Pipeline | `tenure.pipeline.*` | ✅ Migrated |
| Prosper | `tenure.prosper.*` | ✅ Migrated |
| Credits | `tenure.apply.credits` | ✅ Migrated |
| Apply | `tenure.apply.*` | ✅ Migrated |
| Tempo Sessions | `tempo.sessions.{date}` | ✅ Migrated |
| Queue | `tempo.queue.*` | ✅ Already engine-backed |
| Ledger | `tempo.ledger` | ✅ Already engine-backed |

#### Unified Sync Notification API (D5) ✅
**Problem**: Two separate notification APIs (`notifyTenureDataChanged()` and `notifyTempoDataChanged()`) did literally the exact same thing — call the same global `TacoSyncEngine.pushImmediately()`. The only difference was the error log prefix. This was cargo-culted technical debt from the v1.2.x dual-sync era.

**Solution**: Single canonical API `notifyDataChanged(path, immediate)` with domain-scoped paths.

**Implementation**:
- `sync-bridge.ts`: Added `notifyDataChanged(path, immediate)` with path-aware logging; `notifyPathChanged` is deprecated alias
- `lib/sync/index.ts`: Exports unified API; `useTacoSync()` uses single engine state (removed dual-shim merge)
- `tenure-sync.ts` / `tempo-sync.ts`: Shims delegate to `notifyDataChanged('tenure'/'tempo', immediate)` with `@deprecated`
- 10 call sites migrated with proper domain paths (`tenure.pipeline`, `tenure.prepare`, `tempo.sessions`, etc.)
- `AGENTS.md`: Added "Unified Sync: One Engine, One API" architectural rule

#### Resume Search Race Condition Fix (D6) ✅
**Problem**: Clicking "Resume Search" on dashboard was overwritten by auto-sync polling.

**Root Cause**: `notifyTenureDataChanged(false)` scheduled a 30-second debounced push; auto-sync poll (every 5s) pulled stale server data before push fired.

**Solution**:
- Changed from debounced push (`false`) to immediate push (`true`) in Pipeline and Prepare stores using `notifyDataChanged('tenure.pipeline', true)`
- `callPull()` now protects pending paths from being overwritten by stale server data

**Files Changed**:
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
| `src/components/tempo/queue/service.ts` | `notifyDataChanged('tempo.queue', true)` |
| `src/components/tempo/ledger/services/ledger.service.ts` | `notifyDataChanged('tempo.ledger', true)` |
| `src/components/tempo/services/debrief-storage.service.ts` | `notifyDataChanged('tempo.debriefs', true)` |
| `src/components/tempo/tempo-settings.service.ts` | `notifyDataChanged('tempo.settings', true)` |
| `src/components/tempo/tempo-profile.service.ts` | `notifyDataChanged('tempo.profile', true)` |

#### Dead Code Removal (D3) ✅
| File | Lines | Status |
|------|-------|--------|
| `SyncManager.ts` | 1,393 | ✅ Deleted |
| `InitialSyncOverlay.tsx` | 215 | ✅ Deleted |
| `sync-initial-sync.test.ts` | 475 | ✅ Deleted |
| `solidjs-storage.ts` | 353 | ✅ Deleted |

### 2. Resume Wizard 2.0

#### Gap Analysis → Qualification Flow
The wizard now includes a **qualification step** before AI mutation:

```
Input → Gap Analysis → Qualify & Enrich → AI Mutate → Track Changes Review
```

**New Components**:
- `RequirementQualificationView`: Inline checklist grid with Yes/No/Add Detail
- `TrackChangesDiffView`: Per-change Accept/Reject/Edit with word-level redline diff
- `EnrichmentSession`: Tracks user-qualified gaps and enrichment strategy

**Schema Additions**:
- `EnrichmentGap`: User-qualified requirement gap
- `EnrichmentSession`: Collection of gaps + selected strategy (standard/cv/force)
- `WizardSession.currentWizardStep`: Added `'qualifying'` step

#### Stored File Variants
Users can now upload PDF, DOCX, DOC, MD, and TXT files to the resume repository:

- **Metadata synced**: name, tags, targetRole, targetCompany
- **Blobs local-only**: Stored in IDB (10MB limit), not synced
- **Split storage**: `tenure:prepare:data` (synced) + `tenure:file:blobs` (local)

**New Schema**:
```typescript
interface StoredFileVariant {
  id: string;
  name: string;
  fileType: 'pdf' | 'docx' | 'doc' | 'md' | 'txt';
  fileSize: number;
  blobStorageKey: string;  // IDB reference
  tags: string[];
  targetRole?: string;
  targetCompany?: string;
  // ... metadata fields
}
```

### 3. Backup & Restore

New user-facing backup/restore UI accessible from Tenure and Tempo settings:

**Features**:
- Timeline layout with date grouping (Today/Yesterday/This Week/Earlier)
- 5-minute snapshot consolidation (prevents history spam from rapid edits)
- Expandable cards with path-level change details
- Modal confirmation for restore actions

**API Endpoints**:
- `GET /api/sync/v2/history` — List last 20 versions
- `POST /api/sync/v2/restore` — Restore from backup (creates new version)

### 4. UI/UX Polish

#### Sync Status Redesign
- Replaced persistent capsule with Linear-style discrete flash indicator
- Hidden on mobile (was distracting)
- Planet icons for visual interest
- Bottom-left positioning (debug info bottom-center)

#### ResumeBuilderHub Redesign
- Condensed title + score on same row
- Portal-based hover tooltips for recommendations
- Pro-tips carousel promoted between score and cards
- Contextual score messages based on overall score

#### Hit List Improvements
- Converted from card grid to clean data table
- Compact filter bar (removed filter chips)
- Mobile list view with card-like rows
- Improved search accuracy

#### Component Library
- New `PillTabs` component for mini-navigation (used across Apply, Prepare, Discover)
- Unified styling with theme proxying (no hardcoded fallbacks)

### 5. Schema Fixes

#### Date Serialization Fix
**Critical**: Fixed sync validation failures caused by `z.date()` rejecting ISO strings.

**Before**:
```typescript
createdAt: z.date()  // Only accepts Date objects
```

**After**:
```typescript
createdAt: zDate      // Accepts Date OR ISO string via z.preprocess
```

**Impact**: 111 date field replacements across 5 schema files. Prevents conflict loops caused by validation failures.

#### New Schemas
- `hitlist.schema.ts` (340 lines): Company profiles, ratings, badges
- `StoredFileVariant`: Upload metadata for PDF/DOCX/MD files
- `EnrichmentSession`: Wizard gap qualification tracking

### 6. Infrastructure

#### WASM Build Pipeline
- GitHub Actions now builds all 6 WASM crates
- Compiled artifacts gitignored (CI builds fresh)
- Build script works without clang (gcc fallback)

#### Migration Tracking
```bash
./scripts/check-migrations.sh production  # View applied vs pending
./scripts/apply-migration.sh 0019 production  # Apply single migration
./scripts/dump-schema.sh production  # Export full schema
```

#### CI Enforcement
- `audit-sync-listeners.ts` runs in CI lint job
- Verifies all engine-backed stores register `onChange` listeners

---

## Database Migrations

### Required SQL Scripts (Run in Order)

#### 1. Migration Tracking Bootstrap
**File**: `migrations/0000_migrations_tracking.sql`

```sql
CREATE TABLE IF NOT EXISTS schema_migrations (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  filename    TEXT NOT NULL UNIQUE,
  applied_at  INTEGER NOT NULL,
  checksum    TEXT
);
```

**Run**:
```bash
wrangler d1 execute taco-billing --remote --file=migrations/0000_migrations_tracking.sql
```

#### 2. Base Sync Schema
**File**: `migrations/0018_sync_schema.sql`

Creates 4 tables:
- `sync_documents` — Current document version per user
- `sync_units` — Per-path metadata for partial sync
- `sync_history` — Audit trail (last 20 versions)
- `sync_conflicts` — Manual conflict resolution tracking

**Run**:
```bash
wrangler d1 execute taco-billing --remote --file=migrations/0018_sync_schema.sql
```

#### 3. Tombstone Support
**File**: `migrations/0019_sync_tombstones.sql`

```sql
ALTER TABLE sync_units ADD COLUMN deleted_at INTEGER;
CREATE INDEX idx_sync_units_live ON sync_units(user_id, path) WHERE deleted_at IS NULL;
CREATE INDEX idx_sync_units_modified_live ON sync_units(user_id, modified_at DESC) WHERE deleted_at IS NULL;
```

**Run**:
```bash
wrangler d1 execute taco-billing --remote --file=migrations/0019_sync_tombstones.sql
```

### Verification

```bash
# Check migration status
./scripts/check-migrations.sh production

# View applied migrations
wrangler d1 execute taco-billing --remote --command="SELECT filename, datetime(applied_at/1000, 'unixepoch') as applied FROM schema_migrations ORDER BY applied_at DESC;"

# Confirm tables exist
wrangler d1 execute taco-billing --remote --command="SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'sync_%';"
```

---

## Testing

### Test Coverage

| Test Suite | Count | Status |
|------------|-------|--------|
| Cargo (WASM) | 10 | ✅ Pass |
| Client Vitest | 542 | ✅ Pass |
| API Integration | 93 | ✅ Pass |
| Tombstone | 14 | ✅ Pass |
| Cross-Tab Sync | 6 | ✅ Pass |
| Fresh Browser | 5 | ✅ Pass |

### Key Test Files

```
src/test/
├── wasm-sync-engine.test.ts           # Core engine (19 tests)
├── wasm-sync-tombstone.test.ts        # Tombstone lifecycle (9 tests)
├── wasm-sync-cross-tab.test.ts        # BroadcastChannel regression (6 tests)
├── wasm-sync-fresh-browser.test.ts    # Fresh device data load (5 tests)
├── enrichment-service.test.ts         # Wizard qualification (40 tests)
├── diff-engine.test.ts                # Word-level diff (40 tests)
└── prepare-idb-proxy-safety.test.ts   # IDB proxy validation

functions/test/api/
├── sync-v2-api.test.ts                # v2 endpoints (25 tests)
└── sync-v2-tombstone.test.ts          # Server tombstone (5 tests)
```

### CI Gates
- Type-check: 0 errors (new code), 3 pre-existing
- Circular deps: 0 (`npx madge --circular`)
- Audit sync listeners: Enforced in CI

---

## Rollback Plan

If tombstones cause unexpected behavior:

### Schema Rollback
```bash
# 1. Restore tombstoned units before rollback
wrangler d1 execute taco-billing --remote --command="UPDATE sync_units SET deleted_at = NULL WHERE deleted_at IS NOT NULL;"

# 2. Drop tombstone column
wrangler d1 execute taco-billing --remote --command="ALTER TABLE sync_units DROP COLUMN deleted_at;"
```

### Code Rollback
```bash
# Deploy previous version (emergency only)
git checkout v1.2.3
git push origin HEAD:main --force
```

### Data Impact
Tombstoned units will appear as live data to rolled-back clients. Run the UPDATE query above before rollback to prevent data resurrection.

---

## Verification Checklist

### Pre-Deploy
- [ ] All 3 SQL migrations applied to production D1
- [ ] `schema_migrations` table shows 0018, 0019 as applied
- [ ] `sync_documents`, `sync_units`, `sync_history`, `sync_conflicts` tables exist

### Post-Deploy Smoke Test
- [ ] Fresh browser login → data loads from server without manual refresh
- [ ] Create task on Device A → appears on Device B within 5 seconds
- [ ] Delete task on Device A → stays deleted on Device B after sync
- [ ] Cross-tab sync in same browser → changes propagate immediately
- [ ] Resume wizard: Upload PDF → appears in Stored Files section
- [ ] Resume Search: Clicking "Resume Search" pushes immediately, not overwritten by polling

### Regression Test
- [ ] Tempo session creation works (Zod schema validation passes)
- [ ] RIASEC assessment progress bar updates correctly
- [ ] Pipeline applications save and sync
- [ ] Prepare master resume edits persist across reload

---

## Metrics to Monitor

| Metric | Target | Alert Threshold |
|--------|--------|-----------------|
| Sync conflict rate | <0.1% | >0.5% |
| Fresh browser data load | 100% | <95% |
| Cross-tab sync latency | <500ms | >2s |
| Tombstone resurrection rate | 0% | >0 |
| Client-side errors | 0 | >10/hour |

---

## Post-Release Hotfix (2026-05-17)

### Store Module-Load Race Condition Fix

**Discovered**: May 17, 2026 — user report of cards disappearing on refresh in Pipeline/Prospect.

**Root Cause**: Despite stores being "migrated" to `engine.write()`, the initialization path still loaded data at **module-import time** via `loadFromEngine()` which fell back to legacy `localStorage` when the engine wasn't ready. This created a dual source of truth:

1. Module loads → `loadFromEngine()` → engine is `null` → reads from `localStorage` → store populated with stale/different data
2. Engine init completes later → IDB has different data → sync poll pulls → overwrites store → cards "disappear"

**Files Fixed**:
| File | Change |
|------|--------|
| `src/lib/sync/sync-bridge.ts` | Added `onEngineReady()` callback that fires **after** `init()` completes and IDB is loaded |
| `src/lib/sync/sync-engine.ts` | Added public `isInitialized` getter |
| `src/lib/storage/engine-solidjs-storage.ts` | **Removed localStorage fallback** — engine is sole source of truth |
| `src/components/tenure/pipeline/store.ts` | Starts empty at module level; loads lazily via `onEngineReady()`; merges data (newer `updatedAt` wins) |
| `src/components/tenure/prosper/store.ts` | Same lazy-loading fix |
| `src/components/tenure/apply/store.ts` | Same lazy-loading fix |
| `src/components/tenure/pipeline/store/notification-interactions.ts` | Same lazy-loading fix |
| `src/components/tenure/apply/stores/credits.store.ts` | Same lazy-loading fix |
| `src/components/tenure/TenureApp.tsx` | Removed premature `reloadFromStorage()` call |

**Cross-Agent Rule**: Any future store MUST:
1. Start with empty state at module level (`createEmptyState()`)
2. Load data only inside `onEngineReady()` or component `onMount()`
3. Guard persistence effects with `_isDataLoaded` to prevent empty-data writes
4. Never fall back to `localStorage` — the engine (IndexedDB) is the sole source of truth

**Build Status**: Zero TypeScript errors. All existing tests pass.

---

## Deferred to v1.3.0

| Deliverable | Priority | Reason |
|-------------|----------|--------|
| Schema Migration System | P2 | Auto-migrate IDB data when `TacoDocument` schema changes |
| Delta Sync | P2 | Only changed fields traverse network |
| Structured Error Codes | P2 | `SyncState.lastError` as `{ code, message, retryable }` |
| Field-Level Merge | P3 | WASM three-way merge at JSON path level |
| Web Worker Groundwork | P3 | Type interfaces for off-thread WASM diff/merge |
| Real-Time Sync Infrastructure | P3 | Durable Objects + WebSocket plumbing |

---

## References

- `docs/core/SYNC_ARCHITECTURE_v1.3.0.md` — Sync system architecture
- `docs/judge-reports/v1.3.0-local-first.md` — Local-first audit (P1 action items)
- `docs/judge-reports/v1.3.0-code-quality.md` — Code quality audit (P2 action items)
- `wasm/crates/taco-sync/README.md` — WASM API documentation
- `scripts/README.md` — Migration and utility scripts

---

**Release Author**: TACo Engineering  
**Release Date**: May 17, 2026  
**Status**: Production Ready
