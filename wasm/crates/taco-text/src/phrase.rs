//! Phrase Extraction
//!
//! Extract multi-word phrases from text using POS patterns.
//! Focuses on noun phrases relevant for resume and job description analysis:
//! - "machine learning", "project management", "team leadership"
//! - "software engineering", "data analysis", "cloud infrastructure"
//!
//! Pattern: (Adjective|Noun)+ Noun
//!
//! Also extracts verb + noun patterns for action phrases:
//! - "developed REST APIs", "managed team of 5"

use serde::{Serialize, Deserialize};
use crate::pos::{TaggedToken, PosTag};

/// A phrase extracted from text with its pattern type
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Phrase {
    pub text: String,
    pub pattern: PhrasePattern,
    pub score: f64,
    pub start_position: usize,
    pub end_position: usize,
    pub words: Vec<String>,
}

/// Types of phrase patterns
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum PhrasePattern {
    /// (Adj|Noun)+ Noun — "machine learning", "software engineer"
    NounPhrase,
    /// Verb + (Adj|Noun)+ Noun — "developed software", "managed team"
    VerbPhrase,
    /// Preposition + NounPhrase — "in Python", "with AWS"
    PrepositionalPhrase,
    /// Number + Noun — "3 years", "5+ team members"
    QuantifiedPhrase,
    /// Proper Noun sequence — "Google Cloud", "Microsoft Azure"
    ProperNounSequence,
}

impl PhrasePattern {
    /// Check if this pattern is relevant for resume/skill extraction
    pub fn is_skill_relevant(&self) -> bool {
        matches!(self,
            PhrasePattern::NounPhrase |
            PhrasePattern::VerbPhrase |
            PhrasePattern::QuantifiedPhrase |
            PhrasePattern::ProperNounSequence
        )
    }
}

/// Phrase extractor using POS patterns
#[derive(Debug, Clone)]
pub struct PhraseExtractor {
    min_phrase_length: usize,
    max_phrase_length: usize,
}

impl PhraseExtractor {
    pub fn new() -> Self {
        Self {
            min_phrase_length: 2,
            max_phrase_length: 6,
        }
    }

    /// Configure phrase length constraints
    pub fn with_length(mut self, min: usize, max: usize) -> Self {
        self.min_phrase_length = min;
        self.max_phrase_length = max;
        self
    }

    /// Extract all phrases from tagged tokens
    pub fn extract(&self, tagged: &[TaggedToken]) -> Vec<Phrase> {
        let mut phrases = Vec::new();

        // Extract noun phrases: (Adj|Noun|ProperNoun)+ Noun
        phrases.extend(self.extract_noun_phrases(tagged));

        // Extract verb phrases: Verb + (Adj|Noun)+ Noun
        phrases.extend(self.extract_verb_phrases(tagged));

        // Extract prepositional phrases: Prep + NounPhrase
        phrases.extend(self.extract_prepositional_phrases(tagged, &phrases));

        // Extract quantified phrases: Number + Noun
        phrases.extend(self.extract_quantified_phrases(tagged));

        // Extract proper noun sequences
        phrases.extend(self.extract_proper_noun_sequences(tagged));

        // Score and sort phrases
        self.score_phrases(&mut phrases, tagged);
        phrases.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap());

