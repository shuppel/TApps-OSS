# TACo Unified Sync Architecture (v1.3.0)

> **Status**: Architecture design complete. Implementation scheduled for v1.3.0.
> **Author**: AI Agent v1.2.3 session
> **Date**: 2026-05-04
>
> **Context**: This document supersedes the dual-sync approach (`tempo-sync.ts` + `tenure-sync.ts`) which caused boundary bleeding and redundant complexity. The new architecture unifies all sync behind a single Rust/WASM `taco-sync` crate.

---

## 1. The Problem (Current State in v1.2.2)

### 1.1 Boundary Bleeding

```
Before (v1.2.2):
  tempo-sync.ts ──────┐
                      ├──► SyncManager.ts (×2 instances)
  tenure-sync.ts ─────┘
                      ↑
         Both collect data, validate, push/pull, conflict-resolve
         Each app has its own storage keys, Zod schemas, data shape
```

**Issues**:
- **Code duplication**: Both files do the same thing (collect, validate, sync)
- **Schema drift**: Tempo and Tenure schemas evolve separately; no single source of truth
- **IDB migration complexity**: Each app migrates independently; Prepare (Tenure) moved to IDB in v1.2.0, Tempo still on localStorage
- **Cross-app sync impossible**: No mechanism for sharing data between Tenure and Tempo
- **D1 schema mismatch**: Cloudflare D1 tables mirror the fractured JS structure

### 1.2 WASM Underutilization

The `taco-sync` crate (exists since before v1.2.0) provides:
- `DiffEngine`: JSON diff/patch (complete, tested)
- `SyncEngine`: Three-way merge, conflict detection (complete, tested)

**But it's not wired into the JS sync pipeline at all.** The JS `SyncManager.ts` re-implements:
- Conflict detection (simpler, less robust)
- Merge logic (timestamp-based only, no three-way)
- Diffing (none - pushes entire documents)

### 1.3 Storage Fragmentation

| Domain | Storage | Keys |
|--------|---------|------|
| Tenure Pipeline | localStorage | `tenure_prospect_*` |
| Tenure Prepare | IndexedDB | `TenurePrepareData` store |
| Tenure Prosper | localStorage | `tenure_prosper_*` |
| Tenure Apply | localStorage | `tenure_apply_*` |
| Tempo Sessions | localStorage | `session-{date}` |
| Tempo Queue | localStorage | `tempo_queue_*` |
| Tempo Ledger | localStorage | `tempo_ledger` |
| Tempo Settings | localStorage | `tempo_app_settings` |

**8 different storage namespaces**, each with its own keys, migration logic, and sync boundary.

---

## 2. The Solution (v1.3.0 Architecture)

### 2.1 High-Level Design

```
After (v1.3.0):

  ┌─────────────────────────────────────────────────────────────┐
  │                    Unified Schema (Rust)                    │
  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐│
  │  │   Tenure    │  │    Tempo    │  │      Common         ││
  │  │   Types     │  │    Types    │  │  (User, Settings)   ││
  │  └──────┬──────┘  └──────┬──────┘  └──────────┬──────────┘│
  └─────────┼────────────────┼────────────────────┼───────────┘
            │                │                    │
            └────────────────┴────────────────────┘
                             │
  ┌──────────────────────────▼──────────────────────────────┐
  │              taco-sync WASM Crate                         │
  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
  │  │  Schema     │  │   Sync      │  │    Storage        │  │
  │  │  Registry   │  │   Engine    │  │    Abstraction    │  │
  │  │  (all apps) │  │  (3-way)    │  │  (IDB/local/D1)   │  │
  │  └──────┬──────┘  └──────┬──────┘  └──────────┬──────────┘  │
  └─────────┼────────────────┼────────────────────┼───────────┘
            │                │                    │
            └────────────────┴────────────────────┘
                             │
  ┌──────────────────────────▼──────────────────────────────┐
  │              JS Thin Wrapper (src/lib/sync/)            │
  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐│
  │  │  WasmLoader │  │  AuthFetch  │  │   Event Bridge      ││
  │  │  (init)     │  │  (HTTP)     │  │  (storage events)   ││
  │  └─────────────┘  └─────────────┘  └─────────────────────┘│
  └─────────────────────────────────────────────────────────────┘
```

### 2.2 Core Principles

1. **Single Schema**: All TACo data types defined in Rust. JS generates TypeScript types from Rust (`ts-rs` or similar).
2. **Single Sync Engine**: `taco-sync` crate handles all apps. No `tempo-sync.ts` / `tenure-sync.ts`.
3. **Storage Abstraction**: Rust crate defines a `StorageBackend` trait. Implementations: `IdbBackend`, `LocalStorageBackend`, `D1Backend`.
4. **Domain Separation, Not Code Duplication**: Tenure and Tempo are **domains** within the unified schema, not separate sync systems.
5. **Push Deltas, Not Documents**: Use WASM `DiffEngine` to compute per-field deltas. Sync only what changed.

---

## 3. Unified Schema Design

### 3.1 Why One Schema

