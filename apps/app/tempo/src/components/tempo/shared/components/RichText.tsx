/**
 * Rich Text
 *
 * Renders text with @-mentions as colored clickable pills and #-tags as clickable links.
 * - @[Name](id) syntax renders as entry mentions with type-based colors
 * - #tagname syntax renders as clickable tag links
 *
 * This is the canonical component for rendering text with mentions and tags.
 * Replaces siloed implementations in:
 * - LedgerComments (CommentContent)
 * - LedgerTimeline (SummaryContent)
 * - ProjectActivityTab (renderContentWithMentions)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show, createMemo, createSignal, createEffect } from 'solid-js';
import { Hash } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { LedgerService } from '../../ledger/services/ledger.service';
import { ENTRY_TYPE_COLORS, ENTRY_TYPE_ICONS } from '../constants/entry-types';
import { TAG_TYPE_COLORS, type TagMention } from '@shared/core';
import type { LedgerEntry, LedgerEntryType, Mention } from '@shared/core';

export interface RichTextProps {
  /** Raw text content with @[Name](id) and #tagname syntax */
  content: string;
  /**
   * Pre-parsed mentions array (optional optimization).
   * If provided, skips async entry lookup and uses these directly.
   * Useful when mentions are already parsed and stored (e.g., comments).
   */
  mentions?: Mention[];
  /**
   * Pre-parsed tag mentions array (optional optimization).
   * If provided, uses these for rendering tag links.
   */
  tagMentions?: TagMention[];
  /** Callback when a mention is clicked (if not provided, mentions are not clickable) */
  onMentionClick?: (entryId: string) => void;
  /** Callback when a tag is clicked (navigates to tag page by default) */
  onTagClick?: (tagName: string) => void;
  /** Whether to show entry type icons in mentions */
  showIcons?: boolean;
  /** Custom styles for the container */
  style?: Record<string, string>;
}

/** Regex to find mentions in @[Name](id) format */
const MENTION_REGEX = /@\[([^\]]+)\]\(([^)]+)\)/g;

/** Regex to find tag mentions in #tagname format */
const TAG_MENTION_REGEX = /#([a-zA-Z0-9_-]+)/g;

interface TextSegment {
  type: 'text';
  content: string;
}

interface MentionSegment {
  type: 'mention';
  name: string;
  entryId: string;
  entryType?: LedgerEntryType;
}

interface TagSegment {
  type: 'tag';
  tagName: string;
}

type Segment = TextSegment | MentionSegment | TagSegment;

/**
 * Parse content and split into text, mention, and tag segments
 */
function parseSegments(content: string): Segment[] {
  // Build a list of all matches with their positions
  interface MatchInfo {
    start: number;
    end: number;
    segment: MentionSegment | TagSegment;
  }

  const matches: MatchInfo[] = [];

  // Find all @mentions
  const mentionRegex = new RegExp(MENTION_REGEX.source, 'g');
  let match;
  while ((match = mentionRegex.exec(content)) !== null) {
    matches.push({
      start: match.index,
      end: match.index + match[0].length,
      segment: {
        type: 'mention',
        name: match[1],
        entryId: match[2],
      },
    });
  }

  // Find all #tags (but skip those inside @[...](...)  mentions)
  const tagRegex = new RegExp(TAG_MENTION_REGEX.source, 'g');
  while ((match = tagRegex.exec(content)) !== null) {
    const start = match.index;
    const end = match.index + match[0].length;

    // Check if this # is inside a mention's range
    const insideMention = matches.some(
      (m) => m.segment.type === 'mention' && start >= m.start && start < m.end
    );

    if (!insideMention) {
      matches.push({
        start,
        end,
        segment: {
          type: 'tag',
          tagName: match[1],
        },
      });
    }
  }

  // Sort matches by position
  matches.sort((a, b) => a.start - b.start);

  // Build segments
  const segments: Segment[] = [];
  let lastIndex = 0;

  for (const m of matches) {
    // Add text before this match
    if (m.start > lastIndex) {
      segments.push({
        type: 'text',
        content: content.slice(lastIndex, m.start),
      });
    }

    // Add the match segment
    segments.push(m.segment);
    lastIndex = m.end;
  }

  // Add remaining text
  if (lastIndex < content.length) {
    segments.push({
      type: 'text',
      content: content.slice(lastIndex),
    });
  }

  // If empty content, return single empty text segment
  if (segments.length === 0 && content.length > 0) {
    segments.push({ type: 'text', content });
  }

  return segments;
}

