# TACo v1.3.0: WASM-First Internal Platform

> **Target Agent**: Documentation + Architecture Planning Agent
> **Goal**: Produce the technical design docs, migration specs, and internal-package API references that implementation agents will use.
> **Do NOT implement** — only document, plan, and specify. Remove stale references.

---

## 1. Mandate

TACo has organically built production-grade abstractions that rival or exceed third-party packages. Rather than accumulating dead weight, we will **formalize what we built** and **expand the WASM toolkit** to replace the remaining CPU-intensive JavaScript dependencies.

Philosophy:
- **Build over buy** for anything that touches user data, sync, AI, or storage
- **WASM over JS** for anything CPU-intensive (NLP, compression, validation, text extraction)
- **Keep proven deps** that are lightweight, well-maintained, and non-overlapping

---

## 2. Dependency Decision Matrix

### 2.1 KEEP — Non-negotiable

| Package | Role | Why Keep |
|---------|------|----------|
| `solid-js` / `@solidjs/router` | Framework | Core UI framework |
| `zod` | Schema validation | Universal, lightweight, type-safe, used everywhere |
| `phosphor-solid` | Icons | 167 import sites, clean SVG set |
| `date-fns` | Date math | 9 import sites, tree-shakeable |
| `nanoid` | ID generation | 6 import sites, tiny, reliable |
| `jose` | JWT/crypto | Backend auth pipeline, 10+ import sites |
| `stripe` | Billing | Payment processing |
| `resend` | Email | Transactional emails |
| `loglevel` | Logging primitive | Underlies our custom logger wrapper |
| `@cloudflare/puppeteer` | Job scraping | Browser automation, only 2 import sites |
| `d3` / `d3-sankey` / `d3-shape` | Visualization | Selective imports keep bundle ~79KB |
| `@tanstack/solid-virtual` | Virtual scrolling | 4 import sites |
| `@thisbeyond/solid-dnd` | Drag-and-drop | 3 import sites |
| `mammoth` / `unpdf` | Document parsing | Heavy format parsers we should not build |
| `@kobalte/core` | UI primitives | 1 import site (`tempo/ui/progress.tsx`) |

### 2.2 FORMALIZE — Extract into documented internal packages

These already exist in code and work. They need API documentation, stable interfaces, and registry entries so future agents know they exist and how to extend them.

| Internal Package | Current Location | Formalize As |
|-----------------|------------------|--------------|
| **TACo AI Provider** | `functions/lib/ai/` | `@shared/ai-provider` |
| **TACo Logger** | `src/lib/logger.ts` + `functions/lib/logger.ts` | `@shared/logger` |
| **TACo Storage** | `src/lib/storage/idb.ts` | `@shared/storage` |
| **TACo Sync Engine** | `src/lib/sync/` | `@shared/sync` |
| **TACo Crypto** | `src/lib/crypto/` | `@shared/crypto` |
| **TACo WASM Toolkit** | `wasm/` + `src/lib/wasm/` | `@shared/wasm` |

### 2.3 REPLACE — Phase out with WASM or custom code

| Current Dep | Replacement | Complexity | Priority |
|-------------|-------------|------------|----------|
| `wink-nlp` + `wink-eng-lite-web-model` + `keyword-extractor` | `taco-text` WASM crate (expand) | Medium | **P1** |
| `html2canvas` + `jspdf` | `taco-pdf` WASM crate (evaluate) | High | P2 |
| `marked` | Custom markdown parser (evaluate) | Low | P2 |
| `idb-keyval` | Raw IDB API (evaluate, low ROI) | Low | P3 |

---

## 3. Workstreams

### 3.1 WASM Text Processing (P1) — Expand `taco-text`

**Current state**: `wasm/crates/taco-text/` has TF-IDF keyword extraction, tokenization, and similarity (cosine, jaccard, dice, overlap, levenshtein).

**Gap**: It does not yet replace the wink-nlp + keyword-extractor pipeline used in `src/components/tenure/prepare/services/keyword-extraction.service.ts`.

