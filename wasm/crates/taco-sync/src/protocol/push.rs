use serde::{Deserialize, Serialize};

use crate::protocol::DeltaSummary;
use crate::schema::{Checksum, DeviceId, UnitPath, Version};

// ============================================================================
// PUSH REQUEST
// ============================================================================

/// Client sends: "Here are my changes."
///
/// Sent to `POST /api/sync/v2/push`.
///
/// The client sends a batch of unit changes. For each unit:
///   - `base_version`: the version the client started from (for conflict detection)
///   - `new_version`: the version after the client's changes
///   - `data`: either full JSON or delta operations
///
/// The server:
///   1. Validates auth + subscription
///   2. Checks for conflicts (base_version != server_version)
///   3. Applies changes (merge or overwrite)
///   4. Writes new document blob to R2
///   5. Updates D1 metadata (sync_documents, sync_units, sync_history)
///   6. Returns success or conflict list
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct PushRequest {
    /// Device making this request.
    pub device_id: DeviceId,

    /// Client's base document version (before these changes).
    pub base_version: Version,

    /// Client's new document version (after these changes).
    pub new_version: Version,

    /// BLAKE3 checksum of the full document after these changes.
    pub checksum: Checksum,

    /// Compressed size in bytes (for monitoring).
    pub compressed_size: u32,

    /// Units being pushed.
    pub units: Vec<PushedUnit>,

    /// Summary of all changes (for history / analytics).
    pub change_summary: ChangeSummary,
}

/// A unit being pushed from client to server.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PushedUnit {
    /// Unit path.
    pub path: UnitPath,

    /// Version before client's changes (from MetaResponse or local state).
    pub base_version: Version,

    /// Version after client's changes.
    pub new_version: Version,

    /// Checksum of the new unit data.
    pub checksum: Checksum,

    /// The unit data.
    pub data: PushUnitData,

    /// Size in bytes (uncompressed, for monitoring).
    pub size: u32,
}

/// Unit data in a push — full JSON or delta.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", tag = "type")]
pub enum PushUnitData {
    /// Full JSON data (for initial push or large changes).
    Inline {
        /// The complete JSON value.
        json: serde_json::Value,
    },

    /// Delta from base version to new version.
    /// Server must have base version to apply.
    Delta {
        /// Delta operations (from DiffEngine).
        ops: Vec<crate::DiffOp>,

        /// Summary of changes.
        summary: DeltaSummary,
    },
}

/// Summary of all changes in this push.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct ChangeSummary {
    /// Paths of newly added units.
    pub added: Vec<UnitPath>,

    /// Paths of modified units.
    pub modified: Vec<UnitPath>,

    /// Paths of deleted units.
    pub removed: Vec<UnitPath>,
}

// ============================================================================
// PUSH RESPONSE
// ============================================================================

/// Server answers: "Accepted (or here's what conflicted)."
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct PushResponse {
    /// Whether the push was fully accepted.
    pub success: bool,

    /// Server's new document version after this push.
    pub server_version: Version,

    /// Server's checksum after this push.
    pub checksum: Checksum,

    /// Number of units accepted.
    pub units_accepted: usize,

    /// Units that were accepted.
    pub accepted: Vec<AcceptedUnit>,

    /// Units that had conflicts (not accepted).
    pub conflicts: Vec<PushConflict>,

    /// Units that failed for other reasons (not conflict).
    pub failed: Vec<PushFailure>,

    /// R2 key for the new document blob.
    pub r2_key: String,

    /// Size of the new blob (compressed).
    pub compressed_size: u32,
}

/// A unit that was successfully accepted.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AcceptedUnit {
    /// Unit path.
    pub path: UnitPath,

    /// Server's version after acceptance (same as client's new_version).
    pub version: Version,

    /// Server's checksum after acceptance.
    pub checksum: Checksum,

    /// Merge strategy used (if applicable).
    pub merge_strategy: Option<crate::schema::MergeStrategy>,
}

/// A conflict detected during push.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PushConflict {
    /// Unit path.
    pub path: UnitPath,

    /// Type of conflict.
    pub conflict_type: PushConflictType,

    /// Client's base version.
    pub base_version: Version,

    /// Client's new version.
    pub client_version: Version,

    /// Server's current version.
    pub server_version: Version,

    /// Recommended resolution strategy.
    pub recommended_strategy: crate::schema::MergeStrategy,

    /// Whether auto-resolution succeeded (server applied merge).
    pub auto_resolved: bool,

    /// If auto-resolved, the merged data.
    pub merged_data: Option<serde_json::Value>,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum PushConflictType {
    /// Both modified since base.
    ConcurrentModification,

    /// Client modified, server deleted.
    UpdateDelete,

    /// Client deleted, server modified.
    DeleteUpdate,

    /// Both added same key with different values.
    KeyCollision,
}

/// A non-conflict failure during push.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PushFailure {
    /// Unit path.
    pub path: UnitPath,

    /// Error code.
    pub code: PushFailureCode,

    /// Error message.
    pub message: String,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum PushFailureCode {
    /// Unit not found on server (but base_version was expected).
    UnitNotFound,

    /// Base version mismatch (server has different version than expected).
    BaseVersionMismatch,

    /// Delta application failed (server couldn't apply delta to base).
    DeltaApplyFailed,

    /// Invalid data format (malformed JSON, wrong schema).
    InvalidData,

    /// Unit exceeds size limit.
    TooLarge,

    /// Server error writing to R2 or D1.
    StorageError,
}

// ============================================================================
// CONVENIENCE
// ============================================================================

impl PushRequest {
    /// Create a push request from a single modified unit.
    pub fn single_unit(
        device_id: DeviceId,
        base_version: Version,
        new_version: Version,
        path: UnitPath,
        unit_base_version: Version,
        unit_new_version: Version,
        json: serde_json::Value,
    ) -> Self {
        Self {
            device_id,
            base_version,
            new_version,
            checksum: String::new(), // Computed by caller
            compressed_size: 0,     // Computed by caller
            units: vec![PushedUnit {
                path: path.clone(),
                base_version: unit_base_version,
                new_version: unit_new_version,
                checksum: String::new(), // Computed by caller
                data: PushUnitData::Inline { json },
                size: 0, // Computed by caller
            }],
            change_summary: ChangeSummary {
                added: vec![],
                modified: vec![path],
                removed: vec![],
            },
        }
    }

    /// Total uncompressed size of all units.
    pub fn total_unit_size(&self) -> u32 {
        self.units.iter().map(|u| u.size).sum()
    }

    /// Number of units in this push.
    pub fn unit_count(&self) -> usize {
        self.units.len()
    }
}

impl PushResponse {
    /// Check if the push was fully accepted.
    pub fn is_fully_accepted(&self) -> bool {
        self.success && self.conflicts.is_empty() && self.failed.is_empty()
    }

    /// Check if there are conflicts that need resolution.
    pub fn has_conflicts(&self) -> bool {
        !self.conflicts.is_empty()
    }

    /// Number of units that need manual resolution.
    pub fn conflicts_count(&self) -> usize {
        self.conflicts.len()
    }
}
