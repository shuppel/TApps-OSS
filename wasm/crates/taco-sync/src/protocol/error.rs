use serde::{Deserialize, Serialize};

/// Standardized error codes for sync protocol responses.
///
/// Clients should handle these codes explicitly rather than parsing messages.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum SyncErrorCode {
    /// Authentication failed or token expired.
    Unauthorized,

    /// User does not have a sync subscription.
    SubscriptionRequired,

    /// Request body is malformed or missing required fields.
    InvalidRequest,

    /// A referenced version does not exist on the server.
    VersionNotFound,

    /// A referenced unit path does not exist.
    UnitNotFound,

    /// Conflict detected — manual resolution required.
    Conflict,

    /// Request payload exceeds size limits.
    PayloadTooLarge,

    /// Server-side processing error.
    ServerError,

    /// Rate limit exceeded.
    RateLimited,

    /// Service temporarily unavailable.
    ServiceUnavailable,
}

/// Error response returned by sync API endpoints.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SyncError {
    pub code: SyncErrorCode,
    pub message: String,

    /// Server-generated request ID for tracing (UUID).
    pub request_id: String,

    /// Human-readable guidance for the user.
    pub user_message: Option<String>,

    /// Additional context for debugging (not shown to users).
    pub details: Option<serde_json::Value>,
}

/// Wrapper for responses that may be either success or error.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", tag = "status")]
pub enum SyncResult<T> {
    Success { data: T },
    Error { error: SyncError },
}
