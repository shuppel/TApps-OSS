/**
 * AccomplishmentsTable Component
 *
 * Dense, space-efficient table view of completed tasks.
 * Used in Weekly Report appendix with compact 10pt font.
 *
 * Supports two view modes:
 * - 'list': Card-based view (default, used in AccomplishmentsView)
 * - 'table': Dense table view (used in Weekly Report appendix)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show, createMemo } from 'solid-js';
import { CheckCircle } from 'phosphor-solid';
import type { TaskSnapshot, DebriefSnapshot } from '../types';

// ============================================================================
// TYPES
// ============================================================================

export type ViewMode = 'list' | 'table';

export interface AccomplishmentsTableProps {
  /** Completed tasks to display */
  tasks: TaskSnapshot[];
  /** View mode: 'list' for cards, 'table' for dense table */
  viewMode?: ViewMode;
  /** Optional debrief snapshots for ratings column */
  debriefSnapshots?: DebriefSnapshot[];
  /** Whether to group tasks by date */
  groupByDate?: boolean;
  /** Whether to group tasks by story block */
  groupByStoryBlock?: boolean;
  /** Maximum rows to show (for preview/truncation) */
  maxRows?: number;
  /** Compact mode for even denser display */
  compact?: boolean;
}

// ============================================================================
// DESIGN TOKENS - Print-optimized, matches DebriefStatement
// ============================================================================

