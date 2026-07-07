//! Similarity metrics for text comparison
//!
//! This module implements TF-IDF, Jaccard similarity, and Cosine similarity
//! for comparing documents and finding similar content.

use serde::{Serialize, Deserialize};
use std::collections::{HashMap, HashSet};

/// TF-IDF vectorizer for document analysis
#[derive(Debug, Clone)]
pub struct TfidfVectorizer {
    documents: HashMap<String, DocumentVector>,
    document_frequency: HashMap<String, u32>,
    total_documents: u32,
}

/// A document vector with TF-IDF weights
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DocumentVector {
    pub id: String,
    pub terms: HashMap<String, f64>,
    pub norm: f64,
}

/// Similarity result for document comparison
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SimilarityResult {
    pub document_id: String,
    pub score: f64,
    pub method: String,
}

/// TF-IDF score entry
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TfIdfScore {
    pub term: String,
    pub tf: f64,
    pub idf: f64,
    pub tf_idf: f64,
}

/// Corpus statistics
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CorpusStats {
    pub total_documents: u32,
    pub unique_terms: usize,
    pub avg_terms_per_doc: f64,
}

impl TfidfVectorizer {
    pub fn new() -> Self {
        Self {
            documents: HashMap::new(),
            document_frequency: HashMap::new(),
            total_documents: 0,
        }
    }
    
    /// Add a document to the corpus
    pub fn add_document(&mut self, id: &str, tokens: &[super::keywords::Token]) {
        // Calculate term frequencies for this document
        let mut term_freq: HashMap<String, u32> = HashMap::new();
        for token in tokens {
            let term = token.text.to_lowercase();
            *term_freq.entry(term).or_insert(0) += 1;
        }
        
        // Update document frequencies
        for term in term_freq.keys() {
            *self.document_frequency.entry(term.clone()).or_insert(0) += 1;
        }
        
        // Calculate TF (normalized)
        let total_terms = tokens.len() as f64;
        let mut terms: HashMap<String, f64> = HashMap::new();
        for (term, freq) in term_freq {
            terms.insert(term, freq as f64 / total_terms);
        }
        
        // Calculate norm (for cosine similarity)
        let norm = terms.values().map(|v| v * v).sum::<f64>().sqrt();
        
        self.documents.insert(
            id.to_string(),
            DocumentVector {
                id: id.to_string(),
                terms,
                norm,
            },
        );
        
        self.total_documents += 1;
    }
    
    /// Calculate TF-IDF scores for a set of tokens
    pub fn calculate_scores(&self, tokens: &[super::keywords::Token]) -> Vec<TfIdfScore> {
        let mut term_freq: HashMap<String, u32> = HashMap::new();
        for token in tokens {
            let term = token.text.to_lowercase();
            *term_freq.entry(term).or_insert(0) += 1;
        }
        
        let total_terms = tokens.len() as f64;
        let n_docs = self.total_documents.max(1) as f64;
        
        let mut scores: Vec<TfIdfScore> = Vec::new();
        
        for (term, freq) in term_freq {
            let tf = freq as f64 / total_terms;
            let doc_freq = *self.document_frequency.get(&term).unwrap_or(&1) as f64;
            let idf = (n_docs / doc_freq).ln();
            let tf_idf = tf * idf;
            
            scores.push(TfIdfScore {
                term,
                tf,
                idf,
                tf_idf,
            });
        }
        
        // Sort by TF-IDF score descending
        scores.sort_by(|a, b| b.tf_idf.partial_cmp(&a.tf_idf).unwrap());
        scores
    }
    
    /// Find similar documents using cosine similarity
    pub fn find_similar(
        &self,
        tokens: &[super::keywords::Token],
        top_k: usize,
    ) -> Vec<SimilarityResult> {
        // Create query vector
        let mut query_terms: HashMap<String, f64> = HashMap::new();
        let mut query_freq: HashMap<String, u32> = HashMap::new();
        
        for token in tokens {
            let term = token.text.to_lowercase();
            *query_freq.entry(term).or_insert(0) += 1;
        }
        
        let total_terms = tokens.len() as f64;
        let n_docs = self.total_documents.max(1) as f64;
        
        for (term, freq) in query_freq {
            let tf = freq as f64 / total_terms;
            let doc_freq = *self.document_frequency.get(&term).unwrap_or(&1) as f64;
            let idf = (n_docs / doc_freq).ln();
            query_terms.insert(term, tf * idf);
        }
        
        let query_norm = query_terms.values().map(|v| v * v).sum::<f64>().sqrt();
        
        // Calculate cosine similarity with all documents
        let mut similarities: Vec<SimilarityResult> = Vec::new();
        
        for (doc_id, doc_vector) in &self.documents {
            let mut dot_product = 0.0;
            
            for (term, query_weight) in &query_terms {
                if let Some(doc_weight) = doc_vector.terms.get(term) {
                    dot_product += query_weight * doc_weight;
                }
            }
            
            let denominator = query_norm * doc_vector.norm;
            let similarity = if denominator > 0.0 {
                dot_product / denominator
            } else {
                0.0
            };
            
            similarities.push(SimilarityResult {
                document_id: doc_id.clone(),
                score: similarity,
                method: "cosine".to_string(),
            });
        }
        
        // Sort by similarity descending
        similarities.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap());
        similarities.truncate(top_k);
        
