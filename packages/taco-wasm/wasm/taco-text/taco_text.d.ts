/* tslint:disable */
/* eslint-disable */

/**
 * WASM-accessible NER engine
 */
export class NerEngineWasm {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Extract entities from text
     */
    extract(text: string): any;
    /**
     * Extract entities of a specific type
     */
    extractByType(text: string, label_str: string): any;
    /**
     * Extract dates from text
     */
    extractDates(text: string): any;
    /**
     * Extract skills from text
     */
    extractSkills(text: string): any;
    constructor();
}

/**
 * WASM-accessible phrase extractor
 */
export class PhraseExtractorWasm {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Extract phrases from tagged tokens
     */
    extract(tagged_tokens: any): any;
    /**
     * Extract only skill-relevant phrases
     */
    extractSkills(tagged_tokens: any): any;
    constructor();
}

/**
 * WASM-accessible POS tagger
 */
export class PosTaggerWasm {
    free(): void;
    [Symbol.dispose](): void;
    constructor();
    /**
     * Tag a list of tokens
     */
    tag(tokens: string[]): any;
    /**
     * Tag a single token
     */
    tagToken(token: string): any;
}

export class SimilarityCalculator {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Calculate Dice coefficient between two texts
     */
    static dice(text_a: string, text_b: string): number;
    /**
     * Calculate Jaccard similarity between two texts
     * Returns a value between 0.0 and 1.0
     */
    static jaccard(text_a: string, text_b: string): number;
    /**
     * Calculate Levenshtein distance between two strings
     */
    static levenshteinDistance(a: string, b: string): number;
    /**
     * Calculate normalized Levenshtein similarity (0.0 to 1.0)
     */
    static levenshteinSimilarity(a: string, b: string): number;
    /**
     * Calculate Overlap coefficient between two texts
     */
    static overlap(text_a: string, text_b: string): number;
}

/**
 * WASM-accessible taxonomy matcher
 */
export class TaxonomyMatcherWasm {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Compare two skill sets: returns { shared, onlyA, onlyB }
     */
    compareSkillSets(skills_a: string[], skills_b: string[]): any;
    /**
     * Calculate coverage of taxonomy
     */
    coverage(skills: string[]): number;
    /**
     * Create matcher from a custom taxonomy JSON
     */
    static fromTaxonomy(taxonomy_json: string): TaxonomyMatcherWasm;
    /**
     * Get gap nodes (unmatched taxonomy entries)
     */
    gaps(skills: string[]): any;
    /**
     * Get grouped matches by parent category
     */
    groupedMatches(skills: string[]): any;
    /**
     * Match a single skill string
     */
    matchSkill(skill: string): any;
    /**
     * Match multiple skills
     */
    matchSkills(skills: string[]): any;
    /**
     * Create matcher with built-in IT/Software taxonomy
     */
    constructor();
    /**
     * Set matching threshold (0.0-1.0)
     */
    set_threshold(threshold: number): void;
}

/**
 * Configuration for text processing operations
 */
export class TextConfig {
    free(): void;
    [Symbol.dispose](): void;
    constructor();
    language: string;
    lowercase: boolean;
    max_token_length: number;
    min_token_length: number;
    remove_punctuation: boolean;
    stem: boolean;
}

/**
 * Main text processor that combines all text operations
 */
export class TextProcessor {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Add a document to the TF-IDF corpus
     */
    addDocument(id: string, text: string): void;
    /**
     * Calculate TF-IDF scores for a document
     */
    calculateTfIdf(text: string): any;
    /**
     * Clear the TF-IDF corpus
     */
    clearCorpus(): void;
    /**
     * Compare two skill sets using taxonomy alignment
     * Returns { shared, onlyA, onlyB }
     */
    compareSkillSets(skills_a: string[], skills_b: string[]): any;
    /**
     * Get corpus statistics
     */
    corpusStats(): any;
    /**
     * Extract dates (entity type) from text
     */
    extractDateEntities(text: string): any;
    /**
     * Extract named entities from text
     */
    extractEntities(text: string): any;
    /**
     * Extract keywords from text
     */
    extractKeywords(text: string, top_k: number): any;
    /**
     * Extract phrases from text using POS patterns
     */
    extractPhrases(text: string): any;
    /**
     * Extract skills (entity type) from text
     */
    extractSkillEntities(text: string): any;
    /**
     * Extract skill-relevant phrases from text
     */
    extractSkillPhrases(text: string): any;
    /**
     * Find similar documents using TF-IDF
     */
    findSimilar(text: string, top_k: number): any;
    /**
     * Match a list of skills against the built-in taxonomy
     */
    matchTaxonomy(skills: string[]): any;
    constructor(config?: TextConfig | null);
    /**
     * Normalize text (lowercase, remove extra spaces, etc.)
     */
    normalize(text: string): string;
    /**
     * Tag text with part-of-speech labels
     */
    posTag(text: string): any;
    /**
     * Remove stopwords from text
     */
    removeStopwords(text: string): string;
    /**
     * Calculate taxonomy coverage for a skill set
     */
    taxonomyCoverage(skills: string[]): number;
    /**
     * Tokenize text into individual tokens
     */
    tokenize(text: string): any;
    /**
     * Calculate word frequency
     */
    wordFrequency(text: string): any;
}

/**
 * Utility functions for text processing
 */
export class TextUtils {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Count alphanumeric characters
     */
    static alphanumericCount(text: string): number;
    /**
     * Count characters in text
     */
    static charCount(text: string): number;
    /**
     * Detect if text contains HTML
     */
    static containsHtml(text: string): boolean;
    /**
     * Calculate reading time in minutes (approx 200 words per minute)
     */
    static readingTimeMinutes(text: string): number;
    /**
     * Strip HTML tags from text (basic implementation)
     */
    static stripHtml(text: string): string;
    /**
     * Truncate text to a maximum length with ellipsis
     */
    static truncate(text: string, max_len: number): string;
    /**
     * Count words in text
     */
    static wordCount(text: string): number;
}

/**
 * Initialize the text processing module
 */
export function start(): void;
