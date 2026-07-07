//! TACo Sync - Data synchronization utilities for WASM
//!
//! This crate provides diff/patch utilities, conflict resolution,
//! and merge algorithms for multi-device data synchronization.

use wasm_bindgen::prelude::*;
use serde::{Serialize, Deserialize};
use serde_json::Value;
use taco_core::{TacoError, TacoResult};

// Unified schema module — v1.3.0
// Defines all TACo data types: document, tenure, tempo, common
pub mod schema;

// Storage backends — IndexedDB + localStorage
pub mod storage;

// Sync protocol — HTTP wire format for client-server sync
// Meta, pull, push, delta encoding, error types
pub mod protocol;

/// Initialize the sync module
#[wasm_bindgen(start)]
pub fn start() {
    console_error_panic_hook::set_once();
}

/// Diff operation types
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "type")]
pub enum DiffOp {
    Add { path: String, value: Value },
    Remove { path: String, old_value: Value },
    Replace { path: String, old_value: Value, new_value: Value },
    Move { from: String, to: String },
}

/// A diff between two JSON documents
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JsonDiff {
    pub ops: Vec<DiffOp>,
    pub additions: usize,
    pub removals: usize,
    pub modifications: usize,
}

impl JsonDiff {
    pub fn new() -> Self {
        Self {
            ops: Vec::new(),
            additions: 0,
            removals: 0,
            modifications: 0,
        }
    }
    
    pub fn add_op(&mut self, op: DiffOp) {
        match &op {
            DiffOp::Add { .. } => self.additions += 1,
            DiffOp::Remove { .. } => self.removals += 1,
            DiffOp::Replace { .. } => self.modifications += 1,
            DiffOp::Move { .. } => {}
        }
        self.ops.push(op);
    }
    
    pub fn is_empty(&self) -> bool {
        self.ops.is_empty()
    }
}

impl Default for JsonDiff {
    fn default() -> Self {
        Self::new()
    }
}

/// Conflict types during sync
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ConflictType {
    /// Both sides modified the same field
    ConcurrentModification,
    /// Both sides added the same key with different values
    KeyCollision,
    /// One side removed, other modified
    DeleteUpdate,
    /// Array index conflict
    ArrayIndex,
}

/// A synchronization conflict
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncConflict {
    pub path: String,
    pub conflict_type: ConflictType,
    pub local_value: Value,
    pub remote_value: Value,
    pub base_value: Option<Value>,
}

/// Conflict resolution strategy
#[wasm_bindgen]
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum ResolutionStrategy {
    /// Keep local version
    LocalWins = 0,
    /// Keep remote version
    RemoteWins = 1,
    /// Keep both (merge if possible)
    Merge = 2,
    /// Manual resolution required
    Manual = 3,
    /// Timestamp-based (newer wins)
    Timestamp = 4,
}

/// JSON diff/patch engine
#[wasm_bindgen]
pub struct DiffEngine;

