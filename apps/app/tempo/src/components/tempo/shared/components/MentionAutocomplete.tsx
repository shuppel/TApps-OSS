/**
 * Mention Autocomplete
 *
 * Dropdown component for selecting entries when typing @-mentions.
 * Shows filtered suggestions based on query with keyboard navigation.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  For,
  Show,
  Switch,
  Match,
  createSignal,
  createMemo,
  createEffect,
  onMount,
  onCleanup,
} from 'solid-js';
import { Portal } from 'solid-js/web';
import { At, User, Buildings, CalendarBlank, MapPin, Cube } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { ENTRY_TYPE_COLORS } from '../constants/entry-types';
import { logger } from '@shared/auth';

const log = logger.create('MentionAutocomplete');

/** Generic entry type for mention autocomplete */
export interface MentionEntry {
  id: string;
  name: string;
  type: string;
}

export interface MentionAutocompleteProps {
  /** Search query to filter entries */
  query: string;
  /** Entries to search and display */
  entries: MentionEntry[];
  /** Callback when an entry is selected */
  onSelect: (entry: MentionEntry) => void;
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

/** Default colors for entry types */
const DEFAULT_TYPE_COLORS: Record<string, string> = {
  person: '#3B82F6',
  organization: '#8B5CF6',
  event: '#EC4899',
  place: '#10B981',
  thing: '#F59E0B',
};

/**
 * Get color for an entry type
 */
function getTypeColor(type: string): string {
  // Try ENTRY_TYPE_COLORS first (for ledger entry types)
  if (type in ENTRY_TYPE_COLORS) {
    return ENTRY_TYPE_COLORS[type as keyof typeof ENTRY_TYPE_COLORS];
  }
  // Fall back to default colors
  return DEFAULT_TYPE_COLORS[type] || tempoDesign.colors.mutedForeground;
}

/**
 * Icon component for entry types
 */
const EntryTypeIcon: Component<{ type: string; color: string }> = (props) => {
  return (
    <Switch fallback={<Cube size={14} color={props.color} />}>
      <Match when={props.type === 'person'}>
        <User size={14} color={props.color} />
      </Match>
      <Match when={props.type === 'organization'}>
        <Buildings size={14} color={props.color} />
      </Match>
      <Match when={props.type === 'event'}>
        <CalendarBlank size={14} color={props.color} />
      </Match>
      <Match when={props.type === 'place'}>
        <MapPin size={14} color={props.color} />
      </Match>
      <Match when={props.type === 'thing'}>
        <Cube size={14} color={props.color} />
      </Match>
    </Switch>
  );
};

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

export const MentionAutocomplete: Component<MentionAutocompleteProps> = (props) => {
  const [selectedIndex, setSelectedIndex] = createSignal(0);

  // Debug: log when this component renders
  onMount(() => {
    log.debug('MentionAutocomplete MOUNTED', { query: props.query });
  });

  const filteredEntries = createMemo(() => {
    const q = props.query.toLowerCase();

    if (!q) {
      return props.entries.slice(0, 8);
    }

    return props.entries
      .map((entry) => ({
        entry,
        ...fuzzyMatch(q, entry.name),
      }))
      .filter((m) => m.match)
      .sort((a, b) => b.score - a.score)
      .map((m) => m.entry)
      .slice(0, 8); // Max 8 suggestions
  });

  // Reset selection when results change
  createEffect(() => {
    filteredEntries();
    setSelectedIndex(0);
  });

  // Keyboard navigation
  const handleKeyDown = (e: globalThis.KeyboardEvent) => {
    const entries = filteredEntries();
    if (entries.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex((i) => (i + 1) % entries.length);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex((i) => (i - 1 + entries.length) % entries.length);
        break;
      case 'Enter':
      case 'Tab':
        e.preventDefault();
        props.onSelect(entries[selectedIndex()]);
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
        'max-height': '240px',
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
        <At size={14} color={tempoDesign.colors.primary} />
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.xs,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          Mention an entry
        </span>
      </div>

      {/* Content */}
      <Show
        when={filteredEntries().length > 0}
        fallback={
          <div
            style={{
              padding: tempoDesign.spacing.md,
              'text-align': 'center',
              color: tempoDesign.colors.mutedForeground,
              'font-size': tempoDesign.typography.sizes.sm,
            }}
          >
            {props.entries.length === 0 ? 'Loading entries...' : 'No matching entries'}
          </div>
        }
      >
        <For each={filteredEntries()}>
          {(entry, index) => {
            const color = getTypeColor(entry.type);
            const isSelected = () => index() === selectedIndex();
            const highlightedName = () => highlightMatch(entry.name, props.query);

            return (
              <button
                onClick={() => props.onSelect(entry)}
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
                  }}
                >
                  <EntryTypeIcon type={entry.type} color={color} />
                </div>
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.foreground,
                    overflow: 'hidden',
                    'text-overflow': 'ellipsis',
                    'white-space': 'nowrap',
                  }}
                >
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
