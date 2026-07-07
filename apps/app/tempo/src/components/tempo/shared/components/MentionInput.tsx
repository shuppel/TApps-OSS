/**
 * MentionInput (Shared)
 *
 * A contentEditable-based input that renders @-mentions as styled inline chips.
 * Supports the @[Name](id) syntax for mentions and serializes back to that format.
 *
 * This is the canonical shared MentionInput component for all Tempo features.
 * It provides a rich editing experience with inline mention chips.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createEffect, createSignal, onMount, Show } from 'solid-js';
import { tempoDesign } from '../../theme/tempo-design';
import { logger } from '@shared/auth';

const log = logger.create('MentionInput');

// Entry type colors for mention chips
const ENTRY_TYPE_COLORS: Record<string, string> = {
  person: '#3B82F6',
  organization: '#8B5CF6',
  event: '#EC4899',
  place: '#10B981',
  thing: '#F59E0B',
  default: '#5E6AD2',
};

// Tag type colors for tag mention chips
const TAG_TYPE_COLORS: Record<string, string> = {
  tag: '#6B7280',
  project: '#8B5CF6',
  collection: '#3B82F6',
  default: '#6B7280',
};

// Regex to parse mentions in @[Name](id) format
const MENTION_REGEX = /@\[([^\]]+)\]\(([^)]+)\)/g;

// Regex to parse tag mentions in #tagname format
const TAG_MENTION_REGEX = /#([a-zA-Z][a-zA-Z0-9_-]*)/g;

export type TriggerType = 'entry' | 'tag';

export interface MentionInputProps {
  value: string; // Raw value with @[Name](id) and #tagname syntax
  onChange: (value: string) => void;
  onMentionTrigger: (query: string, triggerType: TriggerType) => void;
  onMentionClose: () => void;
  placeholder?: string;
  minHeight?: string;
  maxHeight?: string;
  disabled?: boolean;
  autofocus?: boolean;
  /** Enable tag mentions with # trigger (default: true) */
  enableTagMentions?: boolean;
  /** Enable vertical resize (default: false) */
  resizable?: boolean;
  /** Callback with cursor position for dropdown placement */
  onCursorPositionChange?: (position: { top: number; left: number } | null) => void;
}

/**
 * Parse the raw value and convert mentions to HTML with styled chips.
 * Handles both @[Name](id) entry mentions and #tagname tag mentions.
 */
function parseToHtml(value: string, enableTagMentions = true): string {
  if (!value) return '';

  // First, find all @-mentions and #-mentions with their positions
  interface MentionMatch {
    start: number;
    end: number;
    html: string;
  }
  const matches: MentionMatch[] = [];

  // Find @-mentions
  MENTION_REGEX.lastIndex = 0;
  let match;
  while ((match = MENTION_REGEX.exec(value)) !== null) {
    matches.push({
      start: match.index,
      end: match.index + match[0].length,
      html: createMentionChipHtml(match[1], match[2]),
    });
  }

  // Find #-mentions (only if not inside an @-mention)
  if (enableTagMentions) {
    TAG_MENTION_REGEX.lastIndex = 0;
    while ((match = TAG_MENTION_REGEX.exec(value)) !== null) {
      // Skip if this # is inside an @-mention
      const isInsideAtMention = matches.some(
        (m) => match!.index >= m.start && match!.index < m.end
      );
      if (!isInsideAtMention) {
        matches.push({
          start: match.index,
          end: match.index + match[0].length,
          html: createTagMentionChipHtml(match[1]),
        });
      }
    }
  }

  // Sort by position
  matches.sort((a, b) => a.start - b.start);

  // Build result
  let result = '';
  let lastIndex = 0;
  for (const m of matches) {
    if (m.start > lastIndex) {
      result += escapeHtml(value.slice(lastIndex, m.start));
    }
    result += m.html;
    lastIndex = m.end;
  }

  // Add remaining text
  if (lastIndex < value.length) {
    result += escapeHtml(value.slice(lastIndex));
  }

  return result;
}