/**
 * Build segments from pre-parsed Mention and TagMention arrays (for optimized path)
 */
function buildSegmentsFromMentions(
  content: string,
  mentions: Mention[],
  tagMentions?: TagMention[]
): Segment[] {
  // Collect all parsed items with positions
  interface ParsedItem {
    startIndex: number;
    endIndex: number;
    segment: MentionSegment | TagSegment;
  }

  const items: ParsedItem[] = [];

  // Add entry mentions
  for (const mention of mentions) {
    items.push({
      startIndex: mention.startIndex,
      endIndex: mention.endIndex,
      segment: {
        type: 'mention',
        name: mention.entryName,
        entryId: mention.entryId,
        entryType: mention.entryType,
      },
    });
  }

  // Add tag mentions if provided
  if (tagMentions) {
    for (const tagMention of tagMentions) {
      items.push({
        startIndex: tagMention.startIndex,
        endIndex: tagMention.endIndex,
        segment: {
          type: 'tag',
          tagName: tagMention.tagName,
        },
      });
    }
  }

  // Sort by position
  items.sort((a, b) => a.startIndex - b.startIndex);

  const segments: Segment[] = [];
  let lastIndex = 0;

  for (const item of items) {
    // Add text before this item
    if (item.startIndex > lastIndex) {
      segments.push({
        type: 'text',
        content: content.slice(lastIndex, item.startIndex),
      });
    }

    // Add the segment
    segments.push(item.segment);
    lastIndex = item.endIndex;
  }

  // Add remaining text
  if (lastIndex < content.length) {
    segments.push({
      type: 'text',
      content: content.slice(lastIndex),
    });
  }

  return segments;
}

