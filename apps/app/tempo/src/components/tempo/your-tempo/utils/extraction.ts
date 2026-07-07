/**
 * Text Extraction Utilities
 *
 * Functions to extract structured data from journal text:
 * - Tags (#tagname syntax)
 * - Mentions (@[Name](id) syntax)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type { ExtractedTag, ExtractedMention, TagType, LedgerObjectType } from '../types';

// ============================================================================
// REGEX PATTERNS
// ============================================================================

/**
 * Regex to match @[Name](id) mention syntax (rich format)
 * Group 1: Name (display text)
 * Group 2: ID
 */
const MENTION_REGEX = /@\[([^\]]+)\]\(([^)]+)\)/g;

/**
 * Regex to match simple @name mention syntax (plain text format)
 * Group 1: Name (alphanumeric with hyphens/underscores)
 * Does NOT match the rich format @[Name](id)
 */
const SIMPLE_MENTION_REGEX = /@([a-zA-Z][a-zA-Z0-9_-]*)(?!\]|\()/g;

/**
 * Regex to match #tagname syntax
 * Group 1: Tag name (alphanumeric with hyphens/underscores)
 */
const TAG_REGEX = /#([a-zA-Z][a-zA-Z0-9_-]*)/g;

// ============================================================================
// TAG EXTRACTION
// ============================================================================

/**
 * Extract all tags from text content
 *
 * @param text - Raw text containing #tag syntax
 * @returns Array of extracted tags with counts
 */
export function extractTags(text: string): ExtractedTag[] {
  if (!text) return [];

  const tagCounts = new Map<string, number>();

  // Reset regex state
  TAG_REGEX.lastIndex = 0;

  let match;
  while ((match = TAG_REGEX.exec(text)) !== null) {
    const tagName = match[1].toLowerCase();
    const count = tagCounts.get(tagName) || 0;
    tagCounts.set(tagName, count + 1);
  }

  return Array.from(tagCounts.entries()).map(([name, count]) => ({
    name,
    type: inferTagType(name),
    count,
  }));
}

/**
 * Infer tag type from the tag name
 * Uses heuristics based on common patterns
 */
function inferTagType(tagName: string): TagType {
  const lower = tagName.toLowerCase();

  // Composition patterns (initiatives, projects)
  if (
    lower.startsWith('project-') ||
    lower.startsWith('proj-') ||
    lower.endsWith('-project') ||
    lower.startsWith('composition-') ||
    lower.endsWith('-composition') ||
    lower.includes('piece-') ||
    lower.includes('work-')
  ) {
    return 'composition';
  }

  // Collection patterns
  if (lower.startsWith('collection-') || lower.endsWith('-collection')) {
    return 'collection';
  }

  // Default to generic tag
  return 'tag';
}

/**
 * Extract unique tag names from text (simple array of strings)
 */
export function extractTagNames(text: string): string[] {
  return extractTags(text).map((t) => t.name);
}

// ============================================================================
// MENTION EXTRACTION
// ============================================================================

/**
 * Extract all mentions from text content
 *
 * @param text - Raw text containing @[Name](id) syntax
 * @returns Array of extracted mentions
 */
export function extractMentions(text: string): ExtractedMention[] {
  if (!text) return [];

  const mentions: ExtractedMention[] = [];
  const seenIds = new Set<string>();

  // Reset regex state
  MENTION_REGEX.lastIndex = 0;

  let match;
  while ((match = MENTION_REGEX.exec(text)) !== null) {
    const name = match[1];
    const id = match[2];

    // Deduplicate by ID
    if (!seenIds.has(id)) {
      seenIds.add(id);
      mentions.push({
        id,
        name,
        type: inferMentionType(id, name),
      });
    }
  }

  return mentions;
}

/**
 * Infer mention type from ID or name
 * In a real implementation, this would look up the entry in Ledger
 * For now, we use heuristics
 */
function inferMentionType(id: string, name: string): LedgerObjectType {
  const lower = name.toLowerCase();

  // Organization patterns
  if (
    lower.includes(' inc') ||
    lower.includes(' llc') ||
    lower.includes(' corp') ||
    lower.includes(' company') ||
    lower.includes(' team') ||
    lower.includes(' group') ||
    lower.includes(' department')
  ) {
    return 'organization';
  }

  // Event patterns
  if (
    lower.includes('meeting') ||
    lower.includes('conference') ||
    lower.includes('event') ||
    lower.includes('workshop') ||
    lower.includes('presentation') ||
    lower.includes('review')
  ) {
    return 'event';
  }

  // Place patterns
  if (
    lower.includes('office') ||
    lower.includes('room') ||
    lower.includes('building') ||
    lower.includes('location') ||
    lower.includes('site')
  ) {
    return 'place';
  }

  // Thing patterns (tools, products, etc.)
  if (
    lower.includes('tool') ||
    lower.includes('app') ||
    lower.includes('software') ||
    lower.includes('system') ||
    lower.includes('api')
  ) {
    return 'thing';
  }

  // Default to person (most common in debriefs)
  return 'person';
}

