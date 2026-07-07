//! TACo Text Processing - Advanced text analysis and natural language processing
//!
//! This crate provides text processing utilities including:
//! - Tokenization and normalization
//! - Keyword extraction
//! - TF-IDF scoring
//! - Similarity metrics (Jaccard, Cosine)
//! - Stopword filtering
//! - Part-of-speech tagging (rule-based)
//! - Phrase extraction (noun, verb, prepositional, proper noun)
//! - Named entity recognition (NER-lite: email, phone, URL, date, degree, org, skill, person, location)
//! - Taxonomy matching (O*NET-style skill alignment)

use wasm_bindgen::prelude::*;
use serde::{Serialize, Deserialize};

// Use wee_alloc for smaller WASM binary (saves ~30-50KB vs default allocator)
#[global_allocator]
static ALLOC: wee_alloc::WeeAlloc = wee_alloc::WeeAlloc::INIT;

pub mod keywords;
pub mod similarity;
pub mod pos;
pub mod phrase;
pub mod ner;
pub mod taxonomy;

pub use keywords::{KeywordExtractor, StopwordFilter, Tokenizer, Token};
pub use similarity::{TfidfVectorizer, SimilarityMetrics, SimilarityResult};
pub use pos::{PosTagger, TaggedToken, PosTag, PosTaggerWasm};
pub use phrase::{PhraseExtractor, Phrase, PhrasePattern, PhraseExtractorWasm};
pub use ner::{NerEngine, Entity, EntityLabel, NerEngineWasm};
pub use taxonomy::{Taxonomy, TaxonomyNode, TaxonomyMatcher, TaxonomyMatch, TaxonomyMatcherWasm};

/// Initialize the text processing module
#[wasm_bindgen(start)]
pub fn start() {
    // Intentionally minimal — wee_alloc is already set as global allocator
}

/// Configuration for text processing operations
#[derive(Debug, Clone, Serialize, Deserialize)]
#[wasm_bindgen]
pub struct TextConfig {
    /// Minimum token length to include
    pub(crate) min_token_length: usize,
    /// Maximum token length to include
    pub(crate) max_token_length: usize,
    /// Whether to convert to lowercase
    pub(crate) lowercase: bool,
    /// Whether to remove punctuation
    pub(crate) remove_punctuation: bool,
    /// Whether to apply stemming
    pub(crate) stem: bool,
    /// Language code for stopwords
    pub(crate) language: String,
}

#[wasm_bindgen]
impl TextConfig {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self::default()
    }
    
    #[wasm_bindgen(getter)]
    pub fn min_token_length(&self) -> usize { self.min_token_length }
    
    #[wasm_bindgen(setter)]
    pub fn set_min_token_length(&mut self, value: usize) { self.min_token_length = value; }
    
    #[wasm_bindgen(getter)]
    pub fn max_token_length(&self) -> usize { self.max_token_length }
    
    #[wasm_bindgen(setter)]
    pub fn set_max_token_length(&mut self, value: usize) { self.max_token_length = value; }
    
    #[wasm_bindgen(getter)]
    pub fn lowercase(&self) -> bool { self.lowercase }
    
    #[wasm_bindgen(setter)]
    pub fn set_lowercase(&mut self, value: bool) { self.lowercase = value; }
    
    #[wasm_bindgen(getter)]
    pub fn remove_punctuation(&self) -> bool { self.remove_punctuation }
    
    #[wasm_bindgen(setter)]
    pub fn set_remove_punctuation(&mut self, value: bool) { self.remove_punctuation = value; }
    
    #[wasm_bindgen(getter)]
    pub fn stem(&self) -> bool { self.stem }
    
    #[wasm_bindgen(setter)]
    pub fn set_stem(&mut self, value: bool) { self.stem = value; }
    
    #[wasm_bindgen(getter)]
    pub fn language(&self) -> String { self.language.clone() }
    
    #[wasm_bindgen(setter)]
    pub fn set_language(&mut self, value: String) { self.language = value; }
}

impl Default for TextConfig {
    fn default() -> Self {
        Self {
            min_token_length: 2,
            max_token_length: 50,
            lowercase: true,
            remove_punctuation: true,
            stem: false,
            language: "en".to_string(),
        }
    }
}

