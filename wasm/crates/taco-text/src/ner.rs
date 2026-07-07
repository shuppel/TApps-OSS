//! Named Entity Recognition (NER-lite)
//!
//! Lightweight rule-based entity recognizer for resume and job description text.
//! Extracts structured entities without requiring a pre-trained ML model.
//!
//! Entity Types:
//! - EMAIL: email addresses
//! - PHONE: phone numbers (US/international formats)
//! - URL: web links
//! - DATE: dates and date ranges ("Jan 2020", "2020-Present", "3 years")
//! - DEGREE: academic degrees (BS, MS, PhD, Bachelor's, etc.)
//! - ORG: organizations/companies (capitalized sequences + known tech companies)
//! - SKILL: technology skills (languages, frameworks, tools)
//! - PERSON: candidate names (capitalized names not matching org/skill patterns)
//! - LOCATION: city/state/country patterns

use serde::{Serialize, Deserialize};
use std::collections::HashSet;

/// A recognized entity span
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Entity {
    pub text: String,
    pub label: EntityLabel,
    pub start: usize,
    pub end: usize,
    pub confidence: f64,
}

/// Entity type labels
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum EntityLabel {
    Email,
    Phone,
    Url,
    Date,
    Degree,
    Org,
    Skill,
    Person,
    Location,
}

impl EntityLabel {
    /// String representation for serialization
    pub fn as_str(&self) -> &'static str {
        match self {
            EntityLabel::Email => "EMAIL",
            EntityLabel::Phone => "PHONE",
            EntityLabel::Url => "URL",
            EntityLabel::Date => "DATE",
            EntityLabel::Degree => "DEGREE",
            EntityLabel::Org => "ORG",
            EntityLabel::Skill => "SKILL",
            EntityLabel::Person => "PERSON",
            EntityLabel::Location => "LOCATION",
        }
    }
}

/// Lightweight rule-based NER engine
#[derive(Debug, Clone)]
pub struct NerEngine {
    skill_lexicon: HashSet<String>,
    company_indicators: HashSet<String>,
    degree_patterns: HashSet<String>,
    location_keywords: HashSet<String>,
    months: HashSet<String>,
}

impl NerEngine {
    pub fn new() -> Self {
        Self {
            skill_lexicon: Self::build_skill_lexicon(),
            company_indicators: Self::build_company_indicators(),
            degree_patterns: Self::build_degree_patterns(),
            location_keywords: Self::build_location_keywords(),
            months: Self::build_months(),
        }
    }

    /// Extract all entities from text
    pub fn extract(&self, text: &str) -> Vec<Entity> {
        let mut entities = Vec::new();
        let words: Vec<(usize, &str)> = text.split_whitespace()
            .scan(0, |pos, word| {
                let start = text[*pos..].find(word).map(|i| *pos + i).unwrap_or(*pos);
                let end = start + word.len();
                *pos = end + 1; // Account for whitespace
                Some((start, word))
            })
            .collect();

        // Pass 1: Pattern-based extraction (regex-like rules)
        entities.extend(self.extract_emails(text));
        entities.extend(self.extract_urls(text));
        entities.extend(self.extract_phones(text));

        // Pass 2: Token-level entity extraction
        let mut i = 0;
        while i < words.len() {
            let (start, word) = words[i];
            let word_lower = word.to_lowercase();

            // Try multi-word entity matches first
            if let Some((entity, next_idx)) = self.try_multi_word_entity(&words, i) {
                // Deduplicate against existing pattern-based entities
                if !self.overlaps_existing(&entity, &entities) {
                    entities.push(entity);
                    i = next_idx; // Skip consumed words
                    continue;
                }
                // Overlapped with existing entity — fall through to let the loop
                // advance by one word and try again from the next position.
            }

            // Single-word entities
            if let Some(label) = self.classify_single_word(word, &word_lower) {
                let end = start + word.len();
                if !self.overlaps_existing_range(start, end, &entities) {
                    entities.push(Entity {
                        text: word.to_string(),
                        label,
                        start,
                        end,
                        confidence: 0.85,
                    });
                }
            }

            i += 1;
        }

        // Sort by position for consistent output
        entities.sort_by_key(|e| e.start);
        entities
    }

    /// Extract email addresses
    fn extract_emails(&self, text: &str) -> Vec<Entity> {
        let mut entities = Vec::new();
        let mut chars = text.char_indices().peekable();

        while let Some((start, ch)) = chars.next() {
            if ch == '@' {
                // Find the start of the local part (backtrack)
                let local_start = text[..start].rfind(|c: char| !c.is_alphanumeric() && c != '.' && c != '_' && c != '-' && c != '+')
                    .map(|i| i + 1)
                    .unwrap_or(0);

                // Find the end of the domain part (lookahead)
                let mut domain_end = start + 1;
                let mut saw_dot = false;
                for (idx, c) in text[start + 1..].char_indices() {
                    if c.is_alphanumeric() || c == '.' || c == '-' {
                        domain_end = start + 1 + idx + c.len_utf8();
                        if c == '.' {
                            saw_dot = true;
                        }
                    } else {
                        break;
                    }
                }

                // Validate: local@domain.tld
                let candidate = &text[local_start..domain_end];
                let at_count = candidate.chars().filter(|&c| c == '@').count();
                if at_count == 1 && saw_dot && candidate.len() > 5 {
                    entities.push(Entity {
                        text: candidate.to_string(),
                        label: EntityLabel::Email,
                        start: local_start,
                        end: domain_end,
                        confidence: 0.99,
                    });
                }
            }
        }

        entities
    }