Currently:
- **Tenure sync** validates with Zod schemas: `JobApplicationSchema`, `MasterResumeSchema`, `WizardStateSchema`, etc.
- **Tempo sync** validates with: `QueueTasksStorageSchema`, `LedgerStorageSchema`, `YourTempoStorageSchema`
- **D1 schema** (migrations 0001-0017): `users`, `subscriptions`, `apply_applications`, `user_credits`, etc.
- **R2 blob storage**: Raw JSON blobs with app-specific paths

These are **four separate schema systems** that drift independently.

The unified schema defines all data types **once in Rust**. TypeScript types are generated from Rust. D1 tables are derived from the same schema. R2 blob format is the serialized schema.

### 3.2 Top-Level Data Shape

```rust
// wasm/crates/taco-sync/src/schema/document.rs

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

/// Monotonic clock for versioning (millis since epoch, but strictly increasing)
pub type Version = u64;
pub type Timestamp = DateTime<Utc>;

/// Root document - stored as a single unit in R2, indexed by D1
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct TacoDocument {
    pub header: DocumentHeader,
    pub domains: DomainData,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct DocumentHeader {
    /// Monotonic version counter. Incremented on every mutation.
    pub version: Version,

    /// Device that made the last modification
    pub device_id: String,

    /// When this version was created
    pub modified_at: Timestamp,

    /// Schema version for forward migration
    pub schema_version: u16,

    /// BLAKE3 hash of the serialized domains (for integrity)
    pub checksum: String,

    /// Compressed size in bytes (for monitoring)
    pub compressed_size: u32,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct DomainData {
    pub tenure: TenureData,
    pub tempo: TempoData,
    pub common: CommonData,
}
```

### 3.3 Tenure Domain

```rust
// wasm/crates/taco-sync/src/schema/tenure.rs

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct TenureData {
    pub pipeline: PipelineData,
    pub prepare: PrepareData,
    pub prosper: ProsperData,
    pub discover: DiscoverData,
    pub apply: ApplyData,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct PipelineData {
    pub applications: Vec<JobApplication>,
    pub profile: Option<UserProfile>,
    pub settings: ProspectSettings,
    pub feature_flags: TenureFeatureFlags,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct JobApplication {
    pub id: String,
    pub company_name: String,
    pub position_title: String,
    pub status: ApplicationStatus,
    pub date_applied: Timestamp,
    pub url: Option<String>,
    pub salary: Option<SalaryRange>,
    pub location: Option<String>,
    pub notes: Option<String>,
    pub phase_comments: Vec<PhaseComment>,
    pub updated_at: Timestamp,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct PrepareData {
    pub master_resume: Option<MasterResume>,
    pub variants: Vec<ResumeVariant>,
    pub wizard_state: WizardState,
    pub current_variant_id: Option<String>,
    pub mutation_history: Vec<MutationHistoryEntry>,
    pub job_targets: Vec<JobTarget>,
    pub comparison_sessions: Vec<ComparisonSession>,
    pub wizard_session: Option<WizardSession>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ProsperData {
    pub salary_history: Option<SalaryHistory>,
    pub check_ins: Vec<QuarterlyCheckIn>,
    pub accomplishments: Vec<AccomplishmentEntry>,
    pub employment_state: EmploymentState,
    pub review_cycles: Vec<ReviewCycle>,
    pub self_reviews: Vec<SelfReview>,
    pub external_feedback: Vec<ExternalFeedback>,
    pub accolades: Vec<AccoladeEntry>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct DiscoverData {
    pub riasec_answers: Option<RIASECAnswers>,
    pub assessments: Option<AssessmentResults>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct ApplyData {
    pub search_history: Vec<SearchHistoryEntry>,
    pub favorite_searches: Vec<FavoriteSearch>,
    pub applied_jobs: Vec<AppliedJob>,
}
```

### 3.4 Tempo Domain

```rust
// wasm/crates/taco-sync/src/schema/tempo.rs

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct TempoData {
    pub sessions: SessionsData,
    pub queue: QueueData,
    pub ledger: LedgerData,
    pub your_tempo: YourTempoData,
    pub settings: TempoSettings,
    pub profile: TempoProfile,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct SessionsData {
    /// Keyed by date: "2026-05-04"
    pub sessions: HashMap<String, Session>,
    pub active_timer: Option<ActiveTimer>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct QueueData {
    pub tasks: Vec<QueueTask>,
    pub settings: QueueSettings,
    pub sort_mode: String,
    pub group_mode: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct LedgerData {
    pub entries: Vec<LedgerEntry>,
    pub cadences: Vec<Cadence>,
    pub relations: Vec<Relation>,
    pub compositions: Vec<Composition>,
    pub collections: Vec<Collection>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct YourTempoData {
    pub debriefs: Vec<Debrief>,
    pub analytics: AnalyticsSnapshot,
}
```

### 3.5 Common Domain

```rust
// wasm/crates/taco-sync/src/schema/common.rs

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct CommonData {
    pub user: UserIdentity,
    pub preferences: GlobalPreferences,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct UserIdentity {
    pub id: String,
    pub email: String,
    pub timezone: Option<String>,
    pub created_at: Timestamp,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct GlobalPreferences {
    pub theme: String,
    pub reduced_motion: bool,
    pub language: String,
}
```

### 3.6 TypeScript Generation

The Rust schema is the source of truth. TypeScript types are generated at build time:

