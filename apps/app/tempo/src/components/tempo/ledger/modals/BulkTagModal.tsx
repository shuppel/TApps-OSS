/**
 * Bulk Tag Modal
 *
 * Modal for adding or removing tags from multiple ledger entries.
 * Uses tag autocomplete with existing tags and shows preview of affected entries.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal, createEffect, createMemo } from 'solid-js';
import { X, Tag, MagnifyingGlass, Plus, Minus, Check } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { LedgerService } from '../services/ledger.service';
import { type LedgerEntry } from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('BulkTagModal');

export type BulkTagMode = 'add' | 'remove';

export interface BulkTagModalProps {
  isOpen: boolean;
  mode: BulkTagMode;
  selectedEntries: LedgerEntry[];
  onClose: () => void;
  onComplete: (modifiedCount: number) => void;
}

export const BulkTagModal: Component<BulkTagModalProps> = (props) => {
  const [tagInput, setTagInput] = createSignal('');
  const [selectedTag, setSelectedTag] = createSignal<string | null>(null);
  const [existingTags, setExistingTags] = createSignal<string[]>([]);
  const [isSubmitting, setIsSubmitting] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  // Load existing tags when modal opens
  createEffect(() => {
    if (props.isOpen) {
      loadExistingTags();
      setTagInput('');
      setSelectedTag(null);
      setError(null);
    }
  });

  const loadExistingTags = async () => {
    try {
      const tags = await LedgerService.getAllUsedTags();
      setExistingTags(tags);
    } catch (err) {
      log.error('Failed to load tags', err);
    }
  };

  // For remove mode, only show tags that exist on at least one selected entry
  const relevantTags = createMemo(() => {
    if (props.mode === 'add') {
      return existingTags();
    }
    // For remove mode, get intersection of tags across selected entries
    const tagsOnSelectedEntries = new Set<string>();
    for (const entry of props.selectedEntries) {
      if (entry.tags) {
        for (const tag of entry.tags) {
          tagsOnSelectedEntries.add(tag);
        }
      }
    }
    return Array.from(tagsOnSelectedEntries).sort();
  });

  // Filter tags based on search input
  const filteredTags = createMemo(() => {
    const query = tagInput().toLowerCase().trim();
    if (!query) return relevantTags();
    return relevantTags().filter((tag) => tag.toLowerCase().includes(query));
  });

  // Check if the current input is a new tag (not in existing tags)
  const isNewTag = createMemo(() => {
    const query = tagInput().trim();
    if (!query) return false;
    return !existingTags().some((t) => t.toLowerCase() === query.toLowerCase());
  });

  // Preview: how many entries will be affected
  const affectedCount = createMemo(() => {
    const tag = selectedTag();
    if (!tag) return 0;

    if (props.mode === 'add') {
      // Count entries that don't already have this tag
      return props.selectedEntries.filter((e) => !e.tags?.includes(tag)).length;
    } else {
      // Count entries that have this tag
      return props.selectedEntries.filter((e) => e.tags?.includes(tag)).length;
    }
  });

  const handleSelectTag = (tag: string) => {
    setSelectedTag(tag);
    setTagInput(tag);
  };

  const handleCreateNewTag = () => {
    const newTag = tagInput().trim();
    if (newTag && props.mode === 'add') {
      setSelectedTag(newTag);
    }
  };

  const handleSubmit = async () => {
    const tag = selectedTag();
    if (!tag) {
      setError('Please select or enter a tag');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const entryIds = props.selectedEntries.map((e) => e.id);
      let modifiedCount: number;

      if (props.mode === 'add') {
        modifiedCount = await LedgerService.bulkAddTag(entryIds, tag);
      } else {
        modifiedCount = await LedgerService.bulkRemoveTag(entryIds, tag);
      }

      log.info(`Bulk ${props.mode} tag "${tag}" - ${modifiedCount} entries modified`);
      props.onComplete(modifiedCount);
    } catch (err) {
      log.error(`Bulk ${props.mode} tag failed`, err);
      setError(err instanceof Error ? err.message : 'Operation failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      props.onClose();
    } else if (e.key === 'Enter' && selectedTag()) {
      handleSubmit();
    }
  };

  const modeLabel = () => (props.mode === 'add' ? 'Add Tag' : 'Remove Tag');
  const modeIcon = () => (props.mode === 'add' ? Plus : Minus);
  const modeColor = () =>
    props.mode === 'add' ? tempoDesign.colors.primary : tempoDesign.colors.warning;

  return (
    <Show when={props.isOpen}>
      {/* Backdrop */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.6)',
          'backdrop-filter': 'blur(4px)',
          'z-index': 1000,
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          padding: tempoDesign.spacing.lg,
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) props.onClose();
        }}
        onKeyDown={handleKeyDown}
      >
        {/* Modal */}
        <div
          style={{
            width: '100%',
            'max-width': '440px',
            'max-height': '80vh',
            overflow: 'hidden',
            display: 'flex',
            'flex-direction': 'column',
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.xl,
            'box-shadow': tempoDesign.shadows.lg,
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-tag-title"
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              padding: tempoDesign.spacing.lg,
              'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
              'flex-shrink': 0,
            }}
          >
            <div style={{ display: 'flex', 'align-items': 'center', gap: tempoDesign.spacing.sm }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  'border-radius': tempoDesign.radius.md,
                  background: `${modeColor()}15`,
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                }}
              >
                {(() => {
                  const Icon = modeIcon();
                  return <Icon size={20} color={modeColor()} weight="duotone" />;
                })()}
              </div>
              <div>
                <h2
                  id="bulk-tag-title"
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.lg,
                    'font-weight': tempoDesign.typography.weights.semibold,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  {modeLabel()}
                </h2>
                <p
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  {props.selectedEntries.length} entries selected
                </p>
              </div>
            </div>
            <button
              onClick={() => props.onClose()}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                width: '36px',
                height: '36px',
                background: 'transparent',
                border: 'none',
                'border-radius': tempoDesign.radius.md,
                cursor: 'pointer',
                color: tempoDesign.colors.mutedForeground,
                transition: `all ${tempoDesign.transitions.fast}`,
              }}
              aria-label="Close"
            >
              <X size={20} />
            </button>
          </div>

          {/* Content */}
          <div
            style={{
              padding: tempoDesign.spacing.lg,
              display: 'flex',
              'flex-direction': 'column',
              gap: tempoDesign.spacing.lg,
              overflow: 'auto',
              flex: 1,
            }}
          >
            {/* Tag Search/Input */}
            <div>
              <label
                style={{
                  display: 'block',
                  'margin-bottom': tempoDesign.spacing.sm,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                }}
              >
                {props.mode === 'add' ? 'Tag to add' : 'Tag to remove'}
              </label>
              <div style={{ position: 'relative' }}>
                <MagnifyingGlass
                  size={16}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: tempoDesign.colors.mutedForeground,
                    'pointer-events': 'none',
                  }}
                />
                <Input
                  type="text"
                  value={tagInput()}
                  onInput={(e) => {
                    setTagInput(e.currentTarget.value);
                    setSelectedTag(null);
                  }}
                  placeholder={
                    props.mode === 'add' ? 'Search or enter new tag...' : 'Search tags...'
                  }
                  style={{
                    'padding-left': '36px',
                  }}
                />
              </div>
            </div>

            {/* New Tag Option (add mode only) */}
            <Show when={props.mode === 'add' && isNewTag() && tagInput().trim()}>
              <button
                onClick={handleCreateNewTag}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  width: '100%',
                  padding: tempoDesign.spacing.md,
                  background:
                    selectedTag() === tagInput().trim()
                      ? `${tempoDesign.colors.primary}15`
                      : tempoDesign.colors.secondary,
                  border:
                    selectedTag() === tagInput().trim()
                      ? `1px solid ${tempoDesign.colors.primary}`
                      : `1px solid ${tempoDesign.colors.border}`,
                  'border-radius': tempoDesign.radius.md,
                  cursor: 'pointer',
                  'text-align': 'left',
                }}
              >
                <Plus size={16} color={tempoDesign.colors.primary} />
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  Create new tag: <strong>#{tagInput().trim()}</strong>
                </span>
                <Show when={selectedTag() === tagInput().trim()}>
                  <Check
                    size={16}
                    color={tempoDesign.colors.primary}
                    style={{ 'margin-left': 'auto' }}
                  />
                </Show>
              </button>
            </Show>

            {/* Existing Tags List */}
            <Show when={filteredTags().length > 0}>
              <div>
                <label
                  style={{
                    display: 'block',
                    'margin-bottom': tempoDesign.spacing.sm,
                    'font-size': tempoDesign.typography.sizes.xs,
                    'font-weight': tempoDesign.typography.weights.semibold,
                    color: tempoDesign.colors.mutedForeground,
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.05em',
                  }}
                >
                  {props.mode === 'add' ? 'Existing Tags' : 'Tags on Selected Entries'}
                </label>
                <div
                  style={{
                    display: 'flex',
                    'flex-wrap': 'wrap',
                    gap: tempoDesign.spacing.sm,
                    'max-height': '200px',
                    'overflow-y': 'auto',
                    padding: tempoDesign.spacing.sm,
                    background: tempoDesign.colors.background,
                    'border-radius': tempoDesign.radius.md,
                    border: `1px solid ${tempoDesign.colors.border}`,
                  }}
                >
                  <For each={filteredTags()}>
                    {(tag) => {
                      const isSelected = () => selectedTag() === tag;
                      return (
                        <button
                          onClick={() => handleSelectTag(tag)}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '4px',
                            padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
                            background: isSelected() ? `${modeColor()}20` : tempoDesign.colors.card,
                            border: isSelected()
                              ? `1px solid ${modeColor()}`
                              : `1px solid ${tempoDesign.colors.border}`,
                            'border-radius': tempoDesign.radius.full,
                            cursor: 'pointer',
                            'font-size': tempoDesign.typography.sizes.sm,
                            color: isSelected() ? modeColor() : tempoDesign.colors.foreground,
                            transition: `all ${tempoDesign.transitions.fast}`,
                          }}
                        >
                          <Tag size={12} />#{tag}
                          <Show when={isSelected()}>
                            <Check size={12} weight="bold" />
                          </Show>
                        </button>
                      );
                    }}
                  </For>
                </div>
              </div>
            </Show>

            {/* Empty state for remove mode */}
            <Show when={props.mode === 'remove' && relevantTags().length === 0}>
              <div
                style={{
                  padding: tempoDesign.spacing.xl,
                  'text-align': 'center',
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                <Tag
                  size={32}
                  weight="duotone"
                  style={{ 'margin-bottom': tempoDesign.spacing.sm, opacity: 0.5 }}
                />
                <p
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.sm,
                  }}
                >
                  No tags on selected entries
                </p>
              </div>
            </Show>

            {/* Preview */}
            <Show when={selectedTag()}>
              <div
                style={{
                  padding: tempoDesign.spacing.md,
                  background: `${modeColor()}10`,
                  border: `1px solid ${modeColor()}30`,
                  'border-radius': tempoDesign.radius.md,
                }}
              >
                <p
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  <Show
                    when={affectedCount() > 0}
                    fallback={
                      <span style={{ color: tempoDesign.colors.mutedForeground }}>
                        {props.mode === 'add'
                          ? 'All selected entries already have this tag'
                          : 'No selected entries have this tag'}
                      </span>
                    }
                  >
                    <strong>{affectedCount()}</strong> {affectedCount() === 1 ? 'entry' : 'entries'}{' '}
                    will be {props.mode === 'add' ? 'tagged with' : 'untagged from'}{' '}
                    <strong>#{selectedTag()}</strong>
                  </Show>
                </p>
              </div>
            </Show>

            {/* Error */}
            <Show when={error()}>
              <p
                style={{
                  margin: 0,
                  padding: tempoDesign.spacing.md,
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  'border-radius': tempoDesign.radius.md,
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: '#EF4444',
                }}
              >
                {error()}
              </p>
            </Show>
          </div>

          {/* Footer */}
          <div
            style={{
              display: 'flex',
              'justify-content': 'flex-end',
              gap: tempoDesign.spacing.sm,
              padding: tempoDesign.spacing.lg,
              'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
              'flex-shrink': 0,
            }}
          >
            <Button variant="ghost" onClick={props.onClose}>
              Cancel
            </Button>
            <Button
              variant="default"
              onClick={handleSubmit}
              disabled={isSubmitting() || !selectedTag() || affectedCount() === 0}
              style={{
                background: modeColor(),
              }}
            >
              {(() => {
                const Icon = modeIcon();
                return <Icon size={16} />;
              })()}
              {isSubmitting()
                ? 'Processing...'
                : `${modeLabel()} (${affectedCount()} ${affectedCount() === 1 ? 'entry' : 'entries'})`}
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
};
