/**
 * TaskDetailPopover Component - S-Tier Design
 *
 * A comprehensive popover for viewing full task details.
 * Designed with the same clean, confident aesthetic as Sessions.
 * Information breathes. Status is communicated through subtle cues.
 *
 * Design Philosophy (per @design.xml):
 * - Cards are the content, not the chrome
 * - Status colors bleed subtly into borders and backgrounds
 * - Stats use icon + monospace number pattern
 * - Actions appear when needed with hover states
 * - Information density without visual density
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  Show,
  For,
  createSignal,
  createEffect,
  onCleanup,
  type Component as ComponentType,
} from 'solid-js';
import { Portal } from 'solid-js/web';
import {
  X,
  Calendar,
  Flag,
  Tag,
  Folder,
  TextT,
  Notebook,
  CheckCircle,
  Circle,
  ArrowRight,
  Warning,
  Lightning,
  Timer,
  Target,
  CalendarBlank,
  Hourglass,
  PencilSimple,
  Trash,
  Check,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Grid } from '@shared/ui';
import type { QueueTask } from '../../queue/types';
import {
  PRIORITY_CONFIG,
  formatDuration,
  formatRelativeTime,
  formatDueDate,
  isStale,
  calculateAgeInDays,
  formatTaskSource,
} from '../../queue/types';
import { RichText } from '../components/RichText';
import { TagChipGroup } from '../components/TagChipGroup';
import { getLocalToday } from '../../lib/date-utils';

export interface TaskDetailPopoverProps {
  /** The task to display */
  task: QueueTask | null;
  /** Whether the popover is visible */
  isOpen: boolean;
  /** Callback when the popover should close */
  onClose: () => void;
  /** Callback when user wants to edit the task */
  onEdit?: (task: QueueTask) => void;
  /** Callback when user wants to complete the task */
  onComplete?: (taskId: string) => void;
  /** Callback when user wants to discard the task */
  onDiscard?: (taskId: string) => void;
  /** Callback when user clicks on a tag */
  onTagClick?: (tag: string) => void;
  /** Callback when user wants to schedule the task */
  onSchedule?: (taskId: string, date: string) => void;
}

// Status configuration matching Sessions pattern
const STATUS_CONFIG: Record<
  QueueTask['status'],
  {
    label: string;
    icon: ComponentType<{ size?: number; color?: string; weight?: string }>;
    color: string;
    bgOpacity: string;
  }
> = {
  completed: {
    label: 'Completed',
    icon: CheckCircle,
    color: tempoDesign.colors.frog,
    bgOpacity: '12',
  },
  scheduled: {
    label: 'Scheduled',
    icon: Calendar,
    color: '#3B82F6',
    bgOpacity: '12',
  },
  discarded: {
    label: 'Discarded',
    icon: Circle,
    color: tempoDesign.colors.mutedForeground,
    bgOpacity: '08',
  },
  backlog: {
    label: 'Backlog',
    icon: Target,
    color: tempoDesign.colors.mutedForeground,
    bgOpacity: '08',
  },
};