    /// Extract URLs
    fn extract_urls(&self, text: &str) -> Vec<Entity> {
        let mut entities = Vec::new();

        // Pattern 1: explicit schemes and www prefix
        let prefixes = ["http://", "https://", "www."];
        for prefix in &prefixes {
            let mut search_start = 0;
            while let Some(start) = text[search_start..].find(prefix) {
                let absolute_start = search_start + start;
                let mut end = absolute_start + prefix.len();

                for (idx, c) in text[absolute_start..].char_indices() {
                    if c.is_whitespace() || c == '"' || c == '\'' || c == ')' || c == ']' || c == '>' || c == ',' {
                        end = absolute_start + idx;
                        break;
                    }
                    end = absolute_start + idx + c.len_utf8();
                }

                let candidate = &text[absolute_start..end];
                if candidate.len() > prefix.len() + 2 {
                    entities.push(Entity {
                        text: candidate.to_string(),
                        label: EntityLabel::Url,
                        start: absolute_start,
                        end,
                        confidence: 0.98,
                    });
                }
                search_start = end;
            }
        }

        // Pattern 2: bare domain names like "linkedin.com/in/johndoe"
        // Match: word.word/(optional path) where TLD is 2+ chars
        let mut search_start = 0;
        while search_start < text.len() {
            // Find a potential domain: word chars, dot, word chars
            if let Some(start) = text[search_start..].find('.') {
                let dot_pos = search_start + start;
                // Need at least one char before and after dot
                if dot_pos == search_start || dot_pos + 1 >= text.len() {
                    search_start = dot_pos + 1;
                    continue;
                }

                // Find start of domain (word chars before dot)
                let domain_start = text[..dot_pos].chars().rev().take_while(|c| c.is_alphanumeric() || *c == '-' || *c == '_').count();
                let absolute_start = dot_pos - domain_start;

                // Find end of domain/path
                let mut end = dot_pos + 1;
                for (idx, c) in text[dot_pos + 1..].char_indices() {
                    if c.is_whitespace() || c == '"' || c == '\'' || c == ')' || c == ']' || c == '>' || c == ',' {
                        end = dot_pos + 1 + idx;
                        break;
                    }
                    end = dot_pos + 1 + idx + c.len_utf8();
                }

                let candidate = &text[absolute_start..end];
                // Validate: looks like a domain (has dot, reasonable length, no spaces)
                if candidate.len() >= 4
                    && candidate.contains('.')
                    && !candidate.contains(' ')
                    && !candidate.starts_with('.')
                {
                    // Simple TLD check: last part after dot is 2+ alphabetic chars
                    if let Some(tld_start) = candidate.rfind('.') {
                        let tld = &candidate[tld_start + 1..];
                        if tld.len() >= 2 && tld.chars().all(|c| c.is_alphabetic() || c == '/') {
                            // Don't double-count URLs already found by prefix scan
                            let overlaps = entities.iter().any(|e| {
                                e.label == EntityLabel::Url && absolute_start < e.end && end > e.start
                            });
                            if !overlaps {
                                entities.push(Entity {
                                    text: candidate.to_string(),
                                    label: EntityLabel::Url,
                                    start: absolute_start,
                                    end,
                                    confidence: 0.90,
                                });
                            }
                        }
                    }
                }
                search_start = end;
            } else {
                break;
            }
        }

        entities
    }

    /// Extract phone numbers (US and international patterns)
    fn extract_phones(&self, text: &str) -> Vec<Entity> {
        let mut entities = Vec::new();
        let chars: Vec<(usize, char)> = text.char_indices().collect();

        let mut i = 0;
        while i < chars.len() {
            let (start, ch) = chars[i];

            // Look for phone number starting patterns:
            // +1, (555), 555, 1-555
            let mut is_phone_start = false;
            if ch == '+' {
                is_phone_start = true;
            } else if ch == '(' {
                is_phone_start = true;
            } else if ch.is_ascii_digit() {
                is_phone_start = true;
            }

            if !is_phone_start {
                i += 1;
                continue;
            }

            // Scan forward collecting digits and phone separators
            let mut digit_count = 0;
            let mut j = i;
            let mut end = start;

            while j < chars.len() {
                let (pos, c) = chars[j];
                if c.is_ascii_digit() {
                    digit_count += 1;
                    end = pos + 1;
                    j += 1;
                } else if matches!(c, ' ' | '-' | '.' | '(' | ')' | '+' | 'x' | '#') {
                    // Allow separators but don't extend end past them unless followed by digits
                    j += 1;
                } else {
                    break;
                }
            }

            // Validate digit count for phone numbers
            // US: 10 digits, international: 10-15 with country code
            if (digit_count >= 10 && digit_count <= 15) && (end - start) >= 10 {
                let candidate = &text[start..end];
                // Additional validation: must have reasonable structure
                if self.is_valid_phone_structure(candidate) {
                    entities.push(Entity {
                        text: candidate.to_string(),
                        label: EntityLabel::Phone,
                        start,
                        end,
                        confidence: 0.92,
                    });
                }
            }

            i = j.max(i + 1);
        }

        entities
    }

