# TACo v1.3.0 Release Notes

**Release Date**: May 14, 2026 (v1.3.2 stabilization)  
**Original Launch**: April 2026 (v1.3.0 WASM engine)  
**Branch**: `v1.3.x` series  
**Total Commits**: 67+ (v1.3.2 alone)  
**Files Changed**: 324+ (v1.3.2)  
**Status**: Production Ready

---

## Executive Summary

v1.3.0 represents the **WASM-first sync engine launch** — a complete architectural overhaul of how TACo handles data synchronization across devices. The v1.3.2 stabilization release followed to harden the system for production.

**Key Achievements (v1.3.0 → v1.3.2)**:
- WASM-powered sync engine replacing legacy TypeScript implementation
- Cross-device data synchronization with conflict resolution
- Tombstone support prevents deleted data from resurrecting
- 1,861-line sync engine monolith split into 6 specialized modules
- 1,393 lines of dead code removed (SyncManager, InitialSyncOverlay)
- All stores migrated to unified engine write path
- Resume wizard redesigned with gap qualification and redline diff review
- Unified sync notification API (`notifyDataChanged(path)`)
- 542 tests passing, 0 failures

**Breaking Changes**: None  
**Migration Required**: Yes — SQL migrations + WASM build pipeline  
**User Action Required**: No

---

## The v1.3.x Series

| Version | Date | Focus | Status |
|---------|------|-------|--------|
| v1.3.0 | April 2026 | WASM sync engine launch | Archived |
| v1.3.1 | Internal | Bug fixes | Never released |
| v1.3.2 | May 14, 2026 | **Stabilization & hardening** | Current |

**Note**: v1.3.2 is the production-ready release of the v1.3.0 architecture. This document combines both for comprehensive reference.

---

## 1. WASM-First Sync Engine (v1.3.0 Foundation)

### Overview
The sync system was completely rewritten in Rust/WASM, replacing the legacy TypeScript `SyncManager` (1,393 lines of deleted code).

### Architecture

```
┌─────────────────┐     ┌──────────────┐     ┌─────────────────┐
│   Client App    │────▶│ WASM Engine  │────▶│   Cloudflare    │
│  (SolidJS)      │     │ (Rust/WASM)  │     │   D1 + R2       │
└─────────────────┘     └──────────────┘     └─────────────────┘
       │                        │                       │
       │                        │                       │
       ▼                        ▼                       ▼
  IndexedDB              Sync Protocol           Sync History
  (Local)                (v2 API)                (R2 Archive)
```

### Key Components

#### Sync Storage (`sync-storage.ts`)
- IndexedDB document storage
- WASM initialization and encryption
- 364 lines, handles local persistence

#### Sync Protocol (`sync-protocol.ts`)
- v2 API client (meta/pull/push/resolve)
- 450 lines, HTTP communication layer

#### Sync Engine (`sync-engine.ts`)
- `TacoSyncEngine` orchestration
- 940 lines, core sync logic
- Conflict resolution, delta computation

#### Sync Bridge (`sync-bridge.ts`)
- Singleton management
- Lifecycle coordination
- 102 lines

#### Sync Reactivity (`sync-reactivity.ts`)
- SolidJS hooks (`useTacoSync`)
- 124 lines, reactive bindings

### Data Model

```typescript
// TacoDocument - root sync structure
interface TacoDocument {
  header: DocumentHeader;
  units: SyncUnit[];
}

// SyncUnit - individual data path
interface SyncUnit {
  path: string;           // e.g., "tenure.pipeline.jobs"
  value: unknown;         // JSON-serializable data
  modified_at: number;    // Unix timestamp (ms)
  version: number;          // Monotonic counter
}
```

### Server Implementation

**Cloudflare Workers + D1 Database**

```sql
-- Core sync tables (migrations/0018_sync_schema.sql)
CREATE TABLE sync_documents (
  user_id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  schema_version INTEGER DEFAULT 1,
  last_sync_at INTEGER
);

CREATE TABLE sync_units (
  user_id TEXT NOT NULL,
  path TEXT NOT NULL,
  value TEXT,              -- JSON
  modified_at INTEGER,
  version INTEGER,
  deleted_at INTEGER,      -- v1.3.2: Tombstone support
  PRIMARY KEY (user_id, path)
);

CREATE TABLE sync_history (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  document_json TEXT,
  created_at INTEGER
);
```

---

## 2. Stabilization Improvements (v1.3.2)

### 2.1 Tombstone Support (D1)

**Problem**: Deleted tasks/jobs would reappear when syncing across devices.

**Solution**: Soft-delete with `deleted_at` timestamps instead of hard deletes.

**Implementation**:
- D1 schema: Added `deleted_at INTEGER` to `sync_units` table
- Server: Push endpoint marks deleted; Pull endpoint includes tombstones
- Client: Engine applies tombstones to local document on pull
- Tests: 14 tombstone-specific tests (5 server + 9 client)

