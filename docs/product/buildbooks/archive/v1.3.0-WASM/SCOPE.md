# TACo v1.3.0: WASM-First Internal Platform + IDB Migration Roll-up

> **Merged Scope**: The remaining IDB migrations (Pipeline/Prosper/Discover/Apply/Tempo), originally slated for v1.2.3, are rolled into v1.3.0 alongside the WASM toolkit expansion. v1.2.3 was re-scoped to a performance hotfix — see `RELEASE_v1.2.3.md`. Both IDB and WASM share the same async-provider architecture.
> **Status**: Implementation Phase — taco-text crate complete (38/38 tests pass, WASM build succeeds). Consumer service wired to WASM primary path with JS fallback.
> **Target**: Working code for taco-text expansion + IDB store preparation

---

## Philosophy

- **Build over buy** for anything touching user data, sync, AI, or storage
- **WASM over JS** for CPU-intensive operations (NLP, compression, text extraction)
- **IDB over localStorage** for synced data ( async providers, field-level encryption, cross-tab propagation)
- **Keep proven deps** that are lightweight, well-maintained, and non-overlapping

---

## Workstreams

### P0: taco-sync WASM Crate — Unified Sync Engine (NEW PRIMARY)

> **Status**: Architecture design complete. Implementation scheduled.  
> **Context**: `docs/core/SYNC_ARCHITECTURE_v1.3.0.md`  
> **Trigger**: User directive: "tempo sync, tenure sync, this should be called taco-sync and this should be rust based"

The dual `tempo-sync.ts` + `tenure-sync.ts` JavaScript system causes boundary bleeding, schema drift, and duplicated sync logic. v1.3.0 replaces both with a single Rust/WASM `taco-sync` crate.

**What this means**:
- One schema (Rust) generates TypeScript types, drives IDB, D1, and R2
- One sync engine (`taco-sync::SyncEngine`) handles all apps
- D1 stores metadata, R2 stores blobs, IDB is client-side cache
- No more `tempo-sync.ts`, `tenure-sync.ts`, or per-app sync endpoints

**Sub-tasks**:
1. Expand `taco-sync` crate: schema registry, storage backends, protocol types
2. Client-side WASM integration: `wasm-sync.ts` replaces dual sync files
3. Server-side D1 migration: `0018_sync_schema.sql` + `/api/sync/v2/*` endpoints
4. Unified IDB schema: single `taco_sync_v1` store replaces per-app stores
5. Delta sync: use existing `DiffEngine` + `SyncEngine` for per-field sync

**Deferred to v1.3.2–v1.5.0**:
- Delta sync optimization (v1.5.0)
- Full v1.2.x shim removal (v1.3.5)

---

### P1: WASM taco-text Expansion (Active)

Replace `wink-nlp` + `keyword-extractor` with native Rust.

| Module | Status | File | Purpose |
|--------|--------|------|---------|
| POS Tagging | **Done** | `wasm/crates/taco-text/src/pos.rs` | Rule-based part-of-speech tagging (10 categories, 4/4 tests pass) |
| Phrase Extraction | **Done** | `wasm/crates/taco-text/src/phrase.rs` | Noun/verb/prepositional/proper noun phrase extraction (5/5 tests pass) |
| NER-lite | **Done** | `wasm/crates/taco-text/src/ner.rs` | Pattern-based entity recognition (9/9 tests pass) |
| Taxonomy Matching | **Done** | `wasm/crates/taco-text/src/taxonomy.rs` | O*NET skill/knowledge matching (8/8 tests pass) |
| Stopword Expansion | Done | `wasm/crates/taco-text/src/keywords.rs` | Domain-specific stopword lists |

**Consumer**: `src/components/tenure/prepare/services/keyword-extraction.service.ts`

**Note**: taco-text is NOT blocked by taco-sync. They are independent crates. Continue taco-text expansion in parallel.

---

### P2: IDB Migration — Unified Schema (Replaces Staged Per-App Migration)

> **Scope Change**: Instead of migrating Pipeline → Prosper → Discover → Apply → Tempo one at a time, v1.3.0 migrates ALL data to a single unified IDB store driven by the Rust schema.

The staged approach (v1.2.0 Prepare only, then one per release) was correct for risk management but created fractured storage. v1.3.0 does it once, correctly:

| What | Before (v1.2.x) | After (v1.3.0) |
|------|----------------|---------------|
| Stores | 8+ separate stores (localStorage keys + IDB stores) | 1 unified IDB store: `taco_sync_v1` |
| Schema | Zod per-app + D1 per-table + R2 blob format | Single Rust schema → all targets |
| Encryption | Per-store (Prepare only in v1.2.0) | Per-field via `FieldLevelCipher` |
| Migration | One per release (Prepare in v1.2.0, Pipeline in v1.2.4, etc.) | Single v1.3.0 migration + forward compatibility |

**Migration path**:
1. Read all localStorage keys
2. Map to unified schema paths (`tenure.pipeline.applications`, `tempo.queue.tasks`, etc.)
3. Write to unified IDB store via WASM engine
4. Set `taco_v1_3_0_migration_completed` flag
5. Keep localStorage as read-only backup for 90 days

---

### P3: Internal Package Documentation

Create living API docs for existing internal packages.

| Package | Doc Target | Status |
|---------|-----------|--------|
| TACo AI Provider | `docs/core/TACO_AI_PROVIDER.md` | Planned |
| TACo Logger | `docs/core/TACO_LOGGER.md` | Planned |
| TACo Storage | `docs/core/TACO_STORAGE.md` | Planned |
| TACo Sync Engine | `docs/core/TACO_SYNC_ENGINE.md` | Planned |
| TACo Crypto | `docs/core/TACO_CRYPTO.md` | Planned |
| TACo WASM Toolkit | `docs/core/TACO_WASM_TOOLKIT.md` | Planned |

