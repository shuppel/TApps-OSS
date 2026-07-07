/**
 * PhaseComments - Simple phase-tied notes for job applications
 *
 * Allows users to jot down notes tied to the current pipeline phase.
 * No activity-type overhead — just write and save.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, For, Show, createMemo } from 'solid-js';
import { pipelineStore } from '../store';
import { liquidTenure, statusColors, pipelineAnimations } from '../theme/liquid-tenure';
import { useMobile } from '../../lib/use-mobile';
import {
  JobApplication,
  ApplicationStatus,
  APPLICATION_STATUS_LABELS,
  PhaseComment,
} from '../../../../schemas/tenure';
import { FluidCard } from '../ui';

interface PhaseCommentsProps {
  job: JobApplication;
  theme: () => typeof liquidTenure;
}

export const PhaseComments: Component<PhaseCommentsProps> = (props) => {
  const theme = () => props.theme();
  const isMobile = useMobile();

  // Form state
  const [isAddingComment, setIsAddingComment] = createSignal(false);
  const [newCommentText, setNewCommentText] = createSignal('');
  const [editingCommentId, setEditingCommentId] = createSignal<string | null>(null);
  const [editText, setEditText] = createSignal('');

  // Get comments sorted by date (newest first)
  const sortedComments = createMemo(() => {
    if (!props.job.comments || props.job.comments.length === 0) return [];
    return [...props.job.comments].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  });

  const handleAddComment = () => {
    const text = newCommentText().trim();
    if (!text) return;

    pipelineStore.addPhaseComment(props.job.id, text, props.job.status as ApplicationStatus);

    setNewCommentText('');
    setIsAddingComment(false);
  };

  const handleEditComment = (comment: PhaseComment) => {
    setEditingCommentId(comment.id);
    setEditText(comment.text);
  };

  const handleSaveEdit = (commentId: string) => {
    const text = editText().trim();
    if (!text) return;

    pipelineStore.updatePhaseComment(props.job.id, commentId, {
      text,
    });

    setEditingCommentId(null);
    setEditText('');
  };

  const handleDeleteComment = (commentId: string) => {
    // eslint-disable-next-line no-alert
    if (confirm('Delete this note?')) {
      pipelineStore.deletePhaseComment(props.job.id, commentId);
    }
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const inputStyle = () => ({
    width: '100%',
    padding: isMobile() ? '10px 12px' : '12px 16px',
    background: theme().colors.background,
    border: `1px solid ${theme().colors.border}`,
    'border-radius': '10px',
    color: theme().colors.text,
    'font-size': '14px',
    'font-family': "'Space Grotesk', system-ui, sans-serif",
    outline: 'none',
    transition: `border-color ${pipelineAnimations.fast}`,
    'box-sizing': 'border-box' as const,
    resize: 'vertical' as const,
  });

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: isMobile() ? '12px' : '16px',
      }}
    >
      {/* Add Note Button */}
      <Show
        when={isAddingComment()}
        fallback={
          <button
            onClick={() => setIsAddingComment(true)}
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              gap: '8px',
              width: '100%',
              padding: isMobile() ? '12px' : '14px',
              background: `${theme().colors.primary}15`,
              border: `1px dashed ${theme().colors.primary}50`,
              'border-radius': '10px',
              color: theme().colors.primary,
              'font-size': '14px',
              'font-family': "'Space Grotesk', system-ui, sans-serif",
              'font-weight': '500',
              cursor: 'pointer',
              transition: `all ${pipelineAnimations.fast}`,
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Add Note
          </button>
        }
      >
        {/* Inline Note Form */}
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            gap: '8px',
            padding: isMobile() ? '12px' : '14px',
            background: theme().colors.surface,
            border: `1px solid ${theme().colors.primary}30`,
            'border-radius': '10px',
          }}
        >
          <textarea
            value={newCommentText()}
            onInput={(e) => setNewCommentText(e.currentTarget.value)}
            placeholder="What's on your mind about this application?"
            rows={3}
            autofocus
            style={inputStyle()}
          />
          <div
            style={{
              display: 'flex',
              gap: '8px',
              'justify-content': 'flex-end',
            }}
          >
            <button
              onClick={() => {
                setIsAddingComment(false);
                setNewCommentText('');
              }}
              style={{
                padding: '8px 14px',
                background: 'transparent',
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '8px',
                color: theme().colors.textMuted,
                'font-size': '13px',
                'font-family': "'Space Grotesk', system-ui, sans-serif",
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              onClick={handleAddComment}
              disabled={!newCommentText().trim()}
              style={{
                padding: '8px 16px',
                background: newCommentText().trim()
                  ? theme().colors.primary
                  : `${theme().colors.primary}50`,
                border: 'none',
                'border-radius': '8px',
                color: theme().colors.background,
                'font-size': '13px',
                'font-family': "'Space Grotesk', system-ui, sans-serif",
                'font-weight': '600',
                cursor: newCommentText().trim() ? 'pointer' : 'not-allowed',
              }}
            >
              Add Note
            </button>
          </div>
        </div>
      </Show>

      {/* Comments List */}
      <Show
        when={sortedComments().length > 0}
        fallback={
          <div
            style={{
              'text-align': 'center',
              padding: '32px 16px',
              color: theme().colors.textMuted,
              'font-size': '14px',
              'font-family': "'Space Grotesk', system-ui, sans-serif",
            }}
          >
            <div style={{ 'margin-bottom': '8px' }}>
              <svg
                width="32"
                height="32"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                style={{
                  opacity: 0.5,
                  margin: '0 auto',
                }}
              >
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
            </div>
            <p style={{ margin: 0 }}>No notes yet</p>
            <p
              style={{
                margin: '8px 0 0',
                'font-size': '12px',
                opacity: 0.7,
              }}
            >
              Jot down thoughts, conversations, and decisions
            </p>
          </div>
        }
      >
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            gap: isMobile() ? '8px' : '12px',
          }}
        >
          <For each={sortedComments()}>
            {(comment) => {
              const colors = statusColors[comment.phase];
              const isEditing = editingCommentId() === comment.id;

              return (
                <FluidCard
                  variant="outlined"
                  style={{
                    padding: isMobile() ? '12px' : '14px',
                    border: `1px solid ${colors.border}`,
                    'border-left': `3px solid ${colors.text}`,
                  }}
                >
                  {/* Header: Phase badge + Date + Actions */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                      'margin-bottom': '8px',
                    }}
                  >
                    {/* Phase Badge */}
                    <span
                      style={{
                        padding: '2px 8px',
                        background: colors.bg,
                        'border-radius': '4px',
                        'font-size': '11px',
                        'font-weight': '600',
                        'font-family': "'Space Grotesk', system-ui, sans-serif",
                        color: colors.text,
                        'text-transform': 'uppercase' as const,
                        'letter-spacing': '0.02em',
                      }}
                    >
                      {APPLICATION_STATUS_LABELS[comment.phase]}
                    </span>

                    {/* Legacy context (still shown for old notes) */}
                    <Show when={comment.context}>
                      <span
                        style={{
                          'font-size': '11px',
                          color: theme().colors.textMuted,
                          'font-style': 'italic',
                        }}
                      >
                        &bull; {comment.context}
                      </span>
                    </Show>

                    <span style={{ flex: 1 }} />

                    {/* Date */}
                    <span
                      style={{
                        'font-size': '11px',
                        color: theme().colors.textMuted,
                      }}
                    >
                      {formatDate(comment.createdAt)}
                    </span>

                    {/* Actions */}
                    <Show when={!isEditing}>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                          onClick={() => handleEditComment(comment)}
                          style={{
                            padding: '4px',
                            background: 'transparent',
                            border: 'none',
                            'border-radius': '4px',
                            color: theme().colors.textMuted,
                            cursor: 'pointer',
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'center',
                          }}
                          title="Edit"
                        >
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                          >
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDeleteComment(comment.id)}
                          style={{
                            padding: '4px',
                            background: 'transparent',
                            border: 'none',
                            'border-radius': '4px',
                            color: theme().colors.textMuted,
                            cursor: 'pointer',
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'center',
                          }}
                          title="Delete"
                        >
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                          >
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          </svg>
                        </button>
                      </div>
                    </Show>
                  </div>

                  {/* Comment Content */}
                  <Show
                    when={isEditing}
                    fallback={
                      <p
                        style={{
                          margin: 0,
                          'font-size': '14px',
                          'line-height': '1.5',
                          color: theme().colors.text,
                          'font-family': "'Space Grotesk', system-ui, sans-serif",
                          'white-space': 'pre-wrap',
                        }}
                      >
                        {comment.text}
                      </p>
                    }
                  >
                    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
                      <textarea
                        value={editText()}
                        onInput={(e) => setEditText(e.currentTarget.value)}
                        rows={3}
                        style={inputStyle()}
                      />
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          onClick={() => {
                            setEditingCommentId(null);
                            setEditText('');
                          }}
                          style={{
                            padding: '6px 12px',
                            background: 'transparent',
                            border: `1px solid ${theme().colors.border}`,
                            'border-radius': '6px',
                            color: theme().colors.textMuted,
                            'font-size': '12px',
                            cursor: 'pointer',
                          }}
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleSaveEdit(comment.id)}
                          style={{
                            padding: '6px 12px',
                            background: theme().colors.primary,
                            border: 'none',
                            'border-radius': '6px',
                            color: theme().colors.background,
                            'font-size': '12px',
                            'font-weight': '600',
                            cursor: 'pointer',
                          }}
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </Show>

                  {/* Edited indicator */}
                  <Show when={comment.updatedAt && !isEditing}>
                    <span
                      style={{
                        'font-size': '10px',
                        color: theme().colors.textMuted,
                        'margin-top': '6px',
                        'font-style': 'italic',
                      }}
                    >
                      Edited
                    </span>
                  </Show>
                </FluidCard>
              );
            }}
          </For>
        </div>
      </Show>
    </div>
  );
};

export default PhaseComments;
