//! TACo PDF - PDF text extraction for WASM
//!
//! This crate provides PDF text extraction capabilities optimized
//! for WASM environments, with support for various PDF encodings.

use wasm_bindgen::prelude::*;
use serde::{Serialize, Deserialize};
use taco_core::{TacoError, TacoResult};
use lopdf::{Document, Object, StringFormat};
use std::collections::HashMap;

/// Initialize the PDF module
#[wasm_bindgen(start)]
pub fn start() {
    console_error_panic_hook::set_once();
}

/// PDF extraction result
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PdfExtractionResult {
    /// Full text content
    pub text: String,
    /// Text by page
    pub pages: Vec<PageContent>,
    /// Document metadata
    pub metadata: PdfMetadata,
    /// Number of pages
    pub page_count: u32,
    /// Extraction success
    pub success: bool,
    /// Any warnings during extraction
    pub warnings: Vec<String>,
}

/// Page content
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PageContent {
    pub page_number: u32,
    pub text: String,
    pub word_count: usize,
}

/// PDF metadata
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PdfMetadata {
    pub title: Option<String>,
    pub author: Option<String>,
    pub subject: Option<String>,
    pub creator: Option<String>,
    pub producer: Option<String>,
    pub creation_date: Option<String>,
    pub modification_date: Option<String>,
}

impl Default for PdfMetadata {
    fn default() -> Self {
        Self {
            title: None,
            author: None,
            subject: None,
            creator: None,
            producer: None,
            creation_date: None,
            modification_date: None,
        }
    }
}

/// PDF extraction options
#[derive(Debug, Clone)]
pub struct PdfExtractionOptions {
    /// Maximum pages to extract (0 = all)
    pub max_pages: usize,
    /// Minimum text length per page
    pub min_text_length: usize,
    /// Whether to include page numbers in output
    pub include_page_numbers: bool,
    /// Whether to preserve line breaks
    pub preserve_line_breaks: bool,
    /// Whether to attempt font decoding
    pub decode_fonts: bool,
}

impl Default for PdfExtractionOptions {
    fn default() -> Self {
        Self {
            max_pages: 0,
            min_text_length: 10,
            include_page_numbers: false,
            preserve_line_breaks: true,
            decode_fonts: true,
        }
    }
}

/// PDF text extractor
#[wasm_bindgen]
pub struct PdfExtractor {
    options: PdfExtractionOptions,
}

