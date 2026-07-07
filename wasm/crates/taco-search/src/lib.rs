//! TACo Search - Full-text search engine for WASM
//!
//! This crate provides an in-memory full-text search index
//! optimized for WASM environments with support for:
//! - Boolean queries (AND, OR, NOT)
//! - Phrase queries
//! - Prefix matching
//! - Fuzzy matching
//! - Relevance scoring

use wasm_bindgen::prelude::*;
use serde::{Serialize, Deserialize};
use taco_core::{TacoError, TacoResult};
use std::collections::{HashMap, HashSet, BTreeMap};
use std::cmp::Ordering;

/// Initialize the search module
#[wasm_bindgen(start)]
pub fn start() {
    console_error_panic_hook::set_once();
}

/// A document in the search index
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchDocument {
    pub id: String,
    pub title: String,
    pub content: String,
    pub fields: HashMap<String, String>,
}

/// Search result with relevance score
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchResult {
    pub document_id: String,
    pub score: f64,
    pub highlights: Vec<String>,
}

impl PartialEq for SearchResult {
    fn eq(&self, other: &Self) -> bool {
        self.document_id == other.document_id
    }
}

impl Eq for SearchResult {}

impl PartialOrd for SearchResult {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

impl Ord for SearchResult {
    fn cmp(&self, other: &Self) -> Ordering {
        // Compare by score descending
        other.score.partial_cmp(&self.score)
            .unwrap_or(Ordering::Equal)
            .then_with(|| self.document_id.cmp(&other.document_id))
    }
}

/// Inverted index entry
#[derive(Debug, Clone, Default)]
struct Posting {
    document_frequency: u32,
    positions: Vec<u32>,
}

/// Query type for search
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type")]
pub enum Query {
    Term { term: String, field: Option<String> },
    Phrase { terms: Vec<String>, field: Option<String> },
    Prefix { prefix: String, field: Option<String> },
    And { queries: Vec<Query> },
    Or { queries: Vec<Query> },
    Not { query: Box<Query> },
    Fuzzy { term: String, distance: u32, field: Option<String> },
}

/// Search index
#[wasm_bindgen]
pub struct SearchIndex {
    documents: HashMap<String, SearchDocument>,
    index: HashMap<String, BTreeMap<String, Posting>>, // term -> document -> posting
    document_count: u32,
}

#[wasm_bindgen]
impl SearchIndex {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            documents: HashMap::new(),
            index: HashMap::new(),
            document_count: 0,
        }
    }
    
    /// Add a document to the index
    #[wasm_bindgen(js_name = addDocument)]
    pub fn add_document_js(&mut self, id: &str, title: &str, content: &str) -> Result<(), JsValue> {
        let doc = SearchDocument {
            id: id.to_string(),
            title: title.to_string(),
            content: content.to_string(),
            fields: HashMap::new(),
        };
        
        self.add_document(doc);
        Ok(())
    }
    
    /// Add a document with custom fields
    #[wasm_bindgen(js_name = addDocumentWithFields)]
    pub fn add_document_with_fields(
        &mut self,
        id: &str,
        title: &str,
        content: &str,
        fields: &JsValue,
    ) -> Result<(), JsValue> {
        let fields: HashMap<String, String> = serde_wasm_bindgen::from_value(fields.clone())
            .map_err(|e| JsValue::from_str(&format!("Invalid fields: {}", e)))?;
        
        let doc = SearchDocument {
            id: id.to_string(),
            title: title.to_string(),
            content: content.to_string(),
            fields,
        };
        
        self.add_document(doc);
        Ok(())
    }
    
    /// Remove a document from the index
    #[wasm_bindgen(js_name = removeDocument)]
    pub fn remove_document(&mut self, id: &str) {
        self.documents.remove(id);
        
        // Remove from index
        for postings in self.index.values_mut() {
            postings.remove(id);
        }
    }
    
    /// Search the index
    #[wasm_bindgen(js_name = search)]
    pub fn search_js(&self, query: &str, limit: usize) -> Result<JsValue, JsValue> {
        let results = self.search_simple(query, limit);
        
        serde_wasm_bindgen::to_value(&results)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Search with structured query
    #[wasm_bindgen(js_name = searchQuery)]
    pub fn search_query_js(&self, query: &JsValue, limit: usize) -> Result<JsValue, JsValue> {
        let query: Query = serde_wasm_bindgen::from_value(query.clone())
            .map_err(|e| JsValue::from_str(&format!("Invalid query: {}", e)))?;
        
        let results = self.search_structured(&query, limit);
        
        serde_wasm_bindgen::to_value(&results)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Get document count
    #[wasm_bindgen(getter)]
    pub fn document_count(&self) -> u32 {
        self.document_count
    }
    
    /// Get all document IDs
    #[wasm_bindgen(js_name = getDocumentIds)]
    pub fn get_document_ids(&self) -> Vec<String> {
        self.documents.keys().cloned().collect()
    }
    
    /// Get a document by ID
    #[wasm_bindgen(js_name = getDocument)]
    pub fn get_document(&self, id: &str) -> Result<JsValue, JsValue> {
        if let Some(doc) = self.documents.get(id) {
            serde_wasm_bindgen::to_value(doc)
                .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
        } else {
            Err(JsValue::from_str("Document not found"))
        }
    }
    
    /// Clear all documents
    #[wasm_bindgen(js_name = clear)]
    pub fn clear(&mut self) {
        self.documents.clear();
        self.index.clear();
        self.document_count = 0;
    }
}

impl SearchIndex {
    fn add_document(&mut self, document: SearchDocument) {
        let id = document.id.clone();
        
        // Index title
        self.index_text(&id, &document.title, "title");
        
        // Index content
        self.index_text(&id, &document.content, "content");
        
        // Index fields
        for (field_name, field_value) in &document.fields {
            self.index_text(&id, field_value, field_name);
        }
        
        self.documents.insert(id, document);
        self.document_count += 1;
    }
    
    fn index_text(&mut self, doc_id: &str, text: &str, field: &str) {
        let tokens = tokenize(text);
        let mut position = 0u32;
        
        for token in tokens {
            let term = format!("{}:{}", field, token);
            
            let postings = self.index.entry(term).or_default();
            let posting = postings.entry(doc_id.to_string()).or_default();
            posting.document_frequency += 1;
            posting.positions.push(position);
            
            position += 1;
        }
    }
    
    fn search_simple(&self, query: &str, limit: usize) -> Vec<SearchResult> {
        let tokens = tokenize(query);
        let mut scores: HashMap<String, f64> = HashMap::new();
        
        for token in tokens {
            let term = format!("content:{}", token);
            if let Some(postings) = self.index.get(&term) {
                for (doc_id, posting) in postings {
                    // TF-IDF scoring
                    let tf = 1.0 + (posting.document_frequency as f64).ln();
                    let idf = ((self.document_count as f64) / (postings.len() as f64)).ln();
                    let score = tf * idf;
                    
                    *scores.entry(doc_id.clone()).or_insert(0.0) += score;
                }
            }
        }
        
        // Convert to results
        let mut results: Vec<SearchResult> = scores
            .into_iter()
            .map(|(doc_id, score)| {
                let highlights = self.extract_highlights(&doc_id, &tokens);
                SearchResult {
                    document_id: doc_id,
                    score,
                    highlights,
                }
            })
            .collect();
        
        // Sort by score descending
        results.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap());
        results.truncate(limit);
        
        results
    }
    
    fn search_structured(&self, query: &Query, limit: usize) -> Vec<SearchResult> {
        let mut results = self.execute_query(query);
        
        // Sort and limit
        results.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap());
        results.truncate(limit);
        
        results
    }
    
    fn execute_query(&self, query: &Query) -> Vec<SearchResult> {
        match query {
            Query::Term { term, field } => self.search_term(term, field.as_deref()),
            Query::Phrase { terms, field } => self.search_phrase(terms, field.as_deref()),
            Query::Prefix { prefix, field } => self.search_prefix(prefix, field.as_deref()),
            Query::And { queries } => self.search_and(queries),
            Query::Or { queries } => self.search_or(queries),
            Query::Not { query } => self.search_not(query),
            Query::Fuzzy { term, distance, field } => {
                self.search_fuzzy(term, *distance, field.as_deref())
            }
        }
    }
    
    fn search_term(&self, term: &str, field: Option<&str>) -> Vec<SearchResult> {
        let field = field.unwrap_or("content");
        let full_term = format!("{}:{}", field, term.to_lowercase());
        
        let mut results = Vec::new();
        
        if let Some(postings) = self.index.get(&full_term) {
            for (doc_id, posting) in postings {
                let tf = 1.0 + (posting.document_frequency as f64).ln();
                let idf = ((self.document_count as f64) / (postings.len() as f64)).ln();
                let score = tf * idf;
                
                let highlights = vec![term.to_string()];
                
                results.push(SearchResult {
                    document_id: doc_id.clone(),
                    score,
                    highlights,
                });
            }
        }
        
        results
    }
    
    fn search_phrase(&self, terms: &[String], field: Option<&str>) -> Vec<SearchResult> {
        if terms.is_empty() {
            return Vec::new();
        }
        
        let field = field.unwrap_or("content");
        let mut candidate_docs: Option<HashSet<String>> = None;
        
        // Find documents that contain all terms
        for term in terms {
            let full_term = format!("{}:{}", field, term.to_lowercase());
            
            if let Some(postings) = self.index.get(&full_term) {
                let docs: HashSet<_> = postings.keys().cloned().collect();
                
                candidate_docs = match candidate_docs {
                    Some(existing) => Some(&existing & &docs),
                    None => Some(docs),
                };
            } else {
                // Term not found, no matches
                return Vec::new();
            }
        }
        
        let candidates = match candidate_docs {
            Some(c) => c,
            None => return Vec::new(),
        };
        
        // Check phrase proximity
        let mut results = Vec::new();
        
        for doc_id in candidates {
            let positions: Vec<Vec<u32>> = terms
                .iter()
                .map(|term| {
                    let full_term = format!("{}:{}", field, term.to_lowercase());
                    self.index
                        .get(&full_term)
                        .and_then(|p| p.get(&doc_id))
                        .map(|posting| posting.positions.clone())
                        .unwrap_or_default()
                })
                .collect();
            
            // Check if terms appear in sequence
            if self.check_phrase_proximity(&positions) {
                results.push(SearchResult {
                    document_id: doc_id.clone(),
                    score: 2.0, // Boost phrase matches
                    highlights: terms.to_vec(),
                });
            }
        }
        
        results
    }
    
    fn check_phrase_proximity(&self, positions: &[Vec<u32>]) -> bool {
        if positions.len() < 2 {
            return !positions.is_empty() && !positions[0].is_empty();
        }
        
        let first_positions = &positions[0];
        
        for &start_pos in first_positions {
            let mut matched = true;
            let mut current_pos = start_pos;
            
            for term_positions in &positions[1..] {
                current_pos += 1;
                if !term_positions.contains(&current_pos) {
                    matched = false;
                    break;
                }
            }
            
            if matched {
                return true;
            }
        }
        
        false
    }
    
    fn search_prefix(&self, prefix: &str, field: Option<&str>) -> Vec<SearchResult> {
        let field = field.unwrap_or("content");
        let prefix_lower = prefix.to_lowercase();
        
        let mut results: HashMap<String, SearchResult> = HashMap::new();
        
        // Find all terms with this prefix
        for (term, postings) in &self.index {
            let expected_prefix = format!("{}:{}", field, prefix_lower);
            
            if term.starts_with(&expected_prefix) {
                for (doc_id, posting) in postings {
                    let tf = 1.0 + (posting.document_frequency as f64).ln();
                    let idf = ((self.document_count as f64) / (postings.len() as f64)).ln();
                    let score = tf * idf;
                    
                    let entry = results.entry(doc_id.clone()).or_insert(SearchResult {
                        document_id: doc_id.clone(),
                        score: 0.0,
                        highlights: Vec::new(),
                    });
                    
                    entry.score += score;
                    
                    // Extract the actual term
                    let actual_term = term.split(':').nth(1).unwrap_or(prefix);
                    if !entry.highlights.contains(&actual_term.to_string()) {
                        entry.highlights.push(actual_term.to_string());
                    }
                }
            }
        }
        
        results.into_values().collect()
    }
    
    fn search_and(&self, queries: &[Query]) -> Vec<SearchResult> {
        if queries.is_empty() {
            return Vec::new();
        }
        
        let mut all_results: Vec<Vec<SearchResult>> = queries
            .iter()
            .map(|q| self.execute_query(q))
            .collect();
        
        // Find intersection
        let first = all_results.remove(0);
        let first_ids: HashSet<_> = first.iter().map(|r| &r.document_id).collect();
        
        let mut result = first;
        
        for other in all_results {
            let other_ids: HashSet<_> = other.iter().map(|r| &r.document_id).collect();
            let common_ids: HashSet<_> = first_ids.intersection(&other_ids).cloned().collect();
            
            result.retain(|r| common_ids.contains(&r.document_id));
        }
        
        result
    }
    
    fn search_or(&self, queries: &[Query]) -> Vec<SearchResult> {
        let mut all_results: Vec<SearchResult> = queries
            .iter()
            .flat_map(|q| self.execute_query(q))
            .collect();
        
        // Remove duplicates, keeping highest score
        let mut by_id: HashMap<String, SearchResult> = HashMap::new();
        
        for result in all_results {
            let entry = by_id.entry(result.document_id.clone()).or_insert(result.clone());
            if result.score > entry.score {
                entry.score = result.score;
            }
        }
        
        by_id.into_values().collect()
    }
    
    fn search_not(&self, query: &Query) -> Vec<SearchResult> {
        // Get all documents
        let all_ids: HashSet<_> = self.documents.keys().cloned().collect();
        
        // Get documents that match the query
        let matching = self.execute_query(query);
        let matching_ids: HashSet<_> = matching.iter().map(|r| r.document_id.clone()).collect();
        
        // Return documents that don't match
        let not_matching: Vec<_> = all_ids.difference(&matching_ids).cloned().collect();
        
        not_matching
            .into_iter()
            .map(|id| SearchResult {
                document_id: id,
                score: 1.0,
                highlights: Vec::new(),
            })
            .collect()
    }
    
    fn search_fuzzy(&self, term: &str, max_distance: u32, field: Option<&str>) -> Vec<SearchResult> {
        let field = field.unwrap_or("content");
        let term_lower = term.to_lowercase();
        
        let mut results: HashMap<String, SearchResult> = HashMap::new();
        
        // Find similar terms
        for (indexed_term, postings) in &self.index {
            let parts: Vec<_> = indexed_term.split(':').collect();
            if parts.len() < 2 || parts[0] != field {
                continue;
            }
            
            let actual_term = parts[1];
            let distance = levenshtein_distance(&term_lower, actual_term);
            
            if distance <= max_distance {
                let score = 1.0 / (distance as f64 + 1.0);
                
                for (doc_id, posting) in postings {
                    let tf = 1.0 + (posting.document_frequency as f64).ln();
                    let idf = ((self.document_count as f64) / (postings.len() as f64)).ln();
                    let total_score = tf * idf * score;
                    
                    let entry = results.entry(doc_id.clone()).or_insert(SearchResult {
                        document_id: doc_id.clone(),
                        score: 0.0,
                        highlights: Vec::new(),
                    });
                    
                    entry.score += total_score;
                    
                    if !entry.highlights.contains(&actual_term.to_string()) {
                        entry.highlights.push(actual_term.to_string());
                    }
                }
            }
        }
        
        results.into_values().collect()
    }
    
    fn extract_highlights(&self, doc_id: &str, tokens: &[String]) -> Vec<String> {
        tokens.iter().cloned().collect()
    }
}

