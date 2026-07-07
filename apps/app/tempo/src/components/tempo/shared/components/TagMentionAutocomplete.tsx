/**
 * Tag Mention Autocomplete
 *
 * Dropdown component for selecting tags when typing #-mentions.
 * Shows filtered tag suggestions based on query with keyboard navigation.
 * Similar to MentionAutocomplete but for tags.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  For,
  Show,
  createSignal,
  createMemo,
  createEffect,
  onMount,
  onCleanup,
} from 'solid-js';
import { Portal } from 'solid-js/web';
import { Hash, Tag, Stack, Folder, Star } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { TAG_TYPE_COLORS } from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('TagMentionAutocomplete');

/** Tag entry for mention autocomplete */
export interface TagMentionEntry {
  tagName: string;
  entryCount: number;
  isPinned: boolean;
  type?: string;
}

export interface TagMentionAutocompleteProps {
  /** Search query to filter tags */
  query: string;
  /** Tags to search and display */
  tags: TagMentionEntry[];
  /** Callback when a tag is selected */
  onSelect: (tag: TagMentionEntry) => void;
  /** Callback when the dropdown should close */
  onClose: () => void;
  /** When true, renders in a Portal with fixed positioning (use when parent has overflow:hidden) */
  usePortal?: boolean;
  /** Required when usePortal is true - reference to anchor element for positioning */
  anchorRef?: () => HTMLElement | undefined;
  /** Cursor position for precise dropdown positioning */
  cursorPosition?: { top: number; left: number } | null;
}

/**
 * Get position for Portal mode based on cursor position or anchor element fallback
 */
function getPortalPosition(
  cursorPos?: { top: number; left: number } | null,
  anchorRef?: () => HTMLElement | undefined
): {
  top: number;
  left: number;
} {
  // If we have cursor position, use it (with small offset)
  if (cursorPos) {
    return {
      top: cursorPos.top + 4,
      left: cursorPos.left,
    };
  }

  // Fallback to anchor element positioning
  const anchor = anchorRef?.();
  if (!anchor) return { top: 100, left: 100 };

  const rect = anchor.getBoundingClientRect();
  return {
    top: rect.bottom + 4,
    left: rect.left,
  };
}

/**
 * Get color for a tag type
 */
function getTagColor(type?: string): string {
  if (type === 'composition') return TAG_TYPE_COLORS.composition;
  if (type === 'collection') return TAG_TYPE_COLORS.collection;
  return TAG_TYPE_COLORS.tag;
}

/**
 * Simple fuzzy match - checks if query appears in target
 */
function fuzzyMatch(query: string, target: string): { match: boolean; score: number } {
  const q = query.toLowerCase();
  const t = target.toLowerCase();

  // Exact match gets highest score
  if (t === q) return { match: true, score: 100 };

  // Starts with gets high score
  if (t.startsWith(q)) return { match: true, score: 90 };

  // Contains gets medium score
  if (t.includes(q)) return { match: true, score: 70 };

  // Fuzzy match - all chars in order
  let qi = 0;
  let consecutiveBonus = 0;
  let lastMatchIndex = -2;

  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      if (ti === lastMatchIndex + 1) {
        consecutiveBonus += 10;
      }
      lastMatchIndex = ti;
      qi++;
    }
  }

  if (qi === q.length) {
    // All characters matched
    const score = 50 + consecutiveBonus - (t.length - q.length);
    return { match: true, score: Math.max(1, score) };
  }

  return { match: false, score: 0 };
}

/**
 * Highlight matching text in a string
 */
function highlightMatch(text: string, query: string): { text: string; highlight: boolean }[] {
  if (!query) return [{ text, highlight: false }];

  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const index = lowerText.indexOf(lowerQuery);

  if (index === -1) return [{ text, highlight: false }];

  const parts: { text: string; highlight: boolean }[] = [];

  if (index > 0) {
    parts.push({ text: text.slice(0, index), highlight: false });
  }

  parts.push({ text: text.slice(index, index + query.length), highlight: true });

  if (index + query.length < text.length) {
    parts.push({ text: text.slice(index + query.length), highlight: false });
  }

  return parts;
}

