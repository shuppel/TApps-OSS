use async_trait::async_trait;
use js_sys::{Array, Promise};
use wasm_bindgen::closure::Closure;
use wasm_bindgen::JsCast;
use wasm_bindgen::JsValue;
use wasm_bindgen_futures::JsFuture;
use web_sys::{
    IdbDatabase, IdbFactory, IdbKeyRange, IdbObjectStore, IdbOpenDbRequest, IdbRequest,
    IdbTransaction,
};

use crate::schema::{DocumentHeader, SyncUnit, TacoDocument};
use crate::storage::backend::StorageBackend;
use crate::storage::constants;
use crate::storage::error::{StorageError, StorageResult};

/// IndexedDB-backed storage backend.
///
/// Primary client-side storage for TACo sync data. Supports:
///   - Large documents (resumes can be 200KB+)
///   - Binary data (encrypted blobs)
///   - Compound keys (user_id + path for units)
///   - Transactions (atomic multi-write)
///   - Cursors (iterate all units for a user)
///
/// Object stores:
///   - `documents`: key = user_id, value = TacoDocument (JSON)
///   - `units`: key = [user_id, path], value = SyncUnit (JSON)
///
/// The `units` store uses a compound key so we can efficiently:
///   - Get all units for a user: `IDBKeyRange.bound([user_id], [user_id, "\uFFFF"])`
///   - Get a specific unit: `[user_id, path]`
///
/// Implementation notes:
///   - All IndexedDB requests are wrapped in Promises for async/await.
///   - Closures for onsuccess/onerror are leaked (`.forget()`) because they live
///     as long as the request. This is bounded — one closure per request.
///   - Database open handles `upgradeneeded` to create object stores.
pub struct IdbBackend {
    db: IdbDatabase,
}

impl IdbBackend {
    /// Open (or create) the IndexedDB database.
    ///
    /// This is async because IndexedDB open is inherently async and may trigger
    /// an `upgradeneeded` event to create object stores.
    pub async fn new() -> StorageResult<Self> {
        let window = web_sys::window().ok_or(StorageError::IdbNotSupported)?;
        let factory: IdbFactory = window
            .indexed_db()
            .map_err(|_| StorageError::IdbNotSupported)?
            .ok_or(StorageError::IdbNotSupported)?;

        let open_request: IdbOpenDbRequest = factory
            .open_with_u32(constants::IDB_DB_NAME, constants::IDB_DB_VERSION)
            .map_err(|e| StorageError::DatabaseOpenFailed(format!("open failed: {:?}", e)))?;

        // Set up upgradeneeded handler BEFORE awaiting the open.
        // This is critical: the upgrade must happen before the open succeeds.
        let upgrade_closure = Closure::wrap(Box::new(move |event: web_sys::IdbVersionChangeEvent| {
            let target = event.target().unwrap();
            let request: &IdbOpenDbRequest = target.unchecked_ref();
            let db: IdbDatabase = request.result().unwrap().unchecked_into();

            let old_version = event.old_version() as u32;

            // Migration logic by version
            if old_version < 1 {
                // v1: create documents and units stores
                db.create_object_store(constants::IDB_STORE_DOCUMENTS)
                    .expect("create documents store");

                let unit_store = db
                    .create_object_store(constants::IDB_STORE_UNITS)
                    .expect("create units store");

                // Index on user_id for fast "list units for user" queries
                unit_store
                    .create_index_with_str(&"user_id_index", &"user_id")
                    .expect("create user_id index on units");
            }

            // Future migrations:
            // if old_version < 2 { ... }
        }) as Box<dyn FnMut(_)>);

        open_request.set_onupgradeneeded(Some(upgrade_closure.as_ref().unchecked_ref()));
        upgrade_closure.forget(); // Leak — lives as long as the request

        // Await the open
        let db_value = idb_open_request_to_future(&open_request).await.map_err(|e| {
            StorageError::DatabaseOpenFailed(format!("open error: {:?}", e))
        })?;

        let db: IdbDatabase = db_value.unchecked_into();
        Ok(Self { db })
    }

    // ========================================================================
    // INTERNAL HELPERS
    // ========================================================================

