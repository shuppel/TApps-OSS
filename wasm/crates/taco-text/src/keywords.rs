//! Keyword extraction and stopword filtering
//!
//! This module provides keyword extraction algorithms and comprehensive
//! stopword lists for multiple languages.

use serde::{Serialize, Deserialize};
use unicode_segmentation::UnicodeSegmentation;

/// A token extracted from text
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Token {
    pub text: String,
    pub start: usize,
    pub end: usize,
    pub position: usize,
}

/// Tokenizer for breaking text into tokens
#[derive(Debug, Clone)]
pub struct Tokenizer {
    min_length: usize,
    max_length: usize,
    lowercase: bool,
}

impl Tokenizer {
    pub fn new(config: super::TextConfig) -> Self {
        Self {
            min_length: config.min_token_length,
            max_length: config.max_token_length,
            lowercase: config.lowercase,
        }
    }
    
    /// Tokenize text into individual tokens
    pub fn tokenize(&self, text: &str) -> Vec<Token> {
        let mut tokens = Vec::new();
        let mut position = 0;
        
        // Use word boundaries for tokenization
        for (idx, word) in text.unicode_word_indices() {
            let word_text = if self.lowercase {
                word.to_lowercase()
            } else {
                word.to_string()
            };
            
            // Filter by length
            if word_text.len() >= self.min_length && word_text.len() <= self.max_length {
                tokens.push(Token {
                    text: word_text,
                    start: idx,
                    end: idx + word.len(),
                    position,
                });
                position += 1;
            }
        }
        
        tokens
    }
    
    /// Tokenize into sentences
    pub fn tokenize_sentences(&self, text: &str) -> Vec<String> {
        let sentence_enders = ['.', '!', '?', '。', '！', '？'];
        let mut sentences = Vec::new();
        let mut current = String::new();
        
        for ch in text.chars() {
            current.push(ch);
            if sentence_enders.contains(&ch) {
                let trimmed = current.trim();
                if !trimmed.is_empty() {
                    sentences.push(trimmed.to_string());
                }
                current.clear();
            }
        }
        
        // Add remaining text if not empty
        let trimmed = current.trim();
        if !trimmed.is_empty() {
            sentences.push(trimmed.to_string());
        }
        
        sentences
    }
}

/// Stopword filter for multiple languages
#[derive(Debug, Clone)]
pub struct StopwordFilter {
    stopwords: std::collections::HashSet<String>,
    language: String,
}

impl StopwordFilter {
    pub fn new(language: &str) -> Self {
        let stopwords = load_stopwords(language);
        Self {
            stopwords,
            language: language.to_string(),
        }
    }
    
    /// Check if a word is a stopword
    pub fn is_stopword(&self, word: &str) -> bool {
        self.stopwords.contains(&word.to_lowercase())
    }
    
    /// Add custom stopwords
    pub fn add_stopwords(&mut self, words: &[String]) {
        for word in words {
            self.stopwords.insert(word.to_lowercase());
        }
    }
    
    /// Remove stopwords from a list
    pub fn filter(&self, words: &[String]) -> Vec<String> {
        words
            .iter()
            .filter(|w| !self.is_stopword(w))
            .cloned()
            .collect()
    }
    
    /// Get the language code
    pub fn language(&self) -> &str {
        &self.language
    }
}

/// Keyword extraction using TF and position scoring
#[derive(Debug, Clone)]
pub struct KeywordExtractor;

impl KeywordExtractor {
    pub fn new() -> Self {
        Self
    }
    
    /// Extract keywords from tokens
    pub fn extract(
        &self,
        tokens: &[Token],
        stopword_filter: &StopwordFilter,
        top_k: usize,
    ) -> Vec<Keyword> {
        // Calculate term frequency
        let mut term_freq: std::collections::HashMap<String, u32> = std::collections::HashMap::new();
        let mut first_pos: std::collections::HashMap<String, usize> = std::collections::HashMap::new();
        
        for token in tokens {
            let term = token.text.to_lowercase();
            if !stopword_filter.is_stopword(&term) && term.len() > 2 {
                *term_freq.entry(term.clone()).or_insert(0) += 1;
                first_pos.entry(term).or_insert(token.position);
            }
        }
        
        // Calculate scores (combination of TF and position)
        let total_tokens = tokens.len() as f64;
        let mut keywords: Vec<Keyword> = term_freq
            .iter()
            .map(|(term, freq)| {
                let tf = *freq as f64 / total_tokens;
                let position_score = 1.0 / (first_pos.get(term).copied().unwrap_or(1) as f64 + 1.0);
                let score = tf * (1.0 + position_score);
                
                Keyword {
                    term: term.clone(),
                    score,
                    frequency: *freq,
                }
            })
            .collect();
        
        // Sort by score descending
        keywords.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap());
        keywords.truncate(top_k);
        
