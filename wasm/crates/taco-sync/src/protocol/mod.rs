//! TACo Sync Protocol — HTTP wire format for client-server synchronization
//!
//! All messages are JSON-serializable and designed for the sync API endpoints:
//!   POST /api/sync/v2/meta
//!   POST /api/sync/v2/pull
//!   POST /api/sync/v2/push
//!   POST /api/sync/v2/resolve
//!
//! The protocol operates on sync units, not whole documents. This enables:
//!   - Partial sync (only download what changed)
//!   - Parallel domain sync (Tenure and Tempo independently)
//!   - Selective sync (Tempo-only users skip Tenure data)
//!
//! Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.

mod delta;
mod error;
mod meta;
mod pull;
mod push;

pub use delta::*;
pub use error::*;
pub use meta::*;
pub use pull::*;
pub use push::*;