#[wasm_bindgen]
impl DiffEngine {
    /// Calculate diff between two JSON values
    #[wasm_bindgen(js_name = diff)]
    pub fn diff_js(old: &JsValue, new: &JsValue) -> Result<JsValue, JsValue> {
        let old_val: Value = serde_wasm_bindgen::from_value(old.clone())
            .map_err(|e| JsValue::from_str(&format!("Invalid old value: {}", e)))?;
        
        let new_val: Value = serde_wasm_bindgen::from_value(new.clone())
            .map_err(|e| JsValue::from_str(&format!("Invalid new value: {}", e)))?;
        
        let diff = Self::diff_internal(&old_val, &new_val, "");
        
        serde_wasm_bindgen::to_value(&diff)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Apply a diff to a JSON value
    #[wasm_bindgen(js_name = patch)]
pub fn patch_js(value: &JsValue, diff: &JsValue) -> Result<JsValue, JsValue> {
    let mut value: Value = serde_wasm_bindgen::from_value(value.clone())
        .map_err(|e| JsValue::from_str(&format!("Invalid value: {}", e)))?;
    
    let diff: JsonDiff = serde_wasm_bindgen::from_value(diff.clone())
        .map_err(|e| JsValue::from_str(&format!("Invalid diff: {}", e)))?;
    
    Self::apply_diff(&mut value, &diff)?;
    
    serde_wasm_bindgen::to_value(&value)
        .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
}
    
    /// Calculate diff between two strings
    #[wasm_bindgen(js_name = diffLines)]
    pub fn diff_lines_js(old: &str, new: &str) -> Result<JsValue, JsValue> {
        let diff = Self::diff_lines(old, new);
        
        serde_wasm_bindgen::to_value(&diff)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
}

impl DiffEngine {
    fn diff_internal(old: &Value, new: &Value, path: &str) -> JsonDiff {
        let mut diff = JsonDiff::new();
        
        match (old, new) {
            // Both are objects
            (Value::Object(old_obj), Value::Object(new_obj)) => {
                // Find removed keys
                for key in old_obj.keys() {
                    if !new_obj.contains_key(key) {
                        let full_path = if path.is_empty() {
                            key.clone()
                        } else {
                            format!("{}.{}", path, key)
                        };
                        diff.add_op(DiffOp::Remove {
                            path: full_path,
                            old_value: old_obj[key].clone(),
                        });
                    }
                }
                
                // Find added and modified keys
                for (key, new_val) in new_obj {
                    let full_path = if path.is_empty() {
                        key.clone()
                    } else {
                        format!("{}.{}", path, key)
                    };
                    
                    match old_obj.get(key) {
                        None => {
                            diff.add_op(DiffOp::Add {
                                path: full_path,
                                value: new_val.clone(),
                            });
                        }
                        Some(old_val) if old_val != new_val => {
                            let nested = Self::diff_internal(old_val, new_val, &full_path);
                            if nested.is_empty() {
                                // Values are different primitives
                                diff.add_op(DiffOp::Replace {
                                    path: full_path,
                                    old_value: old_val.clone(),
                                    new_value: new_val.clone(),
                                });
                            } else {
                                // Nested differences
                                diff.ops.extend(nested.ops);
                                diff.additions += nested.additions;
                                diff.removals += nested.removals;
                                diff.modifications += nested.modifications;
                            }
                        }
                        _ => {} // No change
                    }
                }
            }
            
            // Both are arrays
            (Value::Array(old_arr), Value::Array(new_arr)) => {
                let max_len = old_arr.len().max(new_arr.len());
                
                for i in 0..max_len {
                    let full_path = format!("{}[{}]", path, i);
                    
                    match (old_arr.get(i), new_arr.get(i)) {
                        (Some(old), Some(new)) if old != new => {
                            let nested = Self::diff_internal(old, new, &full_path);
                            if nested.is_empty() {
                                diff.add_op(DiffOp::Replace {
                                    path: full_path,
                                    old_value: old.clone(),
                                    new_value: new.clone(),
                                });
                            } else {
                                diff.ops.extend(nested.ops);
                                diff.additions += nested.additions;
                                diff.removals += nested.removals;
                                diff.modifications += nested.modifications;
                            }
                        }
                        (Some(old), None) => {
                            diff.add_op(DiffOp::Remove {
                                path: full_path,
                                old_value: old.clone(),
                            });
                        }
                        (None, Some(new)) => {
                            diff.add_op(DiffOp::Add {
                                path: full_path,
                                value: new.clone(),
                            });
                        }
                        _ => {}
                    }
                }
            }
            
            // Different types or different primitive values
            _ if old != new => {
                if !path.is_empty() {
                    diff.add_op(DiffOp::Replace {
                        path: path.to_string(),
                        old_value: old.clone(),
                        new_value: new.clone(),
                    });
                }
            }
            _ => {}
        }
        
        diff
    }
    
    fn apply_diff(value: &mut Value, diff: &JsonDiff) -> TacoResult<()> {
        for op in &diff.ops {
            match op {
                DiffOp::Add { path, value: new_val } => {
                    Self::set_value_at_path(value, path, new_val.clone())?;
                }
                DiffOp::Remove { path, .. } => {
                    Self::remove_value_at_path(value, path)?;
                }
                DiffOp::Replace { path, new_value, .. } => {
                    Self::set_value_at_path(value, path, new_value.clone())?;
                }
                DiffOp::Move { from, to } => {
                    let val = Self::get_value_at_path(value, from)
                        .ok_or_else(|| TacoError::Processing(format!("Path not found: {}", from)))?
                        .clone();
                    Self::remove_value_at_path(value, from)?;
                    Self::set_value_at_path(value, to, val)?;
                }
            }
        }
        
        Ok(())
    }
    
    fn get_value_at_path<'a>(value: &'a Value, path: &str) -> Option<&'a Value> {
        let mut current = value;
        
        for part in path.split('.') {
            if part.contains('[') && part.contains(']') {
                // Handle array access like "items[0]"
                let (key, idx_part) = part.split_once('[')?;
                let idx: usize = idx_part.trim_end_matches(']').parse().ok()?;
                
                if !key.is_empty() {
                    current = current.get(key)?;
                }
                current = current.get(idx)?;
            } else {
                current = current.get(part)?;
            }
        }
        
        Some(current)
    }
    