#[wasm_bindgen]
impl PdfExtractor {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            options: PdfExtractionOptions::default(),
        }
    }
    
    /// Set maximum pages to extract
    #[wasm_bindgen(setter = maxPages)]
    pub fn set_max_pages(&mut self, pages: usize) {
        self.options.max_pages = pages;
    }
    
    /// Get maximum pages setting
    #[wasm_bindgen(getter = maxPages)]
    pub fn max_pages(&self) -> usize {
        self.options.max_pages
    }
    
    /// Set whether to preserve line breaks
    #[wasm_bindgen(setter = preserveLineBreaks)]
    pub fn set_preserve_line_breaks(&mut self, preserve: bool) {
        self.options.preserve_line_breaks = preserve;
    }
    
    /// Extract text from PDF bytes
    #[wasm_bindgen(js_name = extractText)]
    pub fn extract_text(&self, pdf_data: &[u8]) -> Result<JsValue, JsValue> {
        let result = self.extract_text_internal(pdf_data)
            .map_err(|e| JsValue::from_str(&e.to_string()))?;
        
        serde_wasm_bindgen::to_value(&result)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Extract text from multiple pages only
    #[wasm_bindgen(js_name = extractPages)]
    pub fn extract_pages(&self, pdf_data: &[u8], pages: Vec<u32>) -> Result<JsValue, JsValue> {
        let result = self.extract_pages_internal(pdf_data, &pages)
            .map_err(|e| JsValue::from_str(&e.to_string()))?;
        
        serde_wasm_bindgen::to_value(&result)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Get PDF metadata only
    #[wasm_bindgen(js_name = extractMetadata)]
    pub fn extract_metadata(&self, pdf_data: &[u8]) -> Result<JsValue, JsValue> {
        let metadata = self.extract_metadata_internal(pdf_data)
            .map_err(|e| JsValue::from_str(&e.to_string()))?;
        
        serde_wasm_bindgen::to_value(&metadata)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
}

impl PdfExtractor {
    fn extract_text_internal(&self, pdf_data: &[u8]) -> TacoResult<PdfExtractionResult> {
        let mut warnings = Vec::new();
        
        // Parse PDF document
        let document = Document::load_mem(pdf_data)
            .map_err(|e| TacoError::Processing(format!("Failed to load PDF: {}", e)))?;
        
        // Extract metadata
        let metadata = self.extract_doc_metadata(&document)?;
        
        // Get page count
        let pages = document.get_pages();
        let page_count = pages.len() as u32;
        
        // Determine pages to extract
        let max_pages = if self.options.max_pages > 0 {
            self.options.max_pages.min(pages.len())
        } else {
            pages.len()
        };
        
        let mut page_contents = Vec::new();
        let mut full_text_parts = Vec::new();
        
        // Extract text from each page
        for (page_num, (page_id, _)) in pages.iter().enumerate().take(max_pages) {
            match self.extract_page_text(&document, *page_id) {
                Ok(text) => {
                    if text.len() >= self.options.min_text_length {
                        let word_count = text.split_whitespace().count();
                        
                        page_contents.push(PageContent {
                            page_number: (page_num + 1) as u32,
                            text: text.clone(),
                            word_count,
                        });
                        
                        if self.options.include_page_numbers {
                            full_text_parts.push(format!("--- Page {} ---\n{}", page_num + 1, text));
                        } else {
                            full_text_parts.push(text);
                        }
                    }
                }
                Err(e) => {
                    warnings.push(format!("Error extracting page {}: {}", page_num + 1, e));
                }
            }
        }
        
        let full_text = if self.options.preserve_line_breaks {
            full_text_parts.join("\n\n")
        } else {
            full_text_parts.join(" ")
        };
        
        Ok(PdfExtractionResult {
            text: full_text,
            pages: page_contents,
            metadata,
            page_count,
            success: !page_contents.is_empty(),
            warnings,
        })
    }
    
    fn extract_pages_internal(
        &self,
        pdf_data: &[u8],
        page_numbers: &[u32],
    ) -> TacoResult<PdfExtractionResult> {
        let document = Document::load_mem(pdf_data)
            .map_err(|e| TacoError::Processing(format!("Failed to load PDF: {}", e)))?;
        
        let metadata = self.extract_doc_metadata(&document)?;
        let all_pages = document.get_pages();
        let page_count = all_pages.len() as u32;
        
        let mut page_contents = Vec::new();
        let mut full_text_parts = Vec::new();
        let mut warnings = Vec::new();
        
        for page_num in page_numbers {
            let page_idx = (*page_num as usize).saturating_sub(1);
            
            if let Some((page_id, _)) = all_pages.iter().nth(page_idx) {
                match self.extract_page_text(&document, *page_id) {
                    Ok(text) => {
                        let word_count = text.split_whitespace().count();
                        
                        page_contents.push(PageContent {
                            page_number: *page_num,
                            text: text.clone(),
                            word_count,
                        });
                        
                        full_text_parts.push(text);
                    }
                    Err(e) => {
                        warnings.push(format!("Error extracting page {}: {}", page_num, e));
                    }
                }
            } else {
                warnings.push(format!("Page {} not found in document", page_num));
            }
        }
        
        let full_text = if self.options.preserve_line_breaks {
            full_text_parts.join("\n\n")
        } else {
            full_text_parts.join(" ")
        };
        
        Ok(PdfExtractionResult {
            text: full_text,
            pages: page_contents,
            metadata,
            page_count,
            success: !page_contents.is_empty(),
            warnings,
        })
    }
    
    fn extract_doc_metadata(&self, document: &Document) -> TacoResult<PdfMetadata> {
        let mut metadata = PdfMetadata::default();
        
        // Extract from Info dictionary
        if let Ok(info) = document.trailer.get(b"Info") {
            if let Ok(dict) = info.as_dict() {
                metadata.title = self.get_info_string(dict, b"Title");
                metadata.author = self.get_info_string(dict, b"Author");
                metadata.subject = self.get_info_string(dict, b"Subject");
                metadata.creator = self.get_info_string(dict, b"Creator");
                metadata.producer = self.get_info_string(dict, b"Producer");
                metadata.creation_date = self.get_info_string(dict, b"CreationDate");
                metadata.modification_date = self.get_info_string(dict, b"ModDate");
            }
        }
        
        // Try to get from metadata stream if Info is not available
        if metadata.title.is_none() {
            if let Some(metadata_obj) = self.get_metadata_from_stream(document) {
                metadata = metadata_obj;
            }
        }
        
        Ok(metadata)
    }
    
    fn get_info_string(&self, dict: &lopdf::Dictionary, key: &[u8]) -> Option<String> {
        dict.get(key)
            .ok()
            .and_then(|obj| self.extract_text_from_object(obj).ok())
    }
    
    fn extract_metadata_internal(&self, pdf_data: &[u8]) -> TacoResult<PdfMetadata> {
        let document = Document::load_mem(pdf_data)
            .map_err(|e| TacoError::Processing(format!("Failed to load PDF: {}", e)))?;
        
        self.extract_doc_metadata(&document)
    }
    
    fn get_metadata_from_stream(&self, _document: &Document) -> Option<PdfMetadata> {
        // XMP metadata extraction would go here
        // For now, return None to use Info dictionary
        None
    }
    
    fn extract_page_text(&self, document: &Document, page_id: lopdf::ObjectId) -> TacoResult<String> {
        let page = document.get_object(page_id)
            .map_err(|e| TacoError::Processing(format!("Failed to get page: {}", e)))?;
        
        let dict = page.as_dict()
            .map_err(|e| TacoError::Processing(format!("Invalid page object: {}", e)))?;
        
        // Get content stream
        let contents = dict.get(b"Contents")
            .map_err(|e| TacoError::Processing(format!("No contents in page: {}", e)))?;
        
        let mut text_parts = Vec::new();
        
        // Handle content streams
        match contents {
            Object::Reference(obj_id) => {
                if let Ok(content) = document.get_object(*obj_id) {
                    if let Ok(text) = self.extract_text_from_content_stream(content, document) {
                        text_parts.push(text);
                    }
                }
            }
            Object::Array(arr) => {
                for obj in arr {
                    if let Object::Reference(obj_id) = obj {
                        if let Ok(content) = document.get_object(*obj_id) {
                            if let Ok(text) = self.extract_text_from_content_stream(content, document) {
                                text_parts.push(text);
                            }
                        }
                    }
                }
            }
            _ => {}
        }
        
        let full_text = text_parts.join(" ");
        
        // Clean up text
        let cleaned = self.clean_text(&full_text);
        
        Ok(cleaned)
    }
    
    fn extract_text_from_content_stream(
        &self,
        content: &Object,
        document: &Document,
    ) -> TacoResult<String> {
        match content {
            Object::Stream(stream) => {
                let data = stream.decode_content()
                    .map_err(|e| TacoError::Processing(format!("Failed to decode stream: {}", e)))?;
                
                let content_str = String::from_utf8_lossy(&data);
                self.parse_content_operations(&content_str, document)
            }
            _ => Err(TacoError::Processing("Content is not a stream".to_string())),
        }
    }
    
    fn parse_content_operations(&self, content: &str, _document: &Document) -> TacoResult<String> {
        let mut text_parts = Vec::new();
        
        // Basic content parsing - look for Tj and TJ operators
        // This is a simplified parser for common text extraction
        
        // Look for string literals in parentheses
        let mut in_string = false;
        let mut current_string = String::new();
        let mut escaped = false;
        let mut paren_depth = 0;
        
        for ch in content.chars() {
            if escaped {
                match ch {
                    'n' => current_string.push('\n'),
                    'r' => current_string.push('\r'),
                    't' => current_string.push('\t'),
                    'b' => current_string.push('\x08'),
                    'f' => current_string.push('\x0C'),
                    '(' | ')' | '\\' => current_string.push(ch),
                    '\n' => {} // Line continuation
                    '\r' => {} // Line continuation
                    _ => {
                        // Octal escape
                        current_string.push(ch);
                    }
                }
                escaped = false;
                continue;
            }
            
            match ch {
                '\\' if in_string => {
                    escaped = true;
                }
                '(' if !in_string => {
                    in_string = true;
                    paren_depth = 1;
                    current_string.clear();
                }
                '(' if in_string => {
                    paren_depth += 1;
                    current_string.push(ch);
                }
                ')' if in_string => {
                    paren_depth -= 1;
                    if paren_depth == 0 {
                        in_string = false;
                        if !current_string.trim().is_empty() {
                            text_parts.push(current_string.clone());
                        }
                        current_string.clear();
                    } else {
                        current_string.push(ch);
                    }
                }
                _ if in_string => {
                    current_string.push(ch);
                }
                _ => {}
            }
        }
        
        // Also try to extract hex strings <...>
        self.extract_hex_strings(content, &mut text_parts);
        
        Ok(text_parts.join(" "))
    }
    
    fn extract_hex_strings(&self, content: &str, text_parts: &mut Vec<String>) {
        let mut in_hex = false;
        let mut current_hex = String::new();
        
        for ch in content.chars() {
            match ch {
                '<' if !in_hex => {
                    in_hex = true;
                    current_hex.clear();
                }
                '>' if in_hex => {
                    in_hex = false;
                    if let Ok(decoded) = self.decode_hex_string(&current_hex) {
                        if !decoded.trim().is_empty() {
                            text_parts.push(decoded);
                        }
                    }
                }
                _ if in_hex && ch.is_ascii_hexdigit() => {
                    current_hex.push(ch);
                }
                _ => {}
            }
        }
    }
    
    fn decode_hex_string(&self, hex: &str) -> TacoResult<String> {
        let mut bytes = Vec::new();
        let mut chars = hex.chars();
        
        while let (Some(c1), Some(c2)) = (chars.next(), chars.next()) {
            let byte_str = format!("{}{}", c1, c2);
            if let Ok(byte) = u8::from_str_radix(&byte_str, 16) {
                bytes.push(byte);
            }
        }
        
        // Try UTF-8 first, then Latin-1 as fallback
        String::from_utf8(bytes.clone())
            .or_else(|_| {
                // Latin-1 decoding
                Ok(bytes.iter().map(|&b| b as char).collect())
            })
            .map_err(|_| TacoError::Processing("Failed to decode hex string".to_string()))
    }
    
    fn extract_text_from_object(&self, obj: &Object) -> TacoResult<String> {
        match obj {
            Object::String(bytes, format) => {
                let text = match format {
                    StringFormat::Literal => {
                        String::from_utf8_lossy(bytes).to_string()
                    }
                    StringFormat::Hexadecimal => {
                        self.decode_hex_string(&String::from_utf8_lossy(bytes))?
                    }
                };
                Ok(text)
            }
            Object::Name(name) => {
                String::from_utf8(name.clone())
                    .map_err(|e| TacoError::Processing(format!("Invalid name: {}", e)))
            }
            _ => Err(TacoError::Processing("Object is not text".to_string())),
        }
    }
    
    fn clean_text(&self, text: &str) -> String {
        // Remove PDF control characters and artifacts
        let mut cleaned = String::with_capacity(text.len());
        let mut prev_char: Option<char> = None;
        
        for ch in text.chars() {
            // Skip PDF control characters
            if ch.is_control() && ch != '\n' && ch != '\r' && ch != '\t' {
                continue;
            }
            
            // Normalize whitespace
            if ch.is_whitespace() {
                if let Some(prev) = prev_char {
                    if !prev.is_whitespace() {
                        cleaned.push(' ');
                    }
                }
            } else {
                cleaned.push(ch);
            }
            
            prev_char = Some(ch);
        }
        
        // Clean up multiple spaces
        cleaned.split_whitespace().collect::<Vec<_>>().join(" ")
    }
}

/// PDF utility functions
#[wasm_bindgen]
pub struct PdfUtils;

#[wasm_bindgen]
impl PdfUtils {
    /// Check if data is a valid PDF
    #[wasm_bindgen(js_name = isValidPdf)]
    pub fn is_valid_pdf(data: &[u8]) -> bool {
        // Check PDF signature
        data.starts_with(b"%PDF")
    }
    
    /// Get PDF version from header
    #[wasm_bindgen(js_name = getPdfVersion)]
    pub fn get_pdf_version(data: &[u8]) -> Option<String> {
        if data.len() < 8 {
            return None;
        }
        
        // Look for %PDF-1.x or %PDF-2.x
        if data.starts_with(b"%PDF-") {
            let version = std::str::from_utf8(&data[5..8]).ok()?;
            Some(version.trim().to_string())
        } else {
            None
        }
    }
    
    /// Estimate word count from PDF size
    #[wasm_bindgen(js_name = estimateWordCount)]
    pub fn estimate_word_count(pdf_size: usize) -> usize {
        // Rough estimate: ~1000 bytes per page, ~500 words per page
        pdf_size / 2
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    
    // Test PDF header
    const TEST_PDF: &[u8] = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n";
    
    #[test]
    fn test_is_valid_pdf() {
        assert!(PdfUtils::is_valid_pdf(TEST_PDF));
        assert!(!PdfUtils::is_valid_pdf(b"not a pdf"));
    }
    
    #[test]
    fn test_get_pdf_version() {
        assert_eq!(PdfUtils::get_pdf_version(b"%PDF-1.4\n"), Some("1.4".to_string()));
        assert_eq!(PdfUtils::get_pdf_version(b"not a pdf"), None);
    }
    
    #[test]
    fn test_hex_decode() {
        let extractor = PdfExtractor::new();
        let result = extractor.decode_hex_string("48656c6c6f").unwrap();
        assert_eq!(result, "Hello");
    }
    
    #[test]
    fn test_clean_text() {
        let extractor = PdfExtractor::new();
        let cleaned = extractor.clean_text("Hello\x00\x01  World");
        assert_eq!(cleaned, "Hello World");
    }
}