```bash
# In CI / build step
cd wasm/crates/taco-sync
 cargo test  # Validates schema
wasm-pack build --target web --out-dir ../../../src/lib/sync/generated
# Or use ts-rs: cargo run --bin generate-ts-types > ../../../src/schemas/generated/sync.types.ts
```

Generated output:
```typescript
// src/schemas/generated/sync.types.ts
export interface TacoDocument {
  header: DocumentHeader;
  domains: DomainData;
}

export interface DocumentHeader {
  version: number;
  device_id: string;
  modified_at: string; // ISO 8601
  schema_version: number;
  checksum: string;
  compressed_size: number;
}

export interface DomainData {
  tenure: TenureData;
  tempo: TempoData;
  common: CommonData;
}

// ... all nested types
```

All existing Zod schemas (`JobApplicationSchema`, `QueueTasksStorageSchema`, etc.) are **replaced by** the generated types + runtime validation from the WASM boundary.


### 3.2 Tenure Domain

```rust
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct TenureData {
    pub pipeline: PipelineData,
    pub prepare: PrepareData,
    pub prosper: ProsperData,
    pub discover: DiscoverData,
    pub apply: ApplyData,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct PipelineData {
    pub applications: Vec<JobApplication>,
    pub profile: Option<UserProfile>,
    pub settings: ProspectSettings,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct PrepareData {
    pub master_resume: Option<MasterResume>,
    pub variants: Vec<ResumeVariant>,
    pub wizard_state: WizardState,
    pub current_variant_id: Option<String>,
    pub mutation_history: Vec<MutationHistoryEntry>,
}

// ... ProsperData, DiscoverData, ApplyData follow same pattern
```

### 3.3 Tempo Domain

```rust
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct TempoData {
    pub sessions: SessionsData,
    pub queue: QueueData,
    pub ledger: LedgerData,
    pub settings: TempoSettings,
    pub profile: TempoProfile,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct QueueData {
    pub tasks: Vec<QueueTask>,
    pub settings: QueueSettings,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct LedgerData {
    pub entries: Vec<LedgerEntry>,
    pub cadences: Vec<Cadence>,
    pub relations: Vec<Relation>,
}
```

### 3.4 Common Domain

```rust
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct CommonData {
    pub user: UserIdentity,
    pub feature_flags: FeatureFlags,
    pub preferences: GlobalPreferences,
}
```

### 3.5 Key Insight: Flattened Sync Units

Instead of syncing the entire `TacoDocument` (which could be 200KB+ for large resumes), the sync engine breaks it into **sync units**:

```rust
/// A sync unit is the smallest independently-syncable piece
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct SyncUnit {
    pub path: String,           // e.g., "tenure.prepare.master_resume"
    pub version: u64,
    pub checksum: String,       // BLAKE3 hash
    pub data: Value,            // JSON value at this path
}
```

The sync protocol operates on `SyncUnit` collections, not whole documents. This enables:
- **Parallel sync**: Pipeline and Tempo sync independently
- **Partial sync**: Only sync the unit that changed
- **Selective sync**: Tempo-only users don't download Tenure data

---

## 4. Storage Architecture: D1 + R2 + IDB

### 4.1 The Three-Layer Stack

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT (Browser)                                │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────────────────┐ │
│  │  Unified IDB    │  │  taco-sync WASM │  │  JS Thin Wrapper            │ │
│  │  (All domains)  │  │  (Schema + Sync)│  │  (Reactives, UI hooks)      │ │
│  │                 │  │                 │  │                             │ │
│  │  object store:  │  │  DiffEngine     │  │  useStore('tenure.prepare') │ │
│  │  "taco_sync_v1" │  │  SyncEngine     │  │  useStore('tempo.queue')    │ │
│  │                 │  │  Compress       │  │  useSyncStatus()            │ │
│  │  key: user_id   │  │  Encrypt        │  │                             │ │
│  │  value: blob    │  │                 │  │                             │ │
│  └────────┬────────┘  └────────┬────────┘  └─────────────────────────────┘ │
└───────────┼────────────────────┼──────────────────────────────────────────┘
            │                    │
            │  ┌───────────────┐ │
            └──┤  Sync Pull    │─┘
               │  Sync Push    │
               └───────┬───────┘
                       │ HTTPS
┌──────────────────────▼──────────────────────────────────────────────────────┐
│                          CLOUDFLARE (Edge)                                 │
│  ┌────────────────────────────┐  ┌────────────────────────────────────────┐  │
│  │  Pages Functions (JS)      │  │  D1 Database                           │  │
│  │                          │  │                                        │  │
│  │  /api/sync/v2/meta       │  │  sync_metadata table                   │  │
│  │  /api/sync/v2/pull       │  │  sync_units table                      │  │
│  │  /api/sync/v2/push       │  │  sync_history table                    │  │
│  │  /api/sync/v2/resolve    │  │                                        │  │
│  └────────────┬─────────────┘  └────────────────────┬───────────────────┘  │
│               │                                     │                      │
│               │  ┌──────────────────────────────┐ │                      │
│               └──┤  R2 Blob Storage             │─┘                      │
│                  │                              │                         │
│                  │  sync/{user_id}/v{version}   │                         │
│                  │  (compressed, encrypted)     │                         │
│                  └──────────────────────────────┘                         │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 4.2 D1 Schema (NEW migration: `0018_sync_schema.sql`)