    /// Validate phone number has separators (not just 10+ consecutive digits)
    fn is_valid_phone_structure(&self, s: &str) -> bool {
        let separators = s.chars().filter(|&c| matches!(c, ' ' | '-' | '.' | '(' | ')' | '+')).count();
        separators > 0 || s.starts_with('+') || s.starts_with('(')
    }

    /// Try to match a multi-word entity starting at word index `start_idx`.
    /// Returns the entity and the next word index to continue scanning from.
    fn try_multi_word_entity(&self, words: &[(usize, &str)], start_idx: usize) -> Option<(Entity, usize)> {
        let start_pos = words[start_idx].0;
        let max_len = (start_idx + 8).min(words.len()); // Look ahead up to 8 words

        // Try shortest spans first — more specific patterns should win
        // over greedy long-span matches (e.g., "San Francisco, CA" before
        // "San Francisco, CA Bachelor of Science in Computer Science")
        for end_idx in start_idx + 1..max_len {
            let raw_phrase_words: Vec<&str> = words[start_idx..=end_idx]
                .iter()
                .map(|(_, w)| *w)
                .collect();
            let phrase = raw_phrase_words.join(" ");
            let phrase_lower = phrase.to_lowercase();

            // Clean words for pattern matching (strip trailing punctuation)
            let phrase_words: Vec<String> = raw_phrase_words
                .iter()
                .map(|w| Self::clean_word(w).to_string())
                .collect();
            let phrase_words_ref: Vec<&str> = phrase_words.iter().map(|s| s.as_str()).collect();

            #[cfg(test)]
            if phrase_lower.contains("san") || phrase_lower.contains("francisco") || phrase_lower.contains("bachelor") {
                eprintln!("DEBUG resume start_idx={} end_idx={} phrase='{}' loc={} person={} org={} deg={}",
                    start_idx, end_idx, phrase,
                    self.is_location_pattern(&phrase_lower, &phrase_words_ref),
                    self.is_person_pattern(&phrase_words_ref),
                    self.is_org_pattern(&phrase, &phrase_words_ref),
                    self.is_degree_pattern(&phrase_lower, &phrase_words_ref, end_idx - start_idx + 1));
            }

            // Date patterns
            if self.is_date_pattern(&phrase_lower, &phrase_words_ref) {
                let end_pos = words[end_idx].0 + words[end_idx].1.len();
                return Some((Entity {
                    text: phrase,
                    label: EntityLabel::Date,
                    start: start_pos,
                    end: end_pos,
                    confidence: 0.88,
                }, end_idx + 1));
            }

            // Degree patterns
            let word_count = end_idx - start_idx + 1;
            if self.is_degree_pattern(&phrase_lower, &phrase_words_ref, word_count) {
                let end_pos = words[end_idx].0 + words[end_idx].1.len();
                return Some((Entity {
                    text: phrase,
                    label: EntityLabel::Degree,
                    start: start_pos,
                    end: end_pos,
                    confidence: 0.90,
                }, end_idx + 1));
            }

            // Person name patterns (2-3 capitalized words not matching org/skill)
            // Check BEFORE org to avoid matching names like "Jane Smith" as organizations
            if end_idx - start_idx < 3 && self.is_person_pattern(&phrase_words_ref) {
                let end_pos = words[end_idx].0 + words[end_idx].1.len();
                return Some((Entity {
                    text: phrase,
                    label: EntityLabel::Person,
                    start: start_pos,
                    end: end_pos,
                    confidence: 0.75,
                }, end_idx + 1));
            }

            // Organization patterns
            if self.is_org_pattern(&phrase, &phrase_words_ref) {
                let end_pos = words[end_idx].0 + words[end_idx].1.len();
                return Some((Entity {
                    text: phrase,
                    label: EntityLabel::Org,
                    start: start_pos,
                    end: end_pos,
                    confidence: 0.80,
                }, end_idx + 1));
            }

            // Location patterns
            if self.is_location_pattern(&phrase_lower, &phrase_words_ref) {
                let end_pos = words[end_idx].0 + words[end_idx].1.len();
                return Some((Entity {
                    text: phrase,
                    label: EntityLabel::Location,
                    start: start_pos,
                    end: end_pos,
                    confidence: 0.82,
                }, end_idx + 1));
            }

            // Multi-word skills (e.g., "machine learning", "react native")
            if self.skill_lexicon.contains(&phrase_lower) {
                let end_pos = words[end_idx].0 + words[end_idx].1.len();
                return Some((Entity {
                    text: phrase,
                    label: EntityLabel::Skill,
                    start: start_pos,
                    end: end_pos,
                    confidence: 0.95,
                }, end_idx + 1));
            }
        }

        None
    }

    /// Strip trailing punctuation from a word for clean matching
    fn clean_word(word: &str) -> &str {
        word.trim_end_matches(|c: char| c.is_ascii_punctuation())
    }