/**
 * Create HTML for an @-mention chip (entry)
 */
function createMentionChipHtml(name: string, id: string): string {
  const color = ENTRY_TYPE_COLORS.default;
  return `<span contenteditable="false" data-mention-id="${escapeHtml(id)}" data-mention-name="${escapeHtml(name)}" style="display: inline-flex; align-items: center; padding: 1px 6px; margin: 0 2px; background: rgba(94, 106, 210, 0.15); color: ${color}; border-radius: 4px; font-weight: 500; user-select: none;">@${escapeHtml(name)}</span>`;
}

/**
 * Create HTML for a #-mention chip (tag)
 */
function createTagMentionChipHtml(tagName: string): string {
  const color = TAG_TYPE_COLORS.default;
  return `<span contenteditable="false" data-tag-name="${escapeHtml(tagName)}" style="display: inline-flex; align-items: center; padding: 1px 6px; margin: 0 2px; background: rgba(107, 114, 128, 0.15); color: ${color}; border-radius: 4px; font-weight: 500; user-select: none;">#${escapeHtml(tagName)}</span>`;
}

/**
 * Escape HTML entities
 */
function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * Serialize the contentEditable content back to raw format with @[Name](id) and #tagname syntax
 */
function serializeToRaw(element: HTMLElement): string {
  let result = '';

  const processNode = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      result += node.textContent || '';
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;

      // Check if this is an @-mention chip
      const mentionId = el.getAttribute('data-mention-id');
      const mentionName = el.getAttribute('data-mention-name');

      // Check if this is a #-tag mention chip
      const tagName = el.getAttribute('data-tag-name');

      if (mentionId && mentionName) {
        result += `@[${mentionName}](${mentionId})`;
      } else if (tagName) {
        result += `#${tagName}`;
      } else if (el.tagName === 'BR') {
        result += '\n';
      } else if (el.tagName === 'DIV' || el.tagName === 'P') {
        // Block elements - add newline before if not at start
        if (result.length > 0 && !result.endsWith('\n')) {
          result += '\n';
        }
        // Process children
        el.childNodes.forEach(processNode);
      } else {
        // Process children for other elements
        el.childNodes.forEach(processNode);
      }
    }
  };

  element.childNodes.forEach(processNode);

  return result;
}

/**
 * Detect if user is typing a mention by analyzing the raw serialized content.
 * Supports both @ for entry mentions and # for tag mentions.
 * Returns the most recent uncompleted trigger.
 */