D1 stores **metadata only** - not the full document. The actual document blobs live in R2.

```sql
-- ============================================================================
-- Unified Sync Metadata Schema
-- Migration: 0018_sync_schema.sql
-- ============================================================================

-- Sync units: one row per user, one document per row
-- The document is versioned; D1 tracks versions, R2 stores the blob
CREATE TABLE IF NOT EXISTS sync_documents (
  user_id               TEXT    NOT NULL,
  version               INTEGER NOT NULL,
  checksum              TEXT    NOT NULL,
  compressed_size       INTEGER NOT NULL,
  device_id             TEXT    NOT NULL,
  modified_at           INTEGER NOT NULL,  -- Unix millis
  schema_version        INTEGER NOT NULL DEFAULT 1,
  r2_key                TEXT    NOT NULL,  -- "sync/{user_id}/v{version}.zst"

  PRIMARY KEY (user_id, version)
);

CREATE INDEX IF NOT EXISTS idx_sync_docs_user_version
  ON sync_documents(user_id, version DESC);

CREATE INDEX IF NOT EXISTS idx_sync_docs_checksum
  ON sync_documents(checksum);

-- Unit-level metadata for partial sync
-- Each "unit" is a path within the document (e.g., "tenure.prepare.master_resume")
CREATE TABLE IF NOT EXISTS sync_units (
  user_id               TEXT    NOT NULL,
  path                  TEXT    NOT NULL,  -- "tenure.prepare.master_resume"
  version               INTEGER NOT NULL,
  checksum              TEXT    NOT NULL,
  size                  INTEGER NOT NULL,
  modified_at           INTEGER NOT NULL,
  device_id             TEXT    NOT NULL,

  PRIMARY KEY (user_id, path)
);

CREATE INDEX IF NOT EXISTS idx_sync_units_user
  ON sync_units(user_id, path);

-- Sync history: every push creates a row
-- Enables point-in-time recovery
CREATE TABLE IF NOT EXISTS sync_history (
  id                    TEXT    NOT NULL PRIMARY KEY,
  user_id               TEXT    NOT NULL,
  version               INTEGER NOT NULL,
  device_id             TEXT    NOT NULL,
  pushed_at             INTEGER NOT NULL,
  r2_key                TEXT    NOT NULL,
  size_before           INTEGER NOT NULL,
  size_after            INTEGER NOT NULL,
  change_summary        TEXT,              -- JSON: { "added": [], "modified": [], "removed": [] }

  FOREIGN KEY (user_id, version) REFERENCES sync_documents(user_id, version)
);

CREATE INDEX IF NOT EXISTS idx_sync_history_user
  ON sync_history(user_id, pushed_at DESC);
```

### 4.3 R2 Blob Format

R2 stores **compressed, encrypted document blobs**:

```
Key format:  sync/{user_id}/v{version}.zst
             sync/{user_id}/history/v{version}_{timestamp}.zst

Content:    ZSTD-compressed TacoDocument (serialized as MessagePack or JSON)
            Encrypted with user-specific key (derived from auth token + salt)

Metadata:   Stored in D1 sync_documents table (checksum, size, device_id)
```

### 4.4 Client-Side IDB Schema

```typescript
// src/lib/storage/idb.ts (v1.3.0 unified)

export enum IdbStoreName {
  // v1.3.0: Single unified store replaces all app-specific stores
  TacoSyncData = 'taco_sync_data',

  // Legacy stores (removed in v1.3.2)
  // TenurePrepareData = 'tenure_prepare_data',  // REMOVED
  // TenurePipelineData = 'tenure_pipeline_data', // REMOVED
}

interface TacoSyncRecord {
  user_id: string;
  version: number;
  checksum: string;
  device_id: string;
  modified_at: number;
  schema_version: number;
  // The actual document (encrypted at rest)
  document: ArrayBuffer;
  // Unit metadata for partial sync
  units: Array<{ path: string; version: number; checksum: string }>;
}
```

### 4.5 Encryption

Sensitive fields are encrypted **at the document level** using a field-level cipher:

```rust
// wasm/crates/taco-sync/src/crypto/field_cipher.rs

pub struct FieldLevelCipher {
    key: [u8; 32],  // Derived from user auth token + device salt
}

impl FieldLevelCipher {
    /// Encrypt specific fields within a document
    /// Fields marked with #[sensitive] in schema are encrypted
    pub fn encrypt_document(&self, doc: &mut TacoDocument) {
        // Encrypt: master_resume.contact_info, salary_history.entries, etc.
    }

    /// Decrypt sensitive fields after reading from storage
    pub fn decrypt_document(&self, doc: &mut TacoDocument) {
        // Reverse of encrypt
    }
}
```

Encryption is **transparent to sync**: the sync engine operates on ciphertext. Only the client-side IDB and R2 blobs contain encrypted data.

### 4.6 Storage Backend Trait (Rust)

