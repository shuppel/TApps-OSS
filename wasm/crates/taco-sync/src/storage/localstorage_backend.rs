use async_trait::async_trait;
use web_sys::Storage;

use crate::schema::{DocumentHeader, SyncUnit, TacoDocument};
use crate::storage::backend::StorageBackend;
use crate::storage::constants;
use crate::storage::error::{StorageError, StorageResult};

/// localStorage-backed storage backend.
///
/// Fallback for environments where IndexedDB is unavailable or for small
/// datasets. localStorage has a ~5MB quota (varies by browser) and all
/// operations are synchronous in JS — we wrap them in async blocks for API
/// consistency.
///
/// Key format:
///   - Document: `taco_sync_doc_{user_id}` → JSON string
///   - Unit:     `taco_sync_unit_{user_id}_{path}` → JSON string
///   - Unit index: `taco_sync_units_{user_id}` → JSON array of paths
///
/// Design notes:
///   - The unit index is maintained as a separate key so `list_units()` doesn't
///     have to scan all localStorage keys (which is O(n) over ALL keys).
///   - Paths in keys are encoded: `.` → `_dot_` to avoid key collisions.
pub struct LocalStorageBackend {
    storage: Storage,
}

impl LocalStorageBackend {
    /// Create a new LocalStorageBackend.
    ///
    /// Returns `StorageError::LocalStorageNotAvailable` if localStorage
    /// is not accessible (private browsing, disabled, etc.).
    pub fn new() -> StorageResult<Self> {
        let window = web_sys::window().ok_or(StorageError::LocalStorageNotAvailable)?;
        let storage = window
            .local_storage()
            .map_err(|_| StorageError::LocalStorageNotAvailable)?
            .ok_or(StorageError::LocalStorageNotAvailable)?;
        Ok(Self { storage })
    }

    // Key builders
    fn doc_key(user_id: &str) -> String {
        format!("{}doc_{}", constants::LS_PREFIX, user_id)
    }

    fn unit_key(user_id: &str, path: &str) -> String {
        let encoded_path = path.replace('.', "_dot_");
        format!("{}unit_{}_{}", constants::LS_PREFIX, user_id, encoded_path)
    }

    fn unit_index_key(user_id: &str) -> String {
        format!("{}units_{}", constants::LS_PREFIX, user_id)
    }

    fn encode_unit_index(paths: &[String]) -> StorageResult<String> {
        serde_json::to_string(paths).map_err(|e| StorageError::Serialization(e.to_string()))
    }

    fn decode_unit_index(data: &str) -> StorageResult<Vec<String>> {
        serde_json::from_str(data).map_err(|e| StorageError::Serialization(e.to_string()))
    }

    /// Read a raw string from localStorage.
    fn get_raw(&self, key: &str) -> StorageResult<Option<String>> {
        self.storage
            .get_item(key)
            .map_err(|e| StorageError::RequestFailed(format!("localStorage.getItem failed: {:?}", e)))
    }

    /// Write a raw string to localStorage.
    fn set_raw(&self, key: &str, value: &str) -> StorageResult<()> {
        self.storage
            .set_item(key, value)
            .map_err(|e| {
                let msg = format!("localStorage.setItem failed: {:?}", e);
                // QuotaExceededError is the common failure mode
                if msg.contains("QuotaExceededError") || msg.contains("quota") {
                    StorageError::LocalStorageQuota
                } else {
                    StorageError::RequestFailed(msg)
                }
            })
    }

    /// Remove a key from localStorage.
    fn remove_raw(&self, key: &str) -> StorageResult<()> {
        self.storage
            .remove_item(key)
            .map_err(|e| StorageError::RequestFailed(format!("localStorage.removeItem failed: {:?}", e)))
    }

    /// Add a path to the unit index.
    fn add_to_unit_index(&self, user_id: &str, path: &str) -> StorageResult<()> {
        let key = Self::unit_index_key(user_id);
        let mut paths = match self.get_raw(&key)? {
            Some(data) => Self::decode_unit_index(&data)?,
            None => Vec::new(),
        };
        if !paths.contains(&path.to_string()) {
            paths.push(path.to_string());
            self.set_raw(&key, &Self::encode_unit_index(&paths)?)?;
        }
        Ok(())
    }

    /// Remove a path from the unit index.
    fn remove_from_unit_index(&self, user_id: &str, path: &str) -> StorageResult<()> {
        let key = Self::unit_index_key(user_id);
        let mut paths = match self.get_raw(&key)? {
            Some(data) => Self::decode_unit_index(&data)?,
            None => return Ok(()),
        };
        paths.retain(|p| p != path);
        self.set_raw(&key, &Self::encode_unit_index(&paths)?)?;
        Ok(())
    }
}

#[async_trait(?Send)]
impl StorageBackend for LocalStorageBackend {
    async fn read_document(&self, user_id: &str) -> StorageResult<TacoDocument> {
        let key = Self::doc_key(user_id);
        match self.get_raw(&key)? {
            Some(data) => {
                serde_json::from_str(&data).map_err(|e| StorageError::Serialization(e.to_string()))
            }
            None => Err(StorageError::NotFound(key)),
        }
    }

