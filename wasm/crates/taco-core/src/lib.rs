//! TACo Core - Core types and utilities for the TACo WASM ecosystem
//!
//! This crate provides foundational types, error handling, and utilities
//! shared across all TACo WASM crates.

use wasm_bindgen::prelude::*;
use serde::{Serialize, Deserialize};
use thiserror::Error;

/// Core error type for TACo WASM operations
#[derive(Error, Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", content = "message")]
pub enum TacoError {
    #[error("Serialization error: {0}")]
    Serialization(String),
    #[error("Deserialization error: {0}")]
    Deserialization(String),
    #[error("Validation error: {0}")]
    Validation(String),
    #[error("Processing error: {0}")]
    Processing(String),
    #[error("IO error: {0}")]
    Io(String),
    #[error("Invalid input: {0}")]
    InvalidInput(String),
    #[error("Not found: {0}")]
    NotFound(String),
    #[error("Operation failed: {0}")]
    OperationFailed(String),
}

impl From<serde_json::Error> for TacoError {
    fn from(err: serde_json::Error) -> Self {
        TacoError::Serialization(err.to_string())
    }
}

impl From<JsValue> for TacoError {
    fn from(err: JsValue) -> Self {
        TacoError::OperationFailed(format!("{:?}", err))
    }
}

/// Enable `?` operator in wasm_bindgen functions that return `Result<T, JsValue>`.
impl From<TacoError> for JsValue {
    fn from(err: TacoError) -> Self {
        JsValue::from_str(&err.to_string())
    }
}

/// Result type alias for TACo operations
pub type TacoResult<T> = Result<T, TacoError>;

/// Wrapper for JS-facing error results
#[wasm_bindgen]
#[derive(Clone, Debug)]
pub struct JsErrorWrapper {
    inner: TacoError,
}

#[wasm_bindgen]
impl JsErrorWrapper {
    #[wasm_bindgen(getter)]
    pub fn message(&self) -> String {
        self.inner.to_string()
    }
    
    #[wasm_bindgen(getter)]
    pub fn error_type(&self) -> String {
        match &self.inner {
            TacoError::Serialization(_) => "serialization".to_string(),
            TacoError::Deserialization(_) => "deserialization".to_string(),
            TacoError::Validation(_) => "validation".to_string(),
            TacoError::Processing(_) => "processing".to_string(),
            TacoError::Io(_) => "io".to_string(),
            TacoError::InvalidInput(_) => "invalid_input".to_string(),
            TacoError::NotFound(_) => "not_found".to_string(),
            TacoError::OperationFailed(_) => "operation_failed".to_string(),
        }
    }
    
    #[wasm_bindgen(js_name = toJSON)]
    pub fn to_json(&self) -> Result<JsValue, JsValue> {
        serde_wasm_bindgen::to_value(&self.inner)
            .map_err(|e| JsValue::from_str(&format!("Failed to serialize error: {}", e)))
    }
}

impl From<TacoError> for JsErrorWrapper {
    fn from(err: TacoError) -> Self {
        JsErrorWrapper { inner: err }
    }
}

/// Helper trait for converting results to JS-compatible types
pub trait IntoJsResult<T> {
    fn into_js_result(self) -> Result<T, JsValue>;
}

impl<T> IntoJsResult<T> for TacoResult<T> {
    fn into_js_result(self) -> Result<T, JsValue> {
        self.map_err(|e| JsValue::from(JsErrorWrapper::from(e)))
    }
}

/// Version information for the TACo WASM library
#[wasm_bindgen]
pub struct VersionInfo {
    major: u32,
    minor: u32,
    patch: u32,
    prerelease: Option<String>,
}

#[wasm_bindgen]
impl VersionInfo {
    #[wasm_bindgen(constructor)]
    pub fn new(major: u32, minor: u32, patch: u32, prerelease: Option<String>) -> Self {
        Self { major, minor, patch, prerelease }
    }
    
    #[wasm_bindgen(getter)]
    pub fn major(&self) -> u32 { self.major }
    
    #[wasm_bindgen(getter)]
    pub fn minor(&self) -> u32 { self.minor }
    
    #[wasm_bindgen(getter)]
    pub fn patch(&self) -> u32 { self.patch }
    
    #[wasm_bindgen(getter)]
    pub fn prerelease(&self) -> Option<String> { self.prerelease.clone() }
    
    #[wasm_bindgen(js_name = toString)]
    pub fn to_string_js(&self) -> String {
        match &self.prerelease {
            Some(pre) => format!("{}.{}.{}-{}", self.major, self.minor, self.patch, pre),
            None => format!("{}.{}.{}", self.major, self.minor, self.patch),
        }
    }
}