    /// Classify a single word
    fn classify_single_word(&self, word: &str, _word_lower: &str) -> Option<EntityLabel> {
        let clean = Self::clean_word(word);
        let clean_lower = clean.to_lowercase();

        // Single-word skills
        if self.skill_lexicon.contains(&clean_lower) {
            return Some(EntityLabel::Skill);
        }

        // Single-word degrees
        if self.degree_patterns.contains(&clean_lower) {
            return Some(EntityLabel::Degree);
        }

        // Single-word locations
        if self.location_keywords.contains(&clean_lower) {
            return Some(EntityLabel::Location);
        }

        // Single-word date indicators
        if self.months.contains(&clean_lower) || self.is_year(clean) {
            return Some(EntityLabel::Date);
        }

        // Present as date
        if clean_lower == "present" || clean_lower == "current" || clean_lower == "now" {
            return Some(EntityLabel::Date);
        }

        None
    }

    // =========================================================================
    // PATTERN MATCHERS
    // =========================================================================

    fn is_date_pattern(&self, phrase_lower: &str, words: &[&str]) -> bool {
        // "Jan 2020", "January 2020", "2020-2023", "3 years", "2020 to present"
        let has_month = words.iter().any(|w| self.months.contains(&w.to_lowercase()));
        let has_year = words.iter().any(|w| self.is_year(w));
        let has_present = words.iter().any(|w| {
            let wl = w.to_lowercase();
            wl == "present" || wl == "current" || wl == "now"
        });
        let has_number = words.iter().any(|w| w.chars().all(|c| c.is_numeric()));

        (has_month && (has_year || has_present)) ||
        (has_year && has_present) ||
        (phrase_lower.contains("year") && has_number) ||
        (phrase_lower.contains("month") && has_number) ||
        (words.len() == 3 && self.is_year(words[0]) && words[1] == "-" && (self.is_year(words[2]) || words[2].to_lowercase() == "present"))
    }

    fn is_degree_pattern(&self, phrase_lower: &str, words: &[&str], word_count: usize) -> bool {
        // Exact match or short phrase whose FIRST word is a degree keyword
        // Limit word count to prevent greedy cross-sentence matching
        if word_count > 6 {
            return false;
        }
        if self.degree_patterns.contains(phrase_lower) {
            return true;
        }
        // Require degree keyword to be in the first 1-2 words
        let first_word = words.first().map(|w| w.to_lowercase()).unwrap_or_default();
        let second_word = words.get(1).map(|w| w.to_lowercase()).unwrap_or_default();
        let keywords = ["bachelor", "master", "doctor", "associate", "certificate", "diploma"];
        keywords.iter().any(|kw| first_word.contains(kw) || second_word.contains(kw))
    }

    fn is_org_pattern(&self, _phrase: &str, words: &[&str]) -> bool {
        // Must have at least 2 capitalized words AND a company indicator.
        // The "all capitalized" fallback was removed because it falsely matched
        // person names ("Reference: Jane Smith") and common phrases.
        let capitalized_count = words.iter()
            .filter(|w| w.chars().next().map_or(false, |c| c.is_uppercase()))
            .count();

        let has_company_indicator = words.iter().any(|w| {
            self.company_indicators.contains(&w.to_lowercase())
        });

        // Also accept known tech company names that appear without indicators
        // e.g. "Google Cloud", "Amazon Web Services" (indicators are in lexicon)
        let known_tech_company = words.iter().any(|w| {
            matches!(w.to_lowercase().as_str(),
                "google" | "amazon" | "microsoft" | "apple" | "meta" | "facebook" |
                "netflix" | "spotify" | "uber" | "airbnb" | "salesforce" | "oracle" |
                "ibm" | "intel" | "nvidia" | "amd" | "cisco" | "dell" | "hp" |
                "samsung" | "sony" | "toyota" | "honda" | "ford" | "tesla" |
                "jpmorgan" | "goldman" | "morgan" | "wells" | "pfizer" | "johnson"
            )
        });

        // Restrict length to avoid matching cross-sentence spans like
        // "Python, React, ... AWS Experience: Software" as a single org
        words.len() <= 6 && capitalized_count >= 2 && (has_company_indicator || known_tech_company)
    }

    fn is_location_pattern(&self, phrase_lower: &str, words: &[&str]) -> bool {
        // "San Francisco, CA", "New York", "Remote"
        // Clean words (strip punctuation) before matching
        let has_state = words.iter().any(|w| {
            let clean = Self::clean_word(w).to_lowercase();
            self.location_keywords.contains(&clean)
        });
        // Also check if the full phrase (or cleaned phrase) is a known location
        let cleaned_phrase = words.iter()
            .map(|w| Self::clean_word(w))
            .collect::<Vec<_>>()
            .join(" ")
            .to_lowercase();
        let is_known_location = self.location_keywords.contains(&cleaned_phrase);

        let has_remote = phrase_lower.contains("remote") || phrase_lower.contains("hybrid") || phrase_lower.contains("onsite") || phrase_lower.contains("on-site");
        let capitalized = words.iter().filter(|w| {
            let clean = Self::clean_word(w);
            clean.chars().next().map_or(false, |c| c.is_uppercase())
        }).count();

        (has_state && (words.len() == 2 || words.len() == 3)) ||
        (is_known_location && words.len() >= 2 && words.len() <= 4) ||
        (has_remote && words.len() <= 3) ||
        (capitalized >= 2 && has_state && words.len() <= 4)
    }

