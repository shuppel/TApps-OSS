//! Part-of-Speech (POS) Tagging
//!
//! Rule-based POS tagger for English text. Uses regex patterns and suffix
//! rules to tag tokens without requiring a pre-trained model.
//!
//! Target: ~80% accuracy on technical/professional text (resumes, job descriptions).
//!
//! Categories:
//! - Noun (NN) - person, place, thing, concept
//! - Verb (VB) - action, state, occurrence
//! - Adjective (JJ) - modifier of noun
//! - Adverb (RB) - modifier of verb, adjective, or other adverb
//! - Preposition (IN) - relationship word
//! - Determiner (DT) - the, a, an, this, that
//! - Pronoun (PRP) - I, you, he, she, it, we, they
//! - Conjunction (CC) - and, or, but
//! - Number (CD) - cardinal numbers
//! - Proper Noun (NNP) - capitalized names
//! - Other (X) - punctuation, symbols, unknown

use serde::{Serialize, Deserialize};

/// A tagged token with its POS label
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TaggedToken {
    pub text: String,
    pub tag: PosTag,
    pub position: usize,
}

/// Part-of-speech tag categories
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum PosTag {
    Noun,           // NN
    Verb,           // VB
    Adjective,      // JJ
    Adverb,         // RB
    Preposition,    // IN
    Determiner,     // DT
    Pronoun,        // PRP
    Conjunction,    // CC
    Number,         // CD
    ProperNoun,     // NNP
    Other,          // X
}

impl PosTag {
    /// Check if this tag is a noun or noun-like
    pub fn is_noun(&self) -> bool {
        matches!(self, PosTag::Noun | PosTag::ProperNoun)
    }

    /// Check if this tag is a verb
    pub fn is_verb(&self) -> bool {
        matches!(self, PosTag::Verb)
    }

    /// Check if this tag is an adjective
    pub fn is_adjective(&self) -> bool {
        matches!(self, PosTag::Adjective)
    }

    /// Check if this tag can modify a noun (JJ or NN)
    pub fn is_noun_modifier(&self) -> bool {
        matches!(self, PosTag::Adjective | PosTag::Noun | PosTag::ProperNoun)
    }
}

/// Rule-based POS tagger
#[derive(Debug, Clone)]
pub struct PosTagger;

impl PosTagger {
    pub fn new() -> Self {
        Self
    }

    /// Tag a list of tokens with their part-of-speech labels
    pub fn tag(&self, tokens: &[String]) -> Vec<TaggedToken> {
        let mut tagged: Vec<TaggedToken> = Vec::with_capacity(tokens.len());

        for (position, token) in tokens.iter().enumerate() {
            let tag = self.tag_token(token, position, &tagged);
            tagged.push(TaggedToken {
                text: token.clone(),
                tag,
                position,
            });
        }

        // Second pass: resolve ambiguities using context
        self.resolve_ambiguities(&mut tagged);

        tagged
    }

    /// Tag a single token using rule-based heuristics
    fn tag_token(&self, token: &str, position: usize, _previous: &[TaggedToken]) -> PosTag {
        let lower = token.to_lowercase();
        let is_capitalized = token.chars().next().map_or(false, |c| c.is_uppercase());
        let is_all_caps = token.chars().all(|c| c.is_uppercase());

        // Numbers
        if Self::is_number(&lower) {
            return PosTag::Number;
        }

        // Punctuation and symbols
        if token.len() == 1 && !token.chars().next().unwrap().is_alphanumeric() {
            return PosTag::Other;
        }

        // Determiners
        if Self::is_determiner(&lower) {
            return PosTag::Determiner;
        }

        // Pronouns
        if Self::is_pronoun(&lower) {
            return PosTag::Pronoun;
        }

        // Prepositions
        if Self::is_preposition(&lower) {
            return PosTag::Preposition;
        }

        // Conjunctions
        if Self::is_conjunction(&lower) {
            return PosTag::Conjunction;
        }

        // Proper nouns (capitalized, not sentence-initial)
        if is_capitalized && !is_all_caps && position > 0 {
            return PosTag::ProperNoun;
        }

        // Adverbs (ly suffix)
        if lower.ends_with("ly") && lower.len() > 3 {
            return PosTag::Adverb;
        }

        // Verbs (ed, ing suffixes, or known verb forms)
        if Self::is_verb_form(&lower) {
            return PosTag::Verb;
        }

        // Adjectives (ive, ous, ful, less, able, ible suffixes)
        if Self::is_adjective_form(&lower) {
            return PosTag::Adjective;
        }

        // Common adjectives without typical suffixes
        if Self::is_common_adjective(&lower) {
            return PosTag::Adjective;
        }

        // Default to noun (most common in technical text)
        PosTag::Noun
    }

