/**
 * Composition Notes
 *
 * Displays and manages notes/comments on a project (composition) itself.
 * These are project-level notes, not entry-level comments.
 * Supports @-mentions for entries and #-tags for tag references.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal, onMount } from 'solid-js';
import { useNavigate } from '@tanstack/solid-router';
import { PencilSimple, Trash, ChatCircle, PaperPlaneTilt } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { LedgerService } from '../services/ledger.service';
import { LedgerMentionInput } from '../../shared/components/LedgerMentionInput';
import { RichText } from '../../shared/components/RichText';
import type { CompositionComment } from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('CompositionNotes');

// =============================================================================
// TYPES
// =============================================================================

export interface CompositionNotesProps {
  projectTag: string;
  onCommentAdded?: () => void;
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Format a date as relative time (e.g., "2 days ago")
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
    return `${diffMinutes} ${diffMinutes === 1 ? 'minute' : 'minutes'} ago`;
  } else if (diffHours < 24) {
    return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
  } else if (diffDays === 1) {
    return 'Yesterday';
  } else if (diffDays < 7) {
    return `${diffDays} days ago`;
  } else if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;
  } else {
    const months = Math.floor(diffDays / 30);
    return `${months} ${months === 1 ? 'month' : 'months'} ago`;
  }
}

// =============================================================================
// COMPONENT
// =============================================================================

export const CompositionNotes: Component<CompositionNotesProps> = (props) => {
  const navigate = useNavigate();
  const [comments, setComments] = createSignal<CompositionComment[]>([]);
  const [isLoading, setIsLoading] = createSignal(true);
  const [newComment, setNewComment] = createSignal('');
  const [editingId, setEditingId] = createSignal<string | null>(null);
  const [editContent, setEditContent] = createSignal('');
  const [isSubmitting, setIsSubmitting] = createSignal(false);

  // ==========================================================================
  // LIFECYCLE
  // ==========================================================================

  onMount(async () => {
    await loadComments();
  });

  // ==========================================================================
  // DATA LOADING
  // ==========================================================================

  const loadComments = async () => {
    setIsLoading(true);
    try {
      const compositionComments = await LedgerService.getCompositionComments(props.projectTag);
      setComments(compositionComments);
    } catch (error) {
      log.error('Failed to load composition comments', error);
    } finally {
      setIsLoading(false);
    }
  };

  // ==========================================================================
  // ACTIONS
  // ==========================================================================

  const handleAddComment = async () => {
    const content = newComment().trim();
    if (!content || isSubmitting()) return;

    setIsSubmitting(true);
    try {
      await LedgerService.addCompositionComment({
        compositionTag: props.projectTag,
        content,
      });

      setNewComment('');
      await loadComments();
      props.onCommentAdded?.();

      log.info(`Added note to composition: ${props.projectTag}`);
    } catch (error) {
      log.error('Failed to add composition comment', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditComment = async (commentId: string) => {
    const content = editContent().trim();
    if (!content || isSubmitting()) return;

    setIsSubmitting(true);
    try {
      await LedgerService.updateCompositionComment(commentId, content);

      setEditingId(null);
      setEditContent('');
      await loadComments();

      log.info(`Updated note: ${commentId}`);
    } catch (error) {
      log.error('Failed to update composition comment', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    // eslint-disable-next-line no-alert
    if (!globalThis.confirm('Delete this note?')) return;

    try {
      await LedgerService.deleteCompositionComment(commentId);
      await loadComments();

      log.info(`Deleted note: ${commentId}`);
    } catch (error) {
      log.error('Failed to delete composition comment', error);
    }
  };

  const startEdit = (comment: CompositionComment) => {
    setEditingId(comment.id);
    setEditContent(comment.content);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditContent('');
  };

  /**
   * Navigate to an entry when clicked in RichText
   */
  const handleMentionClick = (entryId: string) => {
    navigate({ to: `/tempo/ledger/${entryId}` });
  };

  /**
   * Navigate to a tag when clicked in RichText
   */
  const handleTagClick = (tagName: string) => {
    navigate({ to: `/tempo/ledger/tag/${encodeURIComponent(tagName)}` });
  };

  // ==========================================================================
  // RENDER
  // ==========================================================================

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: tempoDesign.spacing.md,
      }}
    >
      {/* Add Note Form */}
      <div
        style={{
          display: 'flex',
          gap: tempoDesign.spacing.sm,
        }}
      >
        <div style={{ flex: 1 }}>
          <LedgerMentionInput
            value={newComment()}
            onChange={setNewComment}
            placeholder="Add a note... (use @ to mention entries, # for tags)"
            minHeight="60px"
            disabled={isSubmitting()}
            usePortal={true}
          />
        </div>
        <button
          onClick={handleAddComment}
          disabled={!newComment().trim() || isSubmitting()}
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            width: '40px',
            height: '40px',
            'border-radius': tempoDesign.radius.md,
            border: 'none',
            background: tempoDesign.colors.primary,
            color: tempoDesign.colors.primaryForeground,
            cursor: !newComment().trim() || isSubmitting() ? 'not-allowed' : 'pointer',
            opacity: !newComment().trim() || isSubmitting() ? 0.5 : 1,
            'flex-shrink': 0,
            'align-self': 'flex-end',
            transition: `all ${tempoDesign.transitions.fast}`,
          }}
        >
          <PaperPlaneTilt size={18} weight="bold" />
        </button>
      </div>

      {/* Notes List */}
      <Show when={!isLoading()}>
        <Show when={comments().length > 0}>
          <div
            style={{
              display: 'flex',
              'flex-direction': 'column',
              gap: tempoDesign.spacing.sm,
            }}
          >
            <For each={comments()}>
              {(comment) => {
                const isEditing = () => editingId() === comment.id;

                return (
                  <div
                    style={{
                      padding: tempoDesign.spacing.md,
                      background: tempoDesign.colors.card,
                      'border-radius': tempoDesign.radius.md,
                      border: `1px solid ${tempoDesign.colors.cardBorder}`,
                    }}
                  >
                    <Show
                      when={!isEditing()}
                      fallback={
                        /* Edit Mode */
                        <div
                          style={{
                            display: 'flex',
                            'flex-direction': 'column',
                            gap: tempoDesign.spacing.sm,
                          }}
                        >
                          <LedgerMentionInput
                            value={editContent()}
                            onChange={setEditContent}
                            placeholder="Edit note..."
                            minHeight="60px"
                            disabled={isSubmitting()}
                            usePortal={true}
                          />
                          <div
                            style={{
                              display: 'flex',
                              gap: tempoDesign.spacing.sm,
                              'justify-content': 'flex-end',
                            }}
                          >
                            <button
                              onClick={cancelEdit}
                              disabled={isSubmitting()}
                              style={{
                                padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
                                background: 'transparent',
                                border: `1px solid ${tempoDesign.colors.border}`,
                                'border-radius': tempoDesign.radius.md,
                                color: tempoDesign.colors.foreground,
                                'font-size': tempoDesign.typography.sizes.sm,
                                cursor: 'pointer',
                              }}
                            >
                              Cancel
                            </button>
                            <button
                              onClick={() => handleEditComment(comment.id)}
                              disabled={!editContent().trim() || isSubmitting()}
                              style={{
                                padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
                                background: tempoDesign.colors.primary,
                                border: 'none',
                                'border-radius': tempoDesign.radius.md,
                                color: tempoDesign.colors.primaryForeground,
                                'font-size': tempoDesign.typography.sizes.sm,
                                cursor:
                                  !editContent().trim() || isSubmitting()
                                    ? 'not-allowed'
                                    : 'pointer',
                                opacity: !editContent().trim() || isSubmitting() ? 0.5 : 1,
                              }}
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      }
                    >
                      {/* View Mode */}
                      <div>
                        {/* Content with rendered mentions and tags */}
                        <div
                          style={{
                            'font-size': tempoDesign.typography.sizes.sm,
                            color: tempoDesign.colors.foreground,
                            'line-height': tempoDesign.typography.lineHeights.relaxed,
                          }}
                        >
                          "
                          <RichText
                            content={comment.content}
                            mentions={comment.mentions}
                            tagMentions={comment.tagMentions}
                            onMentionClick={handleMentionClick}
                            onTagClick={handleTagClick}
                          />
                          "
                        </div>

                        {/* Footer with timestamp and actions */}
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'space-between',
                            'margin-top': tempoDesign.spacing.sm,
                          }}
                        >
                          <span
                            style={{
                              'font-size': tempoDesign.typography.sizes.xs,
                              color: tempoDesign.colors.mutedForeground,
                            }}
                          >
                            Added {formatRelativeTime(comment.createdAt)}
                            {comment.updatedAt && ' (edited)'}
                          </span>

                          <div style={{ display: 'flex', gap: tempoDesign.spacing.xs }}>
                            <button
                              onClick={() => startEdit(comment)}
                              style={{
                                display: 'flex',
                                'align-items': 'center',
                                'justify-content': 'center',
                                width: '28px',
                                height: '28px',
                                background: 'transparent',
                                border: 'none',
                                'border-radius': tempoDesign.radius.sm,
                                cursor: 'pointer',
                                color: tempoDesign.colors.mutedForeground,
                                transition: `all ${tempoDesign.transitions.fast}`,
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.background = tempoDesign.colors.secondary;
                                e.currentTarget.style.color = tempoDesign.colors.foreground;
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.background = 'transparent';
                                e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
                              }}
                              title="Edit"
                            >
                              <PencilSimple size={14} />
                            </button>
                            <button
                              onClick={() => handleDeleteComment(comment.id)}
                              style={{
                                display: 'flex',
                                'align-items': 'center',
                                'justify-content': 'center',
                                width: '28px',
                                height: '28px',
                                background: 'transparent',
                                border: 'none',
                                'border-radius': tempoDesign.radius.sm,
                                cursor: 'pointer',
                                color: tempoDesign.colors.mutedForeground,
                                transition: `all ${tempoDesign.transitions.fast}`,
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.background = `${tempoDesign.colors.destructive}20`;
                                e.currentTarget.style.color = tempoDesign.colors.destructive;
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.background = 'transparent';
                                e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
                              }}
                              title="Delete"
                            >
                              <Trash size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </Show>
                  </div>
                );
              }}
            </For>
          </div>
        </Show>

        {/* Empty State */}
        <Show when={comments().length === 0}>
          <div
            style={{
              padding: tempoDesign.spacing.xl,
              'text-align': 'center',
              background: tempoDesign.colors.secondary,
              'border-radius': tempoDesign.radius.lg,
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
              No notes yet. Add notes about this project's goals, context, or progress.
            </p>
          </div>
        </Show>
      </Show>

      {/* Loading State */}
      <Show when={isLoading()}>
        <div
          style={{
            padding: tempoDesign.spacing.lg,
            'text-align': 'center',
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          Loading notes...
        </div>
      </Show>
    </div>
  );
};

export default CompositionNotes;