    fn set_value_at_path(value: &mut Value, path: &str, new_value: Value) -> TacoResult<()> {
        let parts: Vec<_> = path.split('.').collect();
        
        if parts.is_empty() {
            return Err(TacoError::InvalidInput("Empty path".to_string()));
        }
        
        let mut current = value;
        
        for (i, part) in parts.iter().enumerate() {
            let is_last = i == parts.len() - 1;
            
            if part.contains('[') && part.contains(']') {
                let (key, idx_part) = part.split_once('[')
                    .ok_or_else(|| TacoError::InvalidInput(format!("Invalid path: {}", path)))?;
                let idx: usize = idx_part.trim_end_matches(']')
                    .parse()
                    .map_err(|_| TacoError::InvalidInput(format!("Invalid array index: {}", idx_part)))?;
                
                if !key.is_empty() {
                    current = current.get_mut(key)
                        .ok_or_else(|| TacoError::NotFound(format!("Path not found: {}", key)))?;
                }
                
                if let Some(arr) = current.as_array_mut() {
                    if is_last {
                        if idx >= arr.len() {
                            arr.push(new_value);
                        } else {
                            arr[idx] = new_value;
                        }
                        return Ok(());
                    } else {
                        current = arr.get_mut(idx)
                            .ok_or_else(|| TacoError::NotFound(format!("Index not found: {}", idx)))?;
                    }
                } else {
                    return Err(TacoError::InvalidInput(format!("Not an array at {}", part)));
                }
            } else if let Some(obj) = current.as_object_mut() {
                if is_last {
                    obj.insert(part.to_string(), new_value);
                    return Ok(());
                } else {
                    current = obj.get_mut(*part)
                        .ok_or_else(|| TacoError::NotFound(format!("Key not found: {}", part)))?;
                }
            } else {
                return Err(TacoError::InvalidInput(format!("Cannot navigate into non-object at {}", part)));
            }
        }
        
        Ok(())
    }
    