        // Deduplicate overlapping phrases (keep higher-scoring ones)
        self.deduplicate_phrases(phrases)
    }

    /// Check if a word commonly functions as a noun in technical/business contexts
    /// despite being tagged as a verb (e.g., "learning" in "machine learning")
    fn is_technical_noun_word(text: &str) -> bool {
        matches!(text.to_lowercase().as_str(),
            // Technical -ing nouns
            "learning" | "engineering" | "programming" | "training" | "testing" |
            "processing" | "building" | "monitoring" | "reporting" | "networking" |
            "scripting" | "modeling" | "designing" | "planning" | "forecasting" |
            "marketing" | "accounting" | "consulting" | "recruiting" | "staffing" |
            "hosting" | "scaling" | "packaging" | "shipping" | "funding" |
            "licensing" | "pricing" | "timing" | "positioning" | "targeting" |
            // Business/marketing -ing nouns
            "messaging" | "positioning" | "storytelling" | "enabling" |
            "partnering" | "collaborating" | "developing" | "creating" |
            "driving" | "leading" | "managing" | "owning" | "executing" |
            "shaping" | "defining" | "distilling" | "synthesizing" |
            "identifying" | "addressing" | "demonstrating" | "proving" |
            "tracking" | "experience" | "experiencing" |
            // Additional product/role terms
            "onboarding" | "offboarding" | "mentoring" | "coaching" |
            "facilitating" | "moderating" | "presenting" | "pitching" |
            "selling" | "closing" | "nurturing" | "retaining" |
            "growing" | "expanding" | "launching" | "releasing" |
            "shipping" | "deploying" | "delivering" | "distributing"
        )
    }

    /// Extract noun phrases: (Adj|Noun|ProperNoun|TechNoun)+ Noun
    fn extract_noun_phrases(&self, tagged: &[TaggedToken]) -> Vec<Phrase> {
        let mut phrases = Vec::new();
        let mut i = 0;

        while i < tagged.len() {
            // Look for a noun at the end of a potential phrase
            // Also accept common technical nouns that may be tagged as verbs
            let is_noun_like = tagged[i].tag.is_noun()
                || tagged[i].tag == PosTag::Adjective
                || Self::is_technical_noun_word(&tagged[i].text);
            if !is_noun_like {
                i += 1;
                continue;
            }

            // Find the start of the phrase (first modifier before the noun)
            let mut start = i;
            while start > 0 {
                let prev = start - 1;
                let prev_is_modifier = tagged[prev].tag.is_noun_modifier()
                    || tagged[prev].tag == PosTag::ProperNoun
                    || Self::is_technical_noun_word(&tagged[prev].text);
                if prev_is_modifier {
                    start = prev;
                } else {
                    break;
                }
            }

            let phrase_len = i - start + 1;
            if phrase_len >= self.min_phrase_length && phrase_len <= self.max_phrase_length {
                let words: Vec<String> = tagged[start..=i]
                    .iter()
                    .map(|t| t.text.clone())
                    .collect();

                let text = words.join(" ");

                // Skip if the phrase is all stopwords or too short
                if self.is_valid_phrase(&words) {
                    phrases.push(Phrase {
                        text,
                        pattern: PhrasePattern::NounPhrase,
                        score: 0.0, // Will be scored later
                        start_position: start,
                        end_position: i,
                        words,
                    });
                }
            }

            i += 1;
        }

        phrases
    }

    /// Extract verb phrases: Verb + (Adj|Noun|ProperNoun)* Noun
    fn extract_verb_phrases(&self, tagged: &[TaggedToken]) -> Vec<Phrase> {
        let mut phrases = Vec::new();

        for (i, token) in tagged.iter().enumerate() {
            if token.tag != PosTag::Verb {
                continue;
            }

            // Look for a noun after the verb (within 3 tokens)
            let max_look_ahead = (i + 4).min(tagged.len());
            for j in (i + 1)..max_look_ahead {
                if tagged[j].tag.is_noun() || tagged[j].tag == PosTag::ProperNoun {
                    // Check if there are modifiers between verb and noun
                    let mut all_valid = true;
                    for k in (i + 1)..j {
                        if !tagged[k].tag.is_noun_modifier() &&
                           tagged[k].tag != PosTag::Preposition &&
                           tagged[k].tag != PosTag::Determiner {
                            all_valid = false;
                            break;
                        }
                    }

                    if all_valid {
                        let words: Vec<String> = tagged[i..=j]
                            .iter()
                            .map(|t| t.text.clone())
                            .collect();

                        let phrase_len = j - i + 1;
                        if phrase_len >= self.min_phrase_length &&
                           phrase_len <= self.max_phrase_length &&
                           self.is_valid_phrase(&words) {
                            phrases.push(Phrase {
                                text: words.join(" "),
                                pattern: PhrasePattern::VerbPhrase,
                                score: 0.0,
                                start_position: i,
                                end_position: j,
                                words,
                            });
                        }
                    }
                    break; // Only take the first noun after the verb
                }
            }
        }

        phrases
    }

    /// Extract prepositional phrases: Preposition + NounPhrase
    fn extract_prepositional_phrases(&self, tagged: &[TaggedToken], _existing_noun_phrases: &[Phrase]) -> Vec<Phrase> {
        let mut phrases = Vec::new();

        for (i, token) in tagged.iter().enumerate() {
            if token.tag != PosTag::Preposition {
                continue;
            }

            // Look for a noun phrase immediately following the preposition
            let max_look_ahead = (i + 4).min(tagged.len());
            for j in (i + 1)..max_look_ahead {
                if tagged[j].tag.is_noun() || tagged[j].tag == PosTag::ProperNoun {
                    let words: Vec<String> = tagged[i..=j]
                        .iter()
                        .map(|t| t.text.clone())
                        .collect();

                    let phrase_len = j - i + 1;
                    if phrase_len >= 2 && phrase_len <= self.max_phrase_length &&
                       self.is_valid_phrase(&words) {
                        phrases.push(Phrase {
                            text: words.join(" "),
                            pattern: PhrasePattern::PrepositionalPhrase,
                            score: 0.0,
                            start_position: i,
                            end_position: j,
                            words,
                        });
                    }
                    break;
                }
            }
        }

        phrases
    }

    /// Extract quantified phrases: Number + Noun
    fn extract_quantified_phrases(&self, tagged: &[TaggedToken]) -> Vec<Phrase> {
        let mut phrases = Vec::new();

        for (i, token) in tagged.iter().enumerate() {
            if token.tag != PosTag::Number {
                continue;
            }

            // Look for a noun immediately following the number
            if i + 1 < tagged.len() && tagged[i + 1].tag.is_noun() {
                let words: Vec<String> = tagged[i..=(i + 1)]
                    .iter()
                    .map(|t| t.text.clone())
                    .collect();

                phrases.push(Phrase {
                    text: words.join(" "),
                    pattern: PhrasePattern::QuantifiedPhrase,
                    score: 0.0,
                    start_position: i,
                    end_position: i + 1,
                    words,
                });
            }
        }

        phrases
    }

    /// Extract proper noun sequences: ProperNoun+
    fn extract_proper_noun_sequences(&self, tagged: &[TaggedToken]) -> Vec<Phrase> {
        let mut phrases = Vec::new();
        let mut i = 0;

        while i < tagged.len() {
            if tagged[i].tag != PosTag::ProperNoun {
                i += 1;
                continue;
            }

            let start = i;
            let mut j = i + 1;

            // Gather consecutive proper nouns and connecting words
            while j < tagged.len() {
                if tagged[j].tag == PosTag::ProperNoun {
                    j += 1;
                } else if j < tagged.len() && tagged[j].tag == PosTag::Conjunction &&
                          j + 1 < tagged.len() && tagged[j + 1].tag == PosTag::ProperNoun {
                    j += 2;
                } else {
                    break;
                }
            }

            let phrase_len = j - start;
            if phrase_len >= 2 && phrase_len <= self.max_phrase_length {
                // Simple case: fits within max length
                let words: Vec<String> = tagged[start..j]
                    .iter()
                    .map(|t| t.text.clone())
                    .collect();

                phrases.push(Phrase {
                    text: words.join(" "),
                    pattern: PhrasePattern::ProperNounSequence,
                    score: 0.0,
                    start_position: start,
                    end_position: j - 1,
                    words,
                });
            } else if phrase_len > self.max_phrase_length {
                // Too long: split on conjunctions and extract sub-sequences
                let mut sub_start = start;
                for k in start..j {
                    if tagged[k].tag == PosTag::Conjunction {
                        // Extract sequence before the conjunction
                        let sub_len = k - sub_start;
                        if sub_len >= 2 && sub_len <= self.max_phrase_length {
                            let words: Vec<String> = tagged[sub_start..k]
                                .iter()
                                .map(|t| t.text.clone())
                                .collect();
                            phrases.push(Phrase {
                                text: words.join(" "),
                                pattern: PhrasePattern::ProperNounSequence,
                                score: 0.0,
                                start_position: sub_start,
                                end_position: k - 1,
                                words,
                            });
                        }
                        sub_start = k + 1;
                    }
                }
                // Extract remaining sequence after the last conjunction
                let sub_len = j - sub_start;
                if sub_len >= 2 && sub_len <= self.max_phrase_length {
                    let words: Vec<String> = tagged[sub_start..j]
                        .iter()
                        .map(|t| t.text.clone())
                        .collect();
                    phrases.push(Phrase {
                        text: words.join(" "),
                        pattern: PhrasePattern::ProperNounSequence,
                        score: 0.0,
                        start_position: sub_start,
                        end_position: j - 1,
                        words,
                    });
                }
            }

            i = j;
        }

        phrases
    }

    /// Score phrases based on relevance for resume/tech text
    fn score_phrases(&self, phrases: &mut [Phrase], _tagged: &[TaggedToken]) {
        for phrase in phrases.iter_mut() {
            let mut score = 0.0;

            // Base score by pattern type
            score += match phrase.pattern {
                PhrasePattern::NounPhrase => 1.0,
                PhrasePattern::VerbPhrase => 0.8,
                PhrasePattern::ProperNounSequence => 1.2,
                PhrasePattern::QuantifiedPhrase => 0.6,
                PhrasePattern::PrepositionalPhrase => 0.4,
            };

            // Bonus for length (2-3 words is ideal)
            let word_count = phrase.words.len() as f64;
            if word_count == 2.0 || word_count == 3.0 {
                score += 0.3;
            } else if word_count > 4.0 {
                score -= 0.2;
            }

            // Bonus for technical terms
            if self.is_technical_phrase(&phrase.words) {
                score += 0.5;
            }

            // Bonus for capitalized words (likely proper nouns/technologies)
            let capitalized_count = phrase.words
                .iter()
                .filter(|w| w.chars().next().map_or(false, |c| c.is_uppercase()))
                .count();
            score += capitalized_count as f64 * 0.1;

            phrase.score = score;
        }
    }

    /// Remove overlapping phrases, keeping the higher-scoring ones
    fn deduplicate_phrases(&self, phrases: Vec<Phrase>) -> Vec<Phrase> {
        let mut result: Vec<Phrase> = Vec::new();

        for phrase in phrases {
            // Check if this phrase overlaps with any already selected phrase
            let overlaps = result.iter().any(|selected| {
                // Overlap if they share at least one position
                phrase.start_position <= selected.end_position &&
                phrase.end_position >= selected.start_position
            });

            if !overlaps {
                result.push(phrase);
            } else {
                // Check if this phrase is higher scoring than any it overlaps with
                let has_higher_scoring_overlap = result.iter().any(|selected| {
                    phrase.start_position <= selected.end_position &&
                    phrase.end_position >= selected.start_position &&
                    selected.score >= phrase.score
                });

                if !has_higher_scoring_overlap {
                    // Remove lower-scoring overlapping phrases and add this one
                    result.retain(|selected| {
                        !(phrase.start_position <= selected.end_position &&
                          phrase.end_position >= selected.start_position)
                    });
                    result.push(phrase);
                }
            }
        }

        result
    }

    /// Check if a phrase is valid (not all stopwords, reasonable length)
    fn is_valid_phrase(&self, words: &[String]) -> bool {
        if words.is_empty() {
            return false;
        }

        // At least one word should be longer than 2 characters
        if words.iter().all(|w| w.len() <= 2) {
            return false;
        }

        // Not all words should be common stopwords
        let stopword_count = words.iter().filter(|w| self.is_stopword(w)).count();
        if stopword_count == words.len() {
            return false;
        }

        true
    }

    /// Check if a word is a common stopword
    fn is_stopword(&self, word: &str) -> bool {
        let lower = word.to_lowercase();
        matches!(lower.as_str(),
            "the" | "a" | "an" | "and" | "or" | "but" | "in" | "on" | "at" |
            "to" | "for" | "of" | "with" | "by" | "is" | "are" | "was" | "were"
        )
    }

    /// Check if a phrase contains technical terms
    fn is_technical_phrase(&self, words: &[String]) -> bool {
        let technical_indicators = [
            "api", "aws", "azure", "gcp", "cloud", "docker", "kubernetes",
            "react", "angular", "vue", "node", "python", "java", "javascript",
            "typescript", "sql", "nosql", "mongodb", "postgres", "redis",
            "microservice", "serverless", "devops", "ci/cd", "agile",
            "scrum", "kanban", "git", "github", "gitlab", "jenkins",
            "terraform", "ansible", "puppet", "chef", "nginx", "apache",
            "linux", "unix", "windows", "macos", "ios", "android",
            "frontend", "backend", "fullstack", "database", "cache",
            "queue", "message", "event", "stream", "batch", "etl",
            "data", "analytics", "ml", "ai", "nlp", "cv", "ocr",
            "blockchain", "crypto", "web3", "smart", "contract",
            "rest", "graphql", "grpc", "soap", "http", "https",
            "tcp", "udp", "ip", "dns", "cdn", "load", "balancer",
            "firewall", "vpn", "ssl", "tls", "oauth", "jwt", "sso",
            "ldap", "ad", "iam", "rbac", "policy", "compliance",
            "gdpr", "hipaa", "soc2", "iso", "pci", "security",
            "penetration", "vulnerability", "threat", "risk",
            "incident", "disaster", "recovery", "backup", "archive",
            "monitoring", "observability", "logging", "tracing",
            "metrics", "alerting", "dashboard", "visualization",
            "reporting", "business", "intelligence", "kpi",
            "sla", "slo", "sli", "uptime", "availability",
            "reliability", "resilience", "scalability", "performance",
            "latency", "throughput", "bandwidth", "capacity",
            "optimization", "tuning", "profiling", "benchmarking",
        ];

        words.iter().any(|w| {
            let lower = w.to_lowercase();
            technical_indicators.iter().any(|&indicator| lower.contains(indicator))
        })
    }
}

