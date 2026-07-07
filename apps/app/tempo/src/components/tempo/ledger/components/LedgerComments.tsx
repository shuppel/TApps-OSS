/**
 * Ledger Comments
 *
 * Comments component with support for nested replies and @-mentions.
 * @-mentions create timeline events on referenced entries.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show, createSignal, createMemo, onMount } from 'solid-js';
import { useNavigate } from '@tanstack/solid-router';
import { ChatCircle, PaperPlaneTilt, X, PencilSimple, Trash } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { LedgerService } from '../services/ledger.service';
import {
  type LedgerComment,
  type LedgerEntry,
  parseMentions,
  renderMentionsAsText,
} from '@shared/core';
import { logger } from '@shared/auth';
import { RichText, LedgerMentionInput } from '../../shared';

const log = logger.create('LedgerComments');

export interface LedgerCommentsProps {
  entryId: string;
  comments: LedgerComment[];
  onCommentAdded?: () => void;
  onCommentDeleted?: () => void;
}

export const LedgerComments: Component<LedgerCommentsProps> = (props) => {
  const navigate = useNavigate();
  const [newComment, setNewComment] = createSignal('');
  const [replyingTo, setReplyingTo] = createSignal<string | null>(null);
  const [replyContent, setReplyContent] = createSignal('');
  const [editingId, setEditingId] = createSignal<string | null>(null);
  const [editContent, setEditContent] = createSignal('');
  const [isSubmitting, setIsSubmitting] = createSignal(false);

  // Entries cache for parsing mentions when submitting
  const [allEntries, setAllEntries] = createSignal<LedgerEntry[]>([]);

  // Load all entries for mention parsing (used when submitting comments)
  onMount(async () => {
    try {
      const entries = await LedgerService.getAllEntries();
      setAllEntries(entries);
    } catch (error) {
      log.error('Failed to load entries for mentions', error);
    }
  });

  // Group comments: top-level and replies
  const groupedComments = createMemo(() => {
    const topLevel = props.comments.filter((c) => !c.parentId);
    const replies = new Map<string, LedgerComment[]>();

    for (const comment of props.comments) {
      if (comment.parentId) {
        if (!replies.has(comment.parentId)) {
          replies.set(comment.parentId, []);
        }
        replies.get(comment.parentId)!.push(comment);
      }
    }

    // Sort replies by date
    for (const [, replyList] of replies) {
      replyList.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    }

    return { topLevel, replies };
  });

  const formatDate = (isoString: string) => {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffDays === 0) {
      return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    } else if (diffDays === 1) {
      return 'Yesterday';
    } else if (diffDays < 7) {
      return `${diffDays} days ago`;
    }
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const handleAddComment = async () => {
    const content = newComment().trim();
    if (!content || isSubmitting()) return;

    setIsSubmitting(true);
    try {
      // Parse mentions from content
      const mentions = parseMentions(content, allEntries());

      // Add comment with mentions
      const comment = await LedgerService.addComment({
        entryId: props.entryId,
        content,
        mentions: mentions.length > 0 ? mentions : undefined,
      });

      // Create timeline events on mentioned entries
      if (mentions.length > 0) {
        await LedgerService.createMentionTimelineEvents(props.entryId, comment.id, mentions);
      }

      setNewComment('');
      props.onCommentAdded?.();
    } catch (error) {
      log.error('Failed to add comment', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddReply = async (parentId: string) => {
    const content = replyContent().trim();
    if (!content || isSubmitting()) return;

    setIsSubmitting(true);
    try {
      // Parse mentions from content
      const mentions = parseMentions(content, allEntries());

      // Add reply with mentions
      const comment = await LedgerService.addComment({
        entryId: props.entryId,
        parentId,
        content,
        mentions: mentions.length > 0 ? mentions : undefined,
      });

      // Create timeline events on mentioned entries
      if (mentions.length > 0) {
        await LedgerService.createMentionTimelineEvents(props.entryId, comment.id, mentions);
      }

      setReplyingTo(null);
      setReplyContent('');
      props.onCommentAdded?.();
    } catch (error) {
      log.error('Failed to add reply', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditComment = async (id: string) => {
    const content = editContent().trim();
    if (!content || isSubmitting()) return;

    setIsSubmitting(true);
    try {
      // Parse and update mentions
      const mentions = parseMentions(content, allEntries());
      await LedgerService.updateComment(id, content, mentions.length > 0 ? mentions : undefined);
      setEditingId(null);
      setEditContent('');
      props.onCommentAdded?.(); // Refresh
    } catch (error) {
      log.error('Failed to edit comment', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteComment = async (id: string) => {
    // eslint-disable-next-line no-alert
    if (!globalThis.confirm('Delete this comment?')) return;

    try {
      await LedgerService.deleteComment(id);
      props.onCommentDeleted?.();
    } catch (error) {
      log.error('Failed to delete comment', error);
    }
  };

  const startEdit = (comment: LedgerComment) => {
    setEditingId(comment.id);
    setEditContent(renderMentionsAsText(comment.content));
  };

  const handleMentionClick = (entryId: string) => {
    navigate({ to: `/tempo/ledger/${entryId}` });
  };

  const CommentItem: Component<{ comment: LedgerComment; isReply?: boolean }> = (itemProps) => {
    const isEditing = () => editingId() === itemProps.comment.id;

    return (
      <div
        style={{
          padding: tempoDesign.spacing.md,
          background: itemProps.isReply ? 'transparent' : tempoDesign.colors.secondary,
          'border-radius': tempoDesign.radius.md,
          'border-left': itemProps.isReply ? `2px solid ${tempoDesign.colors.cardBorder}` : 'none',
          'margin-left': itemProps.isReply ? tempoDesign.spacing.lg : '0',
          'padding-left': itemProps.isReply ? tempoDesign.spacing.md : tempoDesign.spacing.md,
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'space-between',
            'margin-bottom': tempoDesign.spacing.sm,
          }}
        >
          <span
            style={{
              'font-size': tempoDesign.typography.sizes.xs,
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            {formatDate(itemProps.comment.createdAt)}
            {itemProps.comment.updatedAt && ' (edited)'}
          </span>

          <div style={{ display: 'flex', gap: tempoDesign.spacing.xs }}>
            <button
              onClick={() => startEdit(itemProps.comment)}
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
              }}
              title="Edit"
            >
              <PencilSimple size={14} />
            </button>
            <button
              onClick={() => handleDeleteComment(itemProps.comment.id)}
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
              }}
              title="Delete"
            >
              <Trash size={14} />
            </button>
          </div>
        </div>

        {/* Content or Edit Form */}
        <Show
          when={!isEditing()}
          fallback={
            <div
              style={{ display: 'flex', 'flex-direction': 'column', gap: tempoDesign.spacing.sm }}
            >
              <textarea
                value={editContent()}
                onInput={(e) => setEditContent(e.currentTarget.value)}
                style={{
                  width: '100%',
                  padding: tempoDesign.spacing.sm,
                  background: tempoDesign.colors.background,
                  border: `1px solid ${tempoDesign.colors.input}`,
                  'border-radius': tempoDesign.radius.md,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-family': tempoDesign.typography.fontFamily,
                  color: tempoDesign.colors.foreground,
                  resize: 'vertical',
                  'min-height': '60px',
                  outline: 'none',
                }}
              />
              <div
                style={{
                  display: 'flex',
                  gap: tempoDesign.spacing.sm,
                  'justify-content': 'flex-end',
                }}
              >
                <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>
                  Cancel
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => handleEditComment(itemProps.comment.id)}
                  disabled={!editContent().trim() || isSubmitting()}
                >
                  Save
                </Button>
              </div>
            </div>
          }
        >
          <p
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.foreground,
              'line-height': tempoDesign.typography.lineHeights.relaxed,
            }}
          >
            <RichText
              content={itemProps.comment.content}
              mentions={itemProps.comment.mentions}
              onMentionClick={handleMentionClick}
            />
          </p>

          {/* Reply button (only for top-level) */}
          <Show when={!itemProps.isReply}>
            <button
              onClick={() => {
                setReplyingTo(itemProps.comment.id);
                setReplyContent('');
              }}
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                gap: tempoDesign.spacing.xs,
                'margin-top': tempoDesign.spacing.sm,
                padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
                background: 'transparent',
                border: 'none',
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.mutedForeground,
                cursor: 'pointer',
              }}
            >
              <ChatCircle size={12} />
              Reply
            </button>
          </Show>
        </Show>
      </div>
    );
  };

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: tempoDesign.spacing.lg,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
        }}
      >
        <h3
          style={{
            margin: 0,
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.semibold,
            color: tempoDesign.colors.mutedForeground,
            'text-transform': 'uppercase',
            'letter-spacing': '0.05em',
          }}
        >
          Comments ({props.comments.length})
        </h3>
      </div>

      {/* Add Comment Form */}
      <div
        style={{
          display: 'flex',
          gap: tempoDesign.spacing.sm,
          position: 'relative',
        }}
      >
        <div style={{ flex: 1 }}>
          <LedgerMentionInput
            value={newComment()}
            onChange={setNewComment}
            placeholder="Add a comment... Use @ to mention entries"
            minHeight="60px"
            excludeEntryIds={[props.entryId]}
            usePortal={true}
          />
        </div>
        <Button
          variant="default"
          onClick={handleAddComment}
          disabled={!newComment().trim() || isSubmitting()}
          style={{ 'align-self': 'flex-end', 'flex-shrink': 0 }}
        >
          <PaperPlaneTilt size={16} weight="bold" />
        </Button>
      </div>

      {/* Comments List */}
      <Show when={groupedComments().topLevel.length > 0}>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            gap: tempoDesign.spacing.md,
          }}
        >
          <For each={groupedComments().topLevel}>
            {(comment) => (
              <div>
                <CommentItem comment={comment} />

                {/* Replies */}
                <Show when={groupedComments().replies.get(comment.id)}>
                  <div
                    style={{
                      'margin-top': tempoDesign.spacing.sm,
                      display: 'flex',
                      'flex-direction': 'column',
                      gap: tempoDesign.spacing.sm,
                    }}
                  >
                    <For each={groupedComments().replies.get(comment.id)}>
                      {(reply) => <CommentItem comment={reply} isReply />}
                    </For>
                  </div>
                </Show>

                {/* Reply Form */}
                <Show when={replyingTo() === comment.id}>
                  <div
                    style={{
                      'margin-top': tempoDesign.spacing.sm,
                      'margin-left': tempoDesign.spacing.lg,
                      'padding-left': tempoDesign.spacing.md,
                      'border-left': `2px solid ${tempoDesign.colors.primary}`,
                    }}
                  >
                    <LedgerMentionInput
                      value={replyContent()}
                      onChange={setReplyContent}
                      placeholder="Write a reply..."
                      minHeight="60px"
                      autofocus
                      excludeEntryIds={[props.entryId]}
                      usePortal={true}
                    />
                    <div
                      style={{
                        display: 'flex',
                        gap: tempoDesign.spacing.sm,
                        'justify-content': 'flex-end',
                        'margin-top': tempoDesign.spacing.sm,
                      }}
                    >
                      <Button variant="ghost" size="sm" onClick={() => setReplyingTo(null)}>
                        <X size={14} />
                        Cancel
                      </Button>
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => handleAddReply(comment.id)}
                        disabled={!replyContent().trim() || isSubmitting()}
                      >
                        Reply
                      </Button>
                    </div>
                  </div>
                </Show>
              </div>
            )}
          </For>
        </div>
      </Show>

      {/* Empty State */}
      <Show when={groupedComments().topLevel.length === 0}>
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
            No comments yet. Start the conversation!
          </p>
        </div>
      </Show>
    </div>
  );
};