    fn is_person_pattern(&self, words: &[&str]) -> bool {
        if words.len() > 3 {
            return false;
        }
        // All words should be capitalized
        let all_capitalized = words.iter().all(|w| {
            w.chars().next().map_or(false, |c| c.is_uppercase()) &&
            w.chars().all(|c| c.is_alphabetic() || c == '-' || c == '\'')
        });
        // Not a known skill or company indicator
        let not_skill = !words.iter().any(|w| self.skill_lexicon.contains(&w.to_lowercase()));
        let not_company = !words.iter().any(|w| self.company_indicators.contains(&w.to_lowercase()));
        // Not a known location (e.g., "San Francisco, CA")
        let cleaned_words: Vec<&str> = words.iter().map(|w| Self::clean_word(w)).collect();
        let cleaned_phrase = cleaned_words.join(" ").to_lowercase();
        let not_location = !self.is_location_pattern(&cleaned_phrase, &cleaned_words);

        all_capitalized && not_skill && not_company && not_location
    }

    fn is_year(&self, word: &str) -> bool {
        word.len() == 4 && word.chars().all(|c| c.is_ascii_digit()) &&
        word.starts_with("19") || word.starts_with("20")
    }

    // =========================================================================
    // OVERLAP HELPERS
    // =========================================================================

    fn overlaps_existing(&self, entity: &Entity, existing: &[Entity]) -> bool {
        existing.iter().any(|e| {
            entity.start < e.end && entity.end > e.start
        })
    }

    fn overlaps_existing_range(&self, start: usize, end: usize, existing: &[Entity]) -> bool {
        existing.iter().any(|e| {
            start < e.end && end > e.start
        })
    }

    // =========================================================================
    // LEXICONS
    // =========================================================================

    fn build_skill_lexicon() -> HashSet<String> {
        [
            // Languages
            "python", "javascript", "typescript", "java", "c++", "c#", "c", "rust", "go",
            "golang", "ruby", "php", "swift", "kotlin", "scala", "perl", "r", "matlab",
            "sql", "bash", "shell", "powershell", "dart", "elixir", "clojure", "haskell",
            "lua", "objective-c", "objc", "groovy", "julia", "f#", "erlang", "coffeescript",
            "html", "css", "sass", "scss", "less", "xml", "json", "yaml", "toml",
            "markdown", "latex",

            // Frameworks & Libraries
            "react", "reactjs", "angular", "vue", "vuejs", "svelte", "next.js", "nextjs",
            "nuxt", "gatsby", "remix", "astro", "solidjs", "solid", "jquery",
            "django", "flask", "fastapi", "tornado", "pyramid", "rails", "sinatra",
            "spring", "spring boot", "hibernate", "struts", "play framework",
            "express", "express.js", "koa", "hapi", "nest", "nest.js", "nestjs",
            "laravel", "symfony", "codeigniter", "cakephp", "zend",
            "asp.net", "asp", "blazor", "wpf", "winforms", "xamarin", "maui",
            "flutter", "react native", "ionic", "cordova", "electron", "tauri",
            "tensorflow", "pytorch", "keras", "scikit-learn", "sklearn", "pandas",
            "numpy", "scipy", "matplotlib", "seaborn", "plotly", "jupyter",
            "spark", "hadoop", "kafka", "storm", "flink", "beam",
            "opencv", "pil", "pillow", "nltk", "spacy", "gensim", "xgboost", "lightgbm",

            // Databases
            "mysql", "postgresql", "postgres", "sqlite", "mongodb", "redis",
            "cassandra", "dynamodb", "couchdb", "neo4j", "influxdb", "timescaledb",
            "elasticsearch", "solr", "firebase", "supabase", "planetscale", "cockroachdb",
            "oracle", "sql server", "mssql", "db2", "snowflake", "bigquery", "redshift",
            "memcached", "riak", "etcd", "zookeeper",

            // Cloud & DevOps
            "aws", "amazon web services", "azure", "gcp", "google cloud",
            "heroku", "digitalocean", "linode", "vercel", "netlify", "cloudflare",
            "docker", "kubernetes", "k8s", "helm", "terraform", "ansible", "puppet",
            "chef", "vagrant", "packer", "jenkins", "gitlab ci", "github actions",
            "circleci", "travisci", "travis", "bamboo", "teamcity", "argo",
            "prometheus", "grafana", "elk", "elk stack", "splunk", "datadog",
            "new relic", "pagerduty", "opsgenie", "pager duty",
            "nginx", "apache", "iis", "caddy", "haproxy", "traefik",
            "rabbitmq", "sqs", "sns", "eventbridge", "kinesis", "pub/sub",
            "cloudformation", "sam", "pulumi", "cdktf", "serverless",
            "lambda", "ec2", "ecs", "eks", "fargate", "s3", "rds", "dynamodb",
            "cloudfront", "route53", "api gateway", "app mesh", "istio",
            "vault", "consul", "nomad",

            // Tools & Platforms
            "git", "github", "gitlab", "bitbucket", "gitea", "svn", "mercurial",
            "jira", "confluence", "trello", "asana", "monday", "notion",
            "slack", "teams", "discord", "zoom", "figma", "sketch",
            "photoshop", "illustrator", "indesign", "premiere", "after effects",
            "blender", "maya", "unity", "unreal", "godot",
            "vscode", "visual studio", "intellij", "pycharm", "webstorm",
            "vim", "neovim", "emacs", "sublime", "atom",
            "postman", "insomnia", "swagger", "openapi",
            "tableau", "powerbi", "looker", "metabase", "grafana",
            "excel", "sheets", "airtable",
            "wordpress", "drupal", "joomla", "magento", "shopify", "woocommerce",
            "salesforce", "hubspot", "marketo", "pardot", "mailchimp",
            "stripe", "paypal", "square", "braintree",

            // Methodologies & Concepts
            "agile", "scrum", "kanban", "lean", "xp", "waterfall",
            "devops", "sre", "platform engineering", "chaos engineering",
            "ci/cd", "continuous integration", "continuous deployment",
            "tdd", "bdd", "ddd", "microservices", "soa", "event-driven",
            "rest", "graphql", "grpc", "soap", "websocket", "webhooks",
            "oauth", "openid", "sso", "saml", "jwt", "rbac", "abac",
            "etl", "elt", "data warehouse", "data lake", "data mesh",
            "olap", "oltp", "cap theorem", "acid", "base",
            "crc", "mvc", "mvvm", "mvp", "clean architecture", "hexagonal",
            "solid", "dry", "kiss", "yagni",

            // Soft skills (sometimes listed as skills)
            "leadership", "mentoring", "coaching", "communication", "collaboration",
            "problem solving", "critical thinking", "time management",
        ].iter().map(|s| s.to_string()).collect()
    }