/**
 * Extract mention IDs from text (simple array of strings)
 */
export function extractMentionIds(text: string): string[] {
  return extractMentions(text).map((m) => m.id);
}

/** Extract simple @name mentions from plain text (for braindump textarea, not rich editor) */
export function extractSimpleMentionNames(text: string): string[] {
  if (!text) return [];

  const mentions = new Set<string>();
  const textWithoutRichMentions = text.replace(MENTION_REGEX, '');

  SIMPLE_MENTION_REGEX.lastIndex = 0; // Reset global regex state
  let match;
  while ((match = SIMPLE_MENTION_REGEX.exec(textWithoutRichMentions)) !== null) {
    mentions.add(match[1]);
  }

  return Array.from(mentions);
}

// ============================================================================
// COMBINED EXTRACTION
// ============================================================================

/**
 * Extract both tags and mentions from multiple text sections
 *
 * @param texts - Array of text content to extract from
 * @returns Combined extracted data with deduplicated tags/mentions
 */
export function extractFromTexts(texts: string[]): {
  tags: ExtractedTag[];
  mentions: ExtractedMention[];
} {
  const allTagCounts = new Map<string, { type: TagType; count: number }>();
  const allMentions = new Map<string, ExtractedMention>();

  for (const text of texts) {
    // Extract tags
    const tags = extractTags(text);
    for (const tag of tags) {
      const existing = allTagCounts.get(tag.name);
      if (existing) {
        existing.count += tag.count;
      } else {
        allTagCounts.set(tag.name, { type: tag.type, count: tag.count });
      }
    }

    // Extract mentions
    const mentions = extractMentions(text);
    for (const mention of mentions) {
      if (!allMentions.has(mention.id)) {
        allMentions.set(mention.id, mention);
      }
    }
  }

  return {
    tags: Array.from(allTagCounts.entries()).map(([name, data]) => ({
      name,
      type: data.type,
      count: data.count,
    })),
    mentions: Array.from(allMentions.values()),
  };
}

// ============================================================================
// TEXT RENDERING
// ============================================================================

/**
 * Strip mention syntax from text, leaving just the names
 * "@[John Smith](123)" becomes "John Smith"
 */
export function stripMentionSyntax(text: string): string {
  return text.replace(MENTION_REGEX, '$1');
}

/**
 * Convert rich mention syntax to simple format for AI processing.
 * "@[John Smith](123)" becomes "@John Smith"
 *
 * Unlike stripMentionSyntax which removes the @, this preserves it
 * so AI can still detect mentions in the text.
 */
export function convertRichMentionsToSimple(text: string): string {
  // Reset regex state
  MENTION_REGEX.lastIndex = 0;
  return text.replace(MENTION_REGEX, '@$1');
}

/**
 * Extract pre-resolved mention mappings from rich format.
 * Returns a Map of normalized name -> entry ID for quick lookup.
 *
 * Example: "@[John Smith](abc123)" returns Map { "john smith" -> "abc123" }
 */
export function extractMentionMappings(text: string): Map<string, string> {
  const mappings = new Map<string, string>();
  if (!text) return mappings;

  // Reset regex state
  MENTION_REGEX.lastIndex = 0;

  let match;
  while ((match = MENTION_REGEX.exec(text)) !== null) {
    const name = match[1];
    const id = match[2];
    // Store with normalized (lowercase) name for case-insensitive lookup
    mappings.set(name.toLowerCase().trim(), id);
  }

  return mappings;
}

/**
 * Strip tag syntax from text, leaving just the tag names
 * "#project-alpha" becomes "project-alpha"
 */
export function stripTagSyntax(text: string): string {
  return text.replace(TAG_REGEX, '$1');
}

/**
 * Strip all special syntax (mentions and tags) from text
 */
export function stripAllSyntax(text: string): string {
  return stripTagSyntax(stripMentionSyntax(text));
}

/**
 * Get plain text excerpt from journal content
 * Strips syntax and truncates to specified length
 */
export function getPlainExcerpt(text: string, maxLength = 200): string {
  const plain = stripAllSyntax(text).trim();
  if (plain.length <= maxLength) return plain;
  return plain.substring(0, maxLength - 3) + '...';
}
