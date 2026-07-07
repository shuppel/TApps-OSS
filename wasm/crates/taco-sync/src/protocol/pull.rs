use serde::{Deserialize, Serialize};

use crate::protocol::DeltaSummary;
use crate::schema::{UnitPath, Version};

// ============================================================================
// PULL REQUEST
// ============================================================================

/// Client requests: "Give me these units."
///
/// Sent to `POST /api/sync/v2/pull`.
///
/// The client sends a list of unit paths it wants to download, obtained
/// from the `outdated` and `missing` arrays in the MetaResponse.
///
/// The server fetches the unit data from R2 (or extracts from the document
/// blob) and returns it.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct PullRequest {
    /// Device making this request.
    pub device_id: String,

    /// Client's current document version (for server-side validation).
    pub client_version: Version,

    /// Units to pull. Each entry is a path + expected server version
    /// (from MetaResponse, for validation).
    pub units: Vec<PullUnitRef>,
}

/// Reference to a unit the client wants to pull.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PullUnitRef {
    /// Unit path.
    pub path: UnitPath,

    /// Expected server version (from MetaResponse).
    /// Server validates: if its version differs, it returns a conflict.
    pub expected_version: Version,

    /// Client's current version (for delta calculation, if server supports it).
    /// If None, server sends the full unit.
    pub client_version: Option<Version>,
}

// ============================================================================
// PULL RESPONSE
// ============================================================================

/// Server answers: "Here are the units you requested."
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct PullResponse {
    /// Server's current document version (may have changed since meta).
    pub server_version: Version,

    /// Units successfully pulled.
    pub units: Vec<PulledUnit>,

    /// Units that could not be pulled (version mismatch, not found, etc.).
    pub failed: Vec<PullFailure>,

    /// Whether all requested units were returned successfully.
    pub complete: bool,
}

/// A successfully pulled unit.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PulledUnit {
    /// Unit path.
    pub path: UnitPath,

    /// Server's version for this unit.
    pub version: Version,

    /// Server's checksum for this unit.
    pub checksum: String,

    /// The unit data as JSON.
    ///
    /// For small units (< 64KB), this is the full JSON object.
    /// For large units, this may be a reference to an R2 blob.
    pub data: UnitData,

    /// When this unit was last modified on the server.
    pub modified_at: u64, // Unix millis
}

/// Unit data payload — either inline JSON or an R2 reference.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", tag = "type")]
pub enum UnitData {
    /// Full JSON data inline (for small units).
    Inline {
        /// The JSON value.
        json: serde_json::Value,
    },

    /// Reference to an R2 blob (for large units > 64KB).
    /// Client must fetch from the provided URL.
    BlobRef {
        /// R2 key for the blob.
        r2_key: String,

        /// Presigned URL for downloading (valid for 5 minutes).
        download_url: String,

        /// Expected size in bytes (for progress tracking).
        size: u32,

        /// BLAKE3 checksum (for integrity verification).
        checksum: String,
    },

    /// Delta from client's version to server's version (for delta sync).
    /// Client applies the delta to its local copy.
    Delta {
        /// Base version (client's version).
        base_version: Version,

        /// Target version (server's version).
        target_version: Version,

        /// Delta operations (from DiffEngine).
        ops: Vec<crate::DiffOp>,

        /// Number of additions, modifications, removals.
        summary: DeltaSummary,
    },
}

/// A failed pull operation.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PullFailure {
    /// Unit path.
    pub path: UnitPath,

    /// Error code.
    pub code: PullFailureCode,

    /// Human-readable error message.
    pub message: String,

    /// Server's actual version (if different from expected).
    pub server_version: Option<Version>,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum PullFailureCode {
    /// Unit not found on server.
    NotFound,

    /// Server version differs from expected (race condition).
    VersionMismatch,

    /// Unit data is too large and client didn't request blob download.
    BlobRequired,

    /// Server error fetching from R2.
    StorageError,

    /// Delta calculation failed (base version not available on server).
    DeltaNotAvailable,
}

// ============================================================================
// CONVENIENCE
// ============================================================================

impl PullRequest {
    /// Create a pull request from a MetaResponse's outdated + missing units.
    pub fn from_meta_response(
        device_id: String,
        client_version: Version,
        meta: &crate::protocol::MetaResponse,
    ) -> Self {
        let mut units = Vec::with_capacity(meta.outdated.len() + meta.missing.len());

        for unit in &meta.outdated {
            units.push(PullUnitRef {
                path: unit.path.clone(),
                expected_version: unit.version,
                client_version: None, // Will be filled from client's local state
            });
        }

        for unit in &meta.missing {
            units.push(PullUnitRef {
                path: unit.path.clone(),
                expected_version: unit.version,
                client_version: None,
            });
        }

        Self {
            device_id,
            client_version,
            units,
        }
    }
}

impl PullResponse {
    /// Check if all requested units were successfully pulled.
    pub fn is_complete(&self) -> bool {
        self.complete && self.failed.is_empty()
    }

    /// Get the number of inline units (full JSON data included).
    pub fn inline_count(&self) -> usize {
        self.units
            .iter()
            .filter(|u| matches!(u.data, UnitData::Inline { .. }))
            .count()
    }

    /// Get the number of blob references (require secondary fetch).
    pub fn blob_ref_count(&self) -> usize {
        self.units
            .iter()
            .filter(|u| matches!(u.data, UnitData::BlobRef { .. }))
            .count()
    }

    /// Get the number of delta-encoded units.
    pub fn delta_count(&self) -> usize {
        self.units
            .iter()
            .filter(|u| matches!(u.data, UnitData::Delta { .. }))
            .count()
    }
}