**Required additions**:
1. **POS tagging** (part-of-speech) — noun/verb/adjective extraction for keyword filtering
2. **Stopword removal** — English + domain-specific stopword lists
3. **Phrase extraction** — bigram/trigram noun phrases ("machine learning", "project management")
4. **NER-lite** — entity type hints (person, org, skill, tool)
5. **Industry-agnostic taxonomy matching** — integrate O*NET skill/knowledge matching into Rust

**Acceptance criteria**:
- `keyword-extraction.service.ts` can use `taco-text` as primary path with JS fallback
- All existing keyword extraction test cases pass via WASM
- Bundle size of `taco-text` < 100KB gzipped

**File references**:
- Current: `wasm/crates/taco-text/src/lib.rs`, `keywords.rs`, `similarity.rs`
- Consumer: `src/components/tenure/prepare/services/keyword-extraction.service.ts`
- TS wrapper: `src/lib/wasm/text.ts`

### 3.2 WASM PDF Generation (P2) — Evaluate `taco-pdf`

**Current state**: `wasm/crates/taco-pdf/` exists but only does text **extraction** (read PDF → text).

**Question**: Can we add PDF **generation** (HTML/CSS → PDF) to eliminate `html2canvas` + `jspdf` (~500KB combined)?

**Research tasks**:
1. Evaluate `printpdf` or `genpdf` Rust crates for WASM compilation
2. Assess whether we can render resume HTML to PDF purely in Rust
3. If viable, define the JS API: `PdfGenerator.fromHtml(htmlString, cssString) -> Uint8Array`
4. If not viable, document why and keep the JS deps

**Acceptance criteria**:
- Decision doc: `docs/core/WASM_PDF_EVALUATION.md`
- If go: `taco-pdf` exports `PdfGenerator` with HTML/CSS input
- If no-go: documented rationale, deps stay

**File references**:
- Current extraction: `wasm/crates/taco-pdf/src/lib.rs`
- Consumer: `src/components/tenure/apply/utils/pdf-renderer.ts` (html2canvas + jspdf)

### 3.3 Custom Markdown Parser (P2) — Evaluate replacing `marked`

**Current state**: `marked` is used in exactly 1 file: `src/components/common/LegalPage.tsx` for rendering ToS/Privacy Policy markdown.

**Question**: Is a ~50-line custom parser sufficient?

**Required syntax**:
- Headers (`#`, `##`, `###`)
- Bold/italic (`**`, `*`)
- Links (`[text](url)`)
- Unordered lists (`-`, `*`)
- Paragraphs

**NOT required**: tables, code blocks, blockquotes, footnotes, inline HTML.

**Acceptance criteria**:
- Decision doc: `docs/core/MARKDOWN_PARSER_EVALUATION.md`
- If go: parser lives in `src/lib/markdown.ts`, `<100 lines`, zero deps
- If no-go: documented rationale, `marked` stays

**File references**:
- Consumer: `src/components/common/LegalPage.tsx`

### 3.4 Formalize TACo AI Provider (P1) — Document + expand registry

**Current state**: `functions/lib/ai/` already supports Fireworks + Anthropic with fallback chains, streaming, JSON mode, and a model registry with 15+ models. It is **better than OpenRouter** for our use case.

**Documentation tasks**:
1. **API reference**: Document `AIProviderClient` interface, `CompletionRequest`, `CompletionResponse`, `StreamChunkHandler`
2. **Model registry guide**: How to add a new provider (OpenAI, Gemini, Cohere, etc.)
3. **Feature mapping**: Which models are mapped to which features (resume_parse, job_analysis, mutation, etc.)
4. **Fallback strategy**: Document the retry chain logic (primary → fallback_1 → fallback_2 → …)

**Expansion tasks**:
1. Add `openai` provider to `functions/lib/ai/providers/`
2. Add `google` (Gemini) provider stub
3. Document how `RESUME_PARSE_MODEL` env var overrides the registry

**Acceptance criteria**:
- Doc: `docs/core/TACO_AI_PROVIDER.md` with full API reference
- New provider added in ≤50 lines following existing pattern
- Registry documented in `functions/lib/ai/model-registry.ts` JSDoc

**File references**:
- `functions/lib/ai/provider.ts` — main API
- `functions/lib/ai/model-registry.ts` — registry
- `functions/lib/ai/providers/fireworks.ts` — reference provider
- `functions/lib/ai/providers/anthropic.ts` — reference provider

