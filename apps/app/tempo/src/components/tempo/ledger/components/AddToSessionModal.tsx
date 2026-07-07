/**
 * Add to Session Modal
 *
 * Allows user to add a backlog task to a session (today or past date).
 * This links the task to a session so it can be completed.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal, createEffect } from 'solid-js';
import { X, CalendarCheck, Plus, Clock, Spinner } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { QueueService } from '../../queue/services/queue.service';
import { SessionStorageService } from '../../services/session-storage.service';
import { getLocalToday, formatLocalDate, parseLocalDate } from '../../lib/date-utils';
import type { QueueTask } from '../../queue/types';
import type { Session } from '../../lib/types';
import { logger } from '@shared/auth';

const log = logger.create('AddToSessionModal');

// =============================================================================
// TYPES
// =============================================================================

export interface AddToSessionModalProps {
  isOpen: boolean;
  task: QueueTask | null;
  onClose: () => void;
  onSuccess: () => void;
}

interface SessionOption {
  date: string;
  label: string;
  session: Session | null; // null means session doesn't exist yet
  taskCount: number;
  totalDuration: number;
}

// =============================================================================
// HELPERS
// =============================================================================

function getRecentDates(count: number): string[] {
  const dates: string[] = [];
  const today = parseLocalDate(getLocalToday());

  for (let i = 0; i < count; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    dates.push(formatLocalDate(date));
  }

  return dates;
}

function formatDateLabel(dateStr: string): string {
  const today = getLocalToday();
  if (dateStr === today) return 'Today';

  const yesterday = new Date(parseLocalDate(today));
  yesterday.setDate(yesterday.getDate() - 1);
  if (dateStr === formatLocalDate(yesterday)) return 'Yesterday';

  const date = parseLocalDate(dateStr);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export const AddToSessionModal: Component<AddToSessionModalProps> = (props) => {
  const [sessionOptions, setSessionOptions] = createSignal<SessionOption[]>([]);
  const [isLoading, setIsLoading] = createSignal(false);
  const [isSubmitting, setIsSubmitting] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  // Load recent sessions when modal opens
  createEffect(() => {
    if (props.isOpen && props.task) {
      loadSessions();
    }
  });

  const loadSessions = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const sessionService = new SessionStorageService();
      const recentDates = getRecentDates(7); // Last 7 days
      const options: SessionOption[] = [];

      for (const date of recentDates) {
        const session = await sessionService.getSession(date);

        let taskCount = 0;
        let totalDuration = 0;

        if (session) {
          // Count tasks in session
          for (const block of session.storyBlocks) {
            taskCount += block.taskIds?.length || 0;
            totalDuration += block.totalDuration;
          }
        }

        options.push({
          date,
          label: formatDateLabel(date),
          session,
          taskCount,
          totalDuration,
        });
      }

      setSessionOptions(options);
    } catch (err) {
      log.error('Failed to load sessions', err);
      setError('Failed to load sessions');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectSession = async (date: string) => {
    if (!props.task || isSubmitting()) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const result = await QueueService.addTaskToSession(props.task.id, date);

      if (result.success) {
        log.info(`Added task to session: ${date}`, { taskId: props.task.id });
        props.onSuccess();
        props.onClose();
      } else {
        setError(result.message);
      }
    } catch (err) {
      log.error('Failed to add task to session', err);
      setError(err instanceof Error ? err.message : 'Failed to add task to session');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Show when={props.isOpen}>
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          'z-index': 1000,
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          background: 'rgba(0, 0, 0, 0.6)',
          'backdrop-filter': 'blur(4px)',
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) props.onClose();
        }}
      >
        <div
          style={{
            width: '100%',
            'max-width': '400px',
            margin: tempoDesign.spacing.lg,
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.lg,
            'box-shadow': tempoDesign.shadows.lg,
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
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: tempoDesign.spacing.sm,
              }}
            >
              <CalendarCheck size={20} color={tempoDesign.colors.primary} />
              <h2
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.lg,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Add to Session
              </h2>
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
                color: tempoDesign.colors.mutedForeground,
                cursor: 'pointer',
              }}
            >
              <X size={20} />
            </button>
          </div>

          {/* Task info */}
          <Show when={props.task}>
            <div
              style={{
                padding: tempoDesign.spacing.lg,
                background: tempoDesign.colors.secondary,
                'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
              }}
            >
              <div
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.foreground,
                  'margin-bottom': tempoDesign.spacing.xs,
                }}
              >
                {props.task!.title}
              </div>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                <Clock size={12} />
                {props.task!.duration} min
                <Show when={props.task!.isFrog}>
                  <span
                    style={{
                      padding: '2px 6px',
                      background: tempoDesign.colors.frogBg,
                      color: tempoDesign.colors.frog,
                      'border-radius': tempoDesign.radius.full,
                      'font-size': '10px',
                      'font-weight': tempoDesign.typography.weights.semibold,
                    }}
                  >
                    FROG
                  </span>
                </Show>
              </div>
            </div>
          </Show>

          {/* Content */}
          <div
            style={{
              padding: tempoDesign.spacing.lg,
              'max-height': '300px',
              'overflow-y': 'auto',
            }}
          >
            {/* Error */}
            <Show when={error()}>
              <div
                style={{
                  padding: tempoDesign.spacing.md,
                  background: `${tempoDesign.colors.destructive}15`,
                  border: `1px solid ${tempoDesign.colors.destructive}`,
                  'border-radius': tempoDesign.radius.md,
                  color: tempoDesign.colors.destructive,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'margin-bottom': tempoDesign.spacing.md,
                }}
              >
                {error()}
              </div>
            </Show>

            {/* Loading */}
            <Show when={isLoading()}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  padding: tempoDesign.spacing.xl,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                <Spinner size={24} class="animate-spin" />
              </div>
            </Show>

            {/* Session options */}
            <Show when={!isLoading()}>
              <div
                style={{
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                  'margin-bottom': tempoDesign.spacing.sm,
                }}
              >
                Select a session to add this task:
              </div>

              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: tempoDesign.spacing.sm,
                }}
              >
                <For each={sessionOptions()}>
                  {(option) => (
                    <button
                      onClick={() => handleSelectSession(option.date)}
                      disabled={isSubmitting()}
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'space-between',
                        padding: tempoDesign.spacing.md,
                        background: tempoDesign.colors.background,
                        border: `1px solid ${tempoDesign.colors.cardBorder}`,
                        'border-radius': tempoDesign.radius.md,
                        cursor: isSubmitting() ? 'not-allowed' : 'pointer',
                        opacity: isSubmitting() ? 0.5 : 1,
                        'text-align': 'left',
                        transition: `all ${tempoDesign.transitions.fast}`,
                      }}
                      onMouseEnter={(e) => {
                        if (!isSubmitting()) {
                          e.currentTarget.style.borderColor = tempoDesign.colors.primary;
                        }
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = tempoDesign.colors.cardBorder;
                      }}
                    >
                      <div>
                        <div
                          style={{
                            'font-size': tempoDesign.typography.sizes.sm,
                            'font-weight': tempoDesign.typography.weights.medium,
                            color: tempoDesign.colors.foreground,
                          }}
                        >
                          {option.label}
                        </div>
                        <div
                          style={{
                            'font-size': tempoDesign.typography.sizes.xs,
                            color: tempoDesign.colors.mutedForeground,
                          }}
                        >
                          <Show
                            when={option.session}
                            fallback={
                              <span
                                style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}
                              >
                                <Plus size={10} />
                                Create new session
                              </span>
                            }
                          >
                            {option.taskCount} tasks, {option.totalDuration} min
                          </Show>
                        </div>
                      </div>

                      <Show when={option.session}>
                        <div
                          style={{
                            padding: `2px ${tempoDesign.spacing.sm}`,
                            background:
                              option.session!.status === 'completed'
                                ? `${tempoDesign.colors.frog}15`
                                : option.session!.status === 'in-progress'
                                  ? 'rgba(59, 130, 246, 0.15)'
                                  : tempoDesign.colors.secondary,
                            color:
                              option.session!.status === 'completed'
                                ? tempoDesign.colors.frog
                                : option.session!.status === 'in-progress'
                                  ? '#3B82F6'
                                  : tempoDesign.colors.mutedForeground,
                            'border-radius': tempoDesign.radius.full,
                            'font-size': tempoDesign.typography.sizes.xs,
                          }}
                        >
                          {option.session!.status}
                        </div>
                      </Show>
                    </button>
                  )}
                </For>
              </div>
            </Show>
          </div>

          {/* Footer */}
          <div
            style={{
              display: 'flex',
              'justify-content': 'flex-end',
              padding: tempoDesign.spacing.lg,
              'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
            }}
          >
            <button
              onClick={() => props.onClose()}
              style={{
                padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.lg}`,
                background: 'transparent',
                border: `1px solid ${tempoDesign.colors.cardBorder}`,
                'border-radius': tempoDesign.radius.md,
                color: tempoDesign.colors.foreground,
                'font-size': tempoDesign.typography.sizes.sm,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </Show>
  );
};

export default AddToSessionModal;
