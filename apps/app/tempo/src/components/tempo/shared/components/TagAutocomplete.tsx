/**
 * Tag Autocomplete
 *
 * Fuzzy search autocomplete for tags. Shows suggestions from existing tags
 * as the user types.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  Show,
  For,
  createSignal,
  createEffect,
  createMemo,
  onMount,
  onCleanup,
} from 'solid-js';
import { Tag, Plus, Stack } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { TagService } from '../services/tag.service';
import { type TagMetadata, TAG_TYPE_COLORS } from '@shared/core';

export interface TagAutocompleteProps {
  value: string;
  onInput: (value: string) => void;
  onSelect: (tag: string) => void;
  onSubmit: () => void;
  existingTags?: string[]; // Tags already on this entry (to exclude from suggestions)
  placeholder?: string;
  disabled?: boolean;
}

/**
 * Simple fuzzy match - checks if all characters in query appear in order in target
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

export const TagAutocomplete: Component<TagAutocompleteProps> = (props) => {
  const [allTags, setAllTags] = createSignal<string[]>([]);
  const [tagMetadata, setTagMetadata] = createSignal<Map<string, TagMetadata>>(new Map());
  const [showSuggestions, setShowSuggestions] = createSignal(false);
  const [selectedIndex, setSelectedIndex] = createSignal(0);
  let inputRef: HTMLInputElement | undefined;
  let containerRef: HTMLDivElement | undefined;

  // Load all existing tags on mount
  onMount(async () => {
    try {
      const [tags, metadata] = await Promise.all([
        TagService.getAllUsedTags(),
        TagService.getAllTagMetadata(),
      ]);
      setAllTags(tags);

      const metaMap = new Map<string, TagMetadata>();
      for (const meta of metadata) {
        metaMap.set(meta.name, meta);
      }
      setTagMetadata(metaMap);
    } catch {
      // Silent fail - suggestions just won't show
    }
  });

  // Close suggestions when clicking outside
  const handleClickOutside = (e: MouseEvent) => {
    if (containerRef && !containerRef.contains(e.target as Node)) {
      setShowSuggestions(false);
    }
  };

  onMount(() => {
    document.addEventListener('mousedown', handleClickOutside);
  });

  onCleanup(() => {
    document.removeEventListener('mousedown', handleClickOutside);
  });

  // Filtered and scored suggestions
  const suggestions = createMemo(() => {
    const query = props.value.trim().toLowerCase();
    if (!query) return [];

    const excluded = new Set((props.existingTags || []).map((t) => t.toLowerCase()));

    const matches = allTags()
      .filter((tag) => !excluded.has(tag.toLowerCase()))
      .map((tag) => ({
        tag,
        ...fuzzyMatch(query, tag),
        metadata: tagMetadata().get(tag),
      }))
      .filter((m) => m.match)
      .sort((a, b) => {
        // Prioritize compositions at the top
        const aIsComposition = a.metadata?.type === 'composition' ? 1 : 0;
        const bIsComposition = b.metadata?.type === 'composition' ? 1 : 0;
        if (aIsComposition !== bIsComposition) {
          return bIsComposition - aIsComposition;
        }
        // Then sort by score
        return b.score - a.score;
      })
      .slice(0, 8);

    return matches;
  });

  // Reset selection when suggestions change
  createEffect(() => {
    suggestions();
    setSelectedIndex(0);
  });

  const handleKeyDown = (e: KeyboardEvent) => {
    const suggs = suggestions();

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (suggs.length > 0) {
          setShowSuggestions(true);
          setSelectedIndex((i) => (i + 1) % suggs.length);
        }
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (suggs.length > 0) {
          setShowSuggestions(true);
          setSelectedIndex((i) => (i - 1 + suggs.length) % suggs.length);
        }
        break;
      case 'Tab':
        if (showSuggestions() && suggs.length > 0) {
          e.preventDefault();
          props.onSelect(suggs[selectedIndex()].tag);
          setShowSuggestions(false);
        }
        break;
      case 'Enter':
        e.preventDefault();
        if (showSuggestions() && suggs.length > 0 && selectedIndex() < suggs.length) {
          props.onSelect(suggs[selectedIndex()].tag);
          setShowSuggestions(false);
        } else {
          props.onSubmit();
        }
        break;
      case 'Escape':
        setShowSuggestions(false);
        break;
    }
  };

  const handleInput = (e: Event) => {
    const value = (e.target as HTMLInputElement).value;
    props.onInput(value);
    setShowSuggestions(value.trim().length > 0);
  };

  const handleSuggestionClick = (tag: string) => {
    props.onSelect(tag);
    setShowSuggestions(false);
    inputRef?.focus();
  };

  const getTagColor = (tag: string): string => {
    const meta = tagMetadata().get(tag);
    if (meta?.color) return meta.color;
    if (meta?.type === 'composition') return TAG_TYPE_COLORS.composition;
    if (meta?.type === 'collection') return TAG_TYPE_COLORS.collection;
    return tempoDesign.colors.mutedForeground;
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', flex: 1 }}>
      <input
        ref={inputRef}
        type="text"
        value={props.value}
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onFocus={() => {
          if (props.value.trim()) setShowSuggestions(true);
        }}
        placeholder={props.placeholder || 'Add a tag...'}
        disabled={props.disabled}
        style={{
          width: '100%',
          padding: tempoDesign.spacing.sm,
          background: tempoDesign.colors.background,
          border: `1px solid ${tempoDesign.colors.input}`,
          'border-radius': tempoDesign.radius.md,
          'font-size': tempoDesign.typography.sizes.sm,
          'font-family': tempoDesign.typography.fontFamily,
          color: tempoDesign.colors.foreground,
          outline: 'none',
        }}
        maxLength={50}
      />

      {/* Suggestions dropdown */}
      <Show when={showSuggestions() && suggestions().length > 0}>
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            'margin-top': '4px',
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.md,
            'box-shadow': tempoDesign.shadows.lg,
            'z-index': 50,
            'max-height': '200px',
            'overflow-y': 'auto',
          }}
        >
          <For each={suggestions()}>
            {(suggestion, index) => {
              const isSelected = () => index() === selectedIndex();
              const color = getTagColor(suggestion.tag);

              return (
                <button
                  onClick={() => handleSuggestionClick(suggestion.tag)}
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
                  <Show
                    when={suggestion.metadata?.type === 'composition'}
                    fallback={
                      <Tag
                        size={14}
                        color={color}
                        weight={suggestion.metadata ? 'duotone' : 'regular'}
                      />
                    }
                  >
                    <Stack size={14} color={color} weight="duotone" />
                  </Show>
                  <span
                    style={{
                      flex: 1,
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.foreground,
                    }}
                  >
                    {suggestion.tag}
                  </span>
                  <Show when={suggestion.metadata?.type === 'composition'}>
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: color,
                        'font-weight': tempoDesign.typography.weights.medium,
                      }}
                    >
                      Composition
                    </span>
                  </Show>
                  <Show when={suggestion.metadata?.type === 'collection'}>
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: color,
                        'text-transform': 'capitalize',
                      }}
                    >
                      Collection
                    </span>
                  </Show>
                </button>
              );
            }}
          </For>

          {/* Option to create new tag */}
          <Show
            when={
              !suggestions().some((s) => s.tag.toLowerCase() === props.value.trim().toLowerCase())
            }
          >
            <button
              onClick={() => props.onSubmit()}
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: tempoDesign.spacing.sm,
                width: '100%',
                padding: tempoDesign.spacing.sm,
                background: 'transparent',
                border: 'none',
                'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
                cursor: 'pointer',
                'text-align': 'left',
              }}
            >
              <Plus size={14} color={tempoDesign.colors.primary} />
              <span
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.primary,
                }}
              >
                Create "{props.value.trim()}"
              </span>
            </button>
          </Show>
        </div>
      </Show>
    </div>
  );
};