---

## Architecture Alignment

### Async Provider Pattern (Shared)

Both WASM and IDB use the same `MaybePromise<T>` abstraction:

```typescript
// src/lib/sync/types.ts
export type MaybePromise<T> = T | Promise<T>;
export type GetDataCallback<T> = () => MaybePromise<T>;
export type SetDataCallback<T> = (data: T) => MaybePromise<void>;
```

**IDB stores**: `async get() / async set()` → returns `Promise<T>`
**WASM modules**: `async init() / sync op()` → returns `T` (after await)
**SyncManager**: `await getData()` / `await setData()` → handles both

### taco-sync WASM Crate (Already Exists)

`wasm/crates/taco-sync/src/lib.rs` provides:
- `DiffEngine`: JSON diff/patch with path navigation
- `SyncEngine`: Three-way merge with conflict resolution strategies
- `ResolutionStrategy`: LocalWins, RemoteWins, Merge, Timestamp, Manual

This will be used by the IDB migration for conflict detection between localStorage and IDB during forward migrations.

---

## Implementation Checklist

### WASM taco-text

- [x] Read existing crate structure
- [x] Plan module architecture
- [x] Implement `pos.rs` — rule-based POS tagging (4/4 tests pass)
- [x] Implement `phrase.rs` — noun phrase extraction (5/5 tests pass)
- [x] Implement `ner.rs` — entity recognition (9/9 tests pass)
- [x] Implement `taxonomy.rs` — O*NET matching (8/8 tests pass)
- [x] Update `lib.rs` — re-export new modules
- [x] Update TS wrapper — expose new APIs with fallbacks
- [ ] Add integration tests for full pipeline
- [x] Build and verify binary size (WASM builds successfully; **~225KB gzipped** — see Size Analysis below)

### IDB Migration

- [ ] Add new `IdbStoreName` values
- [ ] Update `TACO_IDB_VERSION` → 2
- [ ] Create generic migration utility (extract from prepare-specific)
- [ ] Update `sensitive-fields.ts` for new IDB-backed configs
- [ ] Update `tenure-sync.ts` for hybrid reads
- [ ] Write forward migrations for Pipeline, Prosper, Discover, Apply
- [ ] Test migration with existing data

### Documentation

- [ ] Write `docs/core/TACO_WASM_TOOLKIT.md`
- [ ] Update `AGENTS.md` data protection tables
- [ ] Write release notes for v1.3.0

---

## File Map

### WASM Layer

```
wasm/crates/taco-text/src/
├── lib.rs              # Main exports (updated)
├── keywords.rs         # TF-IDF, stopwords (existing)
├── similarity.rs       # Cosine, Jaccard, Dice, Levenshtein (existing)
├── pos.rs              # [NEW] POS tagging
├── phrase.rs           # [NEW] Phrase extraction
├── ner.rs              # [NEW] Entity recognition
└── taxonomy.rs         # [NEW] O*NET skill matching
```

### TypeScript Integration

```
src/lib/wasm/
├── index.ts            # Loader, fallback utilities (existing)
└── text.ts             # Text processing wrapper (updated)
```

### Storage Layer

```
src/lib/storage/
├── idb.ts              # Add new store names
├── encrypted-idb.ts    # Already generic, reuse
├── migrate-*.ts        # New migration utilities
└── sensitive-fields.ts # Add storage: 'indexeddb' configs
```

### WASM Binary Size Analysis

| Build | Profile | Uncompressed | Gzipped | Notes |
|-------|---------|-------------|---------|-------|
| Initial release | `release` | 876KB | ~253KB | Baseline |
| With `wasm-release` (`opt-level = "z"`) | `wasm-release` | 780KB | ~231KB | Aggressive size opts |
| + `wee_alloc` allocator | `wasm-release` | 755KB | ~225KB | Saves ~6KB vs default allocator |
| + `wasm-opt -Oz` | `wasm-release` | 674KB | ~231KB | Negligible gain (already LTO-optimized) |

**Original target**: <100KB gzipped (set when crate only had keywords + similarity).
**Actual**: ~225KB gzipped for the full feature set.

**Why the target was missed**:
- The 100KB target was written when `taco-text` only had TF-IDF, tokenization, and similarity metrics.
- The v1.3.0 expansion added POS tagging, phrase extraction, NER-lite (350+ skill keywords, company indicators, degree patterns, location lexicons), and taxonomy matching (36 nodes, 350+ keywords).
- Static string data (lexicons + taxonomy) alone accounts for ~60-80KB in the binary.
- `wasm-bindgen` + `serde` serialization glue for 9 JS-exported methods adds ~40-50KB.

**Comparison with replaced stack**:
- `wink-nlp` (~200KB) + `wink-eng-lite-web-model` (~100KB+) + `keyword-extractor` (~50KB) = ~350KB+ combined
- `taco-text` WASM (~225KB gzipped) replaces all three with a single binary, no runtime model loading, type-safe APIs, and faster execution.

**Future size reductions** (if needed):
- Split into `taco-text-core` (TF-IDF/similarity/tokenization) + `taco-text-nlp` (POS/NER/taxonomy) separate crates
- Compress static lexicons into a trie or single concatenated string at build time
- Remove `serde_json` from non-test code (used only in `taxonomy.rs` tests and `lib.rs` JS bindings)

---

**See:** `docs/buildbooks/v1.3.0-WASM/TODO.md` for detailed implementation checklist
**See:** `docs/core/TACO_WASM_V130_PRD.md` for full technical specification
**See:** `docs/core/IDB_MIGRATION_PLAN_v1.2.0.md` for migration pattern reference
