use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use crate::schema::{CommonData, TenureData, TempoData};

// ============================================================================
// CORE TYPES
// ============================================================================

/// Monotonic version counter. Increments on every mutation.
pub type Version = u64;

/// Unix timestamp in milliseconds. Stable across serialization formats.
pub type TimestampMillis = u64;

/// BLAKE3 hash hex string (64 chars). Used for integrity checking.
pub type Checksum = String;

/// Device identifier — unique per browser (stored in localStorage).
pub type DeviceId = String;

/// User identifier — matches auth system UUID.
pub type UserId = String;

/// Path within the document — dot-separated, e.g., "tenure.prepare.master_resume".
pub type UnitPath = String;

// ============================================================================
// TACO DOCUMENT
// ============================================================================

/// Root document — the single unit of storage, sync, and backup.
///
/// Stored as:
///   - IndexedDB: single object store record (key = user_id)
///   - R2: compressed + encrypted blob (key = sync/{user_id}/v{version}.zst)
///   - D1: metadata in sync_documents table (header fields only)
///
/// The document is versioned monotonically. Every mutation increments
/// header.version, updates header.modified_at, and recomputes header.checksum.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TacoDocument {
    pub header: DocumentHeader,
    pub domains: DomainData,
}

impl Default for TacoDocument {
    fn default() -> Self {
        Self {
            header: DocumentHeader::default(),
            domains: DomainData::default(),
        }
    }
}

impl TacoDocument {
    /// Create a new document for a user on a specific device.
    pub fn new(user_id: UserId, device_id: DeviceId) -> Self {
        let now = Utc::now();
        Self {
            header: DocumentHeader {
                version: 1,
                user_id,
                device_id,
                modified_at: now,
                schema_version: 1,
                checksum: String::new(), // Computed after serialization
                compressed_size: 0,       // Computed after compression
            },
            domains: DomainData::default(),
        }
    }

    /// Increment version and update metadata after a mutation.
    pub fn bump_version(&mut self, device_id: DeviceId) {
        self.header.version += 1;
        self.header.modified_at = Utc::now();
        self.header.device_id = device_id;
        // Checksum and compressed_size are computed by the storage backend
    }

    /// Get a unit by path (e.g., "tenure.prepare.master_resume").
    /// Returns None if path doesn't exist.
    pub fn get_unit(&self, path: &str) -> Option<serde_json::Value> {
        // Path format: "domain.subdomain.field"
        let parts: Vec<&str> = path.split('.').collect();
        match parts.as_slice() {
            ["tenure", rest @ ..] => self.domains.tenure.get_path(rest),
            ["tempo", rest @ ..] => self.domains.tempo.get_path(rest),
            ["common", rest @ ..] => self.domains.common.get_path(rest),
            _ => None,
        }
    }
}

// ============================================================================
// DOCUMENT HEADER
// ============================================================================

/// Metadata for a TacoDocument. Stored in D1 sync_documents table.
///
/// D1 mapping:
///   - user_id        → sync_documents.user_id (PRIMARY KEY)
///   - version        → sync_documents.version
///   - device_id      → sync_documents.device_id
///   - modified_at    → sync_documents.modified_at (as Unix millis)
///   - schema_version → sync_documents.schema_version
///   - checksum       → sync_documents.checksum
///   - compressed_size → sync_documents.compressed_size
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DocumentHeader {
    /// Monotonic version counter. Starts at 1.
    pub version: Version,

    /// User who owns this document.
    pub user_id: UserId,

    /// Device that made the last modification.
    pub device_id: DeviceId,

    /// When this version was created.
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub modified_at: DateTime<Utc>,

    /// Schema version for forward migration.
    /// Increment when document structure changes incompatibly.
    pub schema_version: u16,

    /// BLAKE3 hash of the serialized domains (for integrity).
    pub checksum: Checksum,

    /// Compressed size in bytes (for monitoring).
    pub compressed_size: u32,
}

impl Default for DocumentHeader {
    fn default() -> Self {
        Self {
            version: 0,
            user_id: String::new(),
            device_id: String::new(),
            modified_at: Utc::now(),
            schema_version: 1,
            checksum: String::new(),
            compressed_size: 0,
        }
    }
}

// ============================================================================
// DOMAIN DATA
// ============================================================================

/// All user data partitioned by app domain.
///
/// This is the payload — the actual user content. The header tracks versions,
/// but the domains hold the data.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct DomainData {
    pub tenure: TenureData,
    pub tempo: TempoData,
    pub common: CommonData,
}

impl DomainData {
    /// Get a JSON Value at a path (used by diff engine, sync protocol).
    pub fn get_path(&self, path: &[&str]) -> Option<serde_json::Value> {
        match path.first()? {
            &"tenure" => serde_json::to_value(&self.tenure).ok(),
            &"tempo" => serde_json::to_value(&self.tempo).ok(),
            &"common" => serde_json::to_value(&self.common).ok(),
            _ => None,
        }
    }
}

// ============================================================================
// SYNC UNIT (for partial sync)
// ============================================================================

