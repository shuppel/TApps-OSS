//! TACo Compress - Compression utilities for WASM
//!
//! This crate provides compression and decompression functionality
//! using zstd, brotli, and gzip algorithms optimized for WASM environments.

use wasm_bindgen::prelude::*;
use taco_core::{TacoError, TacoResult};

/// Initialize the compression module
#[wasm_bindgen(start)]
pub fn start() {
    console_error_panic_hook::set_once();
}

/// Compression algorithm selection
#[wasm_bindgen]
#[derive(Debug, Clone, Copy)]
pub enum CompressionAlgorithm {
    Zstd = 0,
    Brotli = 1,
    Gzip = 2,
}

/// Compression options
#[derive(Debug, Clone)]
pub struct CompressionOptions {
    pub level: i32,
    pub algorithm: CompressionAlgorithm,
}

impl Default for CompressionOptions {
    fn default() -> Self {
        Self {
            level: 3,
            algorithm: CompressionAlgorithm::Zstd,
        }
    }
}

/// Compress data using the specified algorithm
fn compress_data(data: &[u8], options: &CompressionOptions) -> TacoResult<Vec<u8>> {
    match options.algorithm {
        CompressionAlgorithm::Zstd => {
            let level = options.level.clamp(1, 22);
            zstd::encode_all(data, level)
                .map_err(|e| TacoError::Processing(format!("Zstd compression failed: {}", e)))
        }
        CompressionAlgorithm::Brotli => {
            use brotli::enc::BrotliCompress;
            use brotli::enc::BrotliEncoderParams;
            
            let params = BrotliEncoderParams {
                quality: options.level.clamp(1, 11),
                ..Default::default()
            };
            
            let mut output = Vec::new();
            BrotliCompress(&mut std::io::Cursor::new(data), &mut output, &params)
                .map_err(|e| TacoError::Processing(format!("Brotli compression failed: {}", e)))?;
            Ok(output)
        }
        CompressionAlgorithm::Gzip => {
            use flate2::write::GzEncoder;
            use flate2::Compression;
            
            let level = options.level.clamp(0, 9);
            let mut encoder = GzEncoder::new(Vec::new(), Compression::new(level as u32));
            std::io::Write::write_all(&mut encoder, data)
                .map_err(|e| TacoError::Processing(format!("Gzip compression failed: {}", e)))?;
            encoder
                .finish()
                .map_err(|e| TacoError::Processing(format!("Gzip compression failed: {}", e)))
        }
    }
}

/// Decompress data using the specified algorithm
fn decompress_data(data: &[u8], algorithm: CompressionAlgorithm) -> TacoResult<Vec<u8>> {
    match algorithm {
        CompressionAlgorithm::Zstd => {
            zstd::decode_all(data)
                .map_err(|e| TacoError::Processing(format!("Zstd decompression failed: {}", e)))
        }
        CompressionAlgorithm::Brotli => {
            use brotli::BrotliDecompress;
            
            let mut output = Vec::new();
            BrotliDecompress(&mut std::io::Cursor::new(data), &mut output)
                .map_err(|e| TacoError::Processing(format!("Brotli decompression failed: {}", e)))?;
            Ok(output)
        }
        CompressionAlgorithm::Gzip => {
            use flate2::read::GzDecoder;
            use std::io::Read;
            
            let mut decoder = GzDecoder::new(data);
            let mut output = Vec::new();
            decoder
                .read_to_end(&mut output)
                .map_err(|e| TacoError::Processing(format!("Gzip decompression failed: {}", e)))?;
            Ok(output)
        }
    }
}

/// JavaScript-facing compressor
#[wasm_bindgen]
pub struct Compressor {
    options: CompressionOptions,
}