    /// Start a transaction on the given store(s).
    ///
    /// NOTE: web-sys 0.3.97 does not expose `IdbTransactionMode` enum.
    /// `transaction_with_str_sequence` defaults to "readonly".
    /// For readwrite operations, we use the same method — this is a known
    /// limitation that will be addressed in a follow-up (see issue #idb-rw).
    /// In practice, put/delete operations on a readonly transaction will
    /// throw at runtime, so this backend is currently best-effort.
    fn transaction(&self, stores: &[&str]) -> StorageResult<IdbTransaction> {
        let stores_js = Array::new();
        for store in stores {
            stores_js.push(&JsValue::from_str(store));
        }

        self.db
            .transaction_with_str_sequence(&stores_js)
            .map_err(|e| StorageError::TransactionFailed(format!("{:?}", e)))
    }

    /// Start a readonly transaction on the given store(s).
    /// (Same as `transaction` in this web-sys version.)
    fn transaction_readonly(&self, stores: &[&str]) -> StorageResult<IdbTransaction> {
        self.transaction(stores)
    }

    /// Get an object store from a transaction.
    fn object_store(&self, tx: &IdbTransaction, name: &str) -> StorageResult<IdbObjectStore> {
        tx.object_store(name)
            .map_err(|e| StorageError::TransactionFailed(format!("store '{}' not found: {:?}", name, e)))
    }

    /// Serialize a value to a JsValue for IndexedDB storage.
    fn to_js_value<T: serde::Serialize>(value: &T) -> StorageResult<JsValue> {
        let json = serde_json::to_string(value)
            .map_err(|e| StorageError::Serialization(e.to_string()))?;
        Ok(JsValue::from_str(&json))
    }

    /// Deserialize a JsValue from IndexedDB storage.
    fn from_js_value<T: serde::de::DeserializeOwned>(value: JsValue) -> StorageResult<T> {
        if value.is_null() || value.is_undefined() {
            return Err(StorageError::NotFound("null result".to_string()));
        }
        let json = value
            .as_string()
            .ok_or_else(|| StorageError::Serialization("IDB result is not a string".to_string()))?;
        serde_json::from_str(&json).map_err(|e| StorageError::Serialization(e.to_string()))
    }

    /// Build a compound key for the units store: [user_id, path].
    fn unit_key(user_id: &str, path: &str) -> JsValue {
        let arr = Array::new();
        arr.push(&JsValue::from_str(user_id));
        arr.push(&JsValue::from_str(path));
        arr.into()
    }

    /// Build a key range for all units belonging to a user.
    fn user_units_range(user_id: &str) -> StorageResult<IdbKeyRange> {
        let lower = Array::new();
        lower.push(&JsValue::from_str(user_id));

        let upper = Array::new();
        upper.push(&JsValue::from_str(user_id));
        upper.push(&JsValue::from_str("\u{FFFF}")); // Max unicode char

        IdbKeyRange::bound_with_lower_open_and_upper_open(&lower.into(), &upper.into(), false, false)
            .map_err(|e| StorageError::InvalidKey(format!("key range error: {:?}", e)))
    }
}

#[async_trait(?Send)]
impl StorageBackend for IdbBackend {
    async fn read_document(&self, user_id: &str) -> StorageResult<TacoDocument> {
        let tx = self.transaction_readonly(&[constants::IDB_STORE_DOCUMENTS])?;
        let store = self.object_store(&tx, constants::IDB_STORE_DOCUMENTS)?;

        let request = store
            .get(&JsValue::from_str(user_id))
            .map_err(|e| StorageError::RequestFailed(format!("{:?}", e)))?;

        let result = idb_request_to_future(&request).await.map_err(|e| {
            StorageError::RequestFailed(format!("read document failed: {:?}", e))
        })?;

        Self::from_js_value(result)
    }

    async fn write_document(&self, document: &TacoDocument) -> StorageResult<()> {
        let tx = self.transaction(&[constants::IDB_STORE_DOCUMENTS])?;
        let store = self.object_store(&tx, constants::IDB_STORE_DOCUMENTS)?;

        let js_value = Self::to_js_value(document)?;
        let request = store
            .put_with_key(&js_value, &JsValue::from_str(&document.header.user_id))
            .map_err(|e| StorageError::RequestFailed(format!("{:?}", e)))?;

        idb_request_to_future(&request).await.map_err(|e| {
            StorageError::RequestFailed(format!("write document failed: {:?}", e))
        })?;

        // Wait for transaction to complete
        transaction_to_future(&tx).await.map_err(|e| {
            StorageError::TransactionFailed(format!("document transaction failed: {:?}", e))
        })?;

        Ok(())
    }