### 3.5 Remove `idb-keyval` (P3) — Evaluate raw IDB migration

**Current state**: `src/lib/storage/idb.ts` already wraps `idb-keyval` with typed stores, migrations, and encryption hooks. The wrapper is comprehensive.

**Question**: Can we eliminate the `idb-keyval` dependency by using raw IndexedDB API directly?

**Research tasks**:
1. Audit `src/lib/storage/idb.ts` for `idb-keyval` usage surface
2. Check if the `idb-keyval` API surface we use is trivially replaceable with `IDBObjectStore` transactions
3. If yes, define migration path; if no, document why and keep it

**Acceptance criteria**:
- Decision doc: `docs/core/IDB_KEYVAL_EVALUATION.md`
- If go: no `idb-keyval` import in `src/lib/storage/idb.ts`, all tests pass
- If no-go: documented rationale, `idb-keyval` stays

**File references**:
- `src/lib/storage/idb.ts` — current implementation

### 3.6 Internal Package Documentation (P1) — Living API docs

Every formalized internal package needs a markdown doc in `docs/core/` that a future agent can read in one pass and understand:

1. **What problem it solves**
2. **How to import and use it** (3-5 line code snippet)
3. **Key types/interfaces**
4. **How to extend it** (add provider, add store, add feature gate)
5. **Gotchas / edge cases**
6. **File map** (where the code lives)

**Required docs**:
- `docs/core/TACO_AI_PROVIDER.md` — `functions/lib/ai/`
- `docs/core/TACO_LOGGER.md` — `src/lib/logger.ts`
- `docs/core/TACO_STORAGE.md` — `src/lib/storage/idb.ts`
- `docs/core/TACO_SYNC_ENGINE.md` — `src/lib/sync/`
- `docs/core/TACO_CRYPTO.md` — `src/lib/crypto/`
- `docs/core/TACO_WASM_TOOLKIT.md` — `wasm/` + `src/lib/wasm/`

---

## 4. Integration Strategy (Zero Downtime)

All replacements must follow this pattern:

```typescript
// Phase 1: Dual-path (WASM primary, JS fallback)
const result = await wasmFallback(
  () => wasmModule.operation(input),   // primary
  () => jsLibrary.operation(input)      // fallback
);

// Phase 2: After 2 weeks of error-free production, remove fallback
const result = await wasmModule.operation(input);
```

The `src/lib/wasm/index.ts` already implements this with `getWasmModule({ fallback: true })`. Use it.

---

## 5. What to Remove / Clean Up

1. **Delete `docs/core/WASM_MIGRATION.md`** — stale planning doc, not implementation
2. **Update `AGENTS.md` dependency table** — reflect new state after removals
3. **Remove any TODO comments** in WASM crates that reference unimplemented features
4. **Verify `vitest.config.ts`** — remove any WASM benchmark config that references deleted crates

---

## 6. Deliverables Checklist

- [ ] `docs/core/TACO_AI_PROVIDER.md` — full API reference + provider extension guide
- [ ] `docs/core/TACO_LOGGER.md` — namespacing, env levels, debug toggle
- [ ] `docs/core/TACO_STORAGE.md` — store creation, migration, encryption hooks
- [ ] `docs/core/TACO_SYNC_ENGINE.md` — snapshot, conflict resolution, cross-tab sync
- [ ] `docs/core/TACO_CRYPTO.md` — field-level encryption, key management
- [ ] `docs/core/TACO_WASM_TOOLKIT.md` — module list, loading patterns, fallback strategy
- [ ] `docs/core/WASM_PDF_EVALUATION.md` — go/no-go for PDF generation
- [ ] `docs/core/MARKDOWN_PARSER_EVALUATION.md` — go/no-go for marked replacement
- [ ] `docs/core/IDB_KEYVAL_EVALUATION.md` — go/no-go for raw IDB migration
- [ ] Expanded `taco-text` Rust crate with POS tagging, stopwords, phrase extraction
- [ ] Updated `keyword-extraction.service.ts` to use `taco-text` as primary path
- [ ] Updated `AGENTS.md` with new dependency table and internal package section

---

## 7. Context for Future Agents