/// Tokenize text into search terms
fn tokenize(text: &str) -> Vec<String> {
    text.to_lowercase()
        .split(|c: char| !c.is_alphanumeric())
        .filter(|s| s.len() >= 2)
        .map(|s| s.to_string())
        .collect()
}

/// Calculate Levenshtein distance between two strings
fn levenshtein_distance(a: &str, b: &str) -> u32 {
    let a_chars: Vec<char> = a.chars().collect();
    let b_chars: Vec<char> = b.chars().collect();
    
    let a_len = a_chars.len();
    let b_len = b_chars.len();
    
    if a_len == 0 {
        return b_len as u32;
    }
    if b_len == 0 {
        return a_len as u32;
    }
    
    let mut matrix = vec![vec![0; b_len + 1]; a_len + 1];
    
    for i in 0..=a_len {
        matrix[i][0] = i as u32;
    }
    for j in 0..=b_len {
        matrix[0][j] = j as u32;
    }
    
    for i in 1..=a_len {
        for j in 1..=b_len {
            let cost = if a_chars[i - 1] == b_chars[j - 1] { 0 } else { 1 };
            matrix[i][j] = (matrix[i - 1][j] + 1)
                .min(matrix[i][j - 1] + 1)
                .min(matrix[i - 1][j - 1] + cost);
        }
    }
    
    matrix[a_len][b_len]
}

