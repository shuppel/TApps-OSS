/**
 * Ledger Mention Input
 *
 * Convenience wrapper that combines MentionInput + MentionAutocomplete + LedgerService
 * for a complete ledger-specific mention input experience.
 * Supports both @-mentions for entries and #-mentions for tags.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  createSignal,
  onMount,
  createEffect,
  createMemo,
  Switch,
  Match,
} from 'solid-js';
import { MentionInput, type TriggerType } from './MentionInput';
import { MentionAutocomplete, type MentionEntry } from './MentionAutocomplete';
import { TagMentionAutocomplete, type TagMentionEntry } from './TagMentionAutocomplete';
import { LedgerService } from '../../ledger/services/ledger.service';
import type { LedgerEntry } from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('LedgerMentionInput');

export interface LedgerMentionInputProps {
  /** Raw value with @[Name](id) and #tagname syntax */
  value: string;
  /** Value change callback */
  onChange: (value: string) => void;
  placeholder?: string;
  minHeight?: string;
  maxHeight?: string;
  disabled?: boolean;
  autofocus?: boolean;
  /** Optional: exclude certain entry IDs from suggestions (e.g., the current entry being edited) */
  excludeEntryIds?: string[];
  /** When true, renders dropdown in Portal (use when inside modals with overflow:hidden) */
  usePortal?: boolean;
  /** Enable tag mentions with # trigger (default: true) */
  enableTagMentions?: boolean;
  /** Enable vertical resize (default: false) */
  resizable?: boolean;
}

/**
 * Find the last @ that's not part of a completed mention
 */
function findLastUncompletedAt(text: string): number {
  const mentionRegex = /@\[([^\]]+)\]\(([^)]+)\)/g;
  const completedRanges: Array<{ start: number; end: number }> = [];
  let match;
  while ((match = mentionRegex.exec(text)) !== null) {
    completedRanges.push({ start: match.index, end: match.index + match[0].length });
  }

  for (let i = text.length - 1; i >= 0; i--) {
    if (text[i] === '@') {
      const isInCompleted = completedRanges.some((range) => i >= range.start && i < range.end);
      if (!isInCompleted) {
        return i;
      }
    }
  }
  return -1;
}

/**
 * Find the last # that's not inside a completed mention
 */
function findLastUncompletedHash(text: string): number {
  const mentionRegex = /@\[([^\]]+)\]\(([^)]+)\)/g;
  const completedRanges: Array<{ start: number; end: number }> = [];
  let match;
  while ((match = mentionRegex.exec(text)) !== null) {
    completedRanges.push({ start: match.index, end: match.index + match[0].length });
  }

  for (let i = text.length - 1; i >= 0; i--) {
    if (text[i] === '#') {
      const isInCompleted = completedRanges.some((range) => i >= range.start && i < range.end);
      if (!isInCompleted) {
        return i;
      }
    }
  }
  return -1;
}

/** Tag entry for autocomplete - re-export from TagMentionAutocomplete */
export type TagEntry = TagMentionEntry;