function detectMentionTyping(
  rawValue: string,
  enableTagMentions = true
): { query: string; isTyping: boolean; triggerType: TriggerType } {
  if (!rawValue) return { query: '', isTyping: false, triggerType: 'entry' };

  // Find all completed @-mentions and their positions
  const completedMentionRanges: Array<{ start: number; end: number }> = [];
  MENTION_REGEX.lastIndex = 0;
  let match;
  while ((match = MENTION_REGEX.exec(rawValue)) !== null) {
    completedMentionRanges.push({ start: match.index, end: match.index + match[0].length });
  }

  // Find all completed #-tag chips (they become chips immediately when typed)
  // We need to find # that are followed by valid tag chars but NOT already a chip
  // For now, we detect active typing by looking for the last uncompleted trigger

  // Find last @ and # positions
  const lastAtIndex = rawValue.lastIndexOf('@');
  const lastHashIndex = enableTagMentions ? rawValue.lastIndexOf('#') : -1;

  // Determine which trigger is more recent and uncompleted
  const checkAtTrigger = (): { query: string; isTyping: boolean } | null => {
    if (lastAtIndex === -1) return null;

    // Check if this @ is inside a completed mention
    const isInsideCompletedMention = completedMentionRanges.some(
      (range) => lastAtIndex >= range.start && lastAtIndex < range.end
    );
    if (isInsideCompletedMention) return null;

    // Get the text after the @
    const textAfterAt = rawValue.slice(lastAtIndex + 1);

    // Check if it looks like the start of mention syntax (has [ but not completed)
    if (textAfterAt.includes('[') && textAfterAt.includes('](')) {
      return null;
    }

    // If there's a newline or space after @, not typing a mention
    if (textAfterAt.includes('\n')) {
      return null;
    }

    return { query: textAfterAt, isTyping: true };
  };

  const checkHashTrigger = (): { query: string; isTyping: boolean } | null => {
    if (lastHashIndex === -1) return null;

    // Get the text after the #
    const textAfterHash = rawValue.slice(lastHashIndex + 1);

    // If there's a newline or space, not typing a tag mention
    if (textAfterHash.includes('\n') || textAfterHash.includes(' ')) {
      return null;
    }

    // Check if this looks like active typing (alphanumeric chars after #)
    // Stop at first non-tag character
    const tagMatch = textAfterHash.match(/^([a-zA-Z][a-zA-Z0-9_-]*)?/);
    if (!tagMatch) return null;

    const query = tagMatch[1] || '';

    // Only trigger if we're at the end of typing (no more text after the tag query)
    const restAfterQuery = textAfterHash.slice(query.length);
    if (restAfterQuery.length > 0 && !restAfterQuery.match(/^[a-zA-Z0-9_-]/)) {
      // There's non-tag text after, so this # is "complete"
      return null;
    }

    return { query, isTyping: true };
  };

  const atResult = checkAtTrigger();
  const hashResult = enableTagMentions ? checkHashTrigger() : null;

  // If both are active, use the more recent one
  if (atResult?.isTyping && hashResult?.isTyping) {
    if (lastHashIndex > lastAtIndex) {
      return { ...hashResult, triggerType: 'tag' };
    } else {
      return { ...atResult, triggerType: 'entry' };
    }
  }

  if (hashResult?.isTyping) {
    return { ...hashResult, triggerType: 'tag' };
  }

  if (atResult?.isTyping) {
    return { ...atResult, triggerType: 'entry' };
  }

  return { query: '', isTyping: false, triggerType: 'entry' };
}

/**
 * Get the pixel position of the caret in a contentEditable element.
 * Used for positioning the autocomplete dropdown near the cursor.
 */
function getCaretPosition(): { top: number; left: number } | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;

  const range = selection.getRangeAt(0);

  // Create a temporary span to get position
  const rect = range.getBoundingClientRect();

  // If rect is empty (happens at start of empty contentEditable), return null
  if (rect.width === 0 && rect.height === 0 && rect.top === 0) {
    return null;
  }

  return {
    top: rect.bottom,
    left: rect.left,
  };
}