    fn remove_value_at_path(value: &mut Value, path: &str) -> TacoResult<()> {
        let parts: Vec<_> = path.split('.').collect();
        
        if parts.is_empty() {
            return Err(TacoError::InvalidInput("Empty path".to_string()));
        }
        
        let mut current = value;
        
        for (i, part) in parts.iter().enumerate() {
            let is_last = i == parts.len() - 1;
            
            if part.contains('[') && part.contains(']') {
                let (key, idx_part) = part.split_once('[')
                    .ok_or_else(|| TacoError::InvalidInput(format!("Invalid path: {}", path)))?;
                let idx: usize = idx_part.trim_end_matches(']')
                    .parse()
                    .map_err(|_| TacoError::InvalidInput(format!("Invalid array index: {}", idx_part)))?;
                
                if !key.is_empty() {
                    current = current.get_mut(key)
                        .ok_or_else(|| TacoError::NotFound(format!("Path not found: {}", key)))?;
                }
                
                if let Some(arr) = current.as_array_mut() {
                    if is_last {
                        if idx < arr.len() {
                            arr.remove(idx);
                        }
                        return Ok(());
                    } else {
                        current = arr.get_mut(idx)
                            .ok_or_else(|| TacoError::NotFound(format!("Index not found: {}", idx)))?;
                    }
                } else {
                    return Err(TacoError::InvalidInput(format!("Not an array at {}", part)));
                }
            } else if let Some(obj) = current.as_object_mut() {
                if is_last {
                    obj.remove(*part);
                    return Ok(());
                } else {
                    current = obj.get_mut(*part)
                        .ok_or_else(|| TacoError::NotFound(format!("Key not found: {}", part)))?;
                }
            } else {
                return Err(TacoError::InvalidInput(format!("Cannot navigate into non-object at {}", part)));
            }
        }
        
        Ok(())
    }
    
    fn diff_lines(old: &str, new: &str) -> Vec<LineDiff> {
        let old_lines: Vec<_> = old.lines().collect();
        let new_lines: Vec<_> = new.lines().collect();
        
        let mut result = Vec::new();
        let max_len = old_lines.len().max(new_lines.len());
        
        for i in 0..max_len {
            match (old_lines.get(i), new_lines.get(i)) {
                (Some(old), Some(new)) if old != new => {
                    result.push(LineDiff::Modified {
                        line: i,
                        old: old.to_string(),
                        new: new.to_string(),
                    });
                }
                (Some(_), None) => {
                    result.push(LineDiff::Removed { line: i });
                }
                (None, Some(new)) => {
                    result.push(LineDiff::Added {
                        line: i,
                        content: new.to_string(),
                    });
                }
                _ => {}
            }
        }
        
        result
    }
}

/// Line-level diff result
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum LineDiff {
    Added { line: usize, content: String },
    Removed { line: usize },
    Modified { line: usize, old: String, new: String },
}

/// Sync engine for three-way merging
#[wasm_bindgen]
pub struct SyncEngine {
    strategy: ResolutionStrategy,
}

#[wasm_bindgen]
impl SyncEngine {
    #[wasm_bindgen(constructor)]
    pub fn new(strategy: Option<ResolutionStrategy>) -> Self {
        Self {
            strategy: strategy.unwrap_or(ResolutionStrategy::Merge),
        }
    }
    
    /// Set conflict resolution strategy
    #[wasm_bindgen(setter)]
    pub fn set_strategy(&mut self, strategy: ResolutionStrategy) {
        self.strategy = strategy;
    }
    
    /// Get conflict resolution strategy
    #[wasm_bindgen(getter)]
    pub fn strategy(&self) -> ResolutionStrategy {
        self.strategy
    }
    
