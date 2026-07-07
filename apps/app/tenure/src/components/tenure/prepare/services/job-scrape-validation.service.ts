/**
 * Job Scrape Validation Service
 *
 * Uses taco-text WASM to validate scraped job descriptions:
 * - Entity extraction (skills, orgs, dates, degrees)
 * - Keyword extraction
 * - HTML artifact detection
 * - Quality scoring
 *
 * ARCHITECTURAL NOTE: The `detectAndCleanHtmlArtifacts` function below mirrors
 * the backend `cleanHtml` in `functions/api/jobs/scrape.ts`. They cannot be
 * shared because the backend runs in a Cloudflare Worker (functions/) and the
 * frontend runs in a Vite-bundled browser app (src/). The build systems are
 * separate — importing across the boundary would break both bundles. If you
 * change one, change the other. The canonical implementation lives in the
 * backend; the frontend version is a defensive safety net.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { extractEntities, extractKeywords } from '@/lib/wasm/text';
import type { Entity, KeywordResult } from '@/lib/wasm/text';
import { logger } from '@shared/auth'

const log = logger.create('JobScrapeValidation');

export interface ScrapeValidationResult {
  quality: 'excellent' | 'good' | 'poor';
  qualityLabel: string;
  htmlArtifactsDetected: boolean;
  artifactCount: number;
  cleanedDescription: string;
  originalDescription: string;
  entityCount: number;
  skillEntities: string[];
  dateEntities: string[];
  orgEntities: string[];
  degreeEntities: string[];
  topKeywords: KeywordResult[];
  wordCount: number;
  warnings: string[];
}

/**
 * Validate a scraped job description using taco-text WASM.
 * Returns quality assessment + cleaned text + extracted intelligence.
 */
export async function validateScrapedJob(description: string): Promise<ScrapeValidationResult> {
  // Phase 1: Frontend HTML artifact safety net
  const { hasArtifacts, artifactCount, cleaned } = detectAndCleanHtmlArtifacts(description);
  const workingText = cleaned;

  // Phase 2: Extract entities via taco-text WASM
  let entities: Entity[] = [];
  let keywords: KeywordResult[] = [];
  try {
    [entities, keywords] = await Promise.all([
      extractEntities(workingText),
      extractKeywords(workingText, 10),
    ]);
  } catch (err) {
    log.warn('WASM text extraction failed, falling back to basic validation', err);
    // Fallback: basic word count + artifact check only
  }

  // Phase 3: Categorize entities
  const skillEntities = entities
    .filter((e) => e.label === 'SKILL')
    .map((e) => e.text)
    .filter((v, i, a) => a.indexOf(v) === i); // dedupe

  const dateEntities = entities
    .filter((e) => e.label === 'DATE')
    .map((e) => e.text)
    .filter((v, i, a) => a.indexOf(v) === i);

  const orgEntities = entities
    .filter((e) => e.label === 'ORG')
    .map((e) => e.text)
    .filter((v, i, a) => a.indexOf(v) === i);

  const degreeEntities = entities
    .filter((e) => e.label === 'DEGREE')
    .map((e) => e.text)
    .filter((v, i, a) => a.indexOf(v) === i);

  // Phase 4: Calculate quality score
  const wordCount = workingText
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
  const totalEntities = entities.length;

  let quality: 'excellent' | 'good' | 'poor';
  let qualityLabel: string;
  const warnings: string[] = [];

  if (hasArtifacts && artifactCount > 5) {
    warnings.push('HTML artifacts detected in scraped text. We cleaned them, but please review.');
  } else if (hasArtifacts) {
    warnings.push('Minor formatting artifacts were removed.');
  }

  if (wordCount < 50) {
    warnings.push('Very short job description. The page may require JavaScript to load.');
  }

  if (totalEntities === 0 && wordCount > 0) {
    warnings.push(
      'Could not extract structured data. The text may be garbled or from an unsupported page layout.'
    );
  }

  // Quality rules
  if (totalEntities >= 10 && !hasArtifacts && wordCount >= 200) {
    quality = 'excellent';
    qualityLabel = 'Excellent';
  } else if (totalEntities >= 5 && wordCount >= 100) {
    quality = 'good';
    qualityLabel = 'Good';
  } else if (wordCount >= 50) {
    quality = 'good';
    qualityLabel = 'Fair';
  } else {
    quality = 'poor';
    qualityLabel = 'Poor';
    warnings.push('The scraped text appears to be of low quality. Consider pasting manually.');
  }

  return {
    quality,
    qualityLabel,
    htmlArtifactsDetected: hasArtifacts,
    artifactCount,
    cleanedDescription: workingText,
    originalDescription: description,
    entityCount: totalEntities,
    skillEntities,
    dateEntities,
    orgEntities,
    degreeEntities,
    topKeywords: keywords.slice(0, 5),
    wordCount,
    warnings,
  };
}