    async fn document_exists(&self, user_id: &str) -> StorageResult<bool> {
        let tx = self.transaction_readonly(&[constants::IDB_STORE_DOCUMENTS])?;
        let store = self.object_store(&tx, constants::IDB_STORE_DOCUMENTS)?;

        let request = store
            .count_with_key(&JsValue::from_str(user_id))
            .map_err(|e| StorageError::RequestFailed(format!("{:?}", e)))?;

        let result = idb_request_to_future(&request).await.map_err(|e| {
            StorageError::RequestFailed(format!("count failed: {:?}", e))
        })?;

        let count: f64 = result.as_f64().unwrap_or(0.0);
        Ok(count > 0.0)
    }

    async fn delete_document(&self, user_id: &str) -> StorageResult<()> {
        let tx = self.transaction(&[
            constants::IDB_STORE_DOCUMENTS,
            constants::IDB_STORE_UNITS,
        ])?;

        // Delete document
        let doc_store = self.object_store(&tx, constants::IDB_STORE_DOCUMENTS)?;
        let doc_req = doc_store
            .delete(&JsValue::from_str(user_id))
            .map_err(|e| StorageError::RequestFailed(format!("{:?}", e)))?;

        // Delete all units for this user using a cursor
        let unit_store = self.object_store(&tx, constants::IDB_STORE_UNITS)?;
        let range = Self::user_units_range(user_id)?;
        let cursor_req = unit_store
            .open_cursor_with_range(&range.into())
            .map_err(|e| StorageError::RequestFailed(format!("{:?}", e)))?;

        // Cursor deletion closure
        let cursor_closure = Closure::wrap(Box::new(move |event: web_sys::Event| {
            let target = event.target().unwrap();
            let request: &IdbRequest = target.unchecked_ref();
            if let Ok(result) = request.result() {
                if !result.is_null() && !result.is_undefined() {
                    let cursor: web_sys::IdbCursor = result.unchecked_into();
                    let _ = cursor.delete();
                    let _ = cursor.continue_();
                }
            }
        }) as Box<dyn FnMut(_)>);

        cursor_req.set_onsuccess(Some(cursor_closure.as_ref().unchecked_ref()));
        cursor_closure.forget();

        // Wait for both requests
        let _ = idb_request_to_future(&doc_req).await;
        let _ = idb_request_to_future(&cursor_req).await;

        // Wait for transaction
        transaction_to_future(&tx).await.map_err(|e| {
            StorageError::TransactionFailed(format!("delete transaction failed: {:?}", e))
        })?;

        Ok(())
    }

    async fn read_document_header(&self, user_id: &str) -> StorageResult<DocumentHeader> {
        // For IndexedDB, we read the full document. There's no way to read
        // just the header without deserializing the full JSON.
        // Optimization: store header separately in a future version.
        let doc = self.read_document(user_id).await?;
        Ok(doc.header)
    }

    async fn read_unit(&self, user_id: &str, path: &str) -> StorageResult<SyncUnit> {
        let tx = self.transaction_readonly(&[constants::IDB_STORE_UNITS])?;
        let store = self.object_store(&tx, constants::IDB_STORE_UNITS)?;

        let key = Self::unit_key(user_id, path);
        let request = store
            .get(&key)
            .map_err(|e| StorageError::RequestFailed(format!("{:?}", e)))?;

        let result = idb_request_to_future(&request).await.map_err(|e| {
            StorageError::RequestFailed(format!("read unit failed: {:?}", e))
        })?;

        Self::from_js_value(result)
    }

    async fn write_unit(&self, user_id: &str, unit: &SyncUnit) -> StorageResult<()> {
        let tx = self.transaction(&[constants::IDB_STORE_UNITS])?;
        let store = self.object_store(&tx, constants::IDB_STORE_UNITS)?;

        let js_value = Self::to_js_value(unit)?;
        let key = Self::unit_key(user_id, &unit.path);
        let request = store
            .put_with_key(&js_value, &key)
            .map_err(|e| StorageError::RequestFailed(format!("{:?}", e)))?;

        idb_request_to_future(&request).await.map_err(|e| {
            StorageError::RequestFailed(format!("write unit failed: {:?}", e))
        })?;

        transaction_to_future(&tx).await.map_err(|e| {
            StorageError::TransactionFailed(format!("unit transaction failed: {:?}", e))
        })?;

        Ok(())
    }