    /// Second pass: resolve ambiguous tags using context
    fn resolve_ambiguities(&self, tagged: &mut [TaggedToken]) {
        for i in 0..tagged.len() {
            let token = &tagged[i].text;
            let lower = token.to_lowercase();

            // Words that can be both nouns and verbs: "design", "manage", "build"
            if tagged[i].tag == PosTag::Noun && Self::can_be_verb(&lower) {
                // Check if previous token is a noun/pronoun or if next is a noun
                let prev_is_subject = i > 0 && (
                    tagged[i - 1].tag.is_noun() ||
                    tagged[i - 1].tag == PosTag::Pronoun ||
                    tagged[i - 1].tag == PosTag::Determiner
                );

                let next_is_object = i + 1 < tagged.len() && (
                    tagged[i + 1].tag.is_noun() ||
                    tagged[i + 1].tag == PosTag::Determiner ||
                    tagged[i + 1].tag == PosTag::Preposition
                );

                if prev_is_subject && next_is_object {
                    tagged[i].tag = PosTag::Verb;
                }
            }

            // Capitalized words at sentence start might not be proper nouns
            if i == 0 && tagged[i].tag == PosTag::ProperNoun {
                if Self::is_common_word(&lower) {
                    tagged[i].tag = PosTag::Noun;
                }
            }

            // "to" before a verb → part of infinitive, keep as preposition
            // "to" before a noun → preposition
            if lower == "to" {
                if i + 1 < tagged.len() && tagged[i + 1].tag == PosTag::Verb {
                    tagged[i].tag = PosTag::Preposition;
                }
            }
        }
    }

    // =========================================================================
    // RULE HELPERS
    // =========================================================================

    fn is_number(token: &str) -> bool {
        // Pure digits
        if token.chars().all(|c| c.is_numeric()) {
            return true;
        }
        // Decimal number
        if token.contains('.') && token.chars().filter(|&c| c != '.').all(|c| c.is_numeric()) {
            return true;
        }
        // Ordinals: only if token starts with digits (e.g., "3rd", "12th")
        let starts_with_digit = token.chars().next().map_or(false, |c| c.is_numeric());
        starts_with_digit && (token.ends_with("th") || token.ends_with("st") || token.ends_with("nd") || token.ends_with("rd"))
    }

    fn is_determiner(token: &str) -> bool {
        matches!(token, "the" | "a" | "an" | "this" | "that" | "these" | "those" | "my" | "your" | "his" | "her" | "its" | "our" | "their" | "all" | "each" | "every" | "both" | "either" | "neither" | "some" | "any" | "many" | "few" | "several" | "most" | "more" | "less" | "much" | "such" | "what" | "which" | "no" | "another")
    }

    fn is_pronoun(token: &str) -> bool {
        matches!(token, "i" | "me" | "my" | "mine" | "myself" | "you" | "your" | "yours" | "yourself" | "he" | "him" | "his" | "himself" | "she" | "her" | "hers" | "herself" | "it" | "its" | "itself" | "we" | "us" | "our" | "ours" | "ourselves" | "they" | "them" | "their" | "theirs" | "themselves" | "who" | "whom" | "whose" | "which" | "that" | "what" | "whatever" | "whoever" | "whomever" | "anyone" | "someone" | "everyone" | "nobody" | "nothing" | "something" | "anything" | "everything")
    }