```rust
// wasm/crates/taco-sync/src/storage/backend.rs

#[async_trait::async_trait(?Send)]
pub trait StorageBackend {
    async fn read_document(&self, user_id: &str) -> Result<Option<TacoDocument>, StorageError>;
    async fn write_document(&self, doc: &TacoDocument) -> Result<(), StorageError>;
    async fn read_unit(&self, user_id: &str, path: &str) -> Result<Option<SyncUnit>, StorageError>;
    async fn write_unit(&self, user_id: &str, unit: &SyncUnit) -> Result<(), StorageError>;
    async fn list_units(&self, user_id: &str) -> Result<Vec<UnitMeta>, StorageError>;
    async fn get_document_meta(&self, user_id: &str) -> Result<Option<DocumentMeta>, StorageError>;
}

// Implementations
pub struct IdbBackend;      // Client-side IndexedDB
pub struct R2Backend;       // Cloudflare R2 (server-side)
pub struct D1MetaBackend;   // Cloudflare D1 (server-side metadata)
```

---

## 5. Sync Protocol (v2)

### 5.1 Endpoint Consolidation

Current endpoints (v1.2.x):
```
POST /api/sync/tenure/push     POST /api/sync/tempo/push
POST /api/sync/tenure/pull     POST /api/sync/tempo/pull
POST /api/sync/tenure/meta     POST /api/sync/tempo/meta
POST /api/sync/brain-gate/push ...
```

New endpoints (v1.3.0):
```
POST /api/sync/v2/meta         → Get server metadata (D1 query)
POST /api/sync/v2/pull         → Download document/unit from R2
POST /api/sync/v2/push         → Upload document/unit to R2 + D1
POST /api/sync/v2/resolve      → Resolve conflicts via WASM merge
POST /api/sync/v2/history     → List version history (D1 query)
POST /api/backup/v2/create    → Point-in-time backup (R2 copy)
POST /api/backup/v2/restore   → Restore from backup (R2 copy back)
```

**No app-specific paths.** The sync engine is agnostic to domains.

### 5.2 Meta Request

Client asks: "What do I need?"

```json
// POST /api/sync/v2/meta
{
  "device_id": "abc123",
  "client_version": 156,
  "units": [
    { "path": "tenure.prepare.master_resume", "version": 42, "checksum": "a1b2c3..." },
    { "path": "tempo.queue.tasks", "version": 15, "checksum": "d4e5f6..." },
    { "path": "common.user", "version": 3, "checksum": "g7h8i9..." }
  ]
}
```

Server queries D1 `sync_units` table and responds:

```json
{
  "document_version": 157,
  "outdated": [
    { "path": "tenure.prepare.master_resume", "server_version": 43, "r2_key": "sync/u123/v43.zst" }
  ],
  "missing": [
    { "path": "tempo.ledger.entries", "server_version": 1, "r2_key": "sync/u123/v1.zst" }
  ],
  "current": [
    { "path": "tempo.queue.tasks", "version": 15 },
    { "path": "common.user", "version": 3 }
  ],
  "conflicts": [],
  "server_device_id": "def456",
  "server_modified_at": "2026-05-04T12:34:56Z"
}
```

### 5.3 Pull Request

Client downloads outdated/missing units:

```json
// POST /api/sync/v2/pull
{
  "device_id": "abc123",
  "r2_keys": ["sync/u123/v43.zst", "sync/u123/v1.zst"]
}
```

Server fetches from R2, decrypts (if needed), returns:

```json
{
  "units": [
    {
      "path": "tenure.prepare.master_resume",
      "version": 43,
      "checksum": "e5f6...",
      "data": { /* JSON or MessagePack */ }
    }
  ]
}
```

### 5.4 Push Request

Client pushes changes. The WASM `DiffEngine` computes deltas on the client:

```rust
// Client-side WASM
let delta = diff_engine.diff(&base_document, &local_document);
let compressed = compress_engine.zstd_encode(&delta);
let encrypted = cipher.encrypt(&compressed);
```

```json
// POST /api/sync/v2/push
{
  "device_id": "abc123",
  "base_version": 156,
  "new_version": 157,
  "checksum": "sha256...",
  "compressed_size": 2048,
  "encrypted_blob": "base64...",  // ZSTD-compressed, encrypted delta
  "units": [
    { "path": "tempo.queue.tasks", "version": 16, "checksum": "a1b2..." },
    { "path": "tenure.prepare.master_resume", "version": 43, "checksum": "c3d4..." }
  ],
  "change_summary": {
    "added": ["tempo.ledger.entries[42]"],
    "modified": ["tempo.queue.tasks[3].status"],
    "removed": []
  }
}
```

Server:
1. Validates auth + sync subscription
2. Fetches base document from R2 (version 156)
3. Decrypts and decompresses delta
4. Applies delta with `DiffEngine::patch_js` (WASM call from Functions)
5. Computes checksum of merged document
6. Stores new document in R2: `sync/{user_id}/v157.zst`
7. Writes metadata to D1: `sync_documents` + `sync_units` + `sync_history`
8. Returns:

```json
{
  "success": true,
  "server_version": 157,
  "checksum": "verified...",
  "conflicts": [],
  "units_accepted": 2
}
```

### 5.5 Conflict Resolution

When the server detects conflicts (both client and server modified the same unit since base):