export const LedgerMentionInput: Component<LedgerMentionInputProps> = (props) => {
  const [entries, setEntries] = createSignal<LedgerEntry[]>([]);
  const [tags, setTags] = createSignal<TagEntry[]>([]);
  const [showDropdown, setShowDropdown] = createSignal(false);
  const [mentionQuery, setMentionQuery] = createSignal('');
  const [triggerType, setTriggerType] = createSignal<TriggerType>('entry');
  const [isLoaded, setIsLoaded] = createSignal(false);
  const [cursorPosition, setCursorPosition] = createSignal<{ top: number; left: number } | null>(
    null
  );
  let containerRef: HTMLDivElement | undefined;

  // Load entries and tags
  const loadData = async () => {
    const [allEntries, allTags] = await Promise.all([
      LedgerService.getAllEntries(),
      LedgerService.getAllTagsWithStats(),
    ]);
    setEntries(allEntries);
    const mappedTags = allTags.map((t) => ({
      tagName: t.tagName,
      entryCount: t.entryCount,
      isPinned: t.isPinned,
      type: t.metadata?.type,
    }));
    setTags(mappedTags);
    setIsLoaded(true);
    log.debug('Loaded mention data', { entries: allEntries.length, tags: mappedTags.length });
  };

  // Load on mount
  onMount(() => {
    loadData();
  });

  // Reload data when dropdown opens if not yet loaded
  createEffect(() => {
    if (showDropdown() && !isLoaded()) {
      loadData();
    }
  });

  /**
   * Handle mention trigger from MentionInput
   */
  const handleMentionTrigger = (query: string, type: TriggerType) => {
    log.debug('handleMentionTrigger called', { query, type, tagsLoaded: tags().length });
    setMentionQuery(query);
    setTriggerType(type);
    setShowDropdown(true);
    log.debug('After setting signals', {
      triggerType: triggerType(),
      showDropdown: showDropdown(),
    });
  };

  /**
   * Handle mention close
   */
  const handleMentionClose = () => {
    setShowDropdown(false);
    setMentionQuery('');
  };

  /**
   * Handle cursor position updates from MentionInput
   */
  const handleCursorPositionChange = (position: { top: number; left: number } | null) => {
    setCursorPosition(position);
  };

  /**
   * Handle entry selection from autocomplete
   */
  const handleEntrySelect = (entry: MentionEntry) => {
    const currentValue = props.value;

    // Find the last uncompleted @ in the current value
    const atIndex = findLastUncompletedAt(currentValue);
    if (atIndex === -1) {
      // Shouldn't happen, but just close the dropdown
      handleMentionClose();
      return;
    }

    // Replace @query with @[EntryName](EntryId)
    const beforeAt = currentValue.slice(0, atIndex);
    const mentionSyntax = `@[${entry.name}](${entry.id})`;
    const newValue = beforeAt + mentionSyntax;

    props.onChange(newValue);
    handleMentionClose();
  };

  /**
   * Handle tag selection from autocomplete
   */
  const handleTagSelect = (tag: TagEntry) => {
    const currentValue = props.value;

    // Find the last uncompleted # in the current value
    const hashIndex = findLastUncompletedHash(currentValue);
    if (hashIndex === -1) {
      // Shouldn't happen, but just close the dropdown
      handleMentionClose();
      return;
    }

    // Replace #query with #tagname (followed by space for cleaner UX)
    const beforeHash = currentValue.slice(0, hashIndex);
    const tagSyntax = `#${tag.tagName} `;
    const newValue = beforeHash + tagSyntax;

    props.onChange(newValue);
    handleMentionClose();
  };

  /**
   * Get filtered entries for autocomplete (as accessor for reactivity)
   * - Excludes entries in excludeEntryIds prop
   * - Maps to MentionEntry format
   */
  const getFilteredEntries = (): MentionEntry[] => {
    const excludeIds = new Set(props.excludeEntryIds || []);
    return entries()
      .filter((e) => !excludeIds.has(e.id))
      .map((e) => ({ id: e.id, name: e.name, type: e.type }));
  };

  // Compute enableTags reactively in case prop changes
  const enableTags = () => props.enableTagMentions !== false;

  // Compute which dropdown to show as a single derived value
  // This ensures atomic evaluation of all conditions
  const activeDropdown = createMemo<'entry' | 'tag' | 'none'>(() => {
    if (!showDropdown()) return 'none';
    const type = triggerType();
    if (type === 'tag' && enableTags()) return 'tag';
    if (type === 'entry') return 'entry';
    return 'none';
  });

  // Debug: log when conditions change
  createEffect(() => {
    const dropdown = activeDropdown();
    if (dropdown !== 'none') {
      log.debug('Dropdown state', {
        activeDropdown: dropdown,
        showDropdown: showDropdown(),
        triggerType: triggerType(),
        enableTags: enableTags(),
        tagsCount: tags().length,
      });
    }
  });

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      <MentionInput
        value={props.value}
        onChange={props.onChange}
        onMentionTrigger={handleMentionTrigger}
        onMentionClose={handleMentionClose}
        onCursorPositionChange={handleCursorPositionChange}
        placeholder={props.placeholder}
        minHeight={props.minHeight}
        maxHeight={props.maxHeight}
        disabled={props.disabled}
        autofocus={props.autofocus}
        enableTagMentions={enableTags()}
        resizable={props.resizable}
      />
      {/* Debug: show which dropdown should render */}
      {(() => {
        const dropdown = activeDropdown();
        if (dropdown !== 'none') {
          log.debug('Rendering dropdown type:', dropdown);
        }
        return null;
      })()}
      <Switch>
        <Match when={activeDropdown() === 'entry'}>
          <MentionAutocomplete
            query={mentionQuery()}
            entries={getFilteredEntries()}
            onSelect={handleEntrySelect}
            onClose={handleMentionClose}
            usePortal={props.usePortal}
            anchorRef={() => containerRef}
            cursorPosition={cursorPosition()}
          />
        </Match>
        <Match when={activeDropdown() === 'tag'}>
          <TagMentionAutocomplete
            query={mentionQuery()}
            tags={tags()}
            onSelect={handleTagSelect}
            onClose={handleMentionClose}
            usePortal={props.usePortal}
            anchorRef={() => containerRef}
            cursorPosition={cursorPosition()}
          />
        </Match>
      </Switch>
    </div>
  );
};
