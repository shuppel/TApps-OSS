# TACo v1.6.0 Buildbook — Rust SyncClient + Search/PDF Crates

> **Status**: Buildbook (specification — not yet implemented)  
> **Target release**: 2026-07-16 (estimated)  
> **Scope**: Rust-native sync client, server-side delta apply, search and PDF crate expansion  
> **Prior release**: v1.5.0 (cleanup, sync prioritization, real-time infrastructure)  
> **Motivation**: The Rust-native sync client and server-side delta apply unlock significant performance improvements. v1.6.0 adds full-text search and PDF parsing crates for advanced text processing.

---

## Executive Summary

v1.5.0 cleaned up the sync surface and added real-time sync infrastructure. v1.6.0 is a **performance and capability release** — it adds the Rust-native sync client with server-side delta apply, full-text search, and improved PDF parsing. This unlocks native sync performance, advanced text search, and better resume extraction.

1. **Rust SyncClient** — Native HTTP client in WASM with retry logic, replacing the TypeScript `fetch()` wrapper
2. **Server-side delta apply** — Diffs are applied on the server in Rust, reducing bandwidth and CPU on clients
3. **taco-search crate** — Tantivy-based full-text search for resumes and job postings
4. **taco-pdf crate expansion** — Improved resume parsing with table detection and layout analysis

---

## Deliverables

### D1. Rust SyncClient + Server-Side Delta Apply (P2 — Performance)

**Problem**: The TypeScript `fetch()` wrapper in `sync-protocol.ts` handles retries, auth headers, and error mapping. Deltas are computed in WASM but applied on the client in JavaScript. Server always stores full JSON even for small edits.

**Solution**: Native Rust HTTP client and server-side delta application.

**Rust SyncClient**:
```rust
pub struct SyncClient {
    base_url: String,
    auth_token: String,
    retry_policy: RetryPolicy,
}
impl SyncClient {
    pub async fn meta(&self, request: MetaRequest) -> Result<MetaResponse, SyncError>;
    pub async fn pull(&self, request: PullRequest) -> Result<PullResponse, SyncError>;
    pub async fn push(&self, request: PushRequest) -> Result<PushResponse, SyncError>;
    pub async fn resolve(&self, request: ResolveRequest) -> Result<ResolveResponse, SyncError>;
}
```

**Server-side delta apply**:
- Client sends `UnitData::Delta { base_version, ops }`
- Server loads base from R2, applies delta in Rust, stores result
- Reduces client CPU and bandwidth

**Acceptance Criteria**:
- [ ] `SyncClient` replaces TypeScript protocol layer
- [ ] Server applies deltas without loading full JSON into JS
- [ ] Fallback to inline push when delta base unknown
- [ ] Retry logic with exponential backoff (same semantics as today)

**Source**: Originally planned for v1.3.0 P0.3, deferred.

---

### D2. taco-search Crate (P3 — Feature)

**Problem**: Resume and job posting search is client-side JS string matching. Slow on large datasets, no relevance ranking, no fuzzy matching.

**Solution**: Tantivy-based full-text search in Rust.

**Scope**:
1. Index `masterResume.rawText`, `jobPostingText`, `companyName`, `roleName`
2. Fuzzy query support (typo-tolerant)
3. Relevance ranking with TF-IDF + custom boosts (recent applications higher)
4. Incremental index updates on sync pull

**Acceptance Criteria**:
- [ ] Search 10,000 job postings in <100ms
- [ ] Fuzzy match "softwar enginer" → "software engineer"
- [ ] Index auto-updates when new applications sync

**Source**: Originally scheduled for v1.3.6, deferred.

---

### D3. taco-pdf Crate Expansion (P3 — Feature)

**Problem**: Resume PDF parsing misses tables, multi-column layouts, and header/footer text. Resulting `rawText` is garbled for complex resumes.

**Solution**: Layout-aware PDF parsing with table detection.

**Scope**:
1. Detect multi-column layouts and read left-to-right per column
2. Detect tables and emit structured markdown
3. Ignore headers/footers (page numbers, "Confidential")
4. Extract embedded text layers when available, fallback to OCR

**Acceptance Criteria**:
- [ ] Complex 2-column resume parses as coherent single text stream
- [ ] Table data emitted as markdown table
- [ ] Parse time <2s for 3-page resume

**Source**: Originally scheduled for v1.3.6, deferred.

---

## Verification Checklist

- [ ] Rust SyncClient passes all existing protocol tests
- [ ] Server-side delta apply reduces push payload by >50% for small edits
- [ ] taco-search indexes 1,000 documents without blocking UI
- [ ] taco-pdf correctly parses 5 complex multi-column resumes
- [ ] All 500+ tests pass
- [ ] `pnpm run validate` passes

---

## Architecture Decisions

> **Note**: Architecture Decisions AD-1 (Granular Stores), AD-2 (Keep Monolithic Backup), and AD-3 (Field-Level Encryption in Rust) were moved to v1.4.0. See `docs/product/releases/RELEASE_v1.4.0.md`.

---

## Rollback Plan

This release is additive — the Rust SyncClient is an alternative to the TypeScript protocol layer. If issues arise:

1. Feature-flag `useRustClient: false` falls back to TypeScript `fetch()` wrapper
2. Server-side delta apply is server-only; client can continue with client-side delta
3. No data migration needed

---

## References

- `docs/core/archive/IDB_MIGRATION_PLAN_v1.2.0.md` — Original staged rollout plan
- `docs/product/buildbooks/archive/v1.3.0-WASM/` — WASM crate planning
- `wasm/crates/taco-sync/src/crypto/` — Encryption placeholder directory
- `wasm/crates/taco-text/src/lib.rs` — Existing DiffEngine
- `docs/product/releases/RELEASE_v1.4.0.md` — Prior release (includes granular domain stores and field-level encryption)
- `docs/product/releases/RELEASE_v1.5.0.md` — Prior prior release (cleanup, prioritization, real-time infrastructure)

---

*Authored: 2026-05-17*  
*Status: Buildbook — pending implementation*