        similarities
    }
    
    /// Clear all documents from the corpus
    pub fn clear(&mut self) {
        self.documents.clear();
        self.document_frequency.clear();
        self.total_documents = 0;
    }
    
    /// Get corpus statistics
    pub fn stats(&self) -> CorpusStats {
        let total_terms: usize = self.documents.values().map(|d| d.terms.len()).sum();
        let avg_terms = if self.total_documents > 0 {
            total_terms as f64 / self.total_documents as f64
        } else {
            0.0
        };
        
        CorpusStats {
            total_documents: self.total_documents,
            unique_terms: self.document_frequency.len(),
            avg_terms_per_doc: avg_terms,
        }
    }
}

impl Default for TfidfVectorizer {
    fn default() -> Self {
        Self::new()
    }
}

/// Similarity metrics for comparing texts
pub struct SimilarityMetrics;

impl SimilarityMetrics {
    /// Calculate Jaccard similarity between two sets of tokens
    /// J(A, B) = |A ∩ B| / |A ∪ B|
    pub fn jaccard(a_tokens: &[String], b_tokens: &[String]) -> f64 {
        let set_a: HashSet<&str> = a_tokens.iter().map(|s| s.as_str()).collect();
        let set_b: HashSet<&str> = b_tokens.iter().map(|s| s.as_str()).collect();
        
        let intersection: HashSet<_> = set_a.intersection(&set_b).collect();
        let union: HashSet<_> = set_a.union(&set_b).collect();
        
        if union.is_empty() {
            0.0
        } else {
            intersection.len() as f64 / union.len() as f64
        }
    }
    
    /// Calculate Cosine similarity between two frequency vectors
    /// Cos(A, B) = (A · B) / (||A|| * ||B||)
    pub fn cosine(a_freq: &HashMap<String, u32>, b_freq: &HashMap<String, u32>) -> f64 {
        // Calculate dot product
        let mut dot_product = 0.0;
        for (term, a_count) in a_freq {
            if let Some(b_count) = b_freq.get(term) {
                dot_product += (*a_count as f64) * (*b_count as f64);
            }
        }
        
        // Calculate magnitudes
        let a_magnitude: f64 = a_freq.values().map(|v| (*v as f64).powi(2)).sum::<f64>().sqrt();
        let b_magnitude: f64 = b_freq.values().map(|v| (*v as f64).powi(2)).sum::<f64>().sqrt();
        
        let denominator = a_magnitude * b_magnitude;
        
        if denominator == 0.0 {
            0.0
        } else {
            (dot_product / denominator).clamp(0.0, 1.0)
        }
    }
    
    /// Calculate Dice coefficient
    /// Dice(A, B) = 2|A ∩ B| / (|A| + |B|)
    pub fn dice(a_tokens: &[String], b_tokens: &[String]) -> f64 {
        let set_a: HashSet<&str> = a_tokens.iter().map(|s| s.as_str()).collect();
        let set_b: HashSet<&str> = b_tokens.iter().map(|s| s.as_str()).collect();
        
        let intersection = set_a.intersection(&set_b).count();
        let total = set_a.len() + set_b.len();
        
        if total == 0 {
            0.0
        } else {
            (2.0 * intersection as f64) / total as f64
        }
    }
    
    /// Calculate Overlap coefficient
    /// Overlap(A, B) = |A ∩ B| / min(|A|, |B|)
    pub fn overlap(a_tokens: &[String], b_tokens: &[String]) -> f64 {
        let set_a: HashSet<&str> = a_tokens.iter().map(|s| s.as_str()).collect();
        let set_b: HashSet<&str> = b_tokens.iter().map(|s| s.as_str()).collect();
        
        let intersection = set_a.intersection(&set_b).count();
        let min_size = set_a.len().min(set_b.len());
        
        if min_size == 0 {
            0.0
        } else {
            intersection as f64 / min_size as f64
        }
    }
    