    async fn write_document(&self, document: &TacoDocument) -> StorageResult<()> {
        let key = Self::doc_key(&document.header.user_id);
        let json = serde_json::to_string(document)
            .map_err(|e| StorageError::Serialization(e.to_string()))?;
        self.set_raw(&key, &json)
    }

    async fn document_exists(&self, user_id: &str) -> StorageResult<bool> {
        Ok(self.get_raw(&Self::doc_key(user_id))?.is_some())
    }

    async fn delete_document(&self, user_id: &str) -> StorageResult<()> {
        // Remove document
        self.remove_raw(&Self::doc_key(user_id))?;

        // Remove all units for this user
        let paths = self.list_units(user_id).await?;
        for unit in paths {
            self.remove_raw(&Self::unit_key(user_id, &unit.path))?;
        }

        // Remove unit index
        self.remove_raw(&Self::unit_index_key(user_id))?;

        Ok(())
    }

    async fn read_document_header(&self, user_id: &str) -> StorageResult<DocumentHeader> {
        // For localStorage, we read the full document and extract the header.
        // This is inefficient but acceptable for a fallback backend.
        let doc = self.read_document(user_id).await?;
        Ok(doc.header)
    }

    async fn read_unit(&self, user_id: &str, path: &str) -> StorageResult<SyncUnit> {
        let key = Self::unit_key(user_id, path);
        match self.get_raw(&key)? {
            Some(data) => {
                serde_json::from_str(&data).map_err(|e| StorageError::Serialization(e.to_string()))
            }
            None => Err(StorageError::NotFound(key)),
        }
    }

    async fn write_unit(&self, user_id: &str, unit: &SyncUnit) -> StorageResult<()> {
        let key = Self::unit_key(user_id, &unit.path);
        let json = serde_json::to_string(unit)
            .map_err(|e| StorageError::Serialization(e.to_string()))?;
        self.set_raw(&key, &json)?;
        self.add_to_unit_index(user_id, &unit.path)?;
        Ok(())
    }

    async fn list_units(&self, user_id: &str) -> StorageResult<Vec<SyncUnit>> {
        let paths = match self.get_raw(&Self::unit_index_key(user_id))? {
            Some(data) => Self::decode_unit_index(&data)?,
            None => return Ok(Vec::new()),
        };

        let mut units = Vec::with_capacity(paths.len());
        for path in paths {
            match self.read_unit(user_id, &path).await {
                Ok(unit) => units.push(unit),
                Err(StorageError::NotFound(_)) => {
                    // Stale index entry — unit was deleted but index not updated.
                    // Remove it and continue.
                    let _ = self.remove_from_unit_index(user_id, &path);
                }
                Err(e) => return Err(e),
            }
        }
        Ok(units)
    }

    async fn delete_unit(&self, user_id: &str, path: &str) -> StorageResult<()> {
        self.remove_raw(&Self::unit_key(user_id, path))?;
        self.remove_from_unit_index(user_id, path)?;
        Ok(())
    }

    async fn write_document_with_units(
        &self,
        document: &TacoDocument,
        units: &[SyncUnit],
    ) -> StorageResult<()> {
        // localStorage has no transactions — we write sequentially.
        // If a write fails mid-way, the state is partially updated.
        // This is acceptable for a fallback backend; IdbBackend provides atomicity.
        self.write_document(document).await?;
        for unit in units {
            self.write_unit(&document.header.user_id, unit).await?;
        }
        Ok(())
    }

    async fn clear_all(&self) -> StorageResult<()> {
        // Remove all keys with our prefix.
        let len = self.storage.length().unwrap_or(0);
        let prefix = constants::LS_PREFIX;
        let mut keys_to_remove = Vec::new();

        for i in 0..len {
            if let Ok(Some(key)) = self.storage.key(i) {
                if key.starts_with(prefix) {
                    keys_to_remove.push(key);
                }
            }
        }

        for key in keys_to_remove {
            self.remove_raw(&key)?;
        }

        Ok(())
    }
}

// ============================================================================
// TESTS
// ============================================================================
// Note: localStorage tests require a browser environment (wasm-bindgen-test).
// Run with: wasm-pack test --headless --chrome
//
// We include unit tests for serialization helpers that don't need a browser.

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_unit_key_encoding() {
        let path = "tenure.prepare.master_resume";
        let key = LocalStorageBackend::unit_key("user_123", path);
        assert_eq!(key, "taco_sync_unit_user_123_tenure_dot_prepare_dot_master_resume");
    }

    #[test]
    fn test_unit_index_roundtrip() {
        let paths = vec![
            "tenure.pipeline.applications".to_string(),
            "tempo.queue.tasks".to_string(),
        ];
        let encoded = LocalStorageBackend::encode_unit_index(&paths).unwrap();
        let decoded = LocalStorageBackend::decode_unit_index(&encoded).unwrap();
        assert_eq!(paths, decoded);
    }
}
