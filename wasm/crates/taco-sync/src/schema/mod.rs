//! TACo Unified Schema — Data types for all TACo applications
//!
//! This module defines the single source of truth for:
//!   - IndexedDB client-side storage
//!   - D1 server-side metadata
//!   - R2 blob serialization format
//!   - Sync protocol message payloads
//!   - Generated TypeScript types (via ts-rs or custom codegen)
//!
//! Architecture:
//!   - TacoDocument: root document stored as a single unit in IDB / R2
//!   - DocumentHeader: metadata (version, device_id, checksum, etc.)
//!   - DomainData: actual user data partitioned by app domain
//!
//! Design principles:
//!   - All timestamps are Unix milliseconds (u64) for serialization stability
//!     (chrono::DateTime is used internally but serializes to millis via custom serializer)
//!   - All IDs are String (UUID v4)
//!   - Optional fields use Option<T> (not null pointers)
//!   - Collections use Vec<T> (ordered) or IndexMap<String, T> (keyed)
//!   - Default values implemented for all domain structs (empty collections, not null)
//!
//! D1 mapping:
//!   - sync_documents table ↔ DocumentHeader + r2_key
//!   - sync_units table ↔ UnitMeta (derived from DomainData paths)
//!   - sync_history table ↔ PushRecord (derived from sync operations)
//!
//! Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.

pub mod common;
pub mod document;
pub mod tenure;
pub mod tempo;

// Re-exports for convenience
pub use common::*;
pub use document::*;
pub use tenure::*;
pub use tempo::*;