/// A sync unit is the smallest independently-syncable piece of a document.
///
/// The sync protocol operates on units, not whole documents. This enables:
///   - Parallel sync: Pipeline and Tempo sync independently
///   - Partial sync: only sync the unit that changed
///   - Selective sync: Tempo-only users don't download Tenure data
///
/// D1 mapping: sync_units table (one row per user per path)
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SyncUnit {
    /// Dot-separated path, e.g., "tenure.prepare.master_resume"
    pub path: UnitPath,

    /// Unit version (independent of document version).
    pub version: Version,

    /// BLAKE3 hash of the unit's serialized content.
    /// For tombstoned units, this is a hash of the tombstone sentinel
    /// so the checksum differs from any live version.
    pub checksum: Checksum,

    /// Uncompressed size in bytes. Zero for tombstoned units.
    pub size: u32,

    /// When this unit was last modified.
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub modified_at: DateTime<Utc>,

    /// Device that made the last modification.
    pub device_id: DeviceId,

    /// When this unit was soft-deleted (tombstoned). None = live.
    /// Tombstones allow cross-device convergence: stale clients see
    /// the tombstone in meta/pull and remove the unit locally.
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub deleted_at: Option<DateTime<Utc>>,
}

/// Metadata for all units (returned by meta requests).
///
/// D1 query: SELECT path, version, checksum, size, modified_at, device_id, deleted_at
///           FROM sync_units WHERE user_id = ?
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct UnitMetaList {
    pub units: Vec<SyncUnit>,
}

// ============================================================================
// PUSH RECORD (for history / audit)
// ============================================================================

/// Record of a sync push operation. Stored in D1 sync_history table.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PushRecord {
    /// Unique history entry ID (UUID).
    pub id: String,

    pub user_id: UserId,
    pub version: Version,
    pub device_id: DeviceId,

    /// When the push occurred.
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub pushed_at: DateTime<Utc>,

    /// R2 key for the historical blob.
    pub r2_key: String,

    /// Compressed size before this push.
    pub size_before: u32,

    /// Compressed size after this push.
    pub size_after: u32,

    /// Summary of changes: which paths were added/modified/removed.
    pub change_summary: ChangeSummary,

    /// Number of conflicts detected during this push.
    pub conflict_count: u16,

    /// Merge strategy used (if conflicts occurred).
    pub merge_strategy: Option<MergeStrategy>,

    /// Error message if push failed (None on success).
    pub error_message: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct ChangeSummary {
    pub added: Vec<UnitPath>,
    pub modified: Vec<UnitPath>,
    pub removed: Vec<UnitPath>,
}

// ============================================================================
// CONFLICT RECORD (for manual resolution tracking)
// ============================================================================

/// A detected conflict that requires resolution.
/// Stored in D1 sync_conflicts table.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ConflictRecord {
    pub id: String,
    pub user_id: UserId,
    pub path: UnitPath,

    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub detected_at: DateTime<Utc>,

    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub resolved_at: Option<DateTime<Utc>>,

    pub base_version: Version,
    pub local_version: Version,
    pub remote_version: Version,
    pub resolution_strategy: MergeStrategy,
    pub resolution_summary: Option<ResolutionSummary>,
    pub device_id: DeviceId,
    pub resolved_by_device: Option<DeviceId>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct ResolutionSummary {
    pub local_fields: Vec<String>,
    pub remote_fields: Vec<String>,
    pub merged_fields: Vec<String>,
}

// ============================================================================
// MERGE STRATEGY
// ============================================================================

/// How to resolve conflicts between local and remote changes.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum MergeStrategy {
    /// Keep local version (client wins).
    LocalWins,
    /// Keep remote version (server wins).
    RemoteWins,
    /// Recursive merge (default).
    Merge,
    /// Newer timestamp wins.
    Timestamp,
    /// Queue for user manual resolution.
    Manual,
}

impl Default for MergeStrategy {
    fn default() -> Self {
        MergeStrategy::Merge
    }
}

// ============================================================================
// SYNC STATE (for UI consumption)
// ============================================================================

/// Current sync status — exposed to JavaScript UI.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SyncState {
    pub status: SyncStatus,
    pub last_synced_at: Option<TimestampMillis>,
    pub last_error: Option<String>,
    pub pending_changes: bool,
    pub server_version: Option<Version>,
    pub local_version: Version,
}

impl Default for SyncState {
    fn default() -> Self {
        Self {
            status: SyncStatus::Idle,
            last_synced_at: None,
            last_error: None,
            pending_changes: false,
            server_version: None,
            local_version: 0,
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum SyncStatus {
    Idle,
    Syncing,
    Error,
    Offline,
    Conflict,
}

// ============================================================================
// ENCRYPTION / SENSITIVITY
// ============================================================================

/// Marker for fields that should be encrypted at rest.
/// Used by the field-level cipher to determine which fields to encrypt
/// before writing to IndexedDB or R2.
pub trait Sensitive {
    /// Returns true if this field should be encrypted.
    fn is_sensitive(&self) -> bool;
}

// blanket impl for strings (common case)
impl Sensitive for String {
    fn is_sensitive(&self) -> bool {
        false // Override per-field with derive macro (future)
    }
}

/// Encryption metadata stored alongside encrypted fields.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct EncryptedField {
    /// Ciphertext (base64-encoded).
    pub ciphertext: String,
    /// Nonce (base64-encoded, 12 bytes for AES-GCM).
    pub nonce: String,
    /// Authentication tag (base64-encoded, 16 bytes for AES-GCM).
    pub tag: String,
}