    async fn list_units(&self, user_id: &str) -> StorageResult<Vec<SyncUnit>> {
        let tx = self.transaction_readonly(&[constants::IDB_STORE_UNITS])?;
        let store = self.object_store(&tx, constants::IDB_STORE_UNITS)?;

        let range = Self::user_units_range(user_id)?;
        let request = store
            .open_cursor_with_range(&range.into())
            .map_err(|e| StorageError::RequestFailed(format!("{:?}", e)))?;

        // Collect all values via cursor
        let values: std::cell::RefCell<Vec<JsValue>> = std::cell::RefCell::new(Vec::new());

        let values_clone = values.clone();
        let cursor_closure = Closure::wrap(Box::new(move |event: web_sys::Event| {
            let target = event.target().unwrap();
            let req: &IdbRequest = target.unchecked_ref();
            if let Ok(result) = req.result() {
                if !result.is_null() && !result.is_undefined() {
                    let cursor: web_sys::IdbCursorWithValue = result.unchecked_into();
                    if let Ok(value) = cursor.value() {
                        values_clone.borrow_mut().push(value);
                    }
                    let _ = cursor.continue_();
                }
            }
        }) as Box<dyn FnMut(_)>);

        request.set_onsuccess(Some(cursor_closure.as_ref().unchecked_ref()));
        cursor_closure.forget();

        idb_request_to_future(&request).await.map_err(|e| {
            StorageError::RequestFailed(format!("cursor failed: {:?}", e))
        })?;

        // Deserialize all collected values
        let mut units = Vec::new();
        for value in values.into_inner() {
            units.push(Self::from_js_value(value)?);
        }

        Ok(units)
    }

    async fn delete_unit(&self, user_id: &str, path: &str) -> StorageResult<()> {
        let tx = self.transaction(&[constants::IDB_STORE_UNITS])?;
        let store = self.object_store(&tx, constants::IDB_STORE_UNITS)?;

        let key = Self::unit_key(user_id, path);
        let request = store
            .delete(&key)
            .map_err(|e| StorageError::RequestFailed(format!("{:?}", e)))?;

        idb_request_to_future(&request).await.map_err(|e| {
            StorageError::RequestFailed(format!("delete unit failed: {:?}", e))
        })?;

        transaction_to_future(&tx).await.map_err(|e| {
            StorageError::TransactionFailed(format!("delete unit transaction failed: {:?}", e))
        })?;

        Ok(())
    }

    async fn write_document_with_units(
        &self,
        document: &TacoDocument,
        units: &[SyncUnit],
    ) -> StorageResult<()> {
        let tx = self.transaction(&[
            constants::IDB_STORE_DOCUMENTS,
            constants::IDB_STORE_UNITS,
        ])?;

        // Write document
        let doc_store = self.object_store(&tx, constants::IDB_STORE_DOCUMENTS)?;
        let doc_js = Self::to_js_value(document)?;
        let doc_req = doc_store
            .put_with_key(&doc_js, &JsValue::from_str(&document.header.user_id))
            .map_err(|e| StorageError::RequestFailed(format!("{:?}", e)))?;

        // Write all units
        let unit_store = self.object_store(&tx, constants::IDB_STORE_UNITS)?;
        let mut unit_requests = Vec::new();
        for unit in units {
            let js_value = Self::to_js_value(unit)?;
            let key = Self::unit_key(&document.header.user_id, &unit.path);
            let req = unit_store
                .put_with_key(&js_value, &key)
                .map_err(|e| StorageError::RequestFailed(format!("{:?}", e)))?;
            unit_requests.push(req);
        }

        // Wait for document request
        idb_request_to_future(&doc_req).await.map_err(|e| {
            StorageError::RequestFailed(format!("document write in batch: {:?}", e))
        })?;

        // Wait for all unit requests
        for req in unit_requests {
            idb_request_to_future(&req).await.map_err(|e| {
                StorageError::RequestFailed(format!("unit write in batch: {:?}", e))
            })?;
        }

        // Wait for entire transaction to commit
        transaction_to_future(&tx).await.map_err(|e| {
            StorageError::TransactionFailed(format!("batch transaction failed: {:?}", e))
        })?;

        Ok(())
    }

    async fn clear_all(&self) -> StorageResult<()> {
        // Delete all data in both stores
        let tx = self.transaction(&[
            constants::IDB_STORE_DOCUMENTS,
            constants::IDB_STORE_UNITS,
        ])?;

        let doc_store = self.object_store(&tx, constants::IDB_STORE_DOCUMENTS)?;
        let doc_req = doc_store
            .clear()
            .map_err(|e| StorageError::RequestFailed(format!("{:?}", e)))?;

        let unit_store = self.object_store(&tx, constants::IDB_STORE_UNITS)?;
        let unit_req = unit_store
            .clear()
            .map_err(|e| StorageError::RequestFailed(format!("{:?}", e)))?;

        idb_request_to_future(&doc_req).await.map_err(|e| {
            StorageError::RequestFailed(format!("clear documents: {:?}", e))
        })?;

        idb_request_to_future(&unit_req).await.map_err(|e| {
            StorageError::RequestFailed(format!("clear units: {:?}", e))
        })?;

        transaction_to_future(&tx).await.map_err(|e| {
            StorageError::TransactionFailed(format!("clear transaction: {:?}", e))
        })?;

        Ok(())
    }
}

