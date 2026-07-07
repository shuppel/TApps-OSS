use serde::{Deserialize, Serialize};

use crate::schema::{Checksum, DeviceId, UnitPath, Version};

// ============================================================================
// META REQUEST
// ============================================================================

/// Client asks: "What do I need?"
///
/// Sent to `POST /api/sync/v2/meta`.
/// The client sends its current document version and the versions/checksums
/// of all units it holds. The server responds with what's outdated, missing,
/// or in conflict.
///
/// Design decisions:
///   - `client_version` is the document-level version (monotonic counter)
///   - `units` is a list of unit metadata — NOT the full unit data
///   - If `units` is empty, the server treats this as a fresh device
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct MetaRequest {
    /// Device making this request (for server-side device tracking).
    pub device_id: DeviceId,

    /// Client's current document version. If 0, server treats as fresh.
    pub client_version: Version,

    /// Units the client currently holds.
    pub units: Vec<ClientUnitMeta>,

    /// Optional: only check specific paths (selective sync).
    /// If None, server checks all paths the user has data for.
    pub paths_filter: Option<Vec<UnitPath>>,
}

/// Metadata for a single unit from the client's perspective.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ClientUnitMeta {
    /// Unit path, e.g., "tenure.prepare.master_resume".
    pub path: UnitPath,

    /// Client's version for this unit.
    pub version: Version,

    /// Client's checksum for this unit (for integrity verification).
    pub checksum: Checksum,
}

// ============================================================================
// META RESPONSE
// ============================================================================

/// Server answers: "Here's what you need."
///
/// The server compares client unit metadata against its D1 `sync_units` table.
/// For each unit:
///   - If server version > client version → OUTDATED (client needs to pull)
///   - If server has unit client doesn't → MISSING (client needs to pull)
///   - If versions match → CURRENT (no action)
///   - If client version > server version → CONFLICT (client pushed from another device)
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct MetaResponse {
    /// Server's current document version.
    pub server_version: Version,

    /// Server's device ID (the device that made the last modification).
    pub server_device_id: DeviceId,

    /// When the server document was last modified.
    pub server_modified_at: u64, // Unix millis

    /// Units the client needs to pull (server has newer version).
    pub outdated: Vec<ServerUnitMeta>,

    /// Units the client is missing entirely.
    pub missing: Vec<ServerUnitMeta>,

    /// Units that are current (no action needed).
    pub current: Vec<ClientUnitMeta>,

    /// Units in conflict (client version > server version).
    /// These require resolution via `/api/sync/v2/resolve`.
    pub conflicts: Vec<UnitConflict>,

    /// Schema version of the server document.
    pub schema_version: u16,
}

/// Metadata for a unit from the server's perspective.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ServerUnitMeta {
    /// Unit path.
    pub path: UnitPath,

    /// Server's version for this unit.
    pub version: Version,

    /// Server's checksum for this unit.
    pub checksum: Checksum,

    /// When this unit was last modified on the server.
    pub modified_at: u64, // Unix millis

    /// R2 key for downloading this unit (if stored separately from document).
    /// If None, the unit is embedded in the main document blob.
    pub r2_key: Option<String>,

    /// Uncompressed size in bytes (for progress tracking).
    pub size: u32,
}

/// A detected conflict between client and server versions.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct UnitConflict {
    /// Unit path in conflict.
    pub path: UnitPath,

    /// Type of conflict.
    pub conflict_type: ConflictType,

    /// Client's version (newer than server's).
    pub client_version: Version,

    /// Server's version (older than client's).
    pub server_version: Version,

    /// Base version (common ancestor, if known).
    pub base_version: Option<Version>,

    /// Recommended resolution strategy.
    pub recommended_strategy: crate::schema::MergeStrategy,

    /// Whether this conflict can be auto-resolved (no overlapping changes).
    pub auto_resolvable: bool,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum ConflictType {
    /// Both client and server modified the same field since base.
    ConcurrentModification,

    /// Client modified, server deleted (or vice versa).
    DeleteUpdate,

    /// Both added the same key with different values.
    KeyCollision,

    /// Array index conflict (e.g., both inserted at same position).
    ArrayIndex,

    /// Client version is newer but server has no base (first sync from this device).
    NoBase,
}

// ============================================================================
// CONVENIENCE
// ============================================================================

impl MetaRequest {
    /// Create a meta request for a full sync (all units).
    pub fn full_sync(device_id: DeviceId, client_version: Version, units: Vec<ClientUnitMeta>) -> Self {
        Self {
            device_id,
            client_version,
            units,
            paths_filter: None,
        }
    }

    /// Create a meta request for selective sync (only specific paths).
    pub fn selective_sync(
        device_id: DeviceId,
        client_version: Version,
        units: Vec<ClientUnitMeta>,
        paths: Vec<UnitPath>,
    ) -> Self {
        Self {
            device_id,
            client_version,
            units,
            paths_filter: Some(paths),
        }
    }
}

impl MetaResponse {
    /// Check if this response requires any action from the client.
    pub fn has_work(&self) -> bool {
        !self.outdated.is_empty()
            || !self.missing.is_empty()
            || !self.conflicts.is_empty()
    }

    /// Total number of units to pull (outdated + missing).
    pub fn units_to_pull(&self) -> usize {
        self.outdated.len() + self.missing.len()
    }

    /// Total number of conflicts to resolve.
    pub fn conflicts_count(&self) -> usize {
        self.conflicts.len()
    }
}