        keywords
    }
    
    /// Extract bigrams (2-word phrases)
    pub fn extract_bigrams(
        &self,
        tokens: &[Token],
        stopword_filter: &StopwordFilter,
        top_k: usize,
    ) -> Vec<Keyword> {
        let mut bigram_freq: std::collections::HashMap<String, u32> = std::collections::HashMap::new();
        
        for window in tokens.windows(2) {
            let t1 = &window[0].text.to_lowercase();
            let t2 = &window[1].text.to_lowercase();
            
            // Skip if either is a stopword or too short
            if stopword_filter.is_stopword(t1) || stopword_filter.is_stopword(t2) {
                continue;
            }
            if t1.len() <= 2 || t2.len() <= 2 {
                continue;
            }
            
            let bigram = format!("{} {}", t1, t2);
            *bigram_freq.entry(bigram).or_insert(0) += 1;
        }
        
        let total = tokens.len().saturating_sub(1) as f64;
        let mut keywords: Vec<Keyword> = bigram_freq
            .iter()
            .map(|(term, freq)| {
                Keyword {
                    term: term.clone(),
                    score: *freq as f64 / total,
                    frequency: *freq,
                }
            })
            .collect();
        
        keywords.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap());
        keywords.truncate(top_k);
        
        keywords
    }
}

/// A keyword with its relevance score
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Keyword {
    pub term: String,
    pub score: f64,
    pub frequency: u32,
}

/// Load stopwords for a given language
fn load_stopwords(language: &str) -> std::collections::HashSet<String> {
    let words = match language {
        "en" | "english" => ENGLISH_STOPWORDS,
        "es" | "spanish" => SPANISH_STOPWORDS,
        "fr" | "french" => FRENCH_STOPWORDS,
        "de" | "german" => GERMAN_STOPWORDS,
        "it" | "italian" => ITALIAN_STOPWORDS,
        "pt" | "portuguese" => PORTUGUESE_STOPWORDS,
        "ru" | "russian" => RUSSIAN_STOPWORDS,
        "zh" | "chinese" => CHINESE_STOPWORDS,
        "ja" | "japanese" => JAPANESE_STOPWORDS,
        "ar" | "arabic" => ARABIC_STOPWORDS,
        _ => ENGLISH_STOPWORDS,
    };
    
    words.iter().map(|&s| s.to_string()).collect()
}

// Stopword lists for various languages
const ENGLISH_STOPWORDS: &[&str] = &[
    "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with", "by",
    "is", "are", "was", "were", "be", "been", "being", "have", "has", "had", "do", "does",
    "did", "will", "would", "could", "should", "may", "might", "must", "shall", "can",
    "need", "dare", "ought", "used", "it", "its", "it's", "this", "that", "these", "those",
    "i", "me", "my", "myself", "we", "our", "ours", "ourselves", "you", "your", "yours",
    "yourself", "yourselves", "he", "him", "his", "himself", "she", "her", "hers",
    "herself", "they", "them", "their", "theirs", "themselves", "what", "which", "who",
    "whom", "whose", "where", "when", "why", "how", "all", "any", "both", "each", "few",
    "more", "most", "other", "some", "such", "no", "nor", "not", "only", "own", "same",
    "so", "than", "too", "very", "just", "now", "then", "also", "as", "if", "because",
    "until", "while", "about", "against", "between", "into", "through", "during",
    "before", "after", "above", "below", "up", "down", "out", "off", "over", "under",
    "again", "further", "here", "there", "when", "where", "why", "how", "all", "each",
    "few", "more", "most", "other", "some", "such", "no", "nor", "not", "only", "own",
    "same", "so", "than", "too", "very", "can", "will", "just", "should", "now",
];