export const TagMentionAutocomplete: Component<TagMentionAutocompleteProps> = (props) => {
  const [selectedIndex, setSelectedIndex] = createSignal(0);

  // Debug: log when this component renders
  onMount(() => {
    log.debug('TagMentionAutocomplete MOUNTED', { query: props.query });
  });

  const filteredTags = createMemo(() => {
    const q = props.query.toLowerCase();

    if (!q) {
      // Show pinned tags first, then by entry count
      return props.tags
        .slice()
        .sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return b.entryCount - a.entryCount;
        })
        .slice(0, 8);
    }

    return props.tags
      .map((tag) => ({
        tag,
        ...fuzzyMatch(q, tag.tagName),
      }))
      .filter((m) => m.match)
      .sort((a, b) => {
        // Pinned first
        if (a.tag.isPinned !== b.tag.isPinned) return a.tag.isPinned ? -1 : 1;
        // Then by score
        return b.score - a.score;
      })
      .map((m) => m.tag)
      .slice(0, 8); // Max 8 suggestions
  });

  // Reset selection when results change
  createEffect(() => {
    filteredTags();
    setSelectedIndex(0);
  });

  // Keyboard navigation
  const handleKeyDown = (e: globalThis.KeyboardEvent) => {
    const tags = filteredTags();
    if (tags.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex((i) => (i + 1) % tags.length);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex((i) => (i - 1 + tags.length) % tags.length);
        break;
      case 'Enter':
      case 'Tab':
        e.preventDefault();
        props.onSelect(tags[selectedIndex()]);
        break;
      case 'Escape':
        e.preventDefault();
        props.onClose();
        break;
    }
  };

  onMount(() => {
    document.addEventListener('keydown', handleKeyDown);
  });

  onCleanup(() => {
    document.removeEventListener('keydown', handleKeyDown);
  });

  const dropdownContent = (
    <div
      style={{
        position: props.usePortal ? 'fixed' : 'absolute',
        top: props.usePortal
          ? `${getPortalPosition(props.cursorPosition, props.anchorRef).top}px`
          : '100%',
        left: props.usePortal
          ? `${getPortalPosition(props.cursorPosition, props.anchorRef).left}px`
          : '0',
        'margin-top': props.usePortal ? '0' : '4px',
        'min-width': '200px',
        'max-width': '300px',
        'max-height': '280px',
        'overflow-y': 'auto',
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.cardBorder}`,
        'border-radius': tempoDesign.radius.lg,
        'box-shadow': tempoDesign.shadows.lg,
        'z-index': '9999',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: tempoDesign.spacing.sm,
          'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
          display: 'flex',
          'align-items': 'center',
          gap: tempoDesign.spacing.xs,
        }}
      >
        <Hash size={14} color={tempoDesign.colors.primary} />
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.xs,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          Mention a tag
        </span>
      </div>

      {/* Content */}
      <Show
        when={filteredTags().length > 0}
        fallback={
          <div
            style={{
              padding: tempoDesign.spacing.md,
              'text-align': 'center',
              color: tempoDesign.colors.mutedForeground,
              'font-size': tempoDesign.typography.sizes.sm,
            }}
          >
            {props.tags.length === 0 ? 'Loading tags...' : 'No matching tags'}
          </div>
        }
      >
        <For each={filteredTags()}>
          {(tag, index) => {
            const color = getTagColor(tag.type);
            const isSelected = () => index() === selectedIndex();
            const highlightedName = () => highlightMatch(tag.tagName, props.query);

            return (
              <button
                onClick={() => props.onSelect(tag)}
                onMouseEnter={() => setSelectedIndex(index())}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  width: '100%',
                  padding: tempoDesign.spacing.sm,
                  background: isSelected() ? tempoDesign.colors.secondary : 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  'text-align': 'left',
                }}
              >
                <div
                  style={{
                    width: '24px',
                    height: '24px',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    background: `${color}20`,
                    'border-radius': tempoDesign.radius.sm,
                    position: 'relative',
                  }}
                >
                  <Show
                    when={tag.type === 'composition'}
                    fallback={
                      <Show
                        when={tag.type === 'collection'}
                        fallback={<Tag size={14} color={color} />}
                      >
                        <Folder size={14} color={color} />
                      </Show>
                    }
                  >
                    <Stack size={14} color={color} />
                  </Show>
                  {/* Pinned indicator */}
                  <Show when={tag.isPinned}>
                    <Star
                      size={8}
                      color="#F59E0B"
                      weight="fill"
                      style={{
                        position: 'absolute',
                        top: '-2px',
                        right: '-2px',
                      }}
                    />
                  </Show>
                </div>
                <div style={{ flex: 1, 'min-width': 0 }}>
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.foreground,
                      overflow: 'hidden',
                      'text-overflow': 'ellipsis',
                      'white-space': 'nowrap',
                    }}
                  >
                    #
                    <For each={highlightedName()}>
                      {(part) => (
                        <span
                          style={{
                            'font-weight': part.highlight
                              ? tempoDesign.typography.weights.semibold
                              : tempoDesign.typography.weights.normal,
                            color: part.highlight
                              ? tempoDesign.colors.primary
                              : tempoDesign.colors.foreground,
                          }}
                        >
                          {part.text}
                        </span>
                      )}
                    </For>
                  </span>
                </div>
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  {tag.entryCount} {tag.entryCount === 1 ? 'entry' : 'entries'}
                </span>
              </button>
            );
          }}
        </For>
      </Show>
    </div>
  );

  return (
    <>
      <Show when={props.usePortal} fallback={dropdownContent}>
        <Portal mount={document.body}>{dropdownContent}</Portal>
      </Show>
    </>
  );
};