impl Default for PhraseExtractor {
    fn default() -> Self {
        Self::new()
    }
}

// =========================================================================
// WASM BINDINGS
// =========================================================================

use wasm_bindgen::prelude::*;

/// WASM-accessible phrase extractor
#[wasm_bindgen]
pub struct PhraseExtractorWasm {
    extractor: PhraseExtractor,
}

#[wasm_bindgen]
impl PhraseExtractorWasm {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            extractor: PhraseExtractor::new(),
        }
    }

    /// Extract phrases from tagged tokens
    #[wasm_bindgen(js_name = extract)]
    pub fn extract_js(&self, tagged_tokens: &JsValue) -> Result<JsValue, JsValue> {
        let tagged: Vec<TaggedToken> = serde_wasm_bindgen::from_value(tagged_tokens.clone())
            .map_err(|e| JsValue::from_str(&format!("Deserialization error: {}", e)))?;

        let phrases = self.extractor.extract(&tagged);

        serde_wasm_bindgen::to_value(&phrases)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    /// Extract only skill-relevant phrases
    #[wasm_bindgen(js_name = extractSkills)]
    pub fn extract_skills_js(&self, tagged_tokens: &JsValue) -> Result<JsValue, JsValue> {
        let tagged: Vec<TaggedToken> = serde_wasm_bindgen::from_value(tagged_tokens.clone())
            .map_err(|e| JsValue::from_str(&format!("Deserialization error: {}", e)))?;

        let phrases: Vec<_> = self.extractor.extract(&tagged)
            .into_iter()
            .filter(|p| p.pattern.is_skill_relevant())
            .collect();

        serde_wasm_bindgen::to_value(&phrases)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pos::PosTagger;

    fn tokenize(text: &str) -> Vec<crate::pos::TaggedToken> {
        let tagger = PosTagger::new();
        let words: Vec<String> = text.split_whitespace().map(|s| s.to_string()).collect();
        tagger.tag(&words)
    }

    #[test]
    fn test_noun_phrases() {
        let extractor = PhraseExtractor::new();
        let tagged = tokenize("machine learning and software engineering");
        let phrases = extractor.extract(&tagged);

        let noun_phrases: Vec<_> = phrases.iter()
            .filter(|p| p.pattern == PhrasePattern::NounPhrase)
            .collect();

        assert!(!noun_phrases.is_empty());
        assert!(noun_phrases.iter().any(|p| p.text == "machine learning"));
        assert!(noun_phrases.iter().any(|p| p.text == "software engineering"));
    }

    #[test]
    fn test_verb_phrases() {
        let extractor = PhraseExtractor::new();
        let tagged = tokenize("developed REST APIs and managed the team");
        let phrases = extractor.extract(&tagged);

        let verb_phrases: Vec<_> = phrases.iter()
            .filter(|p| p.pattern == PhrasePattern::VerbPhrase)
            .collect();

        assert!(!verb_phrases.is_empty());
        assert!(verb_phrases.iter().any(|p| p.text.contains("developed") || p.text.contains("managed")));
    }

    #[test]
    fn test_proper_noun_sequences() {
        let extractor = PhraseExtractor::new();
        let tagged = tokenize("Experience with Google Cloud Platform and Amazon Web Services");
        let phrases = extractor.extract(&tagged);

        let proper_phrases: Vec<_> = phrases.iter()
            .filter(|p| p.pattern == PhrasePattern::ProperNounSequence)
            .collect();

        assert!(!proper_phrases.is_empty());
        assert!(proper_phrases.iter().any(|p| p.text.contains("Google Cloud")));
    }

    #[test]
    fn test_quantified_phrases() {
        let extractor = PhraseExtractor::new();
        let tagged = tokenize("5 years of experience and 3+ team members");
        let phrases = extractor.extract(&tagged);

        let quantified: Vec<_> = phrases.iter()
            .filter(|p| p.pattern == PhrasePattern::QuantifiedPhrase)
            .collect();

        assert!(!quantified.is_empty());
        assert!(quantified.iter().any(|p| p.text.contains("5 years")));
    }

    #[test]
    fn test_skill_relevance_filtering() {
        let extractor = PhraseExtractor::new();
        let tagged = tokenize("Implemented machine learning models using Python and TensorFlow");
        let phrases = extractor.extract(&tagged);
        let skill_phrases: Vec<_> = phrases.iter()
            .filter(|p| p.pattern.is_skill_relevant())
            .collect();

        // Should include technical phrases
        assert!(!skill_phrases.is_empty());
    }
}