const SPANISH_STOPWORDS: &[&str] = &[
    "el", "la", "de", "que", "y", "a", "en", "un", "ser", "se", "no", "haber", "por",
    "con", "su", "para", "como", "estar", "tener", "le", "lo", "todo", "pero", "más",
    "hacer", "o", "poder", "decir", "este", "ir", "otro", "ese", "la", "si", "me",
    "ya", "ver", "porque", "dar", "cuando", "él", "muy", "sin", "vez", "mucho",
    "saber", "qué", "sobre", "mi", "alguno", "mismo", "yo", "también", "hasta",
    "cada", "uno", "otro", "estar", "tener", "deber", "ese", "uno", "bien", "desde",
    "todo", "dos", "primero", "mucho", "entonces", "gran", "solo", "ni", "parte",
    "algún", "hasta", "mientras", "quien", "después", "cual", "poco", "donde", "bien",
    "parecer", "entonces", "antes", "cada", "uno", "dos", "tres", "año", "día",
];

const FRENCH_STOPWORDS: &[&str] = &[
    "le", "de", "un", "être", "et", "à", "il", "avoir", "ne", "je", "son", "que",
    "se", "qui", "ce", "dans", "en", "du", "elle", "au", "ce", "pour", "pas", "que",
    "vous", "par", "sur", "faire", "plus", "dire", "me", "on", "mon", "lui", "nous",
    "comme", "mais", "pouvoir", "avec", "tout", "y", "aller", "voir", "bien", "où",
    "sans", "tu", "ou", "leur", "si", "deux", "mari", "moi", "veux", "celui", "non",
    "très", "encore", "entre", "déjà", "grand", "celle", "une", "quelque", "toujours",
    "petit", "donc", "quel", "pourquoi", "tous", "dans", "avant", "demandé", "autre",
    "chez", "temps", "beaucoup", "aussi", "aucun", "peut", "deux", "alors", "très",
];

const GERMAN_STOPWORDS: &[&str] = &[
    "der", "die", "und", "in", "den", "von", "mit", "ist", "das", "für", "auf", "sich",
    "dem", "nicht", "ein", "eine", "als", "auch", "es", "an", "werden", "aus", "er",
    "hat", "daß", "ihre", "wird", "nach", "wurde", "sie", "beim", "einer", "einen",
    "war", "zum", "haben", "nur", "um", "am", "einem", "über", "so", "zur", "aber",
    "bis", "mehr", "durch", "man", "sein", "wurden", "kann", "noch", "vor", "diese",
    "sein", "ihm", "seine", "zwei", "dann", "als", "unter", "während", "immer",
    "kein", "seit", "ja", "wenn", "sehr", "selbst", "schon", "beiden", "wieder",
];

const ITALIAN_STOPWORDS: &[&str] = &[
    "il", "di", "che", "è", "la", "un", "a", "per", "è", "sono", "con", "ma", "l",
    "del", "una", "dei", "dal", "nel", "sul", "nella", "più", "al", "della", "delle",
    "dagli", "dallo", "nello", "degli", "alla", "sulla", "agli", "agl", "dall",
    "dall", "fu", "tutto", "dopo", "o", "oh", "h", "hai", "abbia", "ha", "aveva",
    "ho", "ebbe", "avendo", "avevano", "sia", "siano", "era", "fossero", "essendo",
    "fosse", "furono", "fu", "sei", "siate", "siete", "fui", "foste", "fuori",
];

const PORTUGUESE_STOPWORDS: &[&str] = &[
    "o", "a", "os", "as", "um", "uma", "uns", "umas", "do", "da", "dos", "das", "no",
    "na", "nos", "nas", "pelo", "pela", "pelos", "pelas", "ao", "à", "aos", "às",
    "de", "em", "por", "para", "com", "sem", "sob", "sobre", "ante", "após", "até",
    "como", "conforme", "segundo", "durante", "exceto", "mediante", "salvo", "tirante",
    "visto", "e", "nem", "mas", "ou", "ora", "já", "que", "porque", "pois", "se",
    "quando", "embora", "conquanto", "não", "nem", "também", " próprio", "igual",
];