/// Get the current version of the TACo WASM library
#[wasm_bindgen(js_name = getVersion)]
pub fn get_version() -> VersionInfo {
    VersionInfo::new(0, 1, 0, None)
}

/// Utility functions for working with JavaScript values
#[wasm_bindgen]
pub struct JsUtils;

#[wasm_bindgen]
impl JsUtils {
    /// Check if a value is defined (not null or undefined)
    #[wasm_bindgen(js_name = isDefined)]
    pub fn is_defined(value: &JsValue) -> bool {
        !value.is_null() && !value.is_undefined()
    }
    
    /// Check if a value is null or undefined
    #[wasm_bindgen(js_name = isNullish)]
    pub fn is_nullish(value: &JsValue) -> bool {
        value.is_null() || value.is_undefined()
    }
    
    /// Safely get a string from a JS value
    #[wasm_bindgen(js_name = toString)]
    pub fn to_string(value: &JsValue) -> Option<String> {
        value.as_string()
    }
}

/// Timestamp utilities for working with Unix timestamps
#[wasm_bindgen]
pub struct TimestampUtils;

#[wasm_bindgen]
impl TimestampUtils {
    /// Get current Unix timestamp in seconds
    #[wasm_bindgen(js_name = nowSeconds)]
    pub fn now_seconds() -> f64 {
        js_sys::Date::now() / 1000.0
    }
    
    /// Get current Unix timestamp in milliseconds
    #[wasm_bindgen(js_name = nowMilliseconds)]
    pub fn now_milliseconds() -> f64 {
        js_sys::Date::now()
    }
    
    /// Format a Unix timestamp (seconds) as ISO 8601 string
    #[wasm_bindgen(js_name = formatISO)]
    pub fn format_iso(timestamp_secs: f64) -> String {
        let date = js_sys::Date::new(&JsValue::from_f64(timestamp_secs * 1000.0));
        date.to_iso_string().into()
    }
}

/// Common data structures used across TACo
pub mod types {
    use super::*;
    
    /// A generic data container with metadata
    #[derive(Debug, Clone, Serialize, Deserialize)]
    pub struct DataContainer<T> {
        pub data: T,
        pub created_at: f64,
        pub updated_at: f64,
        pub version: u32,
    }
    
    impl<T> DataContainer<T> {
        pub fn new(data: T) -> Self {
            let now = js_sys::Date::now();
            Self {
                data,
                created_at: now,
                updated_at: now,
                version: 1,
            }
        }
        
        pub fn update(&mut self, data: T) {
            self.data = data;
            self.updated_at = js_sys::Date::now();
            self.version += 1;
        }
    }
    
    /// Pagination parameters
    #[derive(Debug, Clone, Copy, Serialize, Deserialize)]
    pub struct Pagination {
        pub offset: usize,
        pub limit: usize,
    }
    
    impl Default for Pagination {
        fn default() -> Self {
            Self {
                offset: 0,
                limit: 50,
            }
        }
    }
    
    /// Paginated result wrapper
    #[derive(Debug, Clone, Serialize, Deserialize)]
    pub struct PaginatedResult<T> {
        pub items: Vec<T>,
        pub total: usize,
        pub offset: usize,
        pub limit: usize,
        pub has_more: bool,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use wasm_bindgen_test::*;
    
    wasm_bindgen_test_configure!(run_in_browser);
    
    #[wasm_bindgen_test]
    fn test_version_info() {
        let version = VersionInfo::new(1, 2, 3, Some("beta".to_string()));
        assert_eq!(version.major(), 1);
        assert_eq!(version.minor(), 2);
        assert_eq!(version.patch(), 3);
        assert_eq!(version.prerelease(), Some("beta".to_string()));
        assert_eq!(version.to_string_js(), "1.2.3-beta");
    }
    
    #[wasm_bindgen_test]
    fn test_error_types() {
        let err = TacoError::Validation("test error".to_string());
        let wrapper = JsErrorWrapper::from(err.clone());
        assert_eq!(wrapper.error_type(), "validation");
        assert!(wrapper.message().contains("test error"));
    }
    
    #[wasm_bindgen_test]
    fn test_data_container() {
        let container = types::DataContainer::new("test data".to_string());
        assert_eq!(container.version, 1);
        assert!(container.created_at > 0.0);
    }
    
    #[wasm_bindgen_test]
    fn test_js_utils() {
        let null_value = JsValue::NULL;
        let defined_value = JsValue::from_str("test");
        
        assert!(JsUtils::is_nullish(&null_value));
        assert!(!JsUtils::is_nullish(&defined_value));
        assert!(!JsUtils::is_defined(&null_value));
        assert!(JsUtils::is_defined(&defined_value));
    }
}