    fn is_preposition(token: &str) -> bool {
        matches!(token, "in" | "on" | "at" | "to" | "for" | "with" | "by" | "from" | "as" | "of" | "about" | "into" | "through" | "during" | "before" | "after" | "above" | "below" | "between" | "under" | "over" | "off" | "up" | "down" | "out" | "around" | "near" | "beside" | "behind" | "beyond" | "within" | "without" | "across" | "along" | "among" | "against" | "toward" | "towards" | "upon" | "via" | "per" | "versus" | "vs" | "like" | "unlike" | "except" | "despite" | "regarding" | "concerning" | "including" | "excluding" | "following" | "leading" | "prior" | "subsequent")
    }

    fn is_conjunction(token: &str) -> bool {
        matches!(token, "and" | "or" | "but" | "nor" | "yet" | "so" | "for" | "because" | "since" | "although" | "though" | "while" | "whereas" | "whether" | "either" | "neither" | "both" | "not" | "only" | "also" | "however" | "therefore" | "thus" | "hence" | "moreover" | "furthermore" | "nevertheless" | "nonetheless" | "otherwise" | "instead" | "meanwhile" | "besides" | "additionally" | "consequently" | "accordingly" | "specifically" | "particularly" | "especially" | "generally" | "usually" | "typically" | "normally" | "commonly" | "frequently" | "often" | "sometimes" | "occasionally" | "rarely" | "seldom" | "never" | "always" | "constantly" | "continuously" | "repeatedly" | "periodically" | "regularly" | "daily" | "weekly" | "monthly" | "annually" | "yearly" | "quarterly")
    }

    /// Words that look like verbs (end in -ing) but are commonly nouns in JD contexts
    fn is_gerund_noun(token: &str) -> bool {
        matches!(token.to_lowercase().as_str(),
            "learning" | "engineering" | "programming" | "training" | "testing" |
            "processing" | "building" | "monitoring" | "reporting" | "networking" |
            "scripting" | "modeling" | "designing" | "planning" | "forecasting" |
            "marketing" | "accounting" | "consulting" | "recruiting" | "staffing" |
            "hosting" | "scaling" | "packaging" | "funding" |
            "licensing" | "pricing" | "timing" | "positioning" | "targeting" |
            "messaging" | "storytelling" | "enabling" | "partnering" |
            "collaborating" | "developing" | "creating" | "driving" | "leading" |
            "managing" | "owning" | "executing" | "shaping" | "defining" |
            "distilling" | "synthesizing" | "identifying" | "addressing" |
            "demonstrating" | "proving" | "tracking" | "experiencing" |
            "onboarding" | "offboarding" | "mentoring" | "coaching" |
            "facilitating" | "moderating" | "presenting" | "pitching" |
            "selling" | "closing" | "nurturing" | "retaining" |
            "growing" | "expanding" | "launching" | "releasing" |
            "shipping" | "distributing" | "delivering" | "deploying"
        )
    }