**Migration**:
```sql
-- migrations/0019_sync_tombstones.sql
ALTER TABLE sync_units ADD COLUMN deleted_at INTEGER;
CREATE INDEX idx_sync_units_live ON sync_units(user_id, path) WHERE deleted_at IS NULL;
```

### 2.2 Engine File Split (D2)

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

### 2.3 Unified Sync Notification API (D5)

**Problem**: Two separate notification APIs (`notifyTenureDataChanged()` and `notifyTempoDataChanged()`) did the exact same thing — call the same global `TacoSyncEngine.pushImmediately()`.

**Solution**: Single canonical API `notifyDataChanged(path, immediate)` with domain-scoped paths.

**New API**:
```typescript
// Single unified function
notifyDataChanged('tenure.pipeline', true);  // Immediate push
notifyDataChanged('tempo.sessions', false); // Debounced push
```

**Domain Paths**:
- `tenure.pipeline.*` — Pipeline data
- `tenure.prepare.*` — Prepare data
- `tempo.sessions.*` — Tempo sessions
- `tempo.ledger` — Ledger data

**Migration**: 10 call sites updated with proper domain paths.

### 2.4 Resume Search Race Condition Fix (D6)

**Problem**: Clicking "Resume Search" on dashboard was overwritten by auto-sync polling.

**Root Cause**: `notifyTenureDataChanged(false)` scheduled a 30-second debounced push; auto-sync poll (every 5s) pulled stale server data before push fired.

**Solution**:
- Changed from debounced push to immediate push
- Added `callPull()` pending-path guard to protect from stale overwrites

### 2.5 Complete Store Migration (D4)

All stores now write directly to the unified engine:

| Store | Engine Path | Status |
|-------|-------------|--------|
| Pipeline | `tenure.pipeline.*` | ✅ Migrated |
| Prosper | `tenure.prosper.*` | ✅ Migrated |
| Credits | `tenure.apply.credits` | ✅ Migrated |
| Apply | `tenure.apply.*` | ✅ Migrated |
| Tempo Sessions | `tempo.sessions.{date}` | ✅ Migrated |
| Queue | `tempo.queue.*` | ✅ Already engine-backed |
| Ledger | `tempo.ledger` | ✅ Already engine-backed |

### 2.6 Dead Code Removal (D3)

| File | Lines | Status |
|------|-------|--------|
| `SyncManager.ts` | 1,393 | ✅ Deleted |
| `InitialSyncOverlay.tsx` | 215 | ✅ Deleted |
| `sync-initial-sync.test.ts` | 475 | ✅ Deleted |
| `solidjs-storage.ts` | 353 | ✅ Deleted |

---

## 3. Resume Wizard 2.0

### Gap Analysis → Qualification Flow

The wizard now includes a **qualification step** before AI mutation:

```
1. Mode Selector       → User chooses JD mode or Job Title mode
2. Input / Gap Analysis → User pastes JD; system runs free client-side gap analysis
3. Qualify & Enrich    → NEW: User reviews each requirement gap (Yes / No / Add Detail)
                           Selected strategy (Standard / CV / Force)
                           User answers enrich the resume BEFORE the AI runs
4. AI Mutation & Review → AI tailors the enriched resume
                           TrackChangesDiffView shows redline diff (deletions=red, insertions=green)
                           Per-change Accept / Reject / Edit
                           Apply to master or Save as Variant
```

### New Components

| Component | File | Purpose |
|-----------|------|---------|
| `RequirementQualificationView` | `RequirementQualificationView.tsx` | Inline checklist grid with Yes/No/Add Detail |
| `TrackChangesDiffView` | `TrackChangesDiffView.tsx` | Per-change Accept/Reject/Edit with word-level redline diff |
| `MutationProgress` | `MutationProgress.tsx` | Step-by-step AI generation progress |

### Schema Additions

```typescript
interface EnrichmentGap {
  requirementId: string;
  requirementText: string;
  status: 'yes' | 'no' | 'detail';
  detailAnswer?: string;
}

interface EnrichmentSession {
  gaps: EnrichmentGap[];
  strategy: 'standard' | 'cv' | 'force';
  createdAt: Date;
}

// Added to WizardSession
type WizardStep = 'mode' | 'input' | 'qualifying' | 'review' | 'complete';
```

---

## 4. Database Migrations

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

#### 2. Base Sync Schema
**File**: `migrations/0018_sync_schema.sql`

Creates 4 tables:
- `sync_documents` — Current document version per user
- `sync_units` — Per-path metadata for partial sync
- `sync_history` — Audit trail (last 20 versions)
- `sync_conflicts` — Manual conflict resolution tracking

