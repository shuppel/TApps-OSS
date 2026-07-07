/**
 * Tag Browser Modal
 *
 * Modal for browsing all tags with search, pin/unpin toggles, and usage stats.
 * Shows tags grouped by type: Compositions, Collections, Pinned, All Tags.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal, createEffect, createMemo } from 'solid-js';
import { X, MagnifyingGlass, Star, Tag, Stack, Folder, Hash } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { LedgerService } from '../services/ledger.service';
import { TAG_TYPE_COLORS, type TagMetadata } from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('TagBrowserModal');

export interface TagBrowserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTagClick: (tagName: string) => void;
}

/** Tag entry from getAllTagsWithStats */
interface TagEntry {
  tagName: string;
  metadata: TagMetadata | null;
  entryCount: number;
  lastUsedAt: string | null;
  isPinned: boolean;
}

export const TagBrowserModal: Component<TagBrowserModalProps> = (props) => {
  const [searchQuery, setSearchQuery] = createSignal('');
  const [tags, setTags] = createSignal<TagEntry[]>([]);
  const [isLoading, setIsLoading] = createSignal(true);

  // Load all tags when modal opens
  createEffect(() => {
    if (props.isOpen) {
      loadTags();
    }
  });

  const loadTags = async () => {
    setIsLoading(true);
    try {
      const allTags = await LedgerService.getAllTagsWithStats();
      setTags(allTags);
    } catch (error) {
      log.error('Failed to load tags', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle pin state for a tag
  const togglePin = async (tagName: string, currentlyPinned: boolean) => {
    try {
      if (currentlyPinned) {
        await LedgerService.unpinTag(tagName);
      } else {
        await LedgerService.pinTag(tagName);
      }
      // Refresh the list
      await loadTags();
    } catch (error) {
      log.error('Failed to toggle pin', error);
    }
  };

  // Filter and group tags
  const filteredTags = createMemo(() => {
    const query = searchQuery().toLowerCase().trim();
    let result = tags();

    if (query) {
      result = result.filter((t) => t.tagName.toLowerCase().includes(query));
    }

    return result;
  });

  // Group tags by type
  const groupedTags = createMemo(() => {
    const all = filteredTags();

    const compositions = all.filter((t) => t.metadata?.type === 'composition');
    const collections = all.filter((t) => t.metadata?.type === 'collection');
    const pinned = all.filter(
      (t) => t.isPinned && (!t.metadata?.type || t.metadata.type === 'tag')
    );
    const otherTags = all.filter(
      (t) => (!t.metadata?.type || t.metadata.type === 'tag') && !t.isPinned
    );

    return { compositions, collections, pinned, otherTags };
  });

  const handleTagClick = (tagName: string) => {
    props.onTagClick(tagName);
    props.onClose();
  };

  // Get icon for tag type
  const getTagIcon = (tag: TagEntry) => {
    if (tag.metadata?.type === 'composition') return Stack;
    if (tag.metadata?.type === 'collection') return Folder;
    return Tag;
  };

  // Get color for tag type
  const getTagColor = (tag: TagEntry) => {
    if (tag.metadata?.color) return tag.metadata.color;
    if (tag.metadata?.type === 'composition') return TAG_TYPE_COLORS.composition;
    if (tag.metadata?.type === 'collection') return TAG_TYPE_COLORS.collection;
    return TAG_TYPE_COLORS.tag;
  };

  // Render a tag row - clean, focused design
  const TagRow: Component<{ tag: TagEntry }> = (rowProps) => {
    const Icon = getTagIcon(rowProps.tag);
    const color = getTagColor(rowProps.tag);

    return (
      <button
        onClick={() => handleTagClick(rowProps.tag.tagName)}
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: tempoDesign.spacing.sm,
          width: '100%',
          padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`,
          'border-radius': tempoDesign.radius.md,
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          'text-align': 'left',
          transition: `all ${tempoDesign.transitions.fast}`,
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = tempoDesign.colors.secondary;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'transparent';
        }}
      >
        {/* Pin indicator (visual only, click handled separately) */}
        <div
          onClick={(e) => {
            e.stopPropagation();
            togglePin(rowProps.tag.tagName, rowProps.tag.isPinned);
          }}
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            width: '24px',
            height: '24px',
            'border-radius': tempoDesign.radius.sm,
            cursor: 'pointer',
            color: rowProps.tag.isPinned ? '#F59E0B' : tempoDesign.colors.border,
            transition: `all ${tempoDesign.transitions.fast}`,
          }}
          title={rowProps.tag.isPinned ? 'Unpin tag' : 'Pin tag'}
        >
          <Star size={14} weight={rowProps.tag.isPinned ? 'fill' : 'regular'} />
        </div>

        {/* Tag icon with type color */}
        <div
          style={{
            width: '32px',
            height: '32px',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            background: `${color}15`,
            'border-radius': tempoDesign.radius.md,
            'flex-shrink': 0,
          }}
        >
          <Icon size={16} color={color} weight="duotone" />
        </div>

        {/* Tag name - prominent */}
        <span
          style={{
            flex: 1,
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.medium,
            color: tempoDesign.colors.foreground,
            overflow: 'hidden',
            'text-overflow': 'ellipsis',
            'white-space': 'nowrap',
          }}
        >
          #{rowProps.tag.tagName}
        </span>

        {/* Entry count - subtle badge */}
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.xs,
            'font-weight': tempoDesign.typography.weights.medium,
            color: tempoDesign.colors.mutedForeground,
            background: tempoDesign.colors.muted,
            padding: `2px ${tempoDesign.spacing.sm}`,
            'border-radius': tempoDesign.radius.full,
            'flex-shrink': 0,
          }}
        >
          {rowProps.tag.entryCount}
        </span>
      </button>
    );
  };

  // Render a section with clean header
  const TagSection: Component<{
    title: string;
    icon: typeof Tag;
    color: string;
    tags: TagEntry[];
  }> = (sectionProps) => (
    <Show when={sectionProps.tags.length > 0}>
      <div style={{ 'margin-bottom': tempoDesign.spacing.md }}>
        {/* Section header - subtle divider style */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: tempoDesign.spacing.sm,
            'margin-bottom': tempoDesign.spacing.xs,
            padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
          }}
        >
          <sectionProps.icon size={12} color={sectionProps.color} weight="bold" />
          <span
            style={{
              'font-size': '11px',
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.mutedForeground,
              'text-transform': 'uppercase',
              'letter-spacing': '0.08em',
            }}
          >
            {sectionProps.title}
          </span>
          <div
            style={{
              flex: 1,
              height: '1px',
              background: tempoDesign.colors.border,
              opacity: 0.5,
            }}
          />
          <span
            style={{
              'font-size': '11px',
              color: tempoDesign.colors.mutedForeground,
              opacity: 0.7,
            }}
          >
            {sectionProps.tags.length}
          </span>
        </div>

        {/* Tags list */}
        <div style={{ display: 'flex', 'flex-direction': 'column', gap: '2px' }}>
          <For each={sectionProps.tags}>{(tag) => <TagRow tag={tag} />}</For>
        </div>
      </div>
    </Show>
  );

  return (
    <Show when={props.isOpen}>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          'z-index': 10000,
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          background: 'rgba(0, 0, 0, 0.7)',
          'backdrop-filter': 'blur(4px)',
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            props.onClose();
          }
        }}
      >
        <div
          style={{
            width: '100%',
            'max-width': '560px',
            'max-height': '80vh',
            background: tempoDesign.colors.card,
            'border-radius': tempoDesign.radius.xl,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'box-shadow': tempoDesign.shadows.lg,
            display: 'flex',
            'flex-direction': 'column',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              padding: tempoDesign.spacing.lg,
              'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
            }}
          >
            <div style={{ display: 'flex', 'align-items': 'center', gap: tempoDesign.spacing.sm }}>
              <Hash size={20} color={tempoDesign.colors.primary} />
              <h2
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.lg,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Browse Tags
              </h2>
              <span
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                ({tags().length})
              </span>
            </div>
            <button
              onClick={() => props.onClose()}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                width: '32px',
                height: '32px',
                background: 'transparent',
                border: 'none',
                'border-radius': tempoDesign.radius.md,
                cursor: 'pointer',
                color: tempoDesign.colors.mutedForeground,
                transition: `all ${tempoDesign.transitions.fast}`,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = tempoDesign.colors.muted;
                e.currentTarget.style.color = tempoDesign.colors.foreground;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
              }}
              title="Close"
            >
              <X size={20} />
            </button>
          </div>

          {/* Search */}
          <div style={{ padding: tempoDesign.spacing.md }}>
            <div style={{ position: 'relative' }}>
              <MagnifyingGlass
                size={16}
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: tempoDesign.colors.mutedForeground,
                }}
              />
              <input
                type="text"
                placeholder="Search tags..."
                value={searchQuery()}
                onInput={(e) => setSearchQuery(e.currentTarget.value)}
                style={{
                  width: '100%',
                  padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.sm} ${tempoDesign.spacing.sm} 36px`,
                  background: tempoDesign.colors.background,
                  border: `1px solid ${tempoDesign.colors.input}`,
                  'border-radius': tempoDesign.radius.md,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-family': tempoDesign.typography.fontFamily,
                  color: tempoDesign.colors.foreground,
                  outline: 'none',
                }}
                autofocus
              />
            </div>
          </div>

          {/* Content */}
          <div
            style={{
              flex: 1,
              'overflow-y': 'auto',
              padding: `0 ${tempoDesign.spacing.md} ${tempoDesign.spacing.md}`,
            }}
          >
            <Show
              when={!isLoading()}
              fallback={
                <div
                  style={{
                    padding: tempoDesign.spacing.xl,
                    'text-align': 'center',
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  Loading tags...
                </div>
              }
            >
              <Show
                when={filteredTags().length > 0}
                fallback={
                  <div
                    style={{
                      padding: tempoDesign.spacing['2xl'],
                      'text-align': 'center',
                      display: 'flex',
                      'flex-direction': 'column',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.sm,
                    }}
                  >
                    <div
                      style={{
                        width: '48px',
                        height: '48px',
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                        background: tempoDesign.colors.muted,
                        'border-radius': tempoDesign.radius.lg,
                      }}
                    >
                      <Tag size={24} color={tempoDesign.colors.mutedForeground} />
                    </div>
                    <p
                      style={{
                        margin: 0,
                        color: tempoDesign.colors.mutedForeground,
                        'font-size': tempoDesign.typography.sizes.sm,
                      }}
                    >
                      {searchQuery() ? 'No tags match your search' : 'No tags created yet'}
                    </p>
                  </div>
                }
              >
                {/* Compositions */}
                <TagSection
                  title="Compositions"
                  icon={Stack}
                  color={TAG_TYPE_COLORS.composition}
                  tags={groupedTags().compositions}
                />

                {/* Collections */}
                <TagSection
                  title="Collections"
                  icon={Folder}
                  color={TAG_TYPE_COLORS.collection}
                  tags={groupedTags().collections}
                />

                {/* Pinned Tags */}
                <TagSection
                  title="Pinned Tags"
                  icon={Star}
                  color="#F59E0B"
                  tags={groupedTags().pinned}
                />

                {/* Other Tags */}
                <TagSection
                  title="All Tags"
                  icon={Tag}
                  color={TAG_TYPE_COLORS.tag}
                  tags={groupedTags().otherTags}
                />
              </Show>
            </Show>
          </div>
        </div>
      </div>
    </Show>
  );
};

export default TagBrowserModal;