    fn build_company_indicators() -> HashSet<String> {
        [
            "inc", "inc.", "llc", "ltd", "ltd.", "corp", "corp.", "corporation",
            "company", "co", "co.", "plc", "gmbh", "ag", "sa", "s.a.",
            "technologies", "technology", "tech", "solutions", "services",
            "group", "holdings", "partners", "ventures", "capital", "fund",
            "software", "systems", "consulting", "interactive", "studios",
            "media", "digital", "networks", "labs", "research", "institute",
            "university", "college", "school", "academy",
            "health", "medical", "pharma", "biotech",
            "bank", "financial", "credit", "insurance",
            "energy", "power", "oil", "gas", "electric",
            "amazon", "google", "microsoft", "apple", "meta", "facebook",
            "netflix", "spotify", "uber", "lyft", "airbnb", "stripe",
            "salesforce", "oracle", "ibm", "intel", "nvidia", "amd",
            "cisco", "dell", "hp", "lenovo", "samsung", "sony",
            "toyota", "honda", "ford", "gm", "tesla",
            "jpmorgan", "goldman", "morgan", "bank", "wells fargo",
            "pfizer", "johnson", "merck", "novartis",
        ].iter().map(|s| s.to_string()).collect()
    }

    fn build_degree_patterns() -> HashSet<String> {
        [
            "bs", "ba", "b.s.", "b.a.", "b.s", "b.a",
            "ms", "ma", "m.s.", "m.a.", "m.s", "m.a",
            "mba", "m.b.a.", "m.b.a",
            "phd", "ph.d.", "ph.d", " doctorate",
            "md", "m.d.", "m.d",
            "jd", "j.d.", "j.d",
            "associate", "aas", "a.a.s.",
            "certificate", "cert", "diploma",
            "bachelor", "bachelors", "bachelor's",
            "master", "masters", "master's",
            "doctorate", "doctoral", "doctor of philosophy",
        ].iter().map(|s| s.to_string()).collect()
    }

