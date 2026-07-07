/**
 * StatusTimeline - Visual timeline of application status changes
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show, createMemo } from 'solid-js';
import { liquidTenure, statusColors } from '../theme/liquid-tenure';
import { StatusChange, PhaseComment, ApplicationStatus } from '../../../../schemas/tenure';
import { formatDistanceToNow } from 'date-fns';
import { calmTokens } from '@/theme/calm-tokens';

interface StatusTimelineProps {
  statusHistory: StatusChange[];
  currentStatus: string;
  theme?: () => typeof liquidTenure;
  comments?: PhaseComment[];
}

export const StatusTimeline: Component<StatusTimelineProps> = (props) => {
  const theme = () => props.theme?.() || liquidTenure;

  const isValidDate = (d: unknown): d is Date => d instanceof Date && !isNaN(d.getTime());

  const safeFormatDistance = (d: Date | unknown): string => {
    if (!isValidDate(d)) return 'Unknown';
    try {
      return formatDistanceToNow(d, { addSuffix: true });
    } catch {
      return 'Unknown';
    }
  };

  const formatDate = (date: unknown): string => {
    if (!isValidDate(date)) return 'Invalid date';
    try {
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'Invalid date';
    }
  };

  // Merge status changes and comments into timeline items
  const timelineItems = createMemo(() => {
    const items: Array<
      | { type: 'status'; data: StatusChange; index: number }
      | { type: 'comment'; data: PhaseComment }
    > = [];

    // Add status changes
    const sortedHistory = [...props.statusHistory].sort((a, b) => {
      const dateA = new Date(a.timestamp);
      const dateB = new Date(b.timestamp);
      const timeA = isValidDate(dateA) ? dateA.getTime() : 0;
      const timeB = isValidDate(dateB) ? dateB.getTime() : 0;
      return timeB - timeA;
    });

    sortedHistory.forEach((change, index) => {
      items.push({ type: 'status', data: change, index });
    });

    // Add comments
    if (props.comments) {
      props.comments.forEach((comment) => {
        items.push({ type: 'comment', data: comment });
      });
    }

    // Sort all items by timestamp (newest first)
    return items.sort((a, b) => {
      const dateA = a.type === 'status' ? new Date(a.data.timestamp) : new Date(a.data.createdAt);
      const dateB = b.type === 'status' ? new Date(b.data.timestamp) : new Date(b.data.createdAt);
      const timeA = isValidDate(dateA) ? dateA.getTime() : 0;
      const timeB = isValidDate(dateB) ? dateB.getTime() : 0;
      return timeB - timeA;
    });
  });

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: '0',
        position: 'relative',
      }}
    >
      {/* Timeline line */}
      <div
        style={{
          position: 'absolute',
          left: '12px',
          top: '16px',
          bottom: '16px',
          width: '2px',
          background: calmTokens.colors.surface,
          'z-index': '0',
        }}
      />

      <For each={timelineItems()}>
        {(item, index) => {
          const isFirst = () => index() === 0;

          // Status Change Item
          if (item.type === 'status') {
            const change = item.data;
            const isCurrent = () =>
              isFirst() && change.status === (props.currentStatus as ApplicationStatus);
            const statusColor =
              statusColors[change.status as ApplicationStatus] || statusColors.saved;
            const timestamp = new Date(change.timestamp);

            return (
              <div
                style={{
                  display: 'flex',
                  gap: '16px',
                  'align-items': 'flex-start',
                  padding: '12px 0',
                  position: 'relative',
                  'z-index': '1',
                }}
              >
                {/* Status indicator dot */}
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    width: '26px',
                    height: '26px',
                    'border-radius': '50%',
                    background: isFirst() ? statusColor.bg : calmTokens.colors.surfaceElevated,
                    border: `2px solid ${statusColor.border}`,
                    'box-shadow': isFirst() ? `0 0 12px ${statusColor.text}40` : 'none',
                    'flex-shrink': '0',
                  }}
                >
                  <div
                    style={{
                      width: '8px',
                      height: '8px',
                      'border-radius': '50%',
                      background: statusColor.text,
                    }}
                  />
                </div>

                {/* Content */}
                <div style={{ flex: 1, 'padding-top': '2px' }}>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'baseline',
                      gap: '8px',
                      'flex-wrap': 'wrap',
                    }}
                  >
                    <span
                      style={{
                        'font-size': '14px',
                        'font-family': theme().fonts.body,
                        'font-weight': isFirst() ? '600' : '500',
                        color: isFirst() ? statusColor.text : theme().colors.text,
                      }}
                    >
                      {change.status.charAt(0).toUpperCase() + change.status.slice(1)}
                    </span>
                    <Show when={isCurrent()}>
                      <span
                        style={{
                          'font-size': '11px',
                          'font-family': theme().fonts.body,
                          'font-weight': '600',
                          color: statusColor.text,
                          background: statusColor.bg,
                          padding: '2px 8px',
                          'border-radius': '4px',
                          border: `1px solid ${statusColor.border}`,
                        }}
                      >
                        CURRENT
                      </span>
                    </Show>
                  </div>

                  <div
                    style={{
                      'font-size': '12px',
                      'font-family': theme().fonts.body,
                      color: theme().colors.textMuted,
                      'margin-top': '4px',
                    }}
                  >
                    {formatDate(timestamp)}
                    <span style={{ margin: '0 6px', opacity: 0.5 }}>•</span>
                    {safeFormatDistance(timestamp)}
                  </div>

                  <Show when={change.note}>
                    <div
                      style={{
                        'font-size': '13px',
                        'font-family': theme().fonts.body,
                        color: theme().colors.textMuted,
                        'margin-top': '6px',
                        'font-style': 'italic',
                        padding: '8px 12px',
                        background: calmTokens.colors.surfaceLight,
                        'border-radius': '6px',
                        'border-left': `3px solid ${statusColor.border}`,
                      }}
                    >
                      "{change.note}"
                    </div>
                  </Show>
                </div>
              </div>
            );
          }

          // Comment Item
          const comment = item.data;
          const commentStatusColor = statusColors[comment.phase] || statusColors.saved;
          const commentTimestamp = new Date(comment.createdAt);

          return (
            <div
              style={{
                display: 'flex',
                gap: '16px',
                'align-items': 'flex-start',
                padding: '12px 0',
                position: 'relative',
                'z-index': '1',
              }}
            >
              {/* Comment indicator */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  width: '26px',
                  height: '26px',
                  'border-radius': '50%',
                  background: `${commentStatusColor.bg}`,
                  border: `2px dashed ${commentStatusColor.border}`,
                  'flex-shrink': '0',
                }}
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={commentStatusColor.text}
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                </svg>
              </div>

              {/* Content */}
              <div style={{ flex: 1, 'padding-top': '2px' }}>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'baseline',
                    gap: '8px',
                    'flex-wrap': 'wrap',
                  }}
                >
                  <span
                    style={{
                      'font-size': '14px',
                      'font-family': theme().fonts.body,
                      'font-weight': '500',
                      color: theme().colors.text,
                    }}
                  >
                    Comment
                  </span>
                  <span
                    style={{
                      'font-size': '11px',
                      'font-family': theme().fonts.body,
                      'font-weight': '600',
                      color: commentStatusColor.text,
                      background: commentStatusColor.bg,
                      padding: '2px 8px',
                      'border-radius': '4px',
                      border: `1px solid ${commentStatusColor.border}`,
                    }}
                  >
                    {comment.phase.charAt(0).toUpperCase() + comment.phase.slice(1)}
                  </span>
                  <Show when={comment.context}>
                    <span
                      style={{
                        'font-size': '11px',
                        color: theme().colors.textMuted,
                        'font-style': 'italic',
                      }}
                    >
                      • {comment.context}
                    </span>
                  </Show>
                </div>

                <div
                  style={{
                    'font-size': '12px',
                    'font-family': theme().fonts.body,
                    color: theme().colors.textMuted,
                    'margin-top': '4px',
                  }}
                >
                  {formatDate(commentTimestamp)}
                  <span style={{ margin: '0 6px', opacity: 0.5 }}>•</span>
                  {safeFormatDistance(commentTimestamp)}
                </div>

                <div
                  style={{
                    'font-size': '13px',
                    'font-family': theme().fonts.body,
                    color: theme().colors.text,
                    'margin-top': '6px',
                    padding: '8px 12px',
                    background: calmTokens.colors.surfaceLight,
                    'border-radius': '6px',
                    'border-left': `3px solid ${commentStatusColor.border}`,
                    'white-space': 'pre-wrap',
                  }}
                >
                  {comment.text}
                </div>
              </div>
            </div>
          );
        }}
      </For>
    </div>
  );
};

export default StatusTimeline;