#[wasm_bindgen]
impl Compressor {
    /// Create a new compressor with default options
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            options: CompressionOptions::default(),
        }
    }
    
    /// Create a compressor with specific algorithm and level
    #[wasm_bindgen(js_name = withOptions)]
    pub fn with_options(algorithm: CompressionAlgorithm, level: i32) -> Self {
        Self {
            options: CompressionOptions {
                algorithm,
                level: level.clamp(0, 22),
            },
        }
    }
    
    /// Compress a byte array
    #[wasm_bindgen(js_name = compress)]
    pub fn compress_js(&self, data: &[u8]) -> Result<Vec<u8>, JsValue> {
        compress_data(data, &self.options)
            .map_err(|e| JsValue::from_str(&e.to_string()))
    }
    
    /// Decompress a byte array
    #[wasm_bindgen(js_name = decompress)]
    pub fn decompress_js(&self, data: &[u8]) -> Result<Vec<u8>, JsValue> {
        decompress_data(data, self.options.algorithm)
            .map_err(|e| JsValue::from_str(&e.to_string()))
    }
    
    /// Set the compression level
    #[wasm_bindgen(setter)]
    pub fn set_level(&mut self, level: i32) {
        self.options.level = level.clamp(0, 22);
    }
    
    /// Get the compression level
    #[wasm_bindgen(getter)]
    pub fn level(&self) -> i32 {
        self.options.level
    }
    
    /// Set the compression algorithm
    #[wasm_bindgen(setter)]
    pub fn set_algorithm(&mut self, algorithm: CompressionAlgorithm) {
        self.options.algorithm = algorithm;
    }
    
    /// Get the compression algorithm
    #[wasm_bindgen(getter)]
    pub fn algorithm(&self) -> CompressionAlgorithm {
        self.options.algorithm
    }
}

/// Compression result with metadata
#[derive(Debug, Clone)]
pub struct CompressionResult {
    pub data: Vec<u8>,
    pub original_size: usize,
    pub compressed_size: usize,
    pub ratio: f64,
    pub algorithm: CompressionAlgorithm,
}

/// Advanced compression utilities
#[wasm_bindgen]
pub struct CompressionUtils;

#[wasm_bindgen]
impl CompressionUtils {
    /// Compress a string to base64 encoded output
    #[wasm_bindgen(js_name = compressString)]
    pub fn compress_string(input: &str, algorithm: CompressionAlgorithm, level: i32) -> Result<String, JsValue> {
        let options = CompressionOptions {
            algorithm,
            level: level.clamp(0, 22),
        };
        
        let compressed = compress_data(input.as_bytes(), &options)
            .map_err(|e| JsValue::from_str(&e.to_string()))?;
        
        Ok(base64_encode(&compressed))
    }
    
    /// Decompress a base64 encoded string
    #[wasm_bindgen(js_name = decompressString)]
    pub fn decompress_string(input: &str, algorithm: CompressionAlgorithm) -> Result<String, JsValue> {
        let decoded = base64_decode(input)
            .map_err(|e| JsValue::from_str(&format!("Base64 decode failed: {}", e)))?;
        
        let decompressed = decompress_data(&decoded, algorithm)
            .map_err(|e| JsValue::from_str(&e.to_string()))?;
        
        String::from_utf8(decompressed)
            .map_err(|e| JsValue::from_str(&format!("UTF-8 decode failed: {}", e)))
    }
    
    /// Compress JSON data
    #[wasm_bindgen(js_name = compressJson)]
    pub fn compress_json(input: &str, algorithm: CompressionAlgorithm, level: i32) -> Result<Vec<u8>, JsValue> {
        let options = CompressionOptions {
            algorithm,
            level: level.clamp(0, 22),
        };
        
        compress_data(input.as_bytes(), &options)
            .map_err(|e| JsValue::from_str(&e.to_string()))
    }
    
    /// Decompress JSON data
    #[wasm_bindgen(js_name = decompressJson)]
    pub fn decompress_json(data: &[u8], algorithm: CompressionAlgorithm) -> Result<String, JsValue> {
        let decompressed = decompress_data(data, algorithm)
            .map_err(|e| JsValue::from_str(&e.to_string()))?;
        
        String::from_utf8(decompressed)
            .map_err(|e| JsValue::from_str(&format!("UTF-8 decode failed: {}", e)))
    }
    
    /// Calculate compression ratio
    #[wasm_bindgen(js_name = compressionRatio)]
    pub fn compression_ratio(original: &[u8], compressed: &[u8]) -> f64 {
        if compressed.is_empty() {
            return 0.0;
        }
        original.len() as f64 / compressed.len() as f64
    }
    