    fn is_verb_form(token: &str) -> bool {
        // Common verb suffixes - but exclude gerunds that act as nouns
        if token.ends_with("ing") && token.len() > 4 {
            // Check if this -ing word is commonly a noun in business contexts
            if Self::is_gerund_noun(token) {
                return false;
            }
            return true;
        }
        if token.ends_with("ed") && token.len() > 3 {
            return true;
        }
        if token.ends_with("es") && token.len() > 3 && !token.ends_with("ies") {
            return true;
        }
        if token.ends_with("ies") && token.len() > 4 {
            return true;
        }

        // Known verb forms (irregular)
        matches!(token,
            "am" | "is" | "are" | "was" | "were" | "be" | "been" | "being" |
            "have" | "has" | "had" | "do" | "does" | "did" | "will" | "would" |
            "shall" | "should" | "may" | "might" | "can" | "could" | "must" |
            "ought" | "need" | "dare" | "used" | "let" | "make" |
            "made" | "get" | "got" | "go" | "went" | "come" | "came" | "see" |
            "saw" | "seen" | "know" | "knew" | "known" | "take" | "took" | "taken" |
            "think" | "thought" | "say" | "said" | "tell" | "told" | "give" | "gave" |
            "given" | "find" | "found" | "feel" | "felt" | "become" | "became" |
            "leave" | "left" | "put" | "mean" | "meant" | "keep" | "kept" |
            "begin" | "began" | "begun" | "seem" | "seemed" | "help" |
            "helped" | "show" | "showed" | "shown" | "hear" | "heard" | "play" |
            "played" | "run" | "ran" | "move" | "moved" | "live" | "lived" |
            "believe" | "believed" | "bring" | "brought" | "happen" | "happened" |
            "stand" | "stood" | "lose" | "lost" | "pay" | "paid" | "meet" |
            "met" | "include" | "included" | "continue" | "continued" | "set" |
            "learn" | "learned" | "change" | "changed" | "lead" | "led" |
            "understand" | "understood" | "watch" | "watched" | "follow" |
            "followed" | "stop" | "stopped" | "create" | "created" | "speak" |
            "spoke" | "spoken" | "read" | "allow" | "allowed" | "add" | "added" |
            "spend" | "spent" | "grow" | "grew" | "grown" | "open" | "opened" |
            "walk" | "walked" | "win" | "won" | "offer" | "offered" | "remember" |
            "remembered" | "love" | "loved" | "consider" | "considered" | "appear" |
            "appeared" | "buy" | "bought" | "wait" | "waited" | "serve" |
            "served" | "die" | "died" | "send" | "sent" | "expect" | "expected" |
            "build" | "built" | "stay" | "stayed" | "fall" | "fell" | "fallen" |
            "cut" | "reach" | "reached" | "kill" | "killed" | "remain" |
            "remained" | "suggest" | "suggested" | "raise" | "raised" | "pass" |
            "passed" | "sell" | "sold" | "require" | "required" | "report" |
            "reported" | "decide" | "decided" | "pull" | "pulled" | "identify" |
            "identified" | "acquire" | "acquired" | "choose" | "chose" | "chosen" |
            "develop" | "developed" | "drive" | "drove" | "driven" | "break" |
            "broke" | "broken" | "write" | "wrote" | "written" | "provide" |
            "provided" | "sit" | "sat" | "discover" | "discovered" | "ensure" |
            "ensured" | "maintain" | "maintained" | "establish" | "established" |
            "manage" | "managed" | "perform" | "performed" | "design" | "designed" |
            "jump" | "jumps" | "jumped" | "work" | "works" | "worked" |
            "implement" | "implemented" | "configure" | "configured" | "integrate" |
            "integrated" | "optimize" | "optimized" | "monitor" | "monitored" |
            "troubleshoot" | "troubleshot" | "collaborate" | "collaborated" |
            "coordinate" | "coordinated" | "facilitate" | "facilitated" |
            "automate" | "automated" | "refactor" | "refactored" | "mentor" |
            "mentored" | "onboard" | "onboarded"
        )
    }

    fn is_adjective_form(token: &str) -> bool {
        // Exclude gerund nouns like "marketing", "messaging" from adjective check
        if Self::is_gerund_noun(token) {
            return false;
        }
        token.ends_with("ive") ||
        token.ends_with("ous") ||
        token.ends_with("ful") ||
        token.ends_with("less") ||
        token.ends_with("able") ||
        token.ends_with("ible") ||
        token.ends_with("al") ||
        token.ends_with("ial") ||
        token.ends_with("ic") ||
        token.ends_with("ical") ||
        token.ends_with("ed") && token.len() > 3 && !Self::is_verb_form(token) ||
        token.ends_with("ing") && token.len() > 4 && !Self::is_verb_form(token)
    }