/// Search query builder
#[wasm_bindgen]
pub struct QueryBuilder;

#[wasm_bindgen]
impl QueryBuilder {
    /// Create a term query
    #[wasm_bindgen(js_name = term)]
    pub fn term_js(term: &str, field: Option<String>) -> Result<JsValue, JsValue> {
        let query = Query::Term {
            term: term.to_string(),
            field,
        };
        
        serde_wasm_bindgen::to_value(&query)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Create a phrase query
    #[wasm_bindgen(js_name = phrase)]
    pub fn phrase_js(phrase: &str, field: Option<String>) -> Result<JsValue, JsValue> {
        let terms = tokenize(phrase);
        
        let query = Query::Phrase { terms, field };
        
        serde_wasm_bindgen::to_value(&query)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Create a prefix query
    #[wasm_bindgen(js_name = prefix)]
    pub fn prefix_js(prefix: &str, field: Option<String>) -> Result<JsValue, JsValue> {
        let query = Query::Prefix {
            prefix: prefix.to_string(),
            field,
        };
        
        serde_wasm_bindgen::to_value(&query)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Create an AND query
    #[wasm_bindgen(js_name = and)]
    pub fn and_js(queries: Vec<JsValue>) -> Result<JsValue, JsValue> {
        let queries: Vec<Query> = queries
            .into_iter()
            .map(|q| serde_wasm_bindgen::from_value(q))
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| JsValue::from_str(&format!("Invalid query: {}", e)))?;
        
        let query = Query::And { queries };
        
        serde_wasm_bindgen::to_value(&query)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Create an OR query
    #[wasm_bindgen(js_name = or)]
    pub fn or_js(queries: Vec<JsValue>) -> Result<JsValue, JsValue> {
        let queries: Vec<Query> = queries
            .into_iter()
            .map(|q| serde_wasm_bindgen::from_value(q))
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| JsValue::from_str(&format!("Invalid query: {}", e)))?;
        
        let query = Query::Or { queries };
        
        serde_wasm_bindgen::to_value(&query)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Create a NOT query
    #[wasm_bindgen(js_name = not)]
    pub fn not_js(query: &JsValue) -> Result<JsValue, JsValue> {
        let inner: Query = serde_wasm_bindgen::from_value(query.clone())
            .map_err(|e| JsValue::from_str(&format!("Invalid query: {}", e)))?;
        
        let query = Query::Not { query: Box::new(inner) };
        
        serde_wasm_bindgen::to_value(&query)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
    
    /// Create a fuzzy query
    #[wasm_bindgen(js_name = fuzzy)]
    pub fn fuzzy_js(term: &str, distance: u32, field: Option<String>) -> Result<JsValue, JsValue> {
        let query = Query::Fuzzy {
            term: term.to_string(),
            distance,
            field,
        };
        
        serde_wasm_bindgen::to_value(&query)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_tokenize() {
        let tokens = tokenize("Hello, World! Test");
        assert_eq!(tokens, vec!["hello", "world", "test"]);
    }
    
    #[test]
    fn test_levenshtein() {
        assert_eq!(levenshtein_distance("kitten", "sitting"), 3);
        assert_eq!(levenshtein_distance("hello", "hello"), 0);
        assert_eq!(levenshtein_distance("a", "b"), 1);
    }
    
    #[test]
    fn test_search_index() {
        let mut index = SearchIndex::new();
        
        index.add_document(SearchDocument {
            id: "1".to_string(),
            title: "Hello World".to_string(),
            content: "This is a test document".to_string(),
            fields: HashMap::new(),
        });
        
        index.add_document(SearchDocument {
            id: "2".to_string(),
            title: "Another Doc".to_string(),
            content: "Another test document".to_string(),
            fields: HashMap::new(),
        });
        
        let results = index.search_simple("test", 10);
        assert_eq!(results.len(), 2);
    }
    
    #[test]
    fn test_and_query() {
        let mut index = SearchIndex::new();
        
        index.add_document(SearchDocument {
            id: "1".to_string(),
            title: "Hello World".to_string(),
            content: "This is a test document".to_string(),
            fields: HashMap::new(),
        });
        
        index.add_document(SearchDocument {
            id: "2".to_string(),
            title: "Another Doc".to_string(),
            content: "Another document".to_string(),
            fields: HashMap::new(),
        });
        
        let query = Query::And {
            queries: vec![
                Query::Term { term: "test".to_string(), field: None },
                Query::Term { term: "document".to_string(), field: None },
            ],
        };
        
        let results = index.search_structured(&query, 10);
        assert_eq!(results.len(), 1);
        assert_eq!(results[0].document_id, "1");
    }
}