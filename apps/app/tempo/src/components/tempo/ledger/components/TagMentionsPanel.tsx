/**
 * Tag Mentions Panel
 *
 * Displays all comments that mention a specific tag (#tagname).
 * Shows the comment content with clickable entry/tag mentions,
 * along with the source entry or project.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show, createSignal, createEffect } from 'solid-js';
import { useNavigate } from '@tanstack/solid-router';
import { ChatCircle, CaretDown, CaretRight, Hash, Stack, ArrowSquareOut } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { LedgerService } from '../services/ledger.service';
import { RichText } from '../../shared/components/RichText';
import type { TagCommentReference } from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('TagMentionsPanel');

export interface TagMentionsPanelProps {
  /** The tag name to show mentions for (without #) */
  tagName: string;
  /** Whether the panel starts collapsed */
  defaultCollapsed?: boolean;
}

/**
 * Format relative time for comment timestamps
 */
function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSeconds < 60) {
    return 'Just now';
  } else if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  } else if (diffHours < 24) {
    return `${diffHours}h ago`;
  } else if (diffDays === 1) {
    return 'Yesterday';
  } else if (diffDays < 7) {
    return `${diffDays}d ago`;
  } else if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return `${weeks}w ago`;
  } else {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}

export const TagMentionsPanel: Component<TagMentionsPanelProps> = (props) => {
  const navigate = useNavigate();
  const [isCollapsed, setIsCollapsed] = createSignal(props.defaultCollapsed ?? false);
  const [mentions, setMentions] = createSignal<TagCommentReference[]>([]);
  const [isLoading, setIsLoading] = createSignal(true);

  // Load mentions when tagName changes
  createEffect(() => {
    const tagName = props.tagName;
    if (tagName) {
      loadMentions(tagName);
    }
  });

  const loadMentions = async (tagName: string) => {
    setIsLoading(true);
    try {
      const refs = await LedgerService.getTagMentions(tagName);
      setMentions(refs);
      // Note: contentSnippet in refs contains enough info for display
      // Full comments would need batch loading if we want full mentions array
    } catch (error) {
      log.error('Failed to load tag mentions', error);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Navigate to an entry when clicked
   */
  const handleMentionClick = (entryId: string) => {
    navigate({ to: `/tempo/ledger/${entryId}` });
  };

  /**
   * Navigate to a tag when clicked
   */
  const handleTagClick = (tagName: string) => {
    navigate({ to: `/tempo/ledger/tag/${encodeURIComponent(tagName)}` });
  };

  /**
   * Navigate to the source of a mention
   */
  const handleSourceClick = (ref: TagCommentReference) => {
    if (ref.commentType === 'entry' && ref.sourceEntryId) {
      navigate({ to: `/tempo/ledger/${ref.sourceEntryId}` });
    } else if (ref.commentType === 'composition' && ref.sourceCompositionTag) {
      navigate({ to: `/tempo/ledger/tag/${encodeURIComponent(ref.sourceCompositionTag)}` });
    }
  };

  const mentionCount = () => mentions().length;

  return (
    <div
      style={{
        background: tempoDesign.colors.card,
        'border-radius': tempoDesign.radius.lg,
        border: `1px solid ${tempoDesign.colors.cardBorder}`,
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed())}
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: tempoDesign.spacing.sm,
          width: '100%',
          padding: tempoDesign.spacing.md,
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          'text-align': 'left',
        }}
      >
        <Show
          when={isCollapsed()}
          fallback={<CaretDown size={14} color={tempoDesign.colors.mutedForeground} />}
        >
          <CaretRight size={14} color={tempoDesign.colors.mutedForeground} />
        </Show>
        <Hash size={16} color={tempoDesign.colors.primary} />
        <span
          style={{
            flex: 1,
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.medium,
            color: tempoDesign.colors.foreground,
          }}
        >
          Mentioned In
        </span>
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.xs,
            color: tempoDesign.colors.mutedForeground,
            background: tempoDesign.colors.secondary,
            padding: '2px 8px',
            'border-radius': tempoDesign.radius.full,
          }}
        >
          {mentionCount()} {mentionCount() === 1 ? 'comment' : 'comments'}
        </span>
      </button>

      {/* Content */}
      <Show when={!isCollapsed()}>
        <div
          style={{
            'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
          }}
        >
          {/* Loading State */}
          <Show when={isLoading()}>
            <div
              style={{
                padding: tempoDesign.spacing.lg,
                'text-align': 'center',
                color: tempoDesign.colors.mutedForeground,
                'font-size': tempoDesign.typography.sizes.sm,
              }}
            >
              Loading mentions...
            </div>
          </Show>

          {/* Empty State */}
          <Show when={!isLoading() && mentionCount() === 0}>
            <div
              style={{
                padding: tempoDesign.spacing.xl,
                'text-align': 'center',
              }}
            >
              <ChatCircle
                size={32}
                color={tempoDesign.colors.mutedForeground}
                style={{ 'margin-bottom': tempoDesign.spacing.sm }}
              />
              <p
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                No comments mention this tag yet
              </p>
              <p
                style={{
                  margin: `${tempoDesign.spacing.xs} 0 0 0`,
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                Use #{props.tagName} in a comment to reference this tag
              </p>
            </div>
          </Show>

          {/* Mentions List */}
          <Show when={!isLoading() && mentionCount() > 0}>
            <div
              style={{
                display: 'flex',
                'flex-direction': 'column',
                'max-height': '400px',
                'overflow-y': 'auto',
              }}
            >
              <For each={mentions()}>
                {(ref) => (
                  <div
                    style={{
                      padding: tempoDesign.spacing.md,
                      'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
                    }}
                  >
                    {/* Source indicator */}
                    <button
                      onClick={() => handleSourceClick(ref)}
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: tempoDesign.spacing.xs,
                        padding: 0,
                        'margin-bottom': tempoDesign.spacing.xs,
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      <Show
                        when={ref.commentType === 'entry'}
                        fallback={<Stack size={12} color={tempoDesign.colors.primary} />}
                      >
                        <ArrowSquareOut size={12} color={tempoDesign.colors.mutedForeground} />
                      </Show>
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.primary,
                        }}
                      >
                        <Show
                          when={ref.commentType === 'entry'}
                          fallback={`Composition: ${ref.sourceCompositionTag}`}
                        >
                          {ref.sourceEntryName || 'Entry'}
                        </Show>
                      </span>
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.mutedForeground,
                        }}
                      >
                        {formatRelativeTime(ref.createdAt)}
                      </span>
                    </button>

                    {/* Comment content snippet */}
                    <div
                      style={{
                        'font-size': tempoDesign.typography.sizes.sm,
                        color: tempoDesign.colors.foreground,
                        'line-height': tempoDesign.typography.lineHeights.relaxed,
                        'padding-left': tempoDesign.spacing.md,
                        'border-left': `2px solid ${tempoDesign.colors.cardBorder}`,
                      }}
                    >
                      <RichText
                        content={ref.contentSnippet}
                        onMentionClick={handleMentionClick}
                        onTagClick={handleTagClick}
                      />
                    </div>
                  </div>
                )}
              </For>
            </div>
          </Show>
        </div>
      </Show>
    </div>
  );
};

export default TagMentionsPanel;