const TOKENS = {
  // Neutrals
  neutral: {
    900: '#0f172a',
    800: '#1e293b',
    700: '#334155',
    600: '#475569',
    500: '#64748b',
    400: '#94a3b8',
    300: '#cbd5e1',
    200: '#e2e8f0',
    100: '#f1f5f9',
    50: '#f8fafc',
    white: '#ffffff',
  },
  // Semantic
  semantic: {
    success: '#059669',
    warning: '#d97706',
    error: '#dc2626',
  },
  // Brand
  brand: {
    primary: '#6366f1',
  },
  // Typography
  font: {
    sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
  },
  // Font sizes for table
  fontSize: {
    compact: '9px',
    normal: '10px',
    header: '10px',
  },
  // Spacing
  space: {
    xs: '2px',
    sm: '4px',
    md: '6px',
    lg: '8px',
  },
  // Border radius
  radius: {
    sm: '2px',
    md: '4px',
  },
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h${mins}m` : `${hours}h`;
}

function formatDateShort(dateStr: string): string {
  const date = new Date(dateStr + 'T12:00:00');
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatDayOfWeek(dateStr: string): string {
  const date = new Date(dateStr + 'T12:00:00');
  return date.toLocaleDateString('en-US', { weekday: 'short' });
}

// ============================================================================
// TABLE VIEW COMPONENT
// ============================================================================

interface TableViewProps {
  tasks: TaskSnapshot[];
  groupByDate: boolean;
  groupByStoryBlock: boolean;
  maxRows?: number;
  compact: boolean;
}

const TableView: Component<TableViewProps> = (props) => {
  // Apply max rows if specified
  const displayTasks = createMemo(() => {
    const allTasks = props.tasks;
    if (props.maxRows && allTasks.length > props.maxRows) {
      return allTasks.slice(0, props.maxRows);
    }
    return allTasks;
  });

  const truncated = () => props.maxRows && props.tasks.length > props.maxRows;

  const fontSize = () => (props.compact ? TOKENS.fontSize.compact : TOKENS.fontSize.normal);
  const cellPadding = () =>
    props.compact
      ? `${TOKENS.space.xs} ${TOKENS.space.sm}`
      : `${TOKENS.space.sm} ${TOKENS.space.md}`;

  return (
    <div>
      <table
        style={{
          width: '100%',
          'border-collapse': 'collapse',
          'font-family': TOKENS.font.sans,
          'font-size': fontSize(),
          color: TOKENS.neutral[700],
        }}
      >
        {/* Table Header */}
        <thead>
          <tr
            style={{
              background: TOKENS.neutral[100],
              'border-bottom': `1px solid ${TOKENS.neutral[200]}`,
            }}
          >
            <th
              style={{
                padding: cellPadding(),
                'text-align': 'left',
                'font-weight': '600',
                'font-size': TOKENS.fontSize.header,
                color: TOKENS.neutral[600],
                'text-transform': 'uppercase',
                'letter-spacing': '0.5px',
                width: '60px',
              }}
            >
              Date
            </th>
            <th
              style={{
                padding: cellPadding(),
                'text-align': 'left',
                'font-weight': '600',
                'font-size': TOKENS.fontSize.header,
                color: TOKENS.neutral[600],
                'text-transform': 'uppercase',
                'letter-spacing': '0.5px',
              }}
            >
              Task
            </th>
            <th
              style={{
                padding: cellPadding(),
                'text-align': 'left',
                'font-weight': '600',
                'font-size': TOKENS.fontSize.header,
                color: TOKENS.neutral[600],
                'text-transform': 'uppercase',
                'letter-spacing': '0.5px',
                width: '100px',
              }}
            >
              Project
            </th>
            <th
              style={{
                padding: cellPadding(),
                'text-align': 'right',
                'font-weight': '600',
                'font-size': TOKENS.fontSize.header,
                color: TOKENS.neutral[600],
                'text-transform': 'uppercase',
                'letter-spacing': '0.5px',
                width: '50px',
              }}
            >
              Time
            </th>
            <th
              style={{
                padding: cellPadding(),
                'text-align': 'center',
                'font-weight': '600',
                'font-size': TOKENS.fontSize.header,
                color: TOKENS.neutral[600],
                'text-transform': 'uppercase',
                'letter-spacing': '0.5px',
                width: '30px',
              }}
            >
              {/* Frog indicator column - no header text */}
            </th>
          </tr>
        </thead>

        {/* Table Body */}
        <tbody>
          <For each={displayTasks()}>
            {(task, index) => (
              <tr
                style={{
                  'border-bottom': `1px solid ${TOKENS.neutral[100]}`,
                  background: index() % 2 === 0 ? TOKENS.neutral.white : TOKENS.neutral[50],
                }}
              >
                {/* Date */}
                <td
                  style={{
                    padding: cellPadding(),
                    'font-family': TOKENS.font.mono,
                    'font-size': fontSize(),
                    color: TOKENS.neutral[500],
                    'white-space': 'nowrap',
                  }}
                >
                  <span title={task.sessionDate}>
                    {formatDayOfWeek(task.sessionDate)}{' '}
                    {formatDateShort(task.sessionDate).split(' ')[1]}
                  </span>
                </td>

                {/* Task Title */}
                <td
                  style={{
                    padding: cellPadding(),
                    color: TOKENS.neutral[800],
                    'max-width': '300px',
                    overflow: 'hidden',
                    'text-overflow': 'ellipsis',
                    'white-space': 'nowrap',
                  }}
                  title={task.title}
                >
                  {task.title}
                </td>

                {/* Story Block / Project */}
                <td
                  style={{
                    padding: cellPadding(),
                    color: TOKENS.neutral[500],
                    'font-size': fontSize(),
                    'max-width': '100px',
                    overflow: 'hidden',
                    'text-overflow': 'ellipsis',
                    'white-space': 'nowrap',
                  }}
                  title={task.storyBlockTitle}
                >
                  {task.storyBlockTitle}
                </td>

                {/* Duration */}
                <td
                  style={{
                    padding: cellPadding(),
                    'text-align': 'right',
                    'font-family': TOKENS.font.mono,
                    'font-size': fontSize(),
                    color: TOKENS.neutral[600],
                    'white-space': 'nowrap',
                  }}
                >
                  {formatDuration(task.duration)}
                </td>

                {/* Frog Indicator */}
                <td
                  style={{
                    padding: cellPadding(),
                    'text-align': 'center',
                  }}
                >
                  <Show when={task.isFrog}>
                    <span
                      style={{
                        display: 'inline-block',
                        width: '6px',
                        height: '6px',
                        'border-radius': '50%',
                        background: TOKENS.brand.primary,
                      }}
                      title="Priority task (Frog)"
                    />
                  </Show>
                </td>
              </tr>
            )}
          </For>
        </tbody>

        {/* Footer with totals */}
        <tfoot>
          <tr
            style={{
              'border-top': `2px solid ${TOKENS.neutral[200]}`,
              background: TOKENS.neutral[100],
            }}
          >
            <td
              colspan="3"
              style={{
                padding: cellPadding(),
                'font-weight': '600',
                color: TOKENS.neutral[600],
              }}
            >
              Total: {props.tasks.length} task{props.tasks.length !== 1 ? 's' : ''}
              <Show when={truncated()}>
                <span style={{ 'font-weight': '400', color: TOKENS.neutral[500] }}>
                  {' '}
                  (showing {props.maxRows})
                </span>
              </Show>
            </td>
            <td
              style={{
                padding: cellPadding(),
                'text-align': 'right',
                'font-weight': '600',
                'font-family': TOKENS.font.mono,
                color: TOKENS.neutral[700],
              }}
            >
              {formatDuration(props.tasks.reduce((sum, t) => sum + t.duration, 0))}
            </td>
            <td style={{ padding: cellPadding() }}>
              <Show when={props.tasks.filter((t) => t.isFrog).length > 0}>
                <span
                  style={{
                    'font-size': '8px',
                    color: TOKENS.brand.primary,
                  }}
                >
                  {props.tasks.filter((t) => t.isFrog).length}
                </span>
              </Show>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};

// ============================================================================
// LIST VIEW COMPONENT (mirrors existing AccomplishmentsView style)
// ============================================================================

interface ListViewProps {
  tasks: TaskSnapshot[];
  maxRows?: number;
}

const ListItem: Component<{ task: TaskSnapshot }> = (props) => (
  <div
    style={{
      display: 'flex',
      'align-items': 'center',
      gap: '12px',
      padding: '12px 16px',
      background: TOKENS.neutral.white,
      border: `1px solid ${TOKENS.neutral[200]}`,
      'border-radius': TOKENS.radius.md,
    }}
  >
    <CheckCircle size={18} weight="fill" color={TOKENS.semantic.success} />

    <div style={{ flex: 1 }}>
      <div
        style={{
          'font-size': '14px',
          color: TOKENS.neutral[800],
          display: 'flex',
          'align-items': 'center',
          gap: '8px',
        }}
      >
        {props.task.title}
        <Show when={props.task.isFrog}>
          <span
            style={{
              'font-size': '10px',
              padding: '2px 6px',
              background: TOKENS.brand.primary + '15',
              color: TOKENS.brand.primary,
              'border-radius': '9999px',
              'font-weight': '500',
            }}
          >
            FROG
          </span>
        </Show>
      </div>
      <div
        style={{
          'font-size': '12px',
          color: TOKENS.neutral[500],
          'margin-top': '2px',
        }}
      >
        {props.task.sessionDate} - {formatDuration(props.task.duration)}
      </div>
    </div>

    <Show when={props.task.tags && props.task.tags.length > 0}>
      <div style={{ display: 'flex', gap: '4px' }}>
        <For each={props.task.tags!.slice(0, 2)}>
          {(tag) => (
            <span
              style={{
                'font-size': '10px',
                padding: '2px 6px',
                background: TOKENS.neutral[100],
                'border-radius': '9999px',
                color: TOKENS.neutral[600],
              }}
            >
              #{tag}
            </span>
          )}
        </For>
      </div>
    </Show>
  </div>
);

const ListView: Component<ListViewProps> = (props) => {
  const displayTasks = createMemo(() => {
    if (props.maxRows && props.tasks.length > props.maxRows) {
      return props.tasks.slice(0, props.maxRows);
    }
    return props.tasks;
  });

  return (
    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
      <For each={displayTasks()}>{(task) => <ListItem task={task} />}</For>
      <Show when={props.maxRows && props.tasks.length > props.maxRows}>
        <div
          style={{
            'text-align': 'center',
            padding: '8px',
            'font-size': '12px',
            color: TOKENS.neutral[500],
          }}
        >
          +{props.tasks.length - props.maxRows!} more tasks
        </div>
      </Show>
    </div>
  );
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const AccomplishmentsTable: Component<AccomplishmentsTableProps> = (props) => {
  const viewMode = () => props.viewMode || 'list';
  const groupByDate = () => props.groupByDate ?? false;
  const groupByStoryBlock = () => props.groupByStoryBlock ?? false;
  const compact = () => props.compact ?? false;

  return (
    <Show when={props.tasks.length > 0} fallback={<EmptyState />}>
      <Show
        when={viewMode() === 'table'}
        fallback={<ListView tasks={props.tasks} maxRows={props.maxRows} />}
      >
        <TableView
          tasks={props.tasks}
          groupByDate={groupByDate()}
          groupByStoryBlock={groupByStoryBlock()}
          maxRows={props.maxRows}
          compact={compact()}
        />
      </Show>
    </Show>
  );
};

// Empty state
const EmptyState: Component = () => (
  <div
    style={{
      padding: '24px',
      'text-align': 'center',
      color: TOKENS.neutral[500],
      'font-size': '12px',
      'font-style': 'italic',
    }}
  >
    No completed tasks in this period
  </div>
);

export default AccomplishmentsTable;
