/**
 * ViewTaskModal - Mobile-optimized read-only task view modal
 *
 * Shows task details in a clean, read-only format optimized for mobile.
 * Users can view task info and choose to edit from here.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createSignal, createEffect, For } from 'solid-js';
import { Portal } from 'solid-js/web';
import { X, Clock, CalendarBlank, Tag, Lightning, Pencil, Trash } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { type QueueTask, PRIORITY_CONFIG, formatDuration, formatDueDate } from '../types';
import { mobileTokens } from '@shared/ui';
import { haptics } from '@/lib/haptics';

export interface ViewTaskModalProps {
  isOpen: boolean;
  task: QueueTask | null;
  onClose: () => void;
  onEdit: (task: QueueTask) => void;
  onDelete?: (task: QueueTask) => void;
}

export const ViewTaskModal: Component<ViewTaskModalProps> = (props) => {
  const [showDeleteConfirm, setShowDeleteConfirm] = createSignal(false);

  // Reset state when modal opens
  createEffect(() => {
    if (props.isOpen) {
      setShowDeleteConfirm(false);
    }
  });

  const handleEdit = () => {
    haptics.light();
    if (props.task) {
      props.onEdit(props.task);
    }
  };

  const handleDelete = () => {
    haptics.medium();
    if (props.task && props.onDelete) {
      props.onDelete(props.task);
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (showDeleteConfirm()) {
        setShowDeleteConfirm(false);
      } else {
        props.onClose();
      }
    }
  };

  const priorityConfig = () =>
    props.task ? PRIORITY_CONFIG[props.task.priority] : PRIORITY_CONFIG.medium;

  const dueInfo = () => (props.task?.dueDate ? formatDueDate(props.task.dueDate) : null);

  return (
    <Show when={props.isOpen && props.task}>
      <Portal>
        {/* Backdrop */}
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.7)',
            'backdrop-filter': 'blur(4px)',
            'z-index': 10000,
            display: 'flex',
            'align-items': 'flex-end',
            'justify-content': 'center',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) props.onClose();
          }}
          onKeyDown={handleKeyDown}
        >
          {/* Modal - Mobile optimized bottom sheet style */}
          <div
            style={{
              width: '100%',
              'max-width': '100%',
              'max-height': '85vh',
              overflow: 'auto',
              background: tempoDesign.colors.card,
              border: `1px solid ${tempoDesign.colors.cardBorder}`,
              'border-radius': `${mobileTokens.radii.xl} ${mobileTokens.radii.xl} 0 0`,
              'box-shadow': tempoDesign.shadows.lg,
              display: 'flex',
              'flex-direction': 'column',
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="view-task-title"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Handle bar */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                padding: `${mobileTokens.spacing.md} 0`,
              }}
            >
              <div
                style={{
                  width: '36px',
                  height: '4px',
                  'border-radius': '2px',
                  background: tempoDesign.colors.border,
                }}
              />
            </div>

            {/* Header */}
            <div
              style={{
                display: 'flex',
                'align-items': 'flex-start',
                'justify-content': 'space-between',
                padding: `0 ${mobileTokens.spacing.lg} ${mobileTokens.spacing.md}`,
                'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
              }}
            >
              <div style={{ flex: 1, 'margin-right': mobileTokens.spacing.md }}>
                <h2
                  id="view-task-title"
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.lg,
                    'font-weight': tempoDesign.typography.weights.semibold,
                    color: tempoDesign.colors.foreground,
                    'line-height': '1.3',
                    'word-break': 'break-word',
                  }}
                >
                  {props.task?.title}
                </h2>
              </div>
              <button
                onClick={props.onClose}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  width: '36px',
                  height: '36px',
                  'border-radius': mobileTokens.radii.md,
                  border: 'none',
                  background: tempoDesign.colors.muted,
                  color: tempoDesign.colors.mutedForeground,
                  cursor: 'pointer',
                  'flex-shrink': 0,
                }}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            {/* Content */}
            <div
              style={{
                padding: mobileTokens.spacing.lg,
                display: 'flex',
                'flex-direction': 'column',
                gap: mobileTokens.spacing.lg,
              }}
            >
              {/* Priority & Frog Row */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: mobileTokens.spacing.md,
                  'flex-wrap': 'wrap',
                }}
              >
                {/* Priority Badge */}
                <span
                  style={{
                    padding: `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`,
                    'border-radius': mobileTokens.radii.md,
                    background: priorityConfig().bg,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.medium,
                    color: priorityConfig().color,
                  }}
                >
                  {priorityConfig().label} Priority
                </span>

                {/* Frog Badge */}
                <Show when={props.task?.isFrog}>
                  <span
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '6px',
                      padding: `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`,
                      'border-radius': mobileTokens.radii.md,
                      background: tempoDesign.colors.frogBg,
                      border: `1px solid ${tempoDesign.colors.frog}`,
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-weight': tempoDesign.typography.weights.medium,
                      color: tempoDesign.colors.frog,
                    }}
                  >
                    <Lightning size={16} weight="fill" />
                    Frog Task
                  </span>
                </Show>
              </div>

              {/* Duration */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: mobileTokens.spacing.sm,
                }}
              >
                <Clock size={18} color={tempoDesign.colors.mutedForeground} />
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.base,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  {props.task ? formatDuration(props.task.duration) : ''}
                </span>
              </div>

              {/* Due Date */}
              <Show when={dueInfo()}>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: mobileTokens.spacing.sm,
                  }}
                >
                  <CalendarBlank size={18} color={tempoDesign.colors.mutedForeground} />
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.base,
                      color: dueInfo()?.isOverdue
                        ? tempoDesign.colors.destructive
                        : dueInfo()?.isDueSoon
                          ? tempoDesign.colors.amber[600]
                          : tempoDesign.colors.foreground,
                      'font-weight': dueInfo()?.isOverdue || dueInfo()?.isDueSoon ? '500' : '400',
                    }}
                  >
                    Due {dueInfo()?.text}
                  </span>
                </div>
              </Show>

              {/* Description */}
              <Show when={props.task?.description}>
                <div
                  style={{
                    padding: mobileTokens.spacing.md,
                    background: tempoDesign.colors.background,
                    'border-radius': mobileTokens.radii.md,
                  }}
                >
                  <p
                    style={{
                      margin: 0,
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.foreground,
                      'line-height': '1.5',
                      'white-space': 'pre-wrap',
                    }}
                  >
                    {props.task?.description}
                  </p>
                </div>
              </Show>

              {/* Tags */}
              <Show when={props.task?.tags && props.task.tags.length > 0}>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: mobileTokens.spacing.sm,
                    'flex-wrap': 'wrap',
                  }}
                >
                  <Tag size={18} color={tempoDesign.colors.mutedForeground} />
                  <div
                    style={{
                      display: 'flex',
                      'flex-wrap': 'wrap',
                      gap: mobileTokens.spacing.xs,
                    }}
                  >
                    {
                      <For each={props.task?.tags}>
                        {(tag) => (
                          <span
                            style={{
                              padding: `${mobileTokens.spacing.xs} ${mobileTokens.spacing.sm}`,
                              'border-radius': mobileTokens.radii.sm,
                              background: tempoDesign.colors.secondary,
                              'font-size': tempoDesign.typography.sizes.xs,
                              color: tempoDesign.colors.foreground,
                            }}
                          >
                            #{tag}
                          </span>
                        )}
                      </For>
                    }
                  </div>
                </div>
              </Show>

              {/* Delete Confirmation */}
              <Show when={showDeleteConfirm()}>
                <div
                  style={{
                    padding: mobileTokens.spacing.md,
                    background: `${tempoDesign.colors.destructive}15`,
                    border: `1px solid ${tempoDesign.colors.destructive}40`,
                    'border-radius': mobileTokens.radii.md,
                  }}
                >
                  <p
                    style={{
                      margin: `0 0 ${mobileTokens.spacing.md} 0`,
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.foreground,
                    }}
                  >
                    Delete "{props.task?.title}"?
                  </p>
                  <div
                    style={{
                      display: 'flex',
                      gap: mobileTokens.spacing.sm,
                      'justify-content': 'flex-end',
                    }}
                  >
                    <Button variant="ghost" size="sm" onClick={() => setShowDeleteConfirm(false)}>
                      Cancel
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleDelete}
                      style={{
                        color: tempoDesign.colors.destructive,
                        'border-color': tempoDesign.colors.destructive,
                      }}
                    >
                      <Trash size={14} />
                      Delete
                    </Button>
                  </div>
                </div>
              </Show>
            </div>

            {/* Footer Actions */}
            <div
              style={{
                display: 'flex',
                gap: mobileTokens.spacing.md,
                padding: `${mobileTokens.spacing.lg} ${mobileTokens.spacing.lg} calc(${mobileTokens.spacing.lg} + env(safe-area-inset-bottom, 0px))`,
                'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
                background: tempoDesign.colors.background,
              }}
            >
              <Button
                variant="outline"
                onClick={() => setShowDeleteConfirm(true)}
                disabled={showDeleteConfirm()}
                style={{
                  color: tempoDesign.colors.destructive,
                  'border-color': tempoDesign.colors.destructive,
                  'flex-shrink': 0,
                }}
              >
                <Trash size={18} />
              </Button>

              <Button
                variant="default"
                onClick={handleEdit}
                disabled={showDeleteConfirm()}
                style={{
                  flex: 1,
                }}
              >
                <Pencil size={18} />
                Edit Task
              </Button>
            </div>
          </div>
        </div>
      </Portal>
    </Show>
  );
};

export default ViewTaskModal;
