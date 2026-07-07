use serde::{Deserialize, Serialize};

use crate::schema::Version;

// ============================================================================
// DELTA ENCODING
// ============================================================================

/// A delta between two versions of a unit.
///
/// Deltas are computed by `DiffEngine::diff()` and applied by
/// `DiffEngine::patch()`. They are significantly smaller than full documents
/// for small changes (e.g., changing one field in a 200KB resume).
///
/// The sync protocol uses deltas when:
///   - Client pushes: sends delta from base to new (instead of full new unit)
///   - Server pulls: can send delta from client version to server version
///
/// Delta format:
///   - ops: Vec<DiffOp> — from the existing DiffEngine
///   - base_version: the version the delta starts from
///   - target_version: the version the delta produces
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Delta {
    /// Version the delta is based on.
    pub base_version: Version,

    /// Version after applying the delta.
    pub target_version: Version,

    /// Delta operations (from DiffEngine).
    pub ops: Vec<crate::DiffOp>,

    /// Number of additions, modifications, removals.
    pub summary: DeltaSummary,
}

/// Summary of delta operations.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct DeltaSummary {
    pub additions: usize,
    pub modifications: usize,
    pub removals: usize,
}

// ============================================================================
// DELTA COMPUTATION
// ============================================================================

impl Delta {
    /// Compute a delta between two JSON values using the DiffEngine.
    ///
    /// Returns None if the values are identical (no changes).
    pub fn compute(
        base: &serde_json::Value,
        target: &serde_json::Value,
        base_version: Version,
        target_version: Version,
    ) -> Option<Self> {
        let diff = crate::DiffEngine::diff_internal(base, target, "");

        if diff.is_empty() {
            return None;
        }

        Some(Self {
            base_version,
            target_version,
            ops: diff.ops,
            summary: DeltaSummary {
                additions: diff.additions,
                modifications: diff.modifications,
                removals: diff.removals,
            },
        })
    }

    /// Apply this delta to a base value, producing the target value.
    ///
    /// Returns an error if the delta cannot be applied (e.g., path not found).
    pub fn apply(&self, base: &mut serde_json::Value) -> Result<(), String> {
        let diff = crate::JsonDiff {
            ops: self.ops.clone(),
            additions: self.summary.additions,
            modifications: self.summary.modifications,
            removals: self.summary.removals,
        };

        crate::DiffEngine::apply_diff(base, &diff)
            .map_err(|e| e.to_string())
    }

    /// Estimate the size of this delta in bytes (for payload size tracking).
    pub fn estimated_size(&self) -> usize {
        // Rough estimate: ~50 bytes overhead + ~20 bytes per op
        50 + self.ops.len() * 20
    }

    /// Check if this delta is smaller than the full target value.
    ///
    /// Threshold: delta is considered "worth it" if it's < 50% of the full size.
    pub fn is_efficient(&self, full_target_size: usize) -> bool {
        let delta_size = self.estimated_size();
        delta_size < full_target_size / 2
    }
}

// ============================================================================
// DELTA COMPRESSION
// ============================================================================

/// Compress a delta using the taco-compress crate.
///
/// This is an optimization for large deltas (many operations on large arrays).
/// The compressed delta is wrapped in a `CompressedDelta` struct for transport.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CompressedDelta {
    /// Compression algorithm used.
    pub algorithm: CompressionAlgorithm,

    /// Compressed delta bytes (base64-encoded for JSON transport).
    pub data: String,

    /// Original uncompressed size (for verification).
    pub original_size: usize,

    /// Compressed size (for monitoring).
    pub compressed_size: usize,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum CompressionAlgorithm {
    /// No compression (delta is small enough).
    None,

    /// Zstandard compression (default, best speed/ratio).
    Zstd,

    /// Brotli compression (best ratio, slower).
    Brotli,
}

// ============================================================================
// TESTS
// ============================================================================

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn test_delta_compute_and_apply() {
        let base = json!({"name": "John", "age": 30});
        let target = json!({"name": "John", "age": 31, "city": "NYC"});

        let delta = Delta::compute(&base, &target, 1, 2).unwrap();
        assert_eq!(delta.summary.modifications, 1); // age changed
        assert_eq!(delta.summary.additions, 1);     // city added
        assert_eq!(delta.summary.removals, 0);

        let mut applied = base.clone();
        delta.apply(&mut applied).unwrap();
        assert_eq!(applied, target);
    }

    #[test]
    fn test_delta_no_changes() {
        let base = json!({"name": "John"});
        let target = json!({"name": "John"});

        let delta = Delta::compute(&base, &target, 1, 2);
        assert!(delta.is_none());
    }

    #[test]
    fn test_delta_is_efficient() {
        let base = json!({"name": "John", "data": "x".repeat(10000)});
        let target = json!({"name": "Jane", "data": "x".repeat(10000)});

        let delta = Delta::compute(&base, &target, 1, 2).unwrap();
        let full_size = serde_json::to_string(&target).unwrap().len();

        assert!(delta.is_efficient(full_size));
    }
}