export const MentionInput: Component<MentionInputProps> = (props) => {
  let editorRef: HTMLDivElement | undefined;

  const [isFocused, setIsFocused] = createSignal(false);
  const [internalValue, setInternalValue] = createSignal(props.value);

  // Track if we're updating from external value change
  let isExternalUpdate = false;

  // Track the last value propagated upward to break circular echo loops.
  // When props.value equals this, the update is an echo of our own onChange
  // and must not rewrite the DOM (which would trigger input → onChange again).
  let lastPropagatedValue = props.value;

  // Sync value prop to contentEditable when it changes externally
  createEffect(() => {
    const newValue = props.value;
    const currentInternal = internalValue();
    const enableTags = props.enableTagMentions !== false;

    // Ignore echo updates caused by our own onChange propagation
    if (newValue === lastPropagatedValue) {
      return;
    }

    // Only update if value actually changed from outside
    if (newValue !== currentInternal && editorRef) {
      isExternalUpdate = true;
      const html = parseToHtml(newValue, enableTags);
      editorRef.innerHTML = html || '';
      setInternalValue(newValue);

      // Place cursor at end after external update (e.g., loading saved data)
      requestAnimationFrame(() => {
        if (editorRef && document.activeElement === editorRef) {
          placeCursorAtEnd(editorRef);
        }
        isExternalUpdate = false;
      });
    }
  });

  // Initialize content on mount
  onMount(() => {
    if (editorRef) {
      const enableTags = props.enableTagMentions !== false;
      const html = parseToHtml(props.value, enableTags);
      editorRef.innerHTML = html || '';

      if (props.autofocus) {
        requestAnimationFrame(() => {
          editorRef?.focus();
          if (editorRef) {
            placeCursorAtEnd(editorRef);
          }
        });
      }
    }
  });

  /**
   * Place cursor at the end of the contentEditable
   */
  const placeCursorAtEnd = (element: HTMLElement) => {
    const range = document.createRange();
    const selection = window.getSelection();
    range.selectNodeContents(element);
    range.collapse(false);
    selection?.removeAllRanges();
    selection?.addRange(range);
  };

  /**
   * Handle input events
   */
  const handleInput = () => {
    if (!editorRef || isExternalUpdate) return;

    // Serialize content to raw format
    const rawValue = serializeToRaw(editorRef);
    setInternalValue(rawValue);

    // Detect if user is typing a mention using the raw value
    const enableTags = props.enableTagMentions !== false;
    const mentionState = detectMentionTyping(rawValue, enableTags);

    log.debug('Input detected', { rawValue, enableTags, mentionState });

    if (mentionState.isTyping) {
      log.debug('Triggering mention', {
        query: mentionState.query,
        type: mentionState.triggerType,
      });
      props.onMentionTrigger(mentionState.query, mentionState.triggerType);

      // Report cursor position for dropdown placement
      if (props.onCursorPositionChange) {
        const position = getCaretPosition();
        props.onCursorPositionChange(position);
      }
    } else {
      props.onMentionClose();
      if (props.onCursorPositionChange) {
        props.onCursorPositionChange(null);
      }
    }

    // Notify parent of change and record it so the sync effect ignores the echo
    lastPropagatedValue = rawValue;
    props.onChange(rawValue);
  };

  /**
   * Handle keydown for special keys
   */
  const handleKeyDown = (e: KeyboardEvent) => {
    if (!editorRef) return;

    // Handle Enter key - insert line break manually to avoid browser inconsistencies
    // BUT only if we're not actively typing a mention (dropdown would be open)
    if (e.key === 'Enter' && !e.shiftKey) {
      // Check if user is currently typing a mention - if so, let dropdown handle Enter
      const rawValue = serializeToRaw(editorRef);
      const enableTags = props.enableTagMentions !== false;
      const mentionState = detectMentionTyping(rawValue, enableTags);

      if (mentionState.isTyping) {
        // Dropdown is likely open - let it handle Enter for selection
        // Don't prevent default, don't insert line break
        return;
      }

      // No dropdown open - handle Enter as line break
      e.preventDefault();

      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;

      const range = selection.getRangeAt(0);

      // Delete any selected content first
      if (!range.collapsed) {
        range.deleteContents();
      }

      // Create a line break
      const br = document.createElement('br');
      range.insertNode(br);

      // Create another br for the "empty line" effect if we're at the end
      // This ensures the cursor has somewhere to go
      const nextSibling = br.nextSibling;
      if (
        !nextSibling ||
        (nextSibling.nodeType === Node.TEXT_NODE && !nextSibling.textContent?.trim())
      ) {
        const extraBr = document.createElement('br');
        br.parentNode?.insertBefore(extraBr, br.nextSibling);
      }

      // Move cursor after the br
      range.setStartAfter(br);
      range.setEndAfter(br);
      selection.removeAllRanges();
      selection.addRange(range);

      // Trigger input handler to update state
      handleInput();
      return;
    }

    // Handle Backspace - delete mention chips
    if (e.key === 'Backspace') {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;

      const range = selection.getRangeAt(0);

      // Check if cursor is right after a mention chip
      if (range.collapsed && range.startOffset === 0) {
        const node = range.startContainer;

        // Look for previous sibling that might be a mention
        let prevNode: Node | null = null;
        if (node.nodeType === Node.TEXT_NODE && node.previousSibling) {
          prevNode = node.previousSibling;
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          const el = node as HTMLElement;
          const children = el.childNodes;
          // Find position in parent
          for (let i = 0; i < children.length; i++) {
            if (children[i] === range.startContainer && i > 0) {
              prevNode = children[i - 1];
              break;
            }
          }
        }

        if (prevNode && prevNode.nodeType === Node.ELEMENT_NODE) {
          const prevEl = prevNode as HTMLElement;
          // Check for both @-mention and #-tag chips
          if (prevEl.hasAttribute('data-mention-id') || prevEl.hasAttribute('data-tag-name')) {
            e.preventDefault();
            prevEl.remove();
            handleInput();
            return;
          }
        }
      }

      // Check if selection is inside or adjacent to a mention or tag chip
      const parentEl = range.startContainer.parentElement;
      if (parentEl?.hasAttribute('data-mention-id') || parentEl?.hasAttribute('data-tag-name')) {
        e.preventDefault();
        parentEl.remove();
        handleInput();
      }
    }
  };

  /**
   * Handle focus
   */
  const handleFocus = () => {
    setIsFocused(true);
  };

  /**
   * Handle blur
   */
  const handleBlur = () => {
    setIsFocused(false);
    // Delay closing mention dropdown to allow clicking on it
    setTimeout(() => {
      props.onMentionClose();
    }, 200);
  };

  /**
   * Handle paste - strip formatting and paste as plain text
   */
  const handlePaste = (e: ClipboardEvent) => {
    e.preventDefault();
    const text = e.clipboardData?.getData('text/plain') || '';
    document.execCommand('insertText', false, text);
  };

  const showPlaceholder = () => !internalValue() && !isFocused();

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <div
        ref={editorRef}
        contentEditable={!props.disabled}
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onPaste={handlePaste}
        style={{
          width: '100%',
          padding: tempoDesign.spacing.md,
          background: tempoDesign.colors.background,
          border: `1px solid ${isFocused() ? tempoDesign.colors.ring : tempoDesign.colors.input}`,
          'border-radius': tempoDesign.radius.md,
          'font-size': tempoDesign.typography.sizes.sm,
          'font-family': tempoDesign.typography.fontFamily,
          color: tempoDesign.colors.foreground,
          'min-height': props.minHeight || '60px',
          'max-height': props.maxHeight || '200px',
          'overflow-y': 'auto',
          outline: 'none',
          'white-space': 'pre-wrap',
          'word-break': 'break-word',
          'line-height': tempoDesign.typography.lineHeights.relaxed,
          cursor: props.disabled ? 'not-allowed' : 'text',
          opacity: props.disabled ? '0.5' : '1',
          'box-sizing': 'border-box',
          resize: props.resizable ? 'vertical' : 'none',
        }}
      />
      {/* Placeholder */}
      <Show when={showPlaceholder()}>
        <div
          style={{
            position: 'absolute',
            top: tempoDesign.spacing.md,
            left: tempoDesign.spacing.md,
            right: tempoDesign.spacing.md,
            color: tempoDesign.colors.mutedForeground,
            'font-size': tempoDesign.typography.sizes.sm,
            'font-family': tempoDesign.typography.fontFamily,
            'pointer-events': 'none',
            'user-select': 'none',
            'white-space': 'pre-wrap',
            'line-height': tempoDesign.typography.lineHeights.relaxed,
          }}
        >
          {props.placeholder}
        </div>
      </Show>
    </div>
  );
};