    /// Three-way merge: base, local, remote
    #[wasm_bindgen(js_name = merge)]
    pub fn merge_js(
        &self,
        base: &JsValue,
        local: &JsValue,
        remote: &JsValue,
    ) -> Result<JsValue, JsValue> {
        let base: Value = serde_wasm_bindgen::from_value(base.clone())
            .map_err(|e| JsValue::from_str(&format!("Invalid base: {}", e)))?;
        
        let local: Value = serde_wasm_bindgen::from_value(local.clone())
            .map_err(|e| JsValue::from_str(&format!("Invalid local: {}", e)))?;
        
        let remote: Value = serde_wasm_bindgen::from_value(remote.clone())
            .map_err(|e| JsValue::from_str(&format!("Invalid remote: {}", e)))?;
        
        let result = self.merge(&base, &local, &remote);
        
        serde_wasm_bindgen::to_value(&result)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Detect conflicts between local and remote changes from base
    #[wasm_bindgen(js_name = detectConflicts)]
    pub fn detect_conflicts_js(
        &self,
        base: &JsValue,
        local: &JsValue,
        remote: &JsValue,
    ) -> Result<JsValue, JsValue> {
        let base: Value = serde_wasm_bindgen::from_value(base.clone())
            .map_err(|e| JsValue::from_str(&format!("Invalid base: {}", e)))?;
        
        let local: Value = serde_wasm_bindgen::from_value(local.clone())
            .map_err(|e| JsValue::from_str(&format!("Invalid local: {}", e)))?;
        
        let remote: Value = serde_wasm_bindgen::from_value(remote.clone())
            .map_err(|e| JsValue::from_str(&format!("Invalid remote: {}", e)))?;
        
        let conflicts = self.detect_conflicts(&base, &local, &remote);
        
        serde_wasm_bindgen::to_value(&conflicts)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
}

impl SyncEngine {
    fn merge(&self, base: &Value, local: &Value, remote: &Value) -> MergeResult {
        let conflicts = self.detect_conflicts(base, local, remote);
        
        if conflicts.is_empty() {
            // No conflicts - apply both local and remote changes
            let local_diff = DiffEngine::diff_internal(base, local, "");
            let remote_diff = DiffEngine::diff_internal(base, remote, "");
            
            let mut merged = base.clone();
            
            // Apply local changes
            if let Err(e) = DiffEngine::apply_diff(&mut merged, &local_diff) {
                return MergeResult::Error(e.to_string());
            }
            
            // Apply remote changes (non-conflicting)
            for op in &remote_diff.ops {
                let path = match op {
                    DiffOp::Add { path, .. } => path,
                    DiffOp::Replace { path, .. } => path,
                    _ => continue,
                };
                
                // Skip if this path was changed locally
                if local_diff.ops.iter().any(|local_op| {
                    let local_path = match local_op {
                        DiffOp::Add { path, .. } => path,
                        DiffOp::Replace { path, .. } => path,
                        DiffOp::Remove { path, .. } => path,
                        _ => return false,
                    };
                    local_path == path
                }) {
                    continue;
                }
                
                if let Err(e) = DiffEngine::apply_diff(&mut merged, &JsonDiff {
                    ops: vec![op.clone()],
                    ..Default::default()
                }) {
                    return MergeResult::Error(e.to_string());
                }
            }
            
            MergeResult::Success(merged)
        } else {
            // Resolve conflicts using strategy
            let resolved = self.resolve_conflicts(base, local, remote, &conflicts);
            MergeResult::Success(resolved)
        }
    }
    
    fn detect_conflicts(&self, base: &Value, local: &Value, remote: &Value) -> Vec<SyncConflict> {
        let mut conflicts = Vec::new();
        
        let local_diff = DiffEngine::diff_internal(base, local, "");
        let remote_diff = DiffEngine::diff_internal(base, remote, "");
        
        // Check for overlapping changes
        for local_op in &local_diff.ops {
            let local_path = match local_op {
                DiffOp::Add { path, .. } => path,
                DiffOp::Replace { path, .. } => path,
                DiffOp::Remove { path, .. } => path,
                DiffOp::Move { from, .. } => from,
            };
            
            for remote_op in &remote_diff.ops {
                let remote_path = match remote_op {
                    DiffOp::Add { path, .. } => path,
                    DiffOp::Replace { path, .. } => path,
                    DiffOp::Remove { path, .. } => path,
                    DiffOp::Move { from, .. } => from,
                };
                
                // Check if paths overlap
                if local_path == remote_path {
                    let (local_val, remote_val, conflict_type) = match (local_op, remote_op) {
                        (DiffOp::Replace { new_value: l, .. }, DiffOp::Replace { new_value: r, .. }) => {
                            (l.clone(), r.clone(), ConflictType::ConcurrentModification)
                        }
                        (DiffOp::Remove { .. }, DiffOp::Replace { new_value: r, .. }) => {
                            (Value::Null, r.clone(), ConflictType::DeleteUpdate)
                        }
                        (DiffOp::Replace { new_value: l, .. }, DiffOp::Remove { .. }) => {
                            (l.clone(), Value::Null, ConflictType::DeleteUpdate)
                        }
                        (DiffOp::Add { value: l, .. }, DiffOp::Add { value: r, .. }) => {
                            (l.clone(), r.clone(), ConflictType::KeyCollision)
                        }
                        _ => continue,
                    };
                    
                    conflicts.push(SyncConflict {
                        path: local_path.clone(),
                        conflict_type,
                        local_value: local_val,
                        remote_value: remote_val,
                        base_value: DiffEngine::get_value_at_path(base, local_path).cloned(),
                    });
                }
            }
        }
        
        conflicts
    }
    
    fn resolve_conflicts(
        &self,
        _base: &Value,
        local: &Value,
        remote: &Value,
        conflicts: &[SyncConflict],
    ) -> Value {
        let mut resolved = match self.strategy {
            ResolutionStrategy::LocalWins => local.clone(),
            ResolutionStrategy::RemoteWins => remote.clone(),
            ResolutionStrategy::Merge => {
                // Start with local and try to add non-conflicting remote changes
                let mut result = local.clone();
                
                for conflict in conflicts {
                    // Try to merge values
                    let merged = self.merge_values(
                        &conflict.local_value,
                        &conflict.remote_value,
                    );
                    
                    if let Err(_e) = DiffEngine::set_value_at_path(
                        &mut result,
                        &conflict.path,
                        merged,
                    ) {
                        // Fall back to local if merge fails
                        let _ = DiffEngine::set_value_at_path(
                            &mut result,
                            &conflict.path,
                            conflict.local_value.clone(),
                        );
                    }
                }
                
                result
            }
            ResolutionStrategy::Timestamp => {
                // For simplicity, prefer local (in real implementation, use timestamps)
                local.clone()
            }
            ResolutionStrategy::Manual => {
                // Keep local but mark conflicts
                local.clone()
            }
        };
        
        // Add conflict markers if manual resolution needed
        if self.strategy == ResolutionStrategy::Manual && !conflicts.is_empty() {
            if let Some(obj) = resolved.as_object_mut() {
                obj.insert(
                    "_conflicts".to_string(),
                    serde_json::to_value(conflicts).unwrap_or(Value::Null),
                );
            }
        }
        
        resolved
    }
    
    fn merge_values(&self, local: &Value, remote: &Value) -> Value {
        // Try to merge objects recursively
        match (local, remote) {
            (Value::Object(local_obj), Value::Object(remote_obj)) => {
                let mut merged = local_obj.clone();
                for (key, val) in remote_obj {
                    merged.insert(key.clone(), val.clone());
                }
                Value::Object(merged)
            }
            (Value::Array(local_arr), Value::Array(remote_arr)) => {
                let mut merged = local_arr.clone();
                merged.extend(remote_arr.iter().cloned());
                Value::Array(merged)
            }
            // Different types - prefer local
            _ => local.clone(),
        }
    }
}

/// Merge result
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "status")]
pub enum MergeResult {
    Success(Value),
    Error(String),
}

