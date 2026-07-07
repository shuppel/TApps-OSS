# TACo v1.3.0 WASM Buildbook

> **Status**: Planning documentation for future implementation agents  
> **Target**: Implementation agents tasked with WASM expansion  
> **Scope**: v1.3.0 WASM-first internal platform  
> **Reference**: See `docs/core/TACO_WASM_V130_PRD.md` for full PRD

---

## Executive Summary

TACo v1.3.0 expands the WASM toolkit and formalizes internal packages. This buildbook provides actionable guidance for implementation agents.

### Philosophy

- **Build over buy** for anything touching user data, sync, AI, or storage
- **WASM over JS** for CPU-intensive operations (NLP, compression, text extraction)
- **Keep proven deps** that are lightweight, well-maintained, and non-overlapping

### In Scope for v1.3.0

| Priority | Workstream | Status |
|----------|------------|--------|
| P1 | Expand `taco-text` (POS tagging, stopwords, phrase extraction, NER-lite) | Planned |
| P1 | Formalize internal packages (AI Provider, Logger, Storage, Sync, Crypto, WASM Toolkit) | Planned |
| P2 | Evaluate `taco-pdf` for generation capability | Planned |
| P2 | Evaluate custom markdown parser for `marked` replacement | Planned |
| P3 | Evaluate `idb-keyval` elimination | Planned |
| P3 | `taco-compress` expansion | Future |
| P3 | `taco-search` integration | Future |

### NOT in Scope

- v2.0 GraphDB (local-first SQLite WASM) — revisit after v1.3.0
- New external AI SDKs (OpenAI SDK, Vercel AI SDK, OpenRouter)
- New CSS utility libraries (clsx, tailwind-merge, CVA)
- New NLP JS libraries

---

## Current WASM Crate State

### Production-Ready

| Crate | Location | Status | Notes |
|-------|----------|--------|-------|
| `taco-core` | `wasm/crates/taco-core/` | Production | Error handling, types, utilities |
| `taco-text` | `wasm/crates/taco-text/` | Production | TF-IDF, tokenization, similarity (needs expansion) |
| `taco-pdf` | `wasm/crates/taco-pdf/` | Production | Extraction only (needs generation eval) |

### Functional / Needs Evaluation

| Crate | Location | Status | Notes |
|-------|----------|--------|-------|
| `taco-compress` | `wasm/crates/taco-compress/` | Functional | Zstd, Brotli, Gzip — no immediate gaps |
| `taco-search` | `wasm/crates/taco-search/` | Functional | Full-text index — low priority for integration |
| `taco-sync` | `wasm/crates/taco-sync/` | Functional | Diff/patch — keep for future GraphDB |

---

## Build Instructions

### Prerequisites

```bash
# Rust toolchain with WASM target
rustup target add wasm32-unknown-unknown

# wasm-pack for building
curl https://rustwasm.github.io/wasm-pack/installer/init.sh -sSf | sh
```

### Build Commands

```bash
# Build all crates
./wasm/build.sh

# Build specific crate
cd wasm/crates/taco-text
wasm-pack build --target web --out-dir ../../../public/pkg/taco-text

# Run tests
wasm-pack test --headless --chrome
```

### Dependencies

| Crate | External Deps | Notes |
|-------|-----------------|-------|
| `taco-core` | `wasm-bindgen`, `serde`, `thiserror` | Foundation |
| `taco-text` | `taco-core` + internal | NLP expansion needs no new deps |
| `taco-pdf` | `lopdf` | PDF extraction; generation eval may add `printpdf` |
| `taco-compress` | `zstd`, `brotli`, `flate2` | Compression algorithms |
| `taco-search` | `taco-core` | Inverted index |
| `taco-sync` | `taco-core`, `serde_json` | JSON diff/patch |

---

## P1 Workstreams (Must Have)

### 1. Expand `taco-text` for Keyword Extraction Pipeline

**Goal**: Replace `wink-nlp` + `keyword-extractor` with `taco-text` + JS fallback

**Current consumer**: `src/components/tenure/prepare/services/keyword-extraction.service.ts`

**Required additions to `taco-text`**:

1. **POS tagging** — noun/verb/adjective extraction for keyword filtering
   - Add `pos.rs` module with tagger
   - Export `POSTagger` struct with `tag(text: &str) -> Vec<TaggedToken>`
   - Target: ~80% accuracy on technical/professional text

