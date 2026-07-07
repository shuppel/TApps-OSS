/**
 * QueueTaskCard - Regular task card for The Queue
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show } from 'solid-js';
import { DotsThree } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import type { TaskPriority } from '../../lib/types';
import { type QueueTask, PRIORITY_CONFIG, STALE_STYLES } from '../types';
import { TaskDetailPopover } from '../../shared';
import {
  useTaskCardLogic,
  TaskCardActionsMenu,
  TaskCardTagPopout,
  TaskCardTagButton,
  TaskCardCompactTitle,
  TaskCardFullTitle,
  TaskCardDuration,
  TaskCardAge,
  TaskCardDueDate,
} from './task-card-shared';

export interface QueueTaskCardProps {
  task: QueueTask;
  onSchedule: (taskId: string, date: string) => void;
  onDiscard: (taskId: string) => void;
  onEdit: (task: QueueTask) => void;
  onPriorityChange: (taskId: string, priority: TaskPriority) => void;
  onToggleFrog: (taskId: string) => void;
  onTagClick?: (tag: string) => void;
  onComplete?: (taskId: string) => void;
  isDragging?: boolean;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  compact?: boolean;
  selected?: boolean;
  onSelectChange?: (selected: boolean) => void;
}

export const QueueTaskCard: Component<QueueTaskCardProps> = (props) => {
  const logic = useTaskCardLogic(props.task.id);
  const priorityConfig = () => PRIORITY_CONFIG[props.task.priority];
  const isCompact = () => props.compact !== false;

  return (
    <div
      ref={logic.draggable.ref}
      {...logic.draggable.dragActivators}
      onMouseEnter={() => logic.setIsHovered(true)}
      onMouseLeave={() => logic.setIsHovered(false)}
      style={{
        display: 'flex',
        'align-items': 'stretch',
        background: tempoDesign.colors.card,
        'border-radius': tempoDesign.radius.md,
        border: logic.taskIsStale(props.task)
          ? `1px ${STALE_STYLES.borderStyle} ${priorityConfig().color}`
          : `1px solid ${tempoDesign.colors.cardBorder}`,
        overflow: 'hidden',
        cursor: logic.draggable.isActiveDraggable ? 'grabbing' : 'grab',
        opacity: logic.draggable.isActiveDraggable
          ? 0.5
          : logic.taskIsStale(props.task)
            ? STALE_STYLES.opacity
            : 1,
        transform: logic.draggable.isActiveDraggable
          ? 'scale(0.98)'
          : logic.isHovered()
            ? 'translateY(-1px)'
            : 'none',
        'box-shadow': logic.isHovered() ? tempoDesign.shadows.md : tempoDesign.shadows.sm,
        transition: `all ${tempoDesign.transitions.fast}`,
        'touch-action': 'none',
        flex: 1,
        'min-width': 0,
      }}
    >
      <div
        style={{
          width: '4px',
          'flex-shrink': 0,
          background: priorityConfig().color,
        }}
      />

      <div
        onClick={() => {
          if (!logic.draggable.isActiveDraggable) {
            logic.setShowDetailPopover(true);
          }
        }}
        style={{
          flex: 1,
          padding: isCompact() ? '8px 12px' : '12px',
          display: 'flex',
          'flex-direction': isCompact() ? 'row' : 'column',
          'align-items': isCompact() ? 'center' : 'flex-start',
          gap: isCompact() ? '12px' : '8px',
          'min-width': 0,
          cursor: 'pointer',
        }}
      >
        <Show
          when={isCompact()}
          fallback={
            <>
              <TaskCardFullTitle task={props.task} />

              <Show when={props.task.tags && props.task.tags.length > 0}>
                <TaskCardTagButton
                  tags={props.task.tags!}
                  color={tempoDesign.colors.primary}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (props.task.tags!.length === 1 && props.onTagClick) {
                      props.onTagClick(props.task.tags![0]);
                    } else {
                      logic.openTagPopout();
                    }
                  }}
                  onMouseEnter={() => props.task.tags!.length > 1 && logic.setShowTagPopout(true)}
                  onMouseLeave={() => logic.setShowTagPopout(false)}
                />
              </Show>

              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'flex-wrap': 'wrap',
                  gap: '8px',
                  'margin-top': '4px',
                }}
              >
                <span
                  style={{
                    padding: '2px 6px',
                    'border-radius': tempoDesign.radius.sm,
                    background: priorityConfig().bg,
                    'font-size': '10px',
                    'font-weight': '500',
                    color: priorityConfig().color,
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.025em',
                  }}
                >
                  {priorityConfig().label}
                </span>

                <TaskCardDuration
                  duration={props.task.duration}
                  color={tempoDesign.colors.mutedForeground}
                />
                <TaskCardAge
                  task={props.task}
                  color={
                    logic.taskIsStale(props.task)
                      ? priorityConfig().color
                      : tempoDesign.colors.mutedForeground
                  }
                />
                <TaskCardDueDate task={props.task} />

                <div style={{ 'margin-left': 'auto' }}>
                  <button
                    ref={(el) => {
                      logic.actionsButtonRef = el;
                    }}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      logic.openActionsMenu();
                    }}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      width: '24px',
                      height: '24px',
                      'border-radius': tempoDesign.radius.sm,
                      border: 'none',
                      background: logic.showActions()
                        ? tempoDesign.colors.secondary
                        : 'transparent',
                      color: tempoDesign.colors.mutedForeground,
                      cursor: 'pointer',
                      opacity: logic.isHovered() || logic.showActions() ? 1 : 0.6,
                      transition: `all ${tempoDesign.transitions.fast}`,
                    }}
                    aria-label="Task actions"
                  >
                    <DotsThree size={16} weight="bold" />
                  </button>
                </div>
              </div>
            </>
          }
        >
          <TaskCardCompactTitle task={props.task} />

          <Show when={props.task.tags && props.task.tags.length > 0}>
            <TaskCardTagButton
              tags={props.task.tags!}
              color={tempoDesign.colors.primary}
              compact
              onClick={(e) => {
                e.stopPropagation();
                if (props.task.tags!.length === 1 && props.onTagClick) {
                  props.onTagClick(props.task.tags![0]);
                } else {
                  logic.openTagPopout();
                }
              }}
              onMouseEnter={() => props.task.tags!.length > 1 && logic.setShowTagPopout(true)}
              onMouseLeave={() => logic.setShowTagPopout(false)}
            />
          </Show>

          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
              'flex-shrink': 1,
              'flex-wrap': 'wrap',
              'min-width': 0,
            }}
          >
            <TaskCardDuration
              duration={props.task.duration}
              color={tempoDesign.colors.mutedForeground}
            />
            <TaskCardAge
              task={props.task}
              color={
                logic.taskIsStale(props.task)
                  ? priorityConfig().color
                  : tempoDesign.colors.mutedForeground
              }
            />
            <TaskCardDueDate task={props.task} />

            <span
              style={{
                padding: '2px 6px',
                'border-radius': tempoDesign.radius.sm,
                background: priorityConfig().bg,
                'font-size': '10px',
                'font-weight': '500',
                color: priorityConfig().color,
                'text-transform': 'uppercase',
                'letter-spacing': '0.025em',
              }}
            >
              {priorityConfig().label}
            </span>
          </div>

          <div style={{ 'flex-shrink': 0 }}>
            <button
              ref={(el) => {
                logic.actionsButtonRef = el;
              }}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                logic.openActionsMenu();
              }}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                width: '24px',
                height: '24px',
                'border-radius': tempoDesign.radius.sm,
                border: 'none',
                background: logic.showActions() ? tempoDesign.colors.secondary : 'transparent',
                color: tempoDesign.colors.mutedForeground,
                cursor: 'pointer',
                opacity: logic.isHovered() || logic.showActions() ? 1 : 0,
                transition: `all ${tempoDesign.transitions.fast}`,
              }}
              aria-label="Task actions"
            >
              <DotsThree size={16} weight="bold" />
            </button>
          </div>
        </Show>
      </div>

      <TaskCardTagPopout
        show={logic.showTagPopout() && !!props.task.tags && props.task.tags.length > 1}
        pos={logic.tagPopoutPos()}
        tags={props.task.tags ?? []}
        onTagClick={props.onTagClick}
        onMouseEnter={() => logic.setShowTagPopout(true)}
        onMouseLeave={() => logic.setShowTagPopout(false)}
      />

      <TaskCardActionsMenu
        show={logic.showActions()}
        pos={logic.dropdownPos()}
        task={props.task}
        onEdit={props.onEdit}
        onDiscard={props.onDiscard}
        onSchedule={(offset) => logic.handleSchedule(props.task.id, props.onSchedule, offset)}
        onToggleFrog={props.onToggleFrog}
        onClose={() => logic.setShowActions(false)}
      />

      <TaskDetailPopover
        task={props.task}
        isOpen={logic.showDetailPopover()}
        onClose={() => logic.setShowDetailPopover(false)}
        onEdit={props.onEdit}
        onComplete={props.onComplete}
        onDiscard={props.onDiscard}
        onTagClick={props.onTagClick}
        onSchedule={props.onSchedule}
      />
    </div>
  );
};