```json
{
  "success": false,
  "conflicts": [
    {
      "path": "tenure.prepare.master_resume",
      "type": "concurrent_modification",
      "local_version": 43,
      "remote_version": 44,
      "strategy": "merge"  // or "local_wins", "remote_wins", "timestamp", "manual"
    }
  ]
}
```

The client calls WASM `SyncEngine::merge_js(base, local, remote)` and re-pushes.

### 5.6 Server-Side Backup (R2 Copy)

On every successful push, the server creates a historical snapshot:

```
R2 key: sync/{user_id}/history/v157_20260504_123456.zst
```

D1 tracks it:
```sql
INSERT INTO sync_history (id, user_id, version, device_id, pushed_at, r2_key, ...)
```

**Point-in-time restore:** Client requests `/api/backup/v2/restore?version=155`. Server copies `history/v155_*.zst` to `current.zst`.

### 5.7 Blob Storage (R2) — Already Active

**Current state (v1.2.x):** R2 already stores sync data as JSON blobs:
```
sync/{user_id}/tenure/current.json
sync/{user_id}/tenure/meta.json
sync/{user_id}/tenure/history/{version}.json
```

**v1.3.0 change:**
- Path format changes from app-specific to unified: `sync/{user_id}/v{version}.zst`
- Content format changes from raw JSON to ZSTD-compressed + encrypted
- D1 metadata table enables fast meta queries without reading blobs

---

## 6. JS Integration

### 6.1 WASM Module Interface

```typescript
// src/lib/sync/wasm-sync.ts (NEW - replaces tempo-sync.ts + tenure-sync.ts)

import { getWasmModule, WasmModule } from '@/lib/wasm';
import type {
  TacoDocument,
  DomainData,
  SyncState,
  ResolutionStrategy,
} from '@/schemas/generated/sync.types';

interface TacoSyncEngine {
  // Initialize with user identity + device ID
  init(userId: string, deviceId: string): Promise<void>;

  // Load full document from IDB (or seed with defaults)
  loadDocument(): Promise<TacoDocument>;

  // Read a specific domain path
  read<T>(path: string): T;

  // Write to a specific domain path (triggers diff + debounced sync)
  write<T>(path: string, value: T): Promise<void>;

  // Force immediate sync
  sync(): Promise<SyncResult>;

  // Subscribe to sync status
  onStatusChange(callback: (state: SyncState) => void): () => void;

  // Conflict resolution
  resolveConflict(path: string, strategy: ResolutionStrategy): Promise<void>;

  // Get document for export/backup
  exportDocument(): Promise<TacoDocument>;

  // Import document (migration, restore)
  importDocument(doc: TacoDocument): Promise<void>;
}

// Singleton instance
let _syncEngine: TacoSyncEngine | null = null;

export async function getTacoSyncEngine(): Promise<TacoSyncEngine> {
  if (!_syncEngine) {
    const wasm = await getWasmModule(WasmModule.Sync);
    _syncEngine = new wasm.TacoSyncEngine();
    const user = await getCurrentUser(); // From auth context
    await _syncEngine.init(user.id, getDeviceId());
  }
  return _syncEngine;
}
```

### 6.2 Reactive Store Integration

Instead of per-app stores (`pipelineStore`, `tempoStore`), all data lives in the unified document:

```typescript
// src/lib/sync/store.ts

import { createSignal, createMemo } from 'solid-js';
import { getTacoSyncEngine } from './wasm-sync';

// Reactive proxy over the WASM document
export function createDomainSignal<T>(path: string) {
  const [value, setValue] = createSignal<T>();

  // Initialize from WASM engine
  getTacoSyncEngine().then((engine) => {
    setValue(engine.read(path));

    // Subscribe to changes (from other tabs, sync pulls, local edits)
    engine.onChange(path, (newValue) => {
      setValue(() => newValue);
    });
  });

  // Setter writes back to WASM engine (which handles diff + sync)
  const setDomainValue = async (newValue: T) => {
    const engine = await getTacoSyncEngine();
    await engine.write(path, newValue);
    setValue(() => newValue);
  };

  return [value, setDomainValue] as const;
}

// Usage in components
const [applications, setApplications] = createDomainSignal('tenure.pipeline.applications');
const [queueTasks, setQueueTasks] = createDomainSignal('tempo.queue.tasks');
```

### 6.3 Store Migration from v1.2.x

Current stores (v1.2.x):
```typescript
// pipeline/store.ts
const [state, setState] = createStore<PipelineStoreState>({...});

// tempo/session-manager/hooks/useSessionCrud.ts
const [sessions, setSessions] = createSignal<Session[]>([]);
```

New stores (v1.3.0):
```typescript
// All data lives in the unified document
const [document, setDocument] = createDomainSignal<TacoDocument>('');

// Derived signals for specific domains
const applications = () => document()?.domains.tenure.pipeline.applications ?? [];
const sessions = () => document()?.domains.tempo.sessions.sessions ?? {};
```

**Migration path:**
1. On first v1.3.0 boot, read all localStorage keys
2. Map to unified schema paths
3. Write to IDB via WASM engine
4. Set `taco_v1_3_0_migration_completed` flag
5. Keep localStorage as read-only backup for 90 days

### 6.4 Cross-Tab Sync (StorageEventBus → WASM)

The `StorageEventBus` built in v1.2.3 becomes the WASM `StorageObserver`:

```typescript
// v1.2.3 (current)
import { subscribeToTempoSync } from '@/lib/storage/event-bus';

// v1.3.0 (future)
const engine = await getTacoSyncEngine();
engine.onChange('*', (path, newValue) => {
  // Reactively update any component listening to this path
  // No manual reloads needed - WASM handles it
});
```

---

## 7. File Structure

### 7.1 WASM Crate (taco-sync)

```
wasm/crates/taco-sync/
├── Cargo.toml
├── src/
│   ├── lib.rs              # wasm_bindgen exports
│   ├── schema.rs           # Unified schema types
│   ├── sync_engine.rs      # Main sync orchestrator
│   ├── diff_engine.rs      # Diff/patch (already exists)
│   ├── merge_engine.rs     # Three-way merge (already exists)
│   ├── storage/
│   │   ├── mod.rs
│   │   ├── backend.rs      # StorageBackend trait
│   │   ├── idb_backend.rs  # IndexedDB implementation
│   │   └── d1_backend.rs   # D1 implementation (future)
│   ├── protocol/
│   │   ├── mod.rs
│   │   ├── meta.rs         # Meta request/response
│   │   ├── pull.rs         # Pull request/response
│   │   ├── push.rs         # Push request/response
│   │   └── delta.rs        # Delta encoding
│   └── crypto/
│       └── field_cipher.rs # Field-level encryption
└── tests/
    └── sync_tests.rs
```

### 7.2 JS Sync Layer (NEW)

```
src/lib/sync/
├── index.ts                # Re-exports
├── wasm-sync.ts            # WASM sync engine wrapper (REPLACES tempo-sync.ts + tenure-sync.ts)
├── types.ts                # Shared types
├── protocol.ts             # HTTP client for sync API
├── StorageEventBus.ts      # Already created in v1.2.3
├── observers/
│   ├── idb-observer.ts     # Watch IndexedDB changes
│   └── storage-observer.ts # Watch localStorage changes (legacy)
└── legacy/
    ├── SyncManager.ts      # Kept for v1.3.0 compatibility
    ├── tempo-sync.ts       # DEPRECATED - removed in v1.3.2
    └── tenure-sync.ts      # DEPRECATED - removed in v1.3.2
```

---

## 8. Dependencies

### 8.1 WASM Crate Dependencies

```toml
[dependencies]
taco-core = { path = "../taco-core" }
taco-compress = { path = "../taco-compress" }  # For delta compression

# WASM bindings
wasm-bindgen = "0.2.91"
wasm-bindgen-futures = "0.4.41"
js-sys = "0.3.68"
web-sys = { version = "0.3.68", features = ["IdbFactory", "IdbDatabase", ...] }

# Serialization
serde = { version = "1.0", features = ["derive"] }
serde-wasm-bindgen = "0.6"
serde_json = "1.0"

# Async
futures = "0.3"

# Hashing (for checksums)
blake3 = "1.5"

# Time
chrono = { version = "0.4", features = ["wasmbind"] }

# Error handling
thiserror = "1.0"
```

### 8.2 New WASM Pack Profile

Add to `wasm/Cargo.toml` workspace:

```toml
# taco-sync needs web-sys IndexedDB features
[workspace.dependencies]
# ... existing deps ...
web-sys = { version = "0.3.68", features = [
  "IdbFactory", "IdbDatabase", "IdbObjectStore",
  "IdbTransaction", "IdbRequest", "IdbCursor",
  "IdbIndex", "IdbKeyRange", "Storage",
  "Window", "console",
] }
```

---

## 9. Testing Strategy

### 9.1 Rust Unit Tests

```rust
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_sync_unit_merge_no_conflict() {
        let base = create_test_document("John", 30);
        let local = create_test_document("John", 31);
        let remote = create_test_document("Jane", 30);

        let engine = SyncEngine::new(ResolutionStrategy::Merge);
        let result = engine.merge(&base, &local, &remote);

        assert!(matches!(result, MergeResult::Success(_)));
        if let MergeResult::Success(merged) = result {
            assert_eq!(merged["name"], "Jane");  // Remote wins (different fields)
            assert_eq!(merged["age"], 31);        // Local wins (different fields)
        }
    }

    #[test]
    fn test_delta_encoding_reduces_size() {
        let old = large_document();
        let new = large_document_with_one_change();

        let diff = DiffEngine::diff(&old, &new);
        let delta = DeltaEncoder::encode(&diff);

        assert!(delta.len() < serde_json::to_vec(&new).unwrap().len() / 10);
    }
}
```

### 9.2 JS Integration Tests

```typescript
// tests/sync/wasm-sync.test.ts
describe('WASM Sync Engine', () => {
  beforeAll(async () => {
    await initWasm({ modules: [WasmModule.Sync] });
  });

  it('should diff two documents in WASM', async () => {
    const engine = await getSyncEngine();
    const diff = engine.diff(oldDoc, newDoc);
    expect(diff.ops).toHaveLength(1);
  });

  it('should sync across tabs via StorageEventBus', async () => {
    // Simulate cross-tab sync
    const tab1 = await getSyncEngine();
    const tab2 = await getSyncEngine();

    await tab1.write('tempo.queue.tasks', tasks);
    // StorageEventBus should notify tab2
    await waitFor(() => tab2.read('tempo.queue.tasks'));
  });
});
```