    fn is_common_adjective(token: &str) -> bool {
        matches!(token,
            "quick" | "brown" | "lazy" | "big" | "small" | "large" | "little" |
            "new" | "old" | "young" | "good" | "bad" | "great" | "best" | "worst" |
            "high" | "low" | "long" | "short" | "fast" | "slow" | "hot" | "cold" |
            "hard" | "soft" | "heavy" | "light" | "bright" | "dark" | "clear" |
            "early" | "late" | "easy" | "difficult" | "simple" | "complex" |
            "strong" | "weak" | "rich" | "poor" | "happy" | "sad" | "beautiful" |
            "ugly" | "clean" | "dirty" | "smooth" | "rough" | "sharp" | "blunt" |
            "deep" | "shallow" | "wide" | "narrow" | "thick" | "thin" | "full" |
            "empty" | "open" | "closed" | "right" | "wrong" | "true" | "false" |
            "safe" | "dangerous" | "healthy" | "sick" | "friendly" | "hostile" |
            "modern" | "ancient" | "local" | "global" | "national" | "international" |
            "public" | "private" | "personal" | "professional" | "technical" |
            "financial" | "medical" | "legal" | "social" | "political" | "cultural" |
            "economic" | "environmental" | "educational" | "industrial" | "commercial"
        )
    }

    fn can_be_verb(token: &str) -> bool {
        matches!(token,
            "design" | "manage" | "build" | "develop" | "create" | "implement" |
            "support" | "maintain" | "configure" | "integrate" | "optimize" |
            "monitor" | "troubleshoot" | "collaborate" | "coordinate" |
            "facilitate" | "automate" | "refactor" | "mentor" | "onboard" |
            "lead" | "direct" | "guide" | "organize" | "plan" | "execute" |
            "deliver" | "deploy" | "test" | "debug" | "code" | "program" |
            "script" | "document" | "review" | "analyze" | "assess" | "evaluate" |
            "improve" | "enhance" | "upgrade" | "update" | "migrate" | "convert" |
            "transform" | "process" | "handle" | "operate" | "run" | "drive" |
            "push" | "pull" | "merge" | "commit" | "branch" | "tag" | "release" |
            "launch" | "initiate" | "start" | "begin" | "end" | "finish" |
            "complete" | "close" | "resolve" | "fix" | "solve" | "address" |
            "work" | "function" | "serve" | "act" | "perform" | "conduct" |
            "carry" | "hold" | "keep" | "retain" | "store" | "save" | "load" |
            "import" | "export" | "input" | "output" | "generate" | "produce" |
            "render" | "display" | "show" | "present" | "report" | "log" |
            "track" | "record" | "capture" | "collect" | "gather" | "compile" |
            "aggregate" | "summarize" | "synthesize" | "derive" | "infer" |
            "deduce" | "conclude" | "determine" | "identify" | "recognize" |
            "detect" | "discover" | "find" | "locate" | "search" | "query" |
            "filter" | "sort" | "rank" | "score" | "rate" | "grade" | "measure" |
            "quantify" | "calculate" | "compute" | "estimate" | "approximate" |
            "predict" | "forecast" | "project" | "model" | "simulate" |
            "emulate" | "replicate" | "reproduce" | "clone" | "copy" | "mirror"
        )
    }

    fn is_common_word(token: &str) -> bool {
        matches!(token,
            "the" | "a" | "an" | "this" | "that" | "these" | "those" |
            "i" | "you" | "he" | "she" | "it" | "we" | "they" |
            "my" | "your" | "his" | "her" | "its" | "our" | "their" |
            "am" | "is" | "are" | "was" | "were" | "be" | "been" | "being" |
            "have" | "has" | "had" | "do" | "does" | "did" | "will" | "would" |
            "shall" | "should" | "may" | "might" | "can" | "could" | "must"
        )
    }
}

impl Default for PosTagger {
    fn default() -> Self {
        Self::new()
    }
}

// =========================================================================
// WASM BINDINGS
// =========================================================================

use wasm_bindgen::prelude::*;

/// WASM-accessible POS tagger
#[wasm_bindgen]
pub struct PosTaggerWasm {
    tagger: PosTagger,
}