**Key files to reference when building**:
- `functions/lib/ai/provider.ts` — Provider interface + `generateCompletion()` / `generateStream()`
- `functions/lib/ai/model-registry.ts` — Model registry + feature mappings
- `src/lib/logger.ts` — Frontend logger (namespaced, env-aware)
- `src/lib/storage/idb.ts` — IndexedDB abstraction (`createStore`, typed stores)
- `src/lib/sync/tenure-sync.ts` — Sync manager pattern
- `src/lib/wasm/index.ts` — WASM loader (`getWasmModule`, `initWasm`, fallback)
- `src/lib/wasm/text.ts` — Text processing TS wrapper
- `wasm/crates/taco-text/src/lib.rs` — Text processing Rust implementation
- `wasm/build.sh` — Build pipeline
- `wasm/README.md` — Existing crate docs (good starting point)

**Anti-patterns to avoid**:
- Do NOT add new external AI SDKs (OpenAI SDK, Vercel AI SDK, OpenRouter) — our abstraction is better
- Do NOT add new CSS utility libraries (clsx, tailwind-merge, CVA) — we use inline styles
- Do NOT add new NLP JS libraries — expand `taco-text` instead
- Do NOT add new storage wrappers — expand `src/lib/storage/idb.ts` instead

---

---

## 8. v2.0+ Long Term: Local-First GraphDB (NOT v1.3.0 scope)

> **Status**: Exploratory. Do not schedule for v1.3.0. Revisit after WASM toolkit is production-complete.

### Vision

TACo's data model is inherently graph-like:
- **Tempo**: Queue tasks → Ledger entries (mentions), Ledger entries → Relationships (people, orgs, events, places, things)
- **Tenure**: Experiences → Projects → Bullet points → Skills; Variants → Master resume → Parsed sections
- **Pipeline**: Applications → Companies → Contacts → Interviews → Assessments
- **Prosper**: Review cycles → Accomplishments → Accolades → Employment state

Current storage (JSON blobs in localStorage/IndexedDB) works but forces us to denormalize relationships and manually maintain referential integrity. A local-first graph database would let us:

1. **Query relationships natively** — "all tasks mentioning this person in the last 90 days" without scanning every task
2. **Sync by subgraph** — only sync the slice of the graph that changed, not entire JSON blobs
3. **Schema evolution** — add new edge types without migration scripts
4. **Cross-app queries** — "which pipeline contacts also appear in my ledger?"

### Reference Architecture: ElectricSQL Pattern

ElectricSQL's approach:
- **Local**: SQLite (WASM) in the browser
- **Server**: PostgreSQL
- **Sync**: Logical replication → SQLite WAL → merge

For TACo:
- **Local**: SQLite via WASM (`sql.js` or custom Rust WASM binding)
- **Server**: Cloudflare D1 (SQLite-compatible)
- **Sync**: TACoSync Engine (already exists) adapted for graph diff/patch
- **Query**: Cypher-like or Gremlin-like traversal API, or simple SPARQL subset

### Required WASM Crates (Future)

| Crate | Purpose |
|-------|---------|
| `taco-graph` | Core graph types (Node, Edge, Property) |
| `taco-graph-sqlite` | SQLite storage backend (WASM-compatible) |
| `taco-graph-query` | Traversal engine (BFS, DFS, shortest-path) |
| `taco-graph-sync` | Graph-aware diff/patch for TACoSync |

### Open Questions

1. **SQLite WASM feasibility** — `sql.js` is ~1MB gzipped; can we do lighter with Rust `sqlite3` bindings?
2. **D1 compatibility** — D1 supports most of SQLite but has edge cases (FTS5, JSON1, etc.)
3. **Migration path** — How to migrate existing JSON blobs into graph without data loss?
4. **Query language** — Cypher is expressive but heavy; invent a TACo-specific graph DSL?
5. **Sync granularity** — ElectricSQL syncs by row; graph syncs by edge + connected subgraph. What's the boundary?

### Decision Gate

Revisit when:
- `taco-sync` crate is production-complete (diff/patch/conflict resolution)
- WASM binary sizes are under control (<200KB total for all TACo WASM)
- IndexedDB performance becomes a bottleneck (measured, not assumed)

---

**Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.**