    /// Estimate compressed size (for planning)
    #[wasm_bindgen(js_name = estimateSize)]
    pub fn estimate_size(input_size: usize, algorithm: CompressionAlgorithm, content_type: &str) -> usize {
        // Rough estimates based on content type
        let ratio = match algorithm {
            CompressionAlgorithm::Zstd => match content_type {
                "json" => 0.15,
                "text" => 0.25,
                "html" => 0.20,
                _ => 0.30,
            },
            CompressionAlgorithm::Brotli => match content_type {
                "json" => 0.12,
                "text" => 0.22,
                "html" => 0.17,
                _ => 0.28,
            },
            CompressionAlgorithm::Gzip => match content_type {
                "json" => 0.18,
                "text" => 0.28,
                "html" => 0.23,
                _ => 0.33,
            },
        };
        
        (input_size as f64 * ratio) as usize + 100 // Add header overhead
    }
}

/// Simple base64 encoding (URL-safe variant)
fn base64_encode(data: &[u8]) -> String {
    const ALPHABET: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    const PAD: u8 = b'.';
    
    let mut result = Vec::with_capacity((data.len() * 4 + 2) / 3);
    let mut i = 0;
    
    while i < data.len() {
        let b0 = data[i];
        let b1 = data.get(i + 1).copied().unwrap_or(0);
        let b2 = data.get(i + 2).copied().unwrap_or(0);
        
        result.push(ALPHABET[(b0 >> 2) as usize]);
        result.push(ALPHABET[(((b0 & 0x03) << 4) | (b1 >> 4)) as usize]);
        
        if i + 1 < data.len() {
            result.push(ALPHABET[(((b1 & 0x0F) << 2) | (b2 >> 6)) as usize]);
        } else {
            result.push(PAD);
        }
        
        if i + 2 < data.len() {
            result.push(ALPHABET[(b2 & 0x3F) as usize]);
        } else {
            result.push(PAD);
        }
        
        i += 3;
    }
    
    String::from_utf8(result).unwrap_or_default()
}

/// Simple base64 decoding (URL-safe variant)
fn base64_decode(input: &str) -> TacoResult<Vec<u8>> {
    fn decode_char(c: u8) -> Option<u8> {
        match c {
            b'A'..=b'Z' => Some(c - b'A'),
            b'a'..=b'z' => Some(c - b'a' + 26),
            b'0'..=b'9' => Some(c - b'0' + 52),
            b'-' => Some(62),
            b'_' => Some(63),
            b'.' => None, // padding
            _ => None,
        }
    }
    
    let mut result = Vec::with_capacity(input.len() * 3 / 4);
    let bytes = input.as_bytes();
    let mut i = 0;
    
    while i < bytes.len() {
        let c0 = decode_char(bytes[i]);
        let c1 = bytes.get(i + 1).and_then(|&c| decode_char(c));
        let c2 = bytes.get(i + 2).and_then(|&c| decode_char(c));
        let c3 = bytes.get(i + 3).and_then(|&c| decode_char(c));
        
        if let (Some(a), Some(b)) = (c0, c1) {
            result.push((a << 2) | (b >> 4));
            
            if let Some(c) = c2 {
                result.push(((b & 0x0F) << 4) | (c >> 2));
                
                if let Some(d) = c3 {
                    result.push(((c & 0x03) << 6) | d);
                }
            }
        }
        
        i += 4;
    }
    
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_zstd_roundtrip() {
        let input = b"Hello, World! This is a test of compression.".to_vec();
        let options = CompressionOptions {
            algorithm: CompressionAlgorithm::Zstd,
            level: 3,
        };
        
        let compressed = compress_data(&input, &options).unwrap();
        let decompressed = decompress_data(&compressed, CompressionAlgorithm::Zstd).unwrap();
        
        assert_eq!(input, decompressed);
    }
    
    #[test]
    fn test_gzip_roundtrip() {
        let input = b"Test data for GZIP compression".to_vec();
        let options = CompressionOptions {
            algorithm: CompressionAlgorithm::Gzip,
            level: 6,
        };
        
        let compressed = compress_data(&input, &options).unwrap();
        let decompressed = decompress_data(&compressed, CompressionAlgorithm::Gzip).unwrap();
        
        assert_eq!(input, decompressed);
    }
    
    #[test]
    fn test_base64_roundtrip() {
        let input = b"Hello, World! 123";
        let encoded = base64_encode(input);
        let decoded = base64_decode(&encoded).unwrap();
        
        assert_eq!(input.to_vec(), decoded);
    }
    
    #[test]
    fn test_compression_ratio() {
        let original = vec![0u8; 1000];
        let compressed = vec![0u8; 100]; // Mock compressed
        
        let ratio = CompressionUtils::compression_ratio(&original, &compressed);
        assert!((ratio - 10.0).abs() < 0.01);
    }
}