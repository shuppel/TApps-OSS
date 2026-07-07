use std::fmt;
use taco_core::TacoError;

/// Result type for storage operations.
pub type StorageResult<T> = Result<T, StorageError>;

/// Unified error type for all storage backends.
#[derive(Debug, Clone, PartialEq)]
pub enum StorageError {
    /// IndexedDB not available in this environment.
    IdbNotSupported,

    /// Database open failed (wrong version, blocked, etc.).
    DatabaseOpenFailed(String),

    /// Transaction failed (constraint violation, quota exceeded, etc.).
    TransactionFailed(String),

    /// Request failed (read/write error within transaction).
    RequestFailed(String),

    /// Data not found for the given key.
    NotFound(String),

    /// Serialization/deserialization error.
    Serialization(String),

    /// localStorage quota exceeded or not available.
    LocalStorageQuota,

    /// localStorage not available (private browsing, etc.).
    LocalStorageNotAvailable,

    /// Invalid path or key format.
    InvalidKey(String),

    /// Operation timed out.
    Timeout,

    /// Generic / catch-all.
    Other(String),
}

impl fmt::Display for StorageError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            StorageError::IdbNotSupported => write!(f, "IndexedDB not supported"),
            StorageError::DatabaseOpenFailed(msg) => write!(f, "Database open failed: {msg}"),
            StorageError::TransactionFailed(msg) => write!(f, "Transaction failed: {msg}"),
            StorageError::RequestFailed(msg) => write!(f, "Request failed: {msg}"),
            StorageError::NotFound(key) => write!(f, "Not found: {key}"),
            StorageError::Serialization(msg) => write!(f, "Serialization error: {msg}"),
            StorageError::LocalStorageQuota => write!(f, "localStorage quota exceeded"),
            StorageError::LocalStorageNotAvailable => write!(f, "localStorage not available"),
            StorageError::InvalidKey(key) => write!(f, "Invalid key: {key}"),
            StorageError::Timeout => write!(f, "Operation timed out"),
            StorageError::Other(msg) => write!(f, "Storage error: {msg}"),
        }
    }
}

impl std::error::Error for StorageError {}

impl From<TacoError> for StorageError {
    fn from(err: TacoError) -> Self {
        StorageError::Other(err.to_string())
    }
}

impl From<serde_json::Error> for StorageError {
    fn from(err: serde_json::Error) -> Self {
        StorageError::Serialization(err.to_string())
    }
}

impl From<js_sys::Error> for StorageError {
    fn from(err: js_sys::Error) -> Self {
        StorageError::Other(format!("JS error: {}", err.message()))
    }
}

impl From<wasm_bindgen::JsValue> for StorageError {
    fn from(value: wasm_bindgen::JsValue) -> Self {
        use wasm_bindgen::JsCast;
        if let Some(err) = value.dyn_ref::<js_sys::Error>() {
            StorageError::from(js_sys::Error::from(err.clone()))
        } else {
            StorageError::Other(format!("JS value: {:?}", value))
        }
    }
}

impl From<StorageError> for wasm_bindgen::JsValue {
    fn from(err: StorageError) -> Self {
        wasm_bindgen::JsValue::from_str(&err.to_string())
    }
}