/// Main text processor that combines all text operations
#[wasm_bindgen]
pub struct TextProcessor {
    config: TextConfig,
    tokenizer: Tokenizer,
    stopword_filter: StopwordFilter,
    keyword_extractor: KeywordExtractor,
    tfidf: TfidfVectorizer,
    pos_tagger: pos::PosTagger,
    phrase_extractor: phrase::PhraseExtractor,
    ner_engine: ner::NerEngine,
    taxonomy_matcher: taxonomy::TaxonomyMatcher,
}

#[wasm_bindgen]
impl TextProcessor {
    #[wasm_bindgen(constructor)]
    pub fn new(config: Option<TextConfig>) -> Self {
        let config = config.unwrap_or_default();
        let language = config.language().clone();
        
        Self {
            config: config.clone(),
            tokenizer: Tokenizer::new(config),
            stopword_filter: StopwordFilter::new(&language),
            keyword_extractor: KeywordExtractor::new(),
            tfidf: TfidfVectorizer::new(),
            pos_tagger: pos::PosTagger::new(),
            phrase_extractor: phrase::PhraseExtractor::new(),
            ner_engine: ner::NerEngine::new(),
            taxonomy_matcher: taxonomy::TaxonomyMatcher::default(),
        }
    }
    
    /// Tokenize text into individual tokens
    #[wasm_bindgen(js_name = tokenize)]
    pub fn tokenize_js(&self, text: &str) -> Result<JsValue, JsValue> {
        let tokens = self.tokenizer.tokenize(text);
        serde_wasm_bindgen::to_value(&tokens)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Remove stopwords from text
    #[wasm_bindgen(js_name = removeStopwords)]
    pub fn remove_stopwords(&self, text: &str) -> String {
        let tokens = self.tokenizer.tokenize(text);
        let filtered: Vec<String> = tokens
            .into_iter()
            .filter(|t| !self.stopword_filter.is_stopword(&t.text))
            .map(|t| t.text)
            .collect();
        filtered.join(" ")
    }
    
    /// Extract keywords from text
    #[wasm_bindgen(js_name = extractKeywords)]
    pub fn extract_keywords_js(&self, text: &str, top_k: usize) -> Result<JsValue, JsValue> {
        let tokens = self.tokenizer.tokenize(text);
        let keywords = self.keyword_extractor.extract(&tokens, &self.stopword_filter, top_k);
        serde_wasm_bindgen::to_value(&keywords)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Normalize text (lowercase, remove extra spaces, etc.)
    #[wasm_bindgen(js_name = normalize)]
    pub fn normalize(&self, text: &str) -> String {
        normalize_text(text, &self.config)
    }
    
    /// Calculate word frequency
    #[wasm_bindgen(js_name = wordFrequency)]
    pub fn word_frequency_js(&self, text: &str) -> Result<JsValue, JsValue> {
        let tokens = self.tokenizer.tokenize(text);
        let freq = calculate_word_frequency(&tokens, &self.stopword_filter);
        serde_wasm_bindgen::to_value(&freq)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Add a document to the TF-IDF corpus
    #[wasm_bindgen(js_name = addDocument)]
    pub fn add_document(&mut self, id: &str, text: &str) {
        let tokens = self.tokenizer.tokenize(text);
        self.tfidf.add_document(id, &tokens);
    }
    
    /// Calculate TF-IDF scores for a document
    #[wasm_bindgen(js_name = calculateTfIdf)]
    pub fn calculate_tf_idf_js(&self, text: &str) -> Result<JsValue, JsValue> {
        let tokens = self.tokenizer.tokenize(text);
        let scores = self.tfidf.calculate_scores(&tokens);
        serde_wasm_bindgen::to_value(&scores)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Find similar documents using TF-IDF
    #[wasm_bindgen(js_name = findSimilar)]
    pub fn find_similar_js(&self, text: &str, top_k: usize) -> Result<JsValue, JsValue> {
        let tokens = self.tokenizer.tokenize(text);
        let similar = self.tfidf.find_similar(&tokens, top_k);
        serde_wasm_bindgen::to_value(&similar)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Clear the TF-IDF corpus
    #[wasm_bindgen(js_name = clearCorpus)]
    pub fn clear_corpus(&mut self) {
        self.tfidf.clear();
    }
    
    /// Get corpus statistics
    #[wasm_bindgen(js_name = corpusStats)]
    pub fn corpus_stats(&self) -> Result<JsValue, JsValue> {
        let stats = self.tfidf.stats();
        serde_wasm_bindgen::to_value(&stats)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    // -------------------------------------------------------------------------
    // POS TAGGING
    // -------------------------------------------------------------------------

    /// Tag text with part-of-speech labels
    #[wasm_bindgen(js_name = posTag)]
    pub fn pos_tag_js(&self, text: &str) -> Result<JsValue, JsValue> {
        let tokens: Vec<String> = text.split_whitespace().map(|s| s.to_string()).collect();
        let tagged = self.pos_tagger.tag(&tokens);
        serde_wasm_bindgen::to_value(&tagged)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    // -------------------------------------------------------------------------
    // PHRASE EXTRACTION
    // -------------------------------------------------------------------------

    /// Extract phrases from text using POS patterns
    #[wasm_bindgen(js_name = extractPhrases)]
    pub fn extract_phrases_js(&self, text: &str) -> Result<JsValue, JsValue> {
        let tokens: Vec<String> = text.split_whitespace().map(|s| s.to_string()).collect();
        let tagged = self.pos_tagger.tag(&tokens);
        let phrases = self.phrase_extractor.extract(&tagged);
        serde_wasm_bindgen::to_value(&phrases)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    /// Extract skill-relevant phrases from text
    #[wasm_bindgen(js_name = extractSkillPhrases)]
    pub fn extract_skill_phrases_js(&self, text: &str) -> Result<JsValue, JsValue> {
        let tokens: Vec<String> = text.split_whitespace().map(|s| s.to_string()).collect();
        let tagged = self.pos_tagger.tag(&tokens);
        let phrases: Vec<_> = self.phrase_extractor.extract(&tagged)
            .into_iter()
            .filter(|p| p.pattern.is_skill_relevant())
            .collect();
        serde_wasm_bindgen::to_value(&phrases)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    // -------------------------------------------------------------------------
    // NAMED ENTITY RECOGNITION
    // -------------------------------------------------------------------------

    /// Extract named entities from text
    #[wasm_bindgen(js_name = extractEntities)]
    pub fn extract_entities_js(&self, text: &str) -> Result<JsValue, JsValue> {
        let entities = self.ner_engine.extract(text);
        serde_wasm_bindgen::to_value(&entities)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    /// Extract skills (entity type) from text
    #[wasm_bindgen(js_name = extractSkillEntities)]
    pub fn extract_skill_entities_js(&self, text: &str) -> Result<JsValue, JsValue> {
        let skills: Vec<String> = self.ner_engine.extract(text)
            .into_iter()
            .filter(|e| matches!(e.label, ner::EntityLabel::Skill))
            .map(|e| e.text)
            .collect::<std::collections::HashSet<_>>()
            .into_iter()
            .collect();
        serde_wasm_bindgen::to_value(&skills)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    /// Extract dates (entity type) from text
    #[wasm_bindgen(js_name = extractDateEntities)]
    pub fn extract_date_entities_js(&self, text: &str) -> Result<JsValue, JsValue> {
        let dates: Vec<String> = self.ner_engine.extract(text)
            .into_iter()
            .filter(|e| matches!(e.label, ner::EntityLabel::Date))
            .map(|e| e.text)
            .collect::<std::collections::HashSet<_>>()
            .into_iter()
            .collect();
        serde_wasm_bindgen::to_value(&dates)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    // -------------------------------------------------------------------------
    // TAXONOMY MATCHING
    // -------------------------------------------------------------------------

    /// Match a list of skills against the built-in taxonomy
    #[wasm_bindgen(js_name = matchTaxonomy)]
    pub fn match_taxonomy_js(&self, skills: Vec<String>) -> Result<JsValue, JsValue> {
        let matches = self.taxonomy_matcher.match_skills(&skills);
        serde_wasm_bindgen::to_value(&matches)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    /// Compare two skill sets using taxonomy alignment
    /// Returns { shared, onlyA, onlyB }
    #[wasm_bindgen(js_name = compareSkillSets)]
    pub fn compare_skill_sets_js(
        &self,
        skills_a: Vec<String>,
        skills_b: Vec<String>,
    ) -> Result<JsValue, JsValue> {
        let (shared, only_a, only_b) = self.taxonomy_matcher.compare_skill_sets(&skills_a, &skills_b);
        let result = serde_json::json!({
            "shared": shared,
            "onlyA": only_a,
            "onlyB": only_b,
        });
        serde_wasm_bindgen::to_value(&result)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    /// Calculate taxonomy coverage for a skill set
    #[wasm_bindgen(js_name = taxonomyCoverage)]
    pub fn taxonomy_coverage_js(&self, skills: Vec<String>) -> f64 {
        self.taxonomy_matcher.coverage(&skills)
    }
}

/// Normalize text based on configuration
fn normalize_text(text: &str, config: &TextConfig) -> String {
    let mut result = text.to_string();
    
    if config.lowercase {
        result = result.to_lowercase();
    }
    
    if config.remove_punctuation {
        // Remove punctuation using regex-like character filtering
        result = result
            .chars()
            .filter(|c| c.is_alphanumeric() || c.is_whitespace() || *c == '-')
            .collect();
    }
    
    // Normalize whitespace
    result = result
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    
    result
}

/// Calculate word frequency from tokens
fn calculate_word_frequency(
    tokens: &[Token],
    stopword_filter: &StopwordFilter,
) -> std::collections::HashMap<String, u32> {
    let mut freq: std::collections::HashMap<String, u32> = std::collections::HashMap::new();
    
    for token in tokens {
        if !stopword_filter.is_stopword(&token.text) {
            *freq.entry(token.text.clone()).or_insert(0) += 1;
        }
    }
    
    freq
}

/// Utility functions for text processing
#[wasm_bindgen]
pub struct TextUtils;

#[wasm_bindgen]
impl TextUtils {
    /// Count words in text
    #[wasm_bindgen(js_name = wordCount)]
    pub fn word_count(text: &str) -> usize {
        text.split_whitespace().count()
    }
    
    /// Count characters in text
    #[wasm_bindgen(js_name = charCount)]
    pub fn char_count(text: &str) -> usize {
        text.chars().count()
    }
    
    /// Count alphanumeric characters
    #[wasm_bindgen(js_name = alphanumericCount)]
    pub fn alphanumeric_count(text: &str) -> usize {
        text.chars().filter(|c| c.is_alphanumeric()).count()
    }
    
    /// Detect if text contains HTML
    #[wasm_bindgen(js_name = containsHtml)]
    pub fn contains_html(text: &str) -> bool {
        text.contains('<') && text.contains('>')
    }
    
    /// Strip HTML tags from text (basic implementation)
    #[wasm_bindgen(js_name = stripHtml)]
    pub fn strip_html(text: &str) -> String {
        let mut result = String::new();
        let mut in_tag = false;
        
        for ch in text.chars() {
            if ch == '<' {
                in_tag = true;
            } else if ch == '>' {
                in_tag = false;
            } else if !in_tag {
                result.push(ch);
            }
        }
        
        result
    }
    
    /// Truncate text to a maximum length with ellipsis
    #[wasm_bindgen(js_name = truncate)]
    pub fn truncate(text: &str, max_len: usize) -> String {
        if text.len() <= max_len {
            text.to_string()
        } else {
            format!("{}...", &text[..max_len.saturating_sub(3)])
        }
    }
    
    /// Calculate reading time in minutes (approx 200 words per minute)
    #[wasm_bindgen(js_name = readingTimeMinutes)]
    pub fn reading_time_minutes(text: &str) -> f64 {
        let word_count = Self::word_count(text) as f64;
        (word_count / 200.0).ceil()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use wasm_bindgen_test::*;
    
    wasm_bindgen_test_configure!(run_in_browser);
    
    #[wasm_bindgen_test]
    fn test_text_config() {
        let config = TextConfig::new();
        assert_eq!(config.min_token_length(), 2);
        assert_eq!(config.max_token_length(), 50);
        assert!(config.lowercase());
    }
    
    #[wasm_bindgen_test]
    fn test_text_utils() {
        assert_eq!(TextUtils::word_count("hello world test"), 3);
        assert_eq!(TextUtils::char_count("hello"), 5);
        assert_eq!(TextUtils::alphanumeric_count("hello!"), 5);
        assert!(TextUtils::contains_html("<p>hello</p>"));
        assert_eq!(TextUtils::strip_html("<p>hello</p>"), "hello");
        assert_eq!(TextUtils::truncate("hello world", 8), "hello...");
    }
    
    #[wasm_bindgen_test]
    fn test_normalize_text() {
        let config = TextConfig {
            min_token_length: 2,
            max_token_length: 50,
            lowercase: true,
            remove_punctuation: true,
            stem: false,
            language: "en".to_string(),
        };
        
        let result = normalize_text("Hello, World!", &config);
        assert_eq!(result, "hello world");
    }
}