use async_trait::async_trait;

use crate::schema::{DocumentHeader, SyncUnit, TacoDocument};
use crate::storage::error::StorageResult;

/// Abstract storage backend for TACo sync data.
///
/// All backends operate on the unified schema types:
///   - `TacoDocument`: full user document (header + all domains)
///   - `SyncUnit`: individual path-addressable slice (for partial sync)
///   - `DocumentHeader`: metadata only
///
/// Implementations:
///   - `IdbBackend`: IndexedDB (client-side primary, supports large data)
///   - `LocalStorageBackend`: localStorage (fallback, ~5MB limit)
///
/// The trait is async because IndexedDB operations are inherently async
/// (transactions, requests, cursors). localStorage is sync in JS but we
/// make it async for API consistency.
#[async_trait(?Send)]
pub trait StorageBackend {
    // ========================================================================
    // DOCUMENT OPERATIONS
    // ========================================================================

    /// Read the full document for a user.
    ///
    /// Returns `StorageError::NotFound` if the user has no document.
    async fn read_document(&self, user_id: &str) -> StorageResult<TacoDocument>;

    /// Write (or overwrite) the full document for a user.
    ///
    /// This is used for:
    ///   - Initial document creation
    ///   - Full sync push (when delta sync is not yet enabled)
    ///   - Import / restore operations
    async fn write_document(&self, document: &TacoDocument) -> StorageResult<()>;

    /// Check if a document exists for a user.
    async fn document_exists(&self, user_id: &str) -> StorageResult<bool>;

    /// Delete a user's document and all their units.
    async fn delete_document(&self, user_id: &str) -> StorageResult<()>;

    /// Read only the document header (metadata) without deserializing domains.
    ///
    /// This is an optimization for sync meta requests where we only need
    /// version, checksum, and modified_at.
    async fn read_document_header(&self, user_id: &str) -> StorageResult<DocumentHeader>;

    // ========================================================================
    // UNIT OPERATIONS (partial sync)
    // ========================================================================

    /// Read a single sync unit by path.
    ///
    /// Path format: "tenure.prepare.master_resume", "tempo.queue.tasks", etc.
    /// Returns `StorageError::NotFound` if the unit doesn't exist.
    async fn read_unit(&self, user_id: &str, path: &str) -> StorageResult<SyncUnit>;

    /// Write (or overwrite) a sync unit.
    ///
    /// The unit's path must be a valid dot-separated path within the document.
    async fn write_unit(&self, user_id: &str, unit: &SyncUnit) -> StorageResult<()>;

    /// List all units for a user.
    ///
    /// Returns empty vec if user has no units.
    async fn list_units(&self, user_id: &str) -> StorageResult<Vec<SyncUnit>>;

    /// Delete a single unit.
    async fn delete_unit(&self, user_id: &str, path: &str) -> StorageResult<()>;

    // ========================================================================
    // BATCH / UTILITY
    // ========================================================================

    /// Write a document and all its units in a single transaction.
    ///
    /// This is atomic: either all writes succeed or all fail.
    /// Used during initial migration and sync pull.
    async fn write_document_with_units(
        &self,
        document: &TacoDocument,
        units: &[SyncUnit],
    ) -> StorageResult<()>;

    /// Clear all data (for logout / account deletion).
    async fn clear_all(&self) -> StorageResult<()>;
}