export const TaskDetailPopover: Component<TaskDetailPopoverProps> = (props) => {
  const [isClosing, setIsClosing] = createSignal(false);
  const [isHovered, setIsHovered] = createSignal(false);

  // Handle escape key to close
  createEffect(() => {
    if (!props.isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    onCleanup(() => document.removeEventListener('keydown', handleKeyDown));
  });

  // Prevent body scroll when open
  createEffect(() => {
    if (props.isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    onCleanup(() => {
      document.body.style.overflow = '';
    });
  });

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      setIsClosing(false);
      props.onClose();
    }, 150);
  };

  const handleBackdropClick = (e: MouseEvent) => {
    if (e.target === e.currentTarget) {
      handleClose();
    }
  };

  const priorityConfig = () => PRIORITY_CONFIG[props.task?.priority || 'medium'];
  const statusConfig = () => STATUS_CONFIG[props.task?.status || 'backlog'];
  const dueInfo = () => (props.task?.dueDate ? formatDueDate(props.task.dueDate) : null);
  const taskIsStale = () => (props.task ? isStale(props.task) : false);
  const ageInDays = () => (props.task ? calculateAgeInDays(props.task.createdAt) : 0);

  const attentionType = () => {
    if (!props.task) return null;
    if (props.task.status === 'backlog' && taskIsStale()) return 'stale';
    if (dueInfo()?.isOverdue) return 'overdue';
    if (props.task.isFrog) return 'frog';
    return null;
  };

  const attentionColor = () => {
    const type = attentionType();
    if (type === 'stale') return '#D97706';
    if (type === 'overdue') return tempoDesign.colors.destructive;
    if (type === 'frog') return tempoDesign.colors.frog;
    return null;
  };

  const StatusIcon = () => {
    const Icon = statusConfig().icon;
    return <Icon size={14} weight="fill" />;
  };

  return (
    <Show when={props.isOpen && props.task}>
      <Portal mount={document.body}>
        {/* Backdrop with blur */}
        <div
          onClick={handleBackdropClick}
          style={{
            position: 'fixed',
            inset: '0',
            background: 'rgba(0, 0, 0, 0.6)',
            'backdrop-filter': 'blur(4px)',
            'z-index': '10000',
            opacity: isClosing() ? '0' : '1',
            transition: `opacity ${tempoDesign.transitions.fast}`,
          }}
        />

        {/* Modal Container */}
        <div
          style={{
            position: 'fixed',
            inset: '0',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'z-index': '10001',
            padding: '16px',
            'pointer-events': 'none',
          }}
        >
          {/* Content Card - Sessions-style */}
          <div
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            style={{
              width: '100%',
              'max-width': '520px',
              'max-height': '85vh',
              background: tempoDesign.colors.card,
              'border-radius': '14px',
              border: `1px solid ${isHovered() ? `${priorityConfig().color}40` : tempoDesign.colors.border}`,
              'border-left': attentionColor()
                ? `3px solid ${attentionColor()}`
                : `1px solid ${isHovered() ? `${priorityConfig().color}40` : tempoDesign.colors.border}`,
              'box-shadow': isHovered()
                ? `0 4px 20px ${priorityConfig().color}15`
                : '0 4px 24px rgba(0, 0, 0, 0.3)',
              display: 'flex',
              'flex-direction': 'column',
              overflow: 'hidden',
              'pointer-events': 'auto',
              transform: isClosing() ? 'scale(0.96) translateY(10px)' : 'scale(1) translateY(0)',
              opacity: isClosing() ? '0' : '1',
              transition: `all ${tempoDesign.transitions.normal}`,
            }}
          >
            {/* Header Section */}
            <div
              style={{
                padding: '20px',
                'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                background: tempoDesign.colors.background,
              }}
            >
              {/* Top Row: Status Badge + Close */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'flex-start',
                  'justify-content': 'space-between',
                  'margin-bottom': '12px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '8px',
                  }}
                >
                  {/* Main Status Badge */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '6px',
                      padding: '6px 10px',
                      'border-radius': '8px',
                      background: `${statusConfig().color}${statusConfig().bgOpacity}`,
                    }}
                  >
                    <StatusIcon />
                    <span
                      style={{
                        'font-size': '12px',
                        'font-weight': '500',
                        color: statusConfig().color,
                      }}
                    >
                      {statusConfig().label}
                    </span>
                  </div>

                  {/* Attention Indicators */}
                  <Show when={props.task!.isFrog}>
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '4px',
                        padding: '6px 10px',
                        'border-radius': '8px',
                        background: tempoDesign.colors.frogBg,
                      }}
                    >
                      <Lightning size={12} weight="fill" color={tempoDesign.colors.frog} />
                      <span
                        style={{
                          'font-size': '12px',
                          'font-weight': '500',
                          color: tempoDesign.colors.frog,
                        }}
                      >
                        Frog
                      </span>
                    </div>
                  </Show>

                  <Show when={taskIsStale()}>
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '4px',
                        padding: '6px 10px',
                        'border-radius': '8px',
                        background: 'rgba(217, 119, 6, 0.12)',
                      }}
                    >
                      <Warning size={12} weight="fill" color="#D97706" />
                      <span
                        style={{
                          'font-size': '12px',
                          'font-weight': '500',
                          color: '#D97706',
                        }}
                      >
                        Stale
                      </span>
                    </div>
                  </Show>
                </div>

                {/* Close Button */}
                <button
                  onClick={handleClose}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    width: '32px',
                    height: '32px',
                    'border-radius': '8px',
                    background: 'transparent',
                    border: 'none',
                    color: tempoDesign.colors.mutedForeground,
                    cursor: 'pointer',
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
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              {/* Title */}
              <h2
                style={{
                  margin: 0,
                  'font-size': '18px',
                  'font-weight': '600',
                  color: tempoDesign.colors.foreground,
                  'line-height': '1.4',
                  'letter-spacing': '-0.01em',
                }}
              >
                <RichText content={props.task!.title} />
              </h2>

              {/* Priority Indicator */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '6px',
                  'margin-top': '10px',
                }}
              >
                <Flag size={12} weight="fill" color={priorityConfig().color} />
                <span
                  style={{
                    'font-size': '12px',
                    'font-weight': '500',
                    color: priorityConfig().color,
                  }}
                >
                  {priorityConfig().label} Priority
                </span>
              </div>
            </div>

            {/* Stats Row - Sessions-style icon + number pattern */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '24px',
                padding: '16px 20px',
                'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                background: tempoDesign.colors.background,
              }}
            >
              {/* Duration */}
              <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                <Timer size={16} color={tempoDesign.colors.mutedForeground} />
                <span
                  style={{
                    'font-size': '14px',
                    'font-weight': '600',
                    'font-family': tempoDesign.typography.monoFamily,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  {formatDuration(props.task!.duration)}
                </span>
              </div>

              {/* Age */}
              <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                <Hourglass
                  size={16}
                  color={taskIsStale() ? '#D97706' : tempoDesign.colors.mutedForeground}
                  weight={taskIsStale() ? 'fill' : 'regular'}
                />
                <span
                  style={{
                    'font-size': '14px',
                    'font-weight': '600',
                    'font-family': tempoDesign.typography.monoFamily,
                    color: taskIsStale() ? '#D97706' : tempoDesign.colors.foreground,
                  }}
                >
                  {ageInDays()}d old
                </span>
              </div>

              {/* Due Date */}
              <Show when={dueInfo()}>
                <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                  <CalendarBlank
                    size={16}
                    color={
                      dueInfo()!.isOverdue
                        ? tempoDesign.colors.destructive
                        : dueInfo()!.isDueSoon
                          ? tempoDesign.colors.amber[600]
                          : tempoDesign.colors.mutedForeground
                    }
                  />
                  <span
                    style={{
                      'font-size': '14px',
                      'font-weight': '600',
                      'font-family': tempoDesign.typography.monoFamily,
                      color: dueInfo()!.isOverdue
                        ? tempoDesign.colors.destructive
                        : dueInfo()!.isDueSoon
                          ? tempoDesign.colors.amber[600]
                          : tempoDesign.colors.foreground,
                    }}
                  >
                    {dueInfo()!.text}
                  </span>
                </div>
              </Show>
            </div>

            {/* Scrollable Content */}
            <div
              style={{
                flex: 1,
                overflow: 'auto',
                padding: '20px',
              }}
            >
              {/* Description Section */}
              <Show when={props.task!.description}>
                <div style={{ 'margin-bottom': '20px' }}>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                      'margin-bottom': '10px',
                    }}
                  >
                    <TextT size={16} color={tempoDesign.colors.mutedForeground} />
                    <span
                      style={{
                        'font-size': '12px',
                        'font-weight': '600',
                        color: tempoDesign.colors.mutedForeground,
                        'text-transform': 'uppercase',
                        'letter-spacing': '0.5px',
                      }}
                    >
                      Description
                    </span>
                  </div>
                  <div
                    style={{
                      padding: '14px',
                      background: tempoDesign.colors.background,
                      'border-radius': '10px',
                      color: tempoDesign.colors.foreground,
                      'font-size': '14px',
                      'line-height': '1.6',
                      'white-space': 'pre-wrap',
                    }}
                  >
                    {props.task!.description}
                  </div>
                </div>
              </Show>

              {/* Tags Section */}
              <Show when={props.task!.tags && props.task!.tags.length > 0}>
                <div style={{ 'margin-bottom': '20px' }}>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                      'margin-bottom': '10px',
                    }}
                  >
                    <Tag size={16} color={tempoDesign.colors.mutedForeground} />
                    <span
                      style={{
                        'font-size': '12px',
                        'font-weight': '600',
                        color: tempoDesign.colors.mutedForeground,
                        'text-transform': 'uppercase',
                        'letter-spacing': '0.5px',
                      }}
                    >
                      Tags
                    </span>
                  </div>
                  <TagChipGroup
                    tags={props.task!.tags!}
                    onClick={props.onTagClick}
                    size="sm"
                    maxVisible={10}
                  />
                </div>
              </Show>

              {/* Linked Entries Section */}
              <Show when={props.task!.mentions && props.task!.mentions.length > 0}>
                <div style={{ 'margin-bottom': '20px' }}>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                      'margin-bottom': '10px',
                    }}
                  >
                    <Notebook size={16} color={tempoDesign.colors.mutedForeground} />
                    <span
                      style={{
                        'font-size': '12px',
                        'font-weight': '600',
                        color: tempoDesign.colors.mutedForeground,
                        'text-transform': 'uppercase',
                        'letter-spacing': '0.5px',
                      }}
                    >
                      Linked Entries
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      'flex-direction': 'column',
                      gap: '8px',
                    }}
                  >
                    <For each={props.task!.mentions}>
                      {(mention) => (
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '8px',
                            padding: '10px 14px',
                            background: tempoDesign.colors.background,
                            'border-radius': '8px',
                            color: tempoDesign.colors.primary,
                            'font-size': '14px',
                            cursor: 'pointer',
                            transition: `all ${tempoDesign.transitions.fast}`,
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = `${tempoDesign.colors.primary}15`;
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = tempoDesign.colors.background;
                          }}
                        >
                          <ArrowRight size={14} />@{mention.entryName}
                        </div>
                      )}
                    </For>
                  </div>
                </div>
              </Show>

              {/* Metadata Grid */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '8px',
                    'margin-bottom': '10px',
                  }}
                >
                  <Folder size={16} color={tempoDesign.colors.mutedForeground} />
                  <span
                    style={{
                      'font-size': '12px',
                      'font-weight': '600',
                      color: tempoDesign.colors.mutedForeground,
                      'text-transform': 'uppercase',
                      'letter-spacing': '0.5px',
                    }}
                  >
                    Details
                  </span>
                </div>
                <Grid columns={2} gap="md">
                  <div
                    style={{
                      padding: '12px',
                      background: tempoDesign.colors.background,
                      'border-radius': '8px',
                    }}
                  >
                    <div
                      style={{
                        'font-size': '11px',
                        color: tempoDesign.colors.mutedForeground,
                        'text-transform': 'uppercase',
                        'letter-spacing': '0.5px',
                        'margin-bottom': '4px',
                      }}
                    >
                      Created
                    </div>
                    <div
                      style={{
                        'font-size': '13px',
                        'font-weight': '500',
                        color: tempoDesign.colors.foreground,
                      }}
                    >
                      {formatRelativeTime(props.task!.createdAt)}
                    </div>
                  </div>

                  <Show when={props.task!.source}>
                    <div
                      style={{
                        padding: '12px',
                        background: tempoDesign.colors.background,
                        'border-radius': '8px',
                      }}
                    >
                      <div
                        style={{
                          'font-size': '11px',
                          color: tempoDesign.colors.mutedForeground,
                          'text-transform': 'uppercase',
                          'letter-spacing': '0.5px',
                          'margin-bottom': '4px',
                        }}
                      >
                        Source
                      </div>
                      <div
                        style={{
                          'font-size': '13px',
                          'font-weight': '500',
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        {formatTaskSource(props.task!.source)}
                      </div>
                    </div>
                  </Show>

                  <Show when={props.task!.difficulty}>
                    <div
                      style={{
                        padding: '12px',
                        background: tempoDesign.colors.background,
                        'border-radius': '8px',
                      }}
                    >
                      <div
                        style={{
                          'font-size': '11px',
                          color: tempoDesign.colors.mutedForeground,
                          'text-transform': 'uppercase',
                          'letter-spacing': '0.5px',
                          'margin-bottom': '4px',
                        }}
                      >
                        Difficulty
                      </div>
                      <div
                        style={{
                          'font-size': '13px',
                          'font-weight': '500',
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        {props.task!.difficulty}
                      </div>
                    </div>
                  </Show>

                  <Show when={props.task!.taskCategory}>
                    <div
                      style={{
                        padding: '12px',
                        background: tempoDesign.colors.background,
                        'border-radius': '8px',
                      }}
                    >
                      <div
                        style={{
                          'font-size': '11px',
                          color: tempoDesign.colors.mutedForeground,
                          'text-transform': 'uppercase',
                          'letter-spacing': '0.5px',
                          'margin-bottom': '4px',
                        }}
                      >
                        Category
                      </div>
                      <div
                        style={{
                          'font-size': '13px',
                          'font-weight': '500',
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        {props.task!.taskCategory}
                      </div>
                    </div>
                  </Show>

                  <Show when={props.task!.stageId}>
                    <div
                      style={{
                        padding: '12px',
                        background: tempoDesign.colors.background,
                        'border-radius': '8px',
                      }}
                    >
                      <div
                        style={{
                          'font-size': '11px',
                          color: tempoDesign.colors.mutedForeground,
                          'text-transform': 'uppercase',
                          'letter-spacing': '0.5px',
                          'margin-bottom': '4px',
                        }}
                      >
                        Stage
                      </div>
                      <div
                        style={{
                          'font-size': '13px',
                          'font-weight': '500',
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        {props.task!.stageId}
                      </div>
                    </div>
                  </Show>
                </Grid>
              </div>
            </div>

            {/* Actions Footer */}
            <div
              style={{
                display: 'flex',
                gap: '8px',
                padding: '16px 20px',
                'border-top': `1px solid ${tempoDesign.colors.border}`,
                background: tempoDesign.colors.background,
              }}
            >
              {/* Primary Actions */}
              <Show when={props.onComplete && props.task!.status !== 'completed'}>
                <button
                  onClick={() => {
                    props.onComplete?.(props.task!.id);
                    handleClose();
                  }}
                  style={{
                    flex: 1,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    gap: '8px',
                    height: '40px',
                    padding: '0 16px',
                    background: tempoDesign.colors.frog,
                    color: '#FFFFFF',
                    border: 'none',
                    'border-radius': '8px',
                    'font-size': '14px',
                    'font-weight': '600',
                    cursor: 'pointer',
                    transition: `all ${tempoDesign.transitions.fast}`,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#059669';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = tempoDesign.colors.frog;
                  }}
                >
                  <Check size={18} weight="bold" />
                  Complete
                </button>
              </Show>

              <Show when={props.onSchedule && props.task!.status === 'backlog'}>
                <button
                  onClick={() => {
                    props.onSchedule?.(props.task!.id, getLocalToday());
                    handleClose();
                  }}
                  style={{
                    flex: 1,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    gap: '8px',
                    height: '40px',
                    padding: '0 16px',
                    background: tempoDesign.colors.primary,
                    color: tempoDesign.colors.primaryForeground,
                    border: 'none',
                    'border-radius': '8px',
                    'font-size': '14px',
                    'font-weight': '600',
                    cursor: 'pointer',
                    transition: `all ${tempoDesign.transitions.fast}`,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = tempoDesign.colors.primaryHover;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = tempoDesign.colors.primary;
                  }}
                >
                  <Calendar size={18} weight="duotone" />
                  Schedule Today
                </button>
              </Show>

              {/* Secondary Actions */}
              <Show when={props.onEdit}>
                <button
                  onClick={() => {
                    props.onEdit?.(props.task!);
                    handleClose();
                  }}
                  title="Edit"
                  style={{
                    width: '44px',
                    height: '40px',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    background: tempoDesign.colors.secondary,
                    border: 'none',
                    'border-radius': '8px',
                    color: tempoDesign.colors.mutedForeground,
                    cursor: 'pointer',
                    transition: `all ${tempoDesign.transitions.fast}`,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = tempoDesign.colors.secondaryHover;
                    e.currentTarget.style.color = tempoDesign.colors.foreground;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = tempoDesign.colors.secondary;
                    e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
                  }}
                >
                  <PencilSimple size={18} />
                </button>
              </Show>

              <Show when={props.onDiscard}>
                <button
                  onClick={() => {
                    props.onDiscard?.(props.task!.id);
                    handleClose();
                  }}
                  title="Discard"
                  style={{
                    width: '44px',
                    height: '40px',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    background: tempoDesign.colors.secondary,
                    border: 'none',
                    'border-radius': '8px',
                    color: tempoDesign.colors.mutedForeground,
                    cursor: 'pointer',
                    transition: `all ${tempoDesign.transitions.fast}`,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = `${tempoDesign.colors.destructive}20`;
                    e.currentTarget.style.color = tempoDesign.colors.destructive;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = tempoDesign.colors.secondary;
                    e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
                  }}
                >
                  <Trash size={18} />
                </button>
              </Show>
            </div>
          </div>
        </div>
      </Portal>
    </Show>
  );
};

export default TaskDetailPopover;