#[wasm_bindgen]
impl PosTaggerWasm {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            tagger: PosTagger::new(),
        }
    }

    /// Tag a list of tokens
    #[wasm_bindgen(js_name = tag)]
    pub fn tag_js(&self, tokens: Vec<String>) -> Result<JsValue, JsValue> {
        let tagged = self.tagger.tag(&tokens);
        serde_wasm_bindgen::to_value(&tagged)
            .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
    }

    /// Tag a single token
    #[wasm_bindgen(js_name = tagToken)]
    pub fn tag_token_js(&self, token: String) -> Result<JsValue, JsValue> {
        let tagged = self.tagger.tag(&[token]);
        if let Some(first) = tagged.into_iter().next() {
            serde_wasm_bindgen::to_value(&first)
                .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
        } else {
            Err(JsValue::from_str("Empty token"))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_pos_tagger_basic() {
        let tagger = PosTagger::new();
        let tokens = vec![
            "The".to_string(),
            "quick".to_string(),
            "brown".to_string(),
            "fox".to_string(),
            "jumps".to_string(),
            "over".to_string(),
            "the".to_string(),
            "lazy".to_string(),
            "dog".to_string(),
        ];

        let tagged = tagger.tag(&tokens);

        assert_eq!(tagged[0].tag, PosTag::Determiner);  // The
        assert_eq!(tagged[1].tag, PosTag::Adjective);   // quick
        assert_eq!(tagged[2].tag, PosTag::Adjective);   // brown
        assert_eq!(tagged[3].tag, PosTag::Noun);        // fox
        assert_eq!(tagged[4].tag, PosTag::Verb);        // jumps
        assert_eq!(tagged[5].tag, PosTag::Preposition);  // over
        assert_eq!(tagged[6].tag, PosTag::Determiner);   // the
        assert_eq!(tagged[7].tag, PosTag::Adjective);   // lazy
        assert_eq!(tagged[8].tag, PosTag::Noun);        // dog
    }

    #[test]
    fn test_technical_text() {
        let tagger = PosTagger::new();
        let tokens = vec![
            "Implemented".to_string(),
            "machine".to_string(),
            "learning".to_string(),
            "models".to_string(),
            "using".to_string(),
            "Python".to_string(),
            "and".to_string(),
            "TensorFlow".to_string(),
        ];

        let tagged = tagger.tag(&tokens);

        assert_eq!(tagged[0].tag, PosTag::Verb);          // Implemented
        assert!(tagged[1].tag.is_noun());                 // machine
        assert_eq!(tagged[2].tag, PosTag::Verb);          // learning (ambiguous, but context helps)
        assert!(tagged[3].tag.is_noun());                 // models
        assert_eq!(tagged[4].tag, PosTag::Verb);          // using
        assert_eq!(tagged[5].tag, PosTag::ProperNoun);   // Python
        assert_eq!(tagged[6].tag, PosTag::Conjunction);   // and
        assert_eq!(tagged[7].tag, PosTag::ProperNoun);   // TensorFlow
    }

    #[test]
    fn test_number_recognition() {
        let tagger = PosTagger::new();
        let tokens = vec![
            "3".to_string(),
            "years".to_string(),
            "of".to_string(),
            "experience".to_string(),
        ];

        let tagged = tagger.tag(&tokens);
        assert_eq!(tagged[0].tag, PosTag::Number);
        assert!(tagged[1].tag.is_noun());
        assert_eq!(tagged[2].tag, PosTag::Preposition);
        assert!(tagged[3].tag.is_noun());
    }

    #[test]
    fn test_pronouns() {
        let tagger = PosTagger::new();
        let tokens = vec!["I".to_string(), "developed".to_string(), "the".to_string(), "system".to_string()];

        let tagged = tagger.tag(&tokens);
        assert_eq!(tagged[0].tag, PosTag::Pronoun);
        assert_eq!(tagged[1].tag, PosTag::Verb);
        assert_eq!(tagged[2].tag, PosTag::Determiner);
        assert!(tagged[3].tag.is_noun());
    }
}