/// Sync state tracking
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncState {
    pub last_sync_timestamp: f64,
    pub pending_changes: Vec<PendingChange>,
    pub conflicts: Vec<SyncConflict>,
}

/// A pending change
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PendingChange {
    pub id: String,
    pub path: String,
    pub operation: String,
    pub timestamp: f64,
}

/// Utilities for sync operations
#[wasm_bindgen]
pub struct SyncUtils;

#[wasm_bindgen]
impl SyncUtils {
    /// Calculate a hash for data integrity checking
    #[wasm_bindgen(js_name = calculateHash)]
    pub fn calculate_hash(data: &str) -> String {
        use std::collections::hash_map::DefaultHasher;
        use std::hash::{Hash, Hasher};
        
        let mut hasher = DefaultHasher::new();
        data.hash(&mut hasher);
        format!("{:x}", hasher.finish())
    }
    
    /// Generate a unique sync ID
    #[wasm_bindgen(js_name = generateSyncId)]
    pub fn generate_sync_id() -> String {
        let timestamp = js_sys::Date::now() as u64;
        let random = (js_sys::Math::random() * 1_000_000_000.0) as u64;
        format!("{}-{:x}", timestamp, random)
    }
    
    /// Compare two versions and return which is newer
    #[wasm_bindgen(js_name = compareVersions)]
    pub fn compare_versions(local: &str, remote: &str) -> i32 {
        // Simple timestamp comparison (assumes versions are timestamps)
        let local_ts: f64 = local.parse().unwrap_or(0.0);
        let remote_ts: f64 = remote.parse().unwrap_or(0.0);
        
        if local_ts > remote_ts {
            1 // Local is newer
        } else if remote_ts > local_ts {
            -1 // Remote is newer
        } else {
            0 // Same
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_diff_objects() {
        let old = serde_json::json!({
            "name": "John",
            "age": 30,
            "city": "NYC"
        });
        
        let new = serde_json::json!({
            "name": "John",
            "age": 31,
            "country": "USA"
        });
        
        let diff = DiffEngine::diff_internal(&old, &new, "");
        
        assert_eq!(diff.additions, 1); // country added
        assert_eq!(diff.removals, 1); // city removed
        assert_eq!(diff.modifications, 1); // age changed
    }
    
    #[test]
    fn test_diff_arrays() {
        let old = serde_json::json!(["a", "b", "c"]);
        let new = serde_json::json!(["a", "b", "d"]);
        
        let diff = DiffEngine::diff_internal(&old, &new, "");
        
        assert_eq!(diff.modifications, 1);
    }
    
    #[test]
    fn test_apply_diff() {
        let old = serde_json::json!({
            "name": "John",
            "age": 30
        });
        
        let new = serde_json::json!({
            "name": "Jane",
            "age": 30,
            "city": "NYC"
        });
        
        let diff = DiffEngine::diff_internal(&old, &new, "");
        
        let mut patched = old.clone();
        DiffEngine::apply_diff(&mut patched, &diff).unwrap();
        
        assert_eq!(patched, new);
    }
    
    #[test]
    fn test_detect_conflicts() {
        let base = serde_json::json!({
            "name": "John",
            "age": 30
        });
        
        let local = serde_json::json!({
            "name": "John",
            "age": 31
        });
        
        let remote = serde_json::json!({
            "name": "John",
            "age": 32
        });
        
        let engine = SyncEngine::new(Some(ResolutionStrategy::LocalWins));
        let conflicts = engine.detect_conflicts(&base, &local, &remote);
        
        assert_eq!(conflicts.len(), 1);
        assert!(matches!(conflicts[0].conflict_type, ConflictType::ConcurrentModification));
    }
    
    #[test]
    fn test_merge_no_conflicts() {
        let base = serde_json::json!({
            "name": "John",
            "age": 30
        });
        
        let local = serde_json::json!({
            "name": "John",
            "age": 31
        });
        
        let remote = serde_json::json!({
            "name": "Jane",
            "age": 30
        });
        
        let engine = SyncEngine::new(Some(ResolutionStrategy::Merge));
        let result = engine.merge(&base, &local, &remote);
        
        if let MergeResult::Success(merged) = result {
            assert_eq!(merged["name"], "Jane");
            assert_eq!(merged["age"], 31);
        } else {
            panic!("Expected success");
        }
    }
}