/**
 * Detect and clean remaining HTML artifacts that the backend scraper may have missed.
 * Uses the same robust tag-stripping approach as the backend's cleanHtml.
 */
function detectAndCleanHtmlArtifacts(text: string): {
  hasArtifacts: boolean;
  artifactCount: number;
  cleaned: string;
} {
  let cleaned = text;

  // Count artifacts BEFORE cleaning
  const tagMatches = (cleaned.match(/<[^>]*>/g) || []).length;
  const entityMatches = (cleaned.match(/&\w+;|&#\d+;|&#x[0-9a-f]+;/gi) || []).length;
  const artifactCount = tagMatches + entityMatches;

  if (artifactCount === 0) {
    return { hasArtifacts: false, artifactCount: 0, cleaned };
  }

  // === STEP 1: Remove unwanted blocks entirely ===
  const unwantedBlocks = ['script', 'style', 'noscript', 'iframe', 'svg', 'canvas', 'template'];
  for (const tag of unwantedBlocks) {
    const re = new RegExp(`<${tag}\\b[\\s\\S]{0,5000}?</${tag}>`, 'gi');
    cleaned = cleaned.replace(re, ' ');
  }

  // === STEP 2: Convert structural closing tags to newlines ===
  cleaned = cleaned.replace(/<\/p\s*>/gi, '\n\n');
  cleaned = cleaned.replace(/<\/div\s*>/gi, '\n');
  cleaned = cleaned.replace(/<\/section\s*>/gi, '\n');
  cleaned = cleaned.replace(/<\/article\s*>/gi, '\n');
  cleaned = cleaned.replace(/<\/main\s*>/gi, '\n');
  cleaned = cleaned.replace(/<\/details\s*>/gi, '\n');
  cleaned = cleaned.replace(/<\/summary\s*>/gi, '\n');
  cleaned = cleaned.replace(/<\/h[1-6]\s*>/gi, '\n\n');
  cleaned = cleaned.replace(/<\/tr\s*>/gi, '\n');
  cleaned = cleaned.replace(/<\/(td|th)\s*>/gi, ' ');
  cleaned = cleaned.replace(/<\/blockquote\s*>/gi, '\n\n');

  // === STEP 3: Convert <br> to newlines ===
  cleaned = cleaned.replace(/<br\s*\/?>/gi, '\n');

  // === STEP 4: Convert list items to bullets ===
  cleaned = cleaned.replace(/<li\b[^>]*>/gi, '\n  • ');
  cleaned = cleaned.replace(/<\/li\s*>/gi, '');
  cleaned = cleaned.replace(/<(ul|ol)\b[^>]*>/gi, '\n');
  cleaned = cleaned.replace(/<\/(ul|ol)\s*>/gi, '\n');

  // === STEP 5: Strip ALL remaining tags ===
  for (let pass = 0; pass < 5; pass++) {
    const before = cleaned;
    cleaned = cleaned.replace(/<[^>]*>/g, ' ');
    if (cleaned === before) break;
  }

  // === STEP 6: Decode entities ===
  cleaned = decodeHtmlEntities(cleaned);

  // === STEP 7: Normalize whitespace ===
  cleaned = cleaned.replace(/[ \t\u00A0]+/g, ' ');
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
  cleaned = cleaned
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('\n');

  return {
    hasArtifacts: true,
    artifactCount,
    cleaned: cleaned.trim(),
  };
}

function decodeHtmlEntities(text: string): string {
  const entities: Record<string, string> = {
    '&nbsp;': ' ',
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&#x27;': "'",
    '&#x2F;': '/',
    '&apos;': "'",
    '&mdash;': '—',
    '&ndash;': '–',
    '&bull;': '•',
    '&hellip;': '...',
    '&lsquo;': '\u2018',
    '&rsquo;': '\u2019',
    '&ldquo;': '\u201C',
    '&rdquo;': '\u201D',
    '&#8217;': "'",
    '&#8220;': '\u201C',
    '&#8221;': '\u201D',
    '&#8211;': '–',
    '&#8212;': '—',
    '&raquo;': '»',
    '&laquo;': '«',
    '&trade;': '™',
    '&copy;': '©',
    '&reg;': '®',
    '&euro;': '€',
    '&pound;': '£',
    '&yen;': '¥',
    '&cent;': '¢',
    '&minus;': '-',
    '&times;': '×',
    '&divide;': '÷',
    '&infin;': '∞',
    '&plusmn;': '±',
    '&frasl;': '/',
    '&percnt;': '%',
    '&num;': '#',
    '&commat;': '@',
  };

  let result = text;
  for (const [entity, replacement] of Object.entries(entities)) {
    result = result.split(entity).join(replacement);
  }

  result = result.replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
  result = result.replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));

  return result;
}

/**
 * Quick synchronous check for obvious HTML artifacts (use before async validation).
 */
export function hasObviousHtmlArtifacts(text: string): boolean {
  return /<[^>]+>/.test(text) || /&\w+;|&#\d+;/.test(text);
}