const RUSSIAN_STOPWORDS: &[&str] = &[
    "в", "не", "на", "я", "быть", "он", "с", "что", "а", "по", "это", "она", "к",
    "но", "мы", "как", "из", "до", "все", "за", "от", "так", "же", "сказать",
    "только", "мне", "было", "вот", "меня", "еще", "нет", "о", "из", "ему",
    "они", "да", "его", "когда", "уже", "или", "ну", "ты", "там", "потом",
    "себя", "ничего", "ей", "может", "без", "более", "время", "всегда", "всего",
    "говорил", "говорит", "где", "даже", "два", "другой", "здесь", "знаю", "ли",
    "лучше", "между", "меньше", "много", "можно", "над", "надо", "него", "нее",
];

const CHINESE_STOPWORDS: &[&str] = &[
    "的", "了", "在", "是", "我", "有", "和", "就", "不", "人", "都", "一", "一个",
    "上", "也", "很", "到", "说", "要", "去", "你", "会", "着", "没有", "看", "好",
    "自己", "这", "那", "这个", "那个", "之", "与", "及", "等", "或", "但", "而",
    "如果", "虽然", "因为", "所以", "可以", "被", "把", "给", "让", "向", "从",
    "到", "比", "当", "于", "以", "为", "因", "则", "乃", "既", "即", "若",
    "乃", "既", "即", "若", "而", "而且", "并且", "或者", "还是", "要么",
];

const JAPANESE_STOPWORDS: &[&str] = &[
    "の", "に", "は", "を", "た", "が", "で", "て", "と", "し", "れ", "さ", "ある",
    "いる", "も", "する", "から", "な", "こと", "として", "い", "や", "れる", "など",
    "ない", "よう", "もの", "という", "あり", "まで", "られ", "られる", "にな", "そう",
    "だ", "これ", "あ", "による", "により", "また", "によって", "より", "より",
    "ながら", "そして", "しかし", "だけ", "その", "こ", "けれども", "から", "なら",
    "ば", "ので", "のに", "もの", "という", "あり", "まで", "られ", "られる", "にな",
];

const ARABIC_STOPWORDS: &[&str] = &[
    "في", "من", "إلى", "على", "هذا", "هذه", "التي", "الذي", "كان", "يكون", "أن",
    "لا", "ما", "لم", "قد", "كل", "بعد", "قبل", "أي", "هو", "هي", "هم", "أنا",
    "أنت", "نحن", "بين", "تحت", "فوق", "حول", "أيضا", "إذا", "أو", "ثم", "لكن",
    "لأن", "كما", "مثل", "عند", "عندما", "حيث", "بينما", "إلى", "منذ", "حتى",
    "أيضا", "مثلا", "أكثر", "أقل", "بعض", "كل", "جميع", "عدد", "غير", "لا",
];

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_tokenizer() {
        let config = super::super::TextConfig::default();
        let tokenizer = Tokenizer::new(config);
        let tokens = tokenizer.tokenize("Hello world test");
        
        assert_eq!(tokens.len(), 3);
        assert_eq!(tokens[0].text, "hello");
        assert_eq!(tokens[0].position, 0);
    }
    
    #[test]
    fn test_stopword_filter() {
        let filter = StopwordFilter::new("en");
        assert!(filter.is_stopword("the"));
        assert!(filter.is_stopword("and"));
        assert!(!filter.is_stopword("hello"));
    }
    
    #[test]
    fn test_keyword_extractor() {
        let config = super::super::TextConfig::default();
        let tokenizer = Tokenizer::new(config);
        let filter = StopwordFilter::new("en");
        let extractor = KeywordExtractor::new();
        
        let tokens = tokenizer.tokenize("machine learning is amazing for machine tasks");
        let keywords = extractor.extract(&tokens, &filter, 3);
        
        assert!(!keywords.is_empty());
        assert!(keywords.iter().any(|k| k.term == "machine"));
    }
    
    #[test]
    fn test_sentence_tokenizer() {
        let config = super::super::TextConfig::default();
        let tokenizer = Tokenizer::new(config);
        let sentences = tokenizer.tokenize_sentences("First sentence. Second sentence! Third?");
        
        assert_eq!(sentences.len(), 3);
    }
}