    /// Calculate Levenshtein distance (edit distance) between two strings
    pub fn levenshtein(a: &str, b: &str) -> usize {
        let a_chars: Vec<char> = a.chars().collect();
        let b_chars: Vec<char> = b.chars().collect();
        
        let a_len = a_chars.len();
        let b_len = b_chars.len();
        
        if a_len == 0 {
            return b_len;
        }
        if b_len == 0 {
            return a_len;
        }
        
        let mut matrix = vec![vec![0; b_len + 1]; a_len + 1];
        
        // Initialize first column and row
        for i in 0..=a_len {
            matrix[i][0] = i;
        }
        for j in 0..=b_len {
            matrix[0][j] = j;
        }
        
        // Fill the matrix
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
    
    /// Normalize Levenshtein distance to a similarity score (0-1)
    pub fn levenshtein_similarity(a: &str, b: &str) -> f64 {
        let distance = Self::levenshtein(a, b);
        let max_len = a.len().max(b.len());
        
        if max_len == 0 {
            1.0
        } else {
            1.0 - (distance as f64 / max_len as f64)
        }
    }
}

/// Wasm-bindgen friendly similarity interface
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct SimilarityCalculator;

#[wasm_bindgen]
impl SimilarityCalculator {
    /// Calculate Jaccard similarity between two texts
    /// Returns a value between 0.0 and 1.0
    #[wasm_bindgen(js_name = jaccard)]
    pub fn jaccard_js(text_a: &str, text_b: &str) -> f64 {
        let tokens_a: Vec<String> = text_a
            .split_whitespace()
            .map(|s| s.to_lowercase())
            .collect();
        let tokens_b: Vec<String> = text_b
            .split_whitespace()
            .map(|s| s.to_lowercase())
            .collect();
        
        SimilarityMetrics::jaccard(&tokens_a, &tokens_b)
    }
    
    /// Calculate Dice coefficient between two texts
    #[wasm_bindgen(js_name = dice)]
    pub fn dice_js(text_a: &str, text_b: &str) -> f64 {
        let tokens_a: Vec<String> = text_a
            .split_whitespace()
            .map(|s| s.to_lowercase())
            .collect();
        let tokens_b: Vec<String> = text_b
            .split_whitespace()
            .map(|s| s.to_lowercase())
            .collect();
        
        SimilarityMetrics::dice(&tokens_a, &tokens_b)
    }
    
    /// Calculate Overlap coefficient between two texts
    #[wasm_bindgen(js_name = overlap)]
    pub fn overlap_js(text_a: &str, text_b: &str) -> f64 {
        let tokens_a: Vec<String> = text_a
            .split_whitespace()
            .map(|s| s.to_lowercase())
            .collect();
        let tokens_b: Vec<String> = text_b
            .split_whitespace()
            .map(|s| s.to_lowercase())
            .collect();
        
        SimilarityMetrics::overlap(&tokens_a, &tokens_b)
    }
    
    /// Calculate Levenshtein distance between two strings
    #[wasm_bindgen(js_name = levenshteinDistance)]
    pub fn levenshtein_distance_js(a: &str, b: &str) -> usize {
        SimilarityMetrics::levenshtein(a, b)
    }
    
    /// Calculate normalized Levenshtein similarity (0.0 to 1.0)
    #[wasm_bindgen(js_name = levenshteinSimilarity)]
    pub fn levenshtein_similarity_js(a: &str, b: &str) -> f64 {
        SimilarityMetrics::levenshtein_similarity(a, b)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_jaccard_similarity() {
        let a = vec!["hello".to_string(), "world".to_string()];
        let b = vec!["hello".to_string(), "rust".to_string()];
        
        let similarity = SimilarityMetrics::jaccard(&a, &b);
        assert!((similarity - 0.3333).abs() < 0.01);
    }
    
    #[test]
    fn test_cosine_similarity() {
        let mut a = HashMap::new();
        a.insert("hello".to_string(), 2);
        a.insert("world".to_string(), 1);
        
        let mut b = HashMap::new();
        b.insert("hello".to_string(), 1);
        b.insert("rust".to_string(), 2);
        
        let similarity = SimilarityMetrics::cosine(&a, &b);
        assert!(similarity >= 0.0 && similarity <= 1.0);
    }
    
    #[test]
    fn test_levenshtein_distance() {
        let distance = SimilarityMetrics::levenshtein("kitten", "sitting");
        assert_eq!(distance, 3);
        
        let distance = SimilarityMetrics::levenshtein("hello", "hello");
        assert_eq!(distance, 0);
    }
    
    #[test]
    fn test_tfidf_vectorizer() {
        let mut vectorizer = TfidfVectorizer::new();
        
        // Create mock tokens
        let tokens = vec![
            super::super::keywords::Token { text: "hello".to_string(), start: 0, end: 5, position: 0 },
            super::super::keywords::Token { text: "world".to_string(), start: 6, end: 11, position: 1 },
            super::super::keywords::Token { text: "hello".to_string(), start: 12, end: 17, position: 2 },
        ];
        
        vectorizer.add_document("doc1", &tokens);
        
        let stats = vectorizer.stats();
        assert_eq!(stats.total_documents, 1);
        assert_eq!(stats.unique_terms, 2);
        
        let scores = vectorizer.calculate_scores(&tokens);
        assert!(!scores.is_empty());
    }
}