2. **Stopword removal** — English + domain-specific lists
   - Expand `StopwordFilter` with tech resume domain list
   - Add `add_stopwords()`, `remove_stopwords()` methods
   - Include: "responsible", "managed", "worked", "various", "multiple"

3. **Phrase extraction** — bigram/trigram noun phrases
   - Add `phrase.rs` module
   - Extract "machine learning", "project management", "team leadership"
   - Use POS patterns: (Adj|Noun)+ Noun

4. **NER-lite** — entity type hints
   - Add `ner.rs` module
   - Categories: person, org, skill, tool, technology
   - Pattern-based + dictionary-based approach

5. **Industry-agnostic taxonomy matching**
   - Integrate O*NET skill/knowledge data into Rust
   - Add `TaxonomyMatcher` with O*NET skill matching

**Acceptance criteria**:
- All existing keyword extraction test cases pass via WASM
- Bundle size < 100KB gzipped
- Dual-path integration: WASM primary, JS fallback

**Key files**:
- `wasm/crates/taco-text/src/lib.rs` — main exports
- `wasm/crates/taco-text/src/keywords.rs` — current TF-IDF
- `wasm/crates/taco-text/src/similarity.rs` — cosine, jaccard, dice
- `src/lib/wasm/text.ts` — TypeScript wrapper
- `src/components/tenure/prepare/services/keyword-extraction.service.ts` — consumer

### 2. Formalize Internal Packages

Create API documentation in `docs/core/` for these existing internal packages:

| Package | Location | Doc Target |
|---------|----------|------------|
| TACo AI Provider | `functions/lib/ai/` | `docs/core/TACO_AI_PROVIDER.md` |
| TACo Logger | `src/lib/logger.ts` + `functions/lib/logger.ts` | `docs/core/TACO_LOGGER.md` |
| TACo Storage | `src/lib/storage/idb.ts` | `docs/core/TACO_STORAGE.md` |
| TACo Sync Engine | `src/lib/sync/` | `docs/core/TACO_SYNC_ENGINE.md` |
| TACo Crypto | `src/lib/crypto/` | `docs/core/TACO_CRYPTO.md` |
| TACo WASM Toolkit | `wasm/` + `src/lib/wasm/` | `docs/core/TACO_WASM_TOOLKIT.md` |

**Documentation template for each**:

```markdown
# TACo {Package}

> One-line summary

**Key files:** `src/path/to/main.ts`
**Status:** Production | Experimental | Planned

## Quick Reference

[Table of exports, types, key functions]

## Usage

```typescript
// 3-5 line minimal example
```

## API Reference

[Interface definitions]

## Extension Guide

[How to add provider/store/feature]

## Gotchas

[Edge cases, common pitfalls]
```

---

## P2 Workstreams (Evaluate)

### 3. Evaluate `taco-pdf` for Generation

**Current state**: Text extraction only (uses `lopdf`)

**Question**: Can we add PDF generation (HTML/CSS → PDF) to eliminate `html2canvas` + `jspdf` (~500KB combined)?

**Research tasks**:

1. Evaluate `printpdf` or `genpdf` Rust crates for WASM compilation
2. Assess HTML/CSS → PDF rendering feasibility in pure Rust
3. If viable, define JS API: `PdfGenerator.fromHtml(html: string, css: string) -> Uint8Array`
4. If not viable, document why and keep JS deps

**Decision criteria**:
- Can render resume HTML templates accurately
- Supports common CSS (fonts, colors, layout)
- WASM binary size increase < 150KB gzipped
- Performance within 2x of current solution

**Deliverable**: `docs/core/WASM_PDF_EVALUATION.md` with go/no-go decision

**Consumer**: `src/components/tenure/apply/utils/pdf-renderer.ts`

### 4. Evaluate Custom Markdown Parser

**Current state**: `marked` used in exactly 1 file (`src/components/common/LegalPage.tsx`)

**Question**: Is a ~50-line custom parser sufficient?

**Required syntax**:
- Headers (`#`, `##`, `###`)
- Bold/italic (`**`, `*`)
- Links (`[text](url)`)
- Unordered lists (`-`, `*`)
- Paragraphs

**NOT required**: tables, code blocks, blockquotes, footnotes, inline HTML

**Research tasks**:

1. Assess regex-based parser feasibility
2. Check if `marked` removal justifies maintenance overhead
3. If go: implement in `src/lib/markdown.ts`

**Decision criteria**:
- Parser < 100 lines
- Renders ToS/Privacy Policy correctly
- Zero dependencies

**Deliverable**: `docs/core/MARKDOWN_PARSER_EVALUATION.md` with go/no-go decision

---

## P3 Workstreams (Future / Non-Priority)

### 5. Evaluate `idb-keyval` Elimination

**Current state**: `src/lib/storage/idb.ts` wraps `idb-keyval` with typed stores, migrations, encryption hooks

**Question**: Can we eliminate the dependency by using raw IndexedDB API directly?

**Assessment**:
- Low ROI — the wrapper is comprehensive
- `idb-keyval` API surface is trivial
- Raw IDB is verbose but replaceable

**Decision**: Document rationale and keep `idb-keyval` unless bundle size becomes critical

**Deliverable**: `docs/core/IDB_KEYVAL_EVALUATION.md` (likely no-go)

### 6. `taco-compress` Expansion

**Current state**: Functional with Zstd, Brotli, Gzip

**Future possibilities**:
- Streaming compression for large payloads
- Compression level auto-tuning
- Content-type aware selection

**Priority**: Low — no current gaps

### 7. `taco-search` Integration

**Current state**: Functional full-text search engine

**Potential integrations**:
- Resume full-text search
- Ledger entry search
- Queue task search

**Priority**: Low — current app search is adequate

---

## Integration Strategy (Zero Downtime)

All replacements follow dual-path pattern:

```typescript
// Phase 1: WASM primary, JS fallback
const result = await wasmFallback(
  () => wasmModule.operation(input),   // primary
  () => jsLibrary.operation(input)      // fallback
);

// Phase 2: After 2 weeks error-free, remove fallback
const result = await wasmModule.operation(input);
```

**Use existing infrastructure**: `src/lib/wasm/index.ts` provides `getWasmModule({ fallback: true })`

---

## Anti-Patterns to Avoid

| Anti-Pattern | Why | Correct Approach |
|--------------|-----|------------------|
| Add new external AI SDKs | Our abstraction is better | Extend `functions/lib/ai/` |
| Add CSS utility libraries | We use inline styles | Add to design tokens |
| Add new NLP JS libraries | WASM is faster | Expand `taco-text` |
| Add new storage wrappers | IDB wrapper exists | Extend `src/lib/storage/idb.ts` |
| WASM validation replacement | Zod is universal, type-safe | Keep Zod |

---

## Clean-Up Tasks

After implementation, ensure:

1. [ ] Delete `docs/core/WASM_MIGRATION.md` (stale planning doc)
2. [ ] Update `AGENTS.md` dependency table with new state
3. [ ] Remove TODO comments in WASM crates referencing unimplemented features
4. [ ] Verify `vitest.config.ts` has no references to deleted crates

---

## Key Files Reference

### WASM Layer

| File | Purpose |
|------|---------|
| `wasm/crates/taco-text/src/lib.rs` | Text processing exports |
| `wasm/crates/taco-text/src/keywords.rs` | TF-IDF keyword extraction |
| `wasm/crates/taco-text/src/similarity.rs` | Cosine, Jaccard, Dice, Levenshtein |
| `wasm/crates/taco-pdf/src/lib.rs` | PDF extraction |
| `wasm/build.sh` | Build pipeline |
| `wasm/README.md` | Existing crate docs |

### TypeScript Integration

| File | Purpose |
|------|---------|
| `src/lib/wasm/index.ts` | WASM loader, fallback utilities |
| `src/lib/wasm/text.ts` | Text processing TS wrapper |

### Internal Packages

| File | Purpose |
|------|---------|
| `functions/lib/ai/provider.ts` | AI Provider interface |
| `functions/lib/ai/model-registry.ts` | Model registry |
| `src/lib/logger.ts` | Frontend logger |
| `src/lib/storage/idb.ts` | IndexedDB abstraction |
| `src/lib/sync/tenure-sync.ts` | Sync manager pattern |
| `src/lib/crypto/` | Encryption utilities |

### Consumers

| File | Uses |
|------|------|
| `src/components/tenure/prepare/services/keyword-extraction.service.ts` | NLP (target for `taco-text`) |
| `src/components/tenure/apply/utils/pdf-renderer.ts` | PDF generation (target for `taco-pdf` eval) |
| `src/components/common/LegalPage.tsx` | Markdown rendering (target for parser eval) |

---

**See:** `docs/core/TACO_WASM_V130_PRD.md` for complete technical specification

**See:** `docs/buildbooks/v1.3.0-WASM/TODO.md` for implementation checklist

---

*Copyright (c) 2025 Thoughtful App Co. All rights reserved.*