---

## 10. Migration Timeline

| Version | Milestone | Breaking Changes | Risk |
|---------|-----------|-----------------|------|
| **v1.2.3** | Stop-bleeding hotfix | None. Fixes listener accumulation. StorageEventBus created. | Low |
| **v1.3.0** | WASM Sync Engine MVP | `taco-sync` crate integrated. WASM diff/merge replaces JS equivalents. Keep dual sync files as thin shims. | Medium |
| **v1.3.2** | Unified IDB Schema | All data migrates to single IDB store. Schema-driven. Remove per-app stores. | High |
| **v1.4.0** | D1 Sync Metadata | New migration `0018_sync_schema.sql`. Server queries D1 for meta, R2 for blobs. | Medium |
| **v1.5.0** | Delta Sync | Push/pull only deltas via WASM DiffEngine. Bandwidth reduction 80%+. | Low |
| **v1.3.5** | Cleanup | Remove all v1.2.x sync shims (`tempo-sync.ts`, `tenure-sync.ts`, `SyncManager.ts`). | Low |

### 10.1 v1.2.3 → v1.3.0 Transition

**What stays the same:**
- Storage: localStorage + IDB (hybrid) unchanged
- API endpoints: `/api/sync/tenure/*`, `/api/sync/tempo/*` unchanged
- Data shape: app-specific documents unchanged

**What changes:**
- `taco-sync` WASM loaded at app init
- `SyncManager.ts` conflict resolution calls WASM `SyncEngine::merge_js` instead of JS merge
- `SyncManager.ts` diff computation calls WASM `DiffEngine::diff_js` for delta encoding
- No visible UX change

### 10.2 v1.3.0 → v1.3.2 Transition

**What stays the same:**
- API endpoints unchanged
- Data shape: still app-specific documents on server

**What changes:**
- Client-side IDB: single `taco_sync_v1` object store replaces all per-app stores
- Reactive stores: `createDomainSignal` replaces per-app `createStore`
- Cross-tab sync: `StorageEventBus` replaced by WASM `StorageObserver`
- localStorage: migrated to IDB, kept as backup for 90 days

### 10.3 v1.3.2 → v1.4.0 Transition

**What stays the same:**
- Client IDB schema unchanged
- Reactive stores unchanged

**What changes:**
- New D1 migration `0018_sync_schema.sql`
- Server `/api/sync/v2/*` endpoints deployed alongside v1 endpoints
- D1 stores metadata, R2 stores blobs
- Server can now serve meta requests without reading R2


---

## 11. ADRs

### ADR-001: Unified Schema in Rust

**Decision**: Define all TACo data types in Rust, generate TS types from Rust.

**Rationale**: Single source of truth eliminates schema drift. Rust's type system is stronger for complex nested structures (resumes, ledger entries).

**Consequences**:
- Build step required to generate TypeScript types
- Schema changes require Rust compilation
- JS devs must read Rust schema definitions

### ADR-002: Sync Units, Not Documents

**Decision**: Sync operates on path-addressable units (e.g., `tenure.prepare.master_resume`), not whole documents.

**Rationale**: Enables partial sync, reduces bandwidth, allows parallel sync of independent domains.

**Consequences**:
- More complex server-side storage (needs unit-indexed queries)
- Client needs to maintain unit-version mapping
- Conflict resolution is per-unit

### ADR-003: Storage Backend Trait in Rust

**Decision**: IndexedDB access is implemented in Rust via `web-sys`, not JS wrappers.

**Rationale**: Eliminates JS↔WASM serialization overhead for storage I/O. Rust can use `idb` crate or `web-sys` directly.

**Consequences**:
- `web-sys` IndexedDB features must be enabled in build
- Complex async IndexedDB operations in Rust
- Error handling across JS/Rust boundary

---

## Appendix A: Current Files to Deprecate

| File | Replacement | Deprecation Version |
|------|-------------|-------------------|
| `src/lib/sync/tempo-sync.ts` | `src/lib/sync/wasm-sync.ts` | v1.3.2 |
| `src/lib/sync/tenure-sync.ts` | `src/lib/sync/wasm-sync.ts` | v1.3.2 |
| `src/lib/sync/SyncManager.ts` | `taco-sync::SyncEngine` | v1.3.0 (shim), v1.3.2 (remove) |
| `src/components/tenure/prepare/store-idb.ts` (manual IDB) | `taco-sync::IdbBackend` | v1.3.2 |
| `src/lib/storage/solidjs-storage.ts` (localStorage wrapper) | `taco-sync::LocalStorageBackend` | v1.3.2 |

---

## Appendix B: Related Documents

- `docs/core/SYNC_ARCHITECTURE.md` - Current (v1.2.x) sync architecture (will be archived)
- `docs/core/archive/IDB_MIGRATION_PLAN_v1.2.0.md` - IDB migration status (superseded by unified schema)
- `docs/product/buildbooks/archive/v1.3.0-WASM/SCOPE.md` - v1.3.0 scope
- `docs/product/buildbooks/archive/v1.3.0-WASM/TODO.md` - v1.3.0 implementation checklist