    fn build_location_keywords() -> HashSet<String> {
        [
            // US States (abbreviations that are common English words removed:
            // "in", "or", "me", "oh", "ok", "hi", "pa", "ma", "dc")
            "al", "ak", "az", "ar", "ca", "co", "ct", "de", "fl", "ga",
            "id", "il", "ia", "ks", "ky", "la", "md",
            "mi", "mn", "ms", "mo", "mt", "ne", "nv", "nh", "nj",
            "nm", "ny", "nc", "nd", "ri", "sc",
            "sd", "tn", "tx", "ut", "vt", "va", "wa", "wv", "wi", "wy",
            "pr", "gu", "vi",
            // Full names
            "california", "texas", "florida", "new york", "illinois",
            "pennsylvania", "ohio", "georgia", "north carolina", "michigan",
            "new jersey", "virginia", "washington", "arizona", "massachusetts",
            "tennessee", "indiana", "missouri", "maryland", "wisconsin",
            "colorado", "minnesota", "south carolina", "alabama", "louisiana",
            "kentucky", "oregon", "oklahoma", "connecticut", "utah",
            "iowa", "nevada", "arkansas", "mississippi", "kansas",
            "new mexico", "nebraska", "west virginia", "idaho", "hawaii",
            "new hampshire", "maine", "montana", "rhode island", "delaware",
            "south dakota", "north dakota", "alaska", "vermont", "wyoming",
            // Common cities
            "new york", "los angeles", "chicago", "houston", "phoenix",
            "philadelphia", "san antonio", "san diego", "dallas", "austin",
            "san jose", "san francisco", "fort worth", "jacksonville", "charlotte", "seattle",
            "denver", "el paso", "detroit", "boston", "memphis",
            "nashville", "portland", "oklahoma city", "las vegas", "louisville",
            "baltimore", "milwaukee", "albuquerque", "tucson", "fresno",
            "sacramento", "mesa", "kansas city", "atlanta", "long beach",
            "colorado springs", "raleigh", "omaha", "miami", "oakland",
            "minneapolis", "tulsa", "cleveland", "wichita", "arlington",
            "bakersfield", "tampa", "aurora", "anaheim", "honolulu",
            "santa ana", "riverside", "corpus christi", "lexington", "stockton",
            "henderson", "saint paul", "cincinnati", "pittsburgh", "greensboro",
            "anchorage", "lincoln", "plano", "orlando", "irvine",
            "newark", "durham", "chula vista", "toledo", "fort wayne",
            "st. petersburg", "laredo", "jersey city", "chandler", "madison",
            "lubbock", "scottsdale", "reno", "buffalo", "gilbert",
            "glendale", "north las vegas", "winston-salem", "chesapeake", "norfolk",
            "fremont", "garland", "irving", "hialeah", "richmond",
            "boise", "spokane", "baton rouge", "des moines", "tacoma",
            // Countries
            "usa", "us", "united states", "america",
            "canada", "uk", "united kingdom", "england", "france",
            "germany", "italy", "spain", "netherlands", "switzerland",
            "australia", "india", "china", "japan", "brazil",
            "mexico", "singapore", "ireland", "sweden", "norway",
            "denmark", "finland", "belgium", "austria", "poland",
            "remote", "hybrid", "onsite", "on-site", "distributed",
        ].iter().map(|s| s.to_string()).collect()
    }

    fn build_months() -> HashSet<String> {
        [
            "january", "february", "march", "april", "may", "june",
            "july", "august", "september", "october", "november", "december",
            "jan", "feb", "mar", "apr", "jun", "jul", "aug", "sep", "sept",
            "oct", "nov", "dec",
        ].iter().map(|s| s.to_string()).collect()
    }
}

impl Default for NerEngine {
    fn default() -> Self {
        Self::new()
    }
}

// =========================================================================
// WASM BINDINGS
// =========================================================================

use wasm_bindgen::prelude::*;

/// WASM-accessible NER engine
#[wasm_bindgen]
pub struct NerEngineWasm {
    engine: NerEngine,
}