export const RichText: Component<RichTextProps> = (props) => {
  const [entryMap, setEntryMap] = createSignal<Map<string, LedgerEntry>>(new Map());
  const [entriesLoaded, setEntriesLoaded] = createSignal(false);

  // If mentions are pre-parsed, use them directly (fast path)
  const hasParsedMentions = () => props.mentions && props.mentions.length > 0;

  // Parse segments from content (when no pre-parsed mentions)
  // Note: We still parse when we only have tagMentions but no entry mentions,
  // since we need to extract entry mentions from raw text
  const rawSegments = createMemo(() => {
    if (hasParsedMentions()) return [];
    return parseSegments(props.content);
  });

  // Get unique entry IDs from raw segments (for async lookup)
  const mentionEntryIds = createMemo(() => {
    if (hasParsedMentions()) return new Set<string>();

    const ids = new Set<string>();
    for (const seg of rawSegments()) {
      if (seg.type === 'mention') {
        ids.add(seg.entryId);
      }
    }
    return ids;
  });

  // Load entry data for mentions (to get types for coloring)
  createEffect(() => {
    const ids = mentionEntryIds();
    if (ids.size === 0 || hasParsedMentions()) {
      setEntriesLoaded(true);
      return;
    }

    // Only load if we have mentions and haven't loaded yet
    if (!entriesLoaded()) {
      LedgerService.getAllEntries().then((entries) => {
        const map = new Map<string, LedgerEntry>();
        for (const entry of entries) {
          if (ids.has(entry.id)) {
            map.set(entry.id, entry);
          }
        }
        setEntryMap(map);
        setEntriesLoaded(true);
      });
    }
  });

  // Final segments with entry type info
  const segments = createMemo((): Segment[] => {
    // Fast path: use pre-parsed entry mentions if provided
    // Note: We only skip raw parsing if entry mentions are provided.
    // If only tagMentions are provided, we still need to parse @mentions from content.
    if (hasParsedMentions()) {
      return buildSegmentsFromMentions(props.content, props.mentions ?? [], props.tagMentions);
    }

    // Slow path: parse from raw text and enrich with entry data
    const map = entryMap();
    return rawSegments().map((seg) => {
      if (seg.type === 'mention') {
        const entry = map.get(seg.entryId);
        return {
          ...seg,
          entryType: entry?.type,
        };
      }
      return seg;
    });
  });

  /**
   * Render a single segment based on its type
   */
  const renderSegment = (segment: Segment) => {
    // Text segment
    if (segment.type === 'text') {
      return <>{segment.content}</>;
    }

    // Entry mention segment
    if (segment.type === 'mention') {
      const mention = segment;
      const color = ENTRY_TYPE_COLORS[mention.entryType ?? 'thing'];
      const Icon = mention.entryType ? ENTRY_TYPE_ICONS[mention.entryType] : null;
      const isClickable = !!props.onMentionClick;

      return (
        <button
          onClick={(e) => {
            if (props.onMentionClick) {
              e.stopPropagation();
              props.onMentionClick(mention.entryId);
            }
          }}
          disabled={!isClickable}
          style={{
            display: 'inline-flex',
            'align-items': 'center',
            gap: '3px',
            padding: '1px 6px',
            background: `${color}20`,
            color: color,
            'border-radius': tempoDesign.radius.sm,
            border: 'none',
            cursor: isClickable ? 'pointer' : 'default',
            'font-size': 'inherit',
            'font-family': 'inherit',
            'font-weight': tempoDesign.typography.weights.medium,
            'vertical-align': 'baseline',
            'line-height': 'inherit',
            transition: isClickable ? `background ${tempoDesign.transitions.fast}` : 'none',
          }}
          onMouseEnter={(e) => {
            if (isClickable) {
              e.currentTarget.style.background = `${color}35`;
            }
          }}
          onMouseLeave={(e) => {
            if (isClickable) {
              e.currentTarget.style.background = `${color}20`;
            }
          }}
        >
          <Show when={props.showIcons && Icon}>
            {(() => {
              const IconComponent = Icon!;
              return <IconComponent size={12} weight="bold" />;
            })()}
          </Show>
          @{mention.name}
        </button>
      );
    }

    // Tag segment
    if (segment.type === 'tag') {
      const tagColor = TAG_TYPE_COLORS.tag; // Default tag color
      const isClickable = !!props.onTagClick;

      return (
        <button
          onClick={(e) => {
            if (props.onTagClick) {
              e.stopPropagation();
              props.onTagClick(segment.tagName);
            }
          }}
          disabled={!isClickable}
          style={{
            display: 'inline-flex',
            'align-items': 'center',
            gap: '2px',
            padding: '1px 5px',
            background: `${tagColor}20`,
            color: tagColor,
            'border-radius': tempoDesign.radius.sm,
            border: 'none',
            cursor: isClickable ? 'pointer' : 'default',
            'font-size': 'inherit',
            'font-family': 'inherit',
            'font-weight': tempoDesign.typography.weights.medium,
            'vertical-align': 'baseline',
            'line-height': 'inherit',
            transition: isClickable ? `background ${tempoDesign.transitions.fast}` : 'none',
          }}
          onMouseEnter={(e) => {
            if (isClickable) {
              e.currentTarget.style.background = `${tagColor}35`;
            }
          }}
          onMouseLeave={(e) => {
            if (isClickable) {
              e.currentTarget.style.background = `${tagColor}20`;
            }
          }}
        >
          <Hash size={11} weight="bold" />
          {segment.tagName}
        </button>
      );
    }

    return null;
  };

  return (
    <span
      style={{
        'white-space': 'pre-wrap',
        'word-break': 'break-word',
        ...props.style,
      }}
    >
      <For each={segments()}>{(segment) => renderSegment(segment)}</For>
    </span>
  );
};

/**
 * Convert raw mention syntax to plain text (for inputs, exports, etc.)
 * @[Name](id) -> @Name
 */
export function mentionsToPlainText(content: string): string {
  return content.replace(/@\[([^\]]+)\]\([^)]+\)/g, '@$1');
}

/**
 * Check if content contains any entry mentions
 */
export function hasMentions(content: string): boolean {
  const regex = new RegExp(MENTION_REGEX.source, 'g');
  return regex.test(content);
}

/**
 * Check if content contains any tag mentions
 */
export function hasTagMentions(content: string): boolean {
  const regex = new RegExp(TAG_MENTION_REGEX.source, 'g');
  return regex.test(content);
}