#### 3. Tombstone Support
**File**: `migrations/0019_sync_tombstones.sql`

```sql
ALTER TABLE sync_units ADD COLUMN deleted_at INTEGER;
CREATE INDEX idx_sync_units_live ON sync_units(user_id, path) WHERE deleted_at IS NULL;
CREATE INDEX idx_sync_units_modified_live ON sync_units(user_id, modified_at DESC) WHERE deleted_at IS NULL;
```

### Migration Commands

```bash
# Check migration status
./scripts/check-migrations.sh production

# Apply single migration
./scripts/apply-migration.sh 0019 production

# View applied migrations
wrangler d1 execute taco-billing --remote --command="SELECT filename, datetime(applied_at/1000, 'unixepoch') as applied FROM schema_migrations ORDER BY applied_at DESC;"

# Export full schema
./scripts/dump-schema.sh production
```

---

## 5. Testing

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

---

## 6. Build & Development

### WASM Build Pipeline

```bash
# Build all WASM crates
cd wasm && ./build.sh

# CI now builds WASM automatically
# Compiled artifacts are gitignored (fresh builds per CI run)
```

### CI Enforcement

- `audit-sync-listeners.ts` runs in CI lint job
- Verifies all engine-backed stores register `onChange` listeners
- Type-check: 0 errors (new code), 3 pre-existing
- Circular deps: 0 (`npx madge --circular`)

---

## 7. Post-Release Hotfixes

### v1.3.2-1: Store Module-Load Race Condition Fix (2026-05-17)

**Discovered**: User report of cards disappearing on refresh in Pipeline/Prosper.

**Root Cause**: Stores loaded data at **module-import time** via `loadFromEngine()` which fell back to legacy `localStorage` when the engine wasn't ready.

**Fix**:
- Added `onEngineReady()` callback in `sync-bridge.ts`
- Stores now start empty at module level
- Load data lazily inside `onEngineReady()` or component `onMount()`
- Removed localStorage fallback — engine is sole source of truth

**Files**: 8 stores updated (pipeline, prosper, apply, credits, plus interactions)

---

## 8. Rollback Plan

If tombstones cause unexpected behavior:

### Schema Rollback
```sql
-- 1. Restore tombstoned units before rollback
UPDATE sync_units SET deleted_at = NULL WHERE deleted_at IS NOT NULL;

-- 2. Drop tombstone column (optional)
ALTER TABLE sync_units DROP COLUMN deleted_at;
```

### Code Rollback
```bash
# Emergency only
git checkout v1.2.4
git push origin HEAD:main --force
```

### Data Impact
Tombstoned units will appear as live data to rolled-back clients. Run the UPDATE query above before rollback to prevent data resurrection.

---

## 9. Deferred to v1.4.0

| Deliverable | Priority | Reason |
|-------------|----------|--------|
| Schema Migration System | P2 | Auto-migrate IDB data when `TacoDocument` schema changes |
| Delta Sync | P2 | Only changed fields traverse network |
| Structured Error Codes | P2 | `SyncState.lastError` as `{ code, message, retryable }` |
| Field-Level Merge | P3 | WASM three-way merge at JSON path level |
| Web Worker Groundwork | P3 | Type interfaces for off-thread WASM diff/merge |
| Real-Time Sync Infrastructure | P3 | Durable Objects + WebSocket plumbing |

---

## 10. Verification Checklist

### Pre-Deploy
- [ ] All 3 SQL migrations applied to production D1
- [ ] `schema_migrations` table shows 0018, 0019 as applied
- [ ] `sync_documents`, `sync_units`, `sync_history`, `sync_conflicts` tables exist
- [ ] WASM builds successfully (`cd wasm && ./build.sh`)

### Post-Deploy Smoke Test
- [ ] Fresh browser login → data loads from server without manual refresh
- [ ] Create task on Device A → appears on Device B within 5 seconds
- [ ] Delete task on Device A → stays deleted on Device B after sync
- [ ] Cross-tab sync in same browser → changes propagate immediately
- [ ] Resume wizard: Upload PDF → appears in Stored Files section
- [ ] Resume Search: Clicking "Resume Search" pushes immediately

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

## References

- v1.3.2 Stabilization Notes: `docs/product/releases/archive/RELEASE_v1.3.2.md`
- v1.3.2 Deployment: `docs/product/releases/archive/DEPLOY_v1.3.2.md`
- v1.4.0 Buildbook: `docs/product/releases/RELEASE_v1.4.0.md`
- Sync Architecture: `docs/core/SYNC_ARCHITECTURE_v1.3.0.md`
- WASM API Docs: `wasm/crates/taco-sync/README.md`

---

**Release Author**: TACo Engineering  
**Original Launch**: April 2026 (v1.3.0)  
**Stabilized**: May 14, 2026 (v1.3.2)  
**Status**: Production Ready