#[wasm_bindgen]
impl NerEngineWasm {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            engine: NerEngine::new(),
        }
    }

    /// Extract entities from text
    #[wasm_bindgen(js_name = extract)]
    pub fn extract_js(&self, text: &str) -> Result<JsValue, JsValue> {
        let entities = self.engine.extract(text);
        serde_wasm_bindgen::to_value(&entities)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    /// Extract entities of a specific type
    #[wasm_bindgen(js_name = extractByType)]
    pub fn extract_by_type_js(&self, text: &str, label_str: &str) -> Result<JsValue, JsValue> {
        let label = match label_str.to_uppercase().as_str() {
            "EMAIL" => EntityLabel::Email,
            "PHONE" => EntityLabel::Phone,
            "URL" => EntityLabel::Url,
            "DATE" => EntityLabel::Date,
            "DEGREE" => EntityLabel::Degree,
            "ORG" => EntityLabel::Org,
            "SKILL" => EntityLabel::Skill,
            "PERSON" => EntityLabel::Person,
            "LOCATION" => EntityLabel::Location,
            _ => return Err(JsValue::from_str("Unknown entity label")),
        };

        let entities: Vec<_> = self.engine.extract(text)
            .into_iter()
            .filter(|e| e.label == label)
            .collect();

        serde_wasm_bindgen::to_value(&entities)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    /// Extract skills from text
    #[wasm_bindgen(js_name = extractSkills)]
    pub fn extract_skills_js(&self, text: &str) -> Result<JsValue, JsValue> {
        let skills: Vec<_> = self.engine.extract(text)
            .into_iter()
            .filter(|e| e.label == EntityLabel::Skill)
            .map(|e| e.text)
            .collect::<std::collections::HashSet<_>>()
            .into_iter()
            .collect();

        serde_wasm_bindgen::to_value(&skills)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    /// Extract dates from text
    #[wasm_bindgen(js_name = extractDates)]
    pub fn extract_dates_js(&self, text: &str) -> Result<JsValue, JsValue> {
        let dates: Vec<_> = self.engine.extract(text)
            .into_iter()
            .filter(|e| e.label == EntityLabel::Date)
            .map(|e| e.text)
            .collect::<std::collections::HashSet<_>>()
            .into_iter()
            .collect();

        serde_wasm_bindgen::to_value(&dates)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_extract_email() {
        let engine = NerEngine::new();
        let text = "Contact me at john.doe@example.com for details.";
        let entities = engine.extract(text);

        let emails: Vec<_> = entities.iter().filter(|e| e.label == EntityLabel::Email).collect();
        assert_eq!(emails.len(), 1);
        assert_eq!(emails[0].text, "john.doe@example.com");
        assert!(emails[0].confidence > 0.9);
    }

    #[test]
    fn test_extract_phone() {
        let engine = NerEngine::new();
        let text = "Call (555) 123-4567 or +1-555-987-6543.";
        let entities = engine.extract(text);

        let phones: Vec<_> = entities.iter().filter(|e| e.label == EntityLabel::Phone).collect();
        assert_eq!(phones.len(), 2);
    }

    #[test]
    fn test_extract_url() {
        let engine = NerEngine::new();
        let text = "See https://github.com/taco or www.example.com/page.";
        let entities = engine.extract(text);

        let urls: Vec<_> = entities.iter().filter(|e| e.label == EntityLabel::Url).collect();
        assert_eq!(urls.len(), 2);
    }

    #[test]
    fn test_extract_date() {
        let engine = NerEngine::new();
        let text = "Jan 2020 to Present. 3 years of experience.";
        let entities = engine.extract(text);

        let dates: Vec<_> = entities.iter().filter(|e| e.label == EntityLabel::Date).collect();
        assert!(!dates.is_empty());
        assert!(dates.iter().any(|d| d.text.to_lowercase().contains("jan")));
    }

    #[test]
    fn test_extract_degree() {
        let engine = NerEngine::new();
        let text = "Bachelor of Science in Computer Science.";
        let entities = engine.extract(text);

        let degrees: Vec<_> = entities.iter().filter(|e| e.label == EntityLabel::Degree).collect();
        assert!(!degrees.is_empty());
    }

    #[test]
    fn test_extract_skill() {
        let engine = NerEngine::new();
        let text = "Proficient in Python, React, and PostgreSQL.";
        let entities = engine.extract(text);

        let skills: Vec<_> = entities.iter().filter(|e| e.label == EntityLabel::Skill).collect();
        assert!(!skills.is_empty(), "No skills found. Entities: {:?}", entities);
        assert!(skills.iter().any(|s| s.text.to_lowercase().contains("python")));
        assert!(skills.iter().any(|s| s.text.to_lowercase().contains("react")));
    }

    #[test]
    fn test_extract_org() {
        let engine = NerEngine::new();
        let text = "Worked at Google Cloud and Amazon Web Services.";
        let entities = engine.extract(text);

        let orgs: Vec<_> = entities.iter().filter(|e| e.label == EntityLabel::Org).collect();
        assert!(!orgs.is_empty());
    }

    #[test]
    fn test_extract_person() {
        let engine = NerEngine::new();
        let text = "Reference: Jane Smith or John Doe-Johnson.";
        let entities = engine.extract(text);

        let people: Vec<_> = entities.iter().filter(|e| e.label == EntityLabel::Person).collect();
        assert!(!people.is_empty(), "No people found. Entities: {:?}", entities);
    }

    #[test]
    fn test_extract_location() {
        let engine = NerEngine::new();
        let text = "Located in San Francisco, CA. Remote work available.";
        let entities = engine.extract(text);

        let locations: Vec<_> = entities.iter().filter(|e| e.label == EntityLabel::Location).collect();
        assert!(!locations.is_empty());
    }

    #[test]
    fn test_resume_text() {
        let engine = NerEngine::new();
        let text = r#"
            John Doe
            john.doe@email.com | (555) 123-4567 | linkedin.com/in/johndoe
            San Francisco, CA

            Bachelor of Science in Computer Science, Stanford University, 2018-2022

            Skills: Python, React, PostgreSQL, Docker, Kubernetes, AWS

            Experience:
            Software Engineer at Google Cloud, Jan 2020 - Present
            - Developed machine learning models using TensorFlow
            - Built microservices with Python and FastAPI
        "#;

        let entities = engine.extract(text);
        eprintln!("Resume entities: {:?}", entities);

        assert!(entities.iter().any(|e| e.label == EntityLabel::Person), "Missing Person");
        assert!(entities.iter().any(|e| e.label == EntityLabel::Email), "Missing Email");
        assert!(entities.iter().any(|e| e.label == EntityLabel::Phone), "Missing Phone");
        assert!(entities.iter().any(|e| e.label == EntityLabel::Url), "Missing URL");
        assert!(entities.iter().any(|e| e.label == EntityLabel::Location), "Missing Location");
        assert!(entities.iter().any(|e| e.label == EntityLabel::Degree), "Missing Degree");
        assert!(entities.iter().any(|e| e.label == EntityLabel::Skill), "Missing Skill");
        assert!(entities.iter().any(|e| e.label == EntityLabel::Org), "Missing Org");
        assert!(entities.iter().any(|e| e.label == EntityLabel::Date), "Missing Date");
    }

    #[test]
    fn test_location_keyword_direct() {
        let engine = NerEngine::new();
        // Verify the HashSet actually contains "san francisco"
        let _kw = "san francisco".to_string();
        // Access via reflection - we know it's there from grep, but let's verify at runtime
        // by checking if a known location extract works
        let entities = engine.extract("I live in San Francisco.");
        let locs: Vec<_> = entities.iter().filter(|e| e.label == EntityLabel::Location).collect();
        assert!(!locs.is_empty(), "No location found in 'I live in San Francisco.' Entities: {:?}", entities);
    }
}