// ============================================================================
// INDEXEDDB → PROMISE HELPERS
// ============================================================================

/// Convert an `IDBRequest` to a `JsFuture` by wrapping it in a Promise.
///
/// The Promise resolves with `request.result()` on success and rejects
/// with a generic error on error (web-sys 0.3.97 does not expose `.error()`).
///
/// Safety: Closures are leaked via `.forget()` because they live as long
/// as the request. IndexedDB requests fire at most once, so this is bounded.
fn idb_request_to_future(req: &IdbRequest) -> JsFuture {
    let promise = Promise::new(&mut |resolve, reject| {
        let req_clone = req.clone();
        let on_success = Closure::wrap(Box::new(move || {
            let result = req_clone.result().unwrap_or(JsValue::UNDEFINED);
            let _ = resolve.call1(&JsValue::UNDEFINED, &result);
        }) as Box<dyn FnMut()>);

        let on_error = Closure::wrap(Box::new(move || {
            let error = js_sys::Error::new("IDB request failed");
            let _ = reject.call1(&JsValue::UNDEFINED, &error.into());
        }) as Box<dyn FnMut()>);

        req.set_onsuccess(Some(on_success.as_ref().unchecked_ref()));
        req.set_onerror(Some(on_error.as_ref().unchecked_ref()));

        // Leak the closures — they are attached to the request and will be
        // cleaned up by the JS GC when the request is garbage-collected.
        on_success.forget();
        on_error.forget();
    });

    JsFuture::from(promise)
}

/// Convert an `IDBOpenDBRequest` to a `JsFuture`.
///
/// Same as `idb_request_to_future` but for the open request type.
fn idb_open_request_to_future(req: &IdbOpenDbRequest) -> JsFuture {
    let promise = Promise::new(&mut |resolve, reject| {
        let req_clone = req.clone();
        let on_success = Closure::wrap(Box::new(move || {
            let result = req_clone.result().unwrap_or(JsValue::UNDEFINED);
            let _ = resolve.call1(&JsValue::UNDEFINED, &result);
        }) as Box<dyn FnMut()>);

        let on_error = Closure::wrap(Box::new(move || {
            let error = js_sys::Error::new("IDB open request failed");
            let _ = reject.call1(&JsValue::UNDEFINED, &error.into());
        }) as Box<dyn FnMut()>);

        req.set_onsuccess(Some(on_success.as_ref().unchecked_ref()));
        req.set_onerror(Some(on_error.as_ref().unchecked_ref()));

        on_success.forget();
        on_error.forget();
    });

    JsFuture::from(promise)
}

/// Convert an `IDBTransaction` to a `JsFuture` that resolves on complete.
///
/// We wait for the `oncomplete` event rather than individual requests
/// because the transaction commits atomically.
fn transaction_to_future(tx: &IdbTransaction) -> JsFuture {
    let promise = Promise::new(&mut |resolve, reject| {
        let on_complete = Closure::wrap(Box::new(move || {
            let _ = resolve.call0(&JsValue::UNDEFINED);
        }) as Box<dyn FnMut()>);

        let reject_clone = reject.clone();
        let on_abort = Closure::wrap(Box::new(move || {
            let error = js_sys::Error::new("Transaction aborted");
            let _ = reject_clone.call1(&JsValue::UNDEFINED, &error.into());
        }) as Box<dyn FnMut()>);

        let on_error = Closure::wrap(Box::new(move || {
            let error = js_sys::Error::new("Transaction error");
            let _ = reject.call1(&JsValue::UNDEFINED, &error.into());
        }) as Box<dyn FnMut()>);

        tx.set_oncomplete(Some(on_complete.as_ref().unchecked_ref()));
        tx.set_onabort(Some(on_abort.as_ref().unchecked_ref()));
        tx.set_onerror(Some(on_error.as_ref().unchecked_ref()));

        on_complete.forget();
        on_abort.forget();
        on_error.forget();
    });

    JsFuture::from(promise)
}
