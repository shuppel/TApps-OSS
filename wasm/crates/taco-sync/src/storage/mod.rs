//! Storage backends for TACo sync data
//!
//! Provides:
//! - `StorageBackend` trait: abstract interface for all storage operations
//! - `IdbBackend`: IndexedDB implementation (client-side primary)
//! - `LocalStorageBackend`: localStorage fallback (compatibility / small data)
//! - `StorageError`: unified error type
//!
//! Architecture:
//!   StorageBackend (trait)
//!   ├── IdbBackend ──► IndexedDB (single store: taco_sync_v1)
//!   └── LocalStorageBackend ──► localStorage (key-value, JSON)
//!
//! All backends operate on the unified schema types (`TacoDocument`, `SyncUnit`).

mod backend;
mod error;
mod idb_backend;
mod localstorage_backend;

pub use backend::StorageBackend;
pub use error::{StorageError, StorageResult};
pub use idb_backend::IdbBackend;
pub use localstorage_backend::LocalStorageBackend;

/// Database constants shared across backends.
pub mod constants {
    /// IndexedDB database name.
    pub const IDB_DB_NAME: &str = "taco_sync_v1";

    /// IndexedDB database version. Bump when object store schema changes.
    pub const IDB_DB_VERSION: u32 = 1;

    /// Object store name for documents (key = user_id).
    pub const IDB_STORE_DOCUMENTS: &str = "documents";

    /// Object store name for sync units (key = user_id + path).
    pub const IDB_STORE_UNITS: &str = "units";

    /// localStorage prefix for fallback storage.
    pub const LS_PREFIX: &str = "taco_sync_";
}
