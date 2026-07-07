/**
 * FrogTaskCard - Lily pad styled card for Frog (high priority) tasks
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show } from 'solid-js';
import { DotsThree } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { FrogIcon } from '../../ui/icons';
import type { TaskPriority } from '../../lib/types';
import { type QueueTask, STALE_STYLES } from '../types';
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

interface FrogTaskCardProps {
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

const LILY_PAD = {
  bgGradient: tempoDesign.colors.pond.gradient,
  border: tempoDesign.colors.pond.border,
  borderHover: tempoDesign.colors.pond.borderHover,
  shadow: tempoDesign.colors.pond.shadow,
  shadowHover: '0 3px 8px rgba(16, 185, 129, 0.16)',
  accent: tempoDesign.colors.frog,
  accentBg: tempoDesign.colors.frogBg,
};

export const FrogTaskCard: Component<FrogTaskCardProps> = (props) => {
  const logic = useTaskCardLogic(() => props.task.id);
  const isCompact = () => props.compact !== false;

  const staleFrogBorder = () =>
    logic.taskIsStale(props.task)
      ? `2px ${STALE_STYLES.borderStyle} ${LILY_PAD.accent}`
      : `1px solid ${logic.isHovered() ? LILY_PAD.borderHover : LILY_PAD.border}`;

  return (
    <div
      ref={logic.draggable.ref}
      {...logic.draggable.dragActivators}
      onMouseEnter={() => logic.setIsHovered(true)}
      onMouseLeave={() => logic.setIsHovered(false)}
      style={{
        display: 'flex',
        'align-items': 'stretch',
        position: 'relative',
        background: LILY_PAD.bgGradient,
        'border-radius': tempoDesign.radius.xl,
        border: staleFrogBorder(),
        overflow: 'hidden',
        cursor: logic.draggable.isActiveDraggable ? 'grabbing' : 'grab',
        opacity: logic.draggable.isActiveDraggable
          ? 0.5
          : logic.taskIsStale(() => props.task)
            ? STALE_STYLES.opacity
            : 1,
        transform: logic.draggable.isActiveDraggable
          ? 'scale(0.98)'
          : logic.isHovered()
            ? 'translateY(-2px)'
            : 'none',
        'box-shadow': logic.isHovered() ? LILY_PAD.shadowHover : LILY_PAD.shadow,
        transition: `all ${tempoDesign.transitions.fast}`,
        'touch-action': 'none',
        flex: 1,
        'min-width': 0,
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: `radial-gradient(ellipse at 30% 20%, ${LILY_PAD.accent}08 0%, transparent 50%)`,
          'pointer-events': 'none',
        }}
      />

      <div
        onClick={() => {
          if (!logic.draggable.isActiveDraggable) {
            logic.setShowDetailPopover(true);
          }
        }}
        style={{
          position: 'relative',
          padding: isCompact() ? '8px 12px' : '12px',
          display: 'flex',
          'flex-direction': isCompact() ? 'row' : 'column',
          'align-items': isCompact() ? 'center' : 'flex-start',
          gap: isCompact() ? '10px' : '8px',
          cursor: 'pointer',
        }}
      >
        <Show
          when={isCompact()}
          fallback={
            <>
              <div
                style={{ display: 'flex', 'align-items': 'flex-start', gap: '8px', width: '100%' }}
              >
                <span
                  style={{
                    'flex-shrink': 0,
                    display: 'flex',
                    'align-items': 'center',
                    gap: '4px',
                    padding: '2px 6px',
                    'border-radius': '6px',
                    background: LILY_PAD.accentBg,
                  }}
                >
                  <FrogIcon size={14} color={LILY_PAD.accent} />
                </span>
                <TaskCardFullTitle
                  task={props.task}
                  style={{ 'font-weight': tempoDesign.typography.weights.semibold }}
                />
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
                    'flex-shrink': 0,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    width: '24px',
                    height: '24px',
                    'border-radius': tempoDesign.radius.sm,
                    border: 'none',
                    background: logic.showActions() ? LILY_PAD.accentBg : 'transparent',
                    color: LILY_PAD.accent,
                    cursor: 'pointer',
                    opacity: logic.isHovered() || logic.showActions() ? 1 : 0.6,
                    transition: `all ${tempoDesign.transitions.fast}`,
                  }}
                  aria-label="Task actions"
                >
                  <DotsThree size={16} weight="bold" />
                </button>
              </div>

              <Show when={props.task.tags && props.task.tags.length > 0}>
                <TaskCardTagButton
                  tags={props.task.tags!}
                  color={LILY_PAD.accent}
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
                  gap: '12px',
                  'margin-top': '8px',
                }}
              >
                <TaskCardDuration duration={props.task.duration} color={LILY_PAD.accent} />
                <TaskCardAge task={props.task} color={LILY_PAD.accent} />
                <TaskCardDueDate task={props.task} />
              </div>
            </>
          }
        >
          <span
            style={{
              'flex-shrink': 0,
              display: 'flex',
              'align-items': 'center',
              gap: '4px',
              padding: '2px 6px',
              'border-radius': '6px',
              background: LILY_PAD.accentBg,
            }}
          >
            <FrogIcon size={14} color={LILY_PAD.accent} />
          </span>

          <TaskCardCompactTitle
            task={props.task}
            style={{ 'font-weight': tempoDesign.typography.weights.semibold }}
          />

          <Show when={props.task.tags && props.task.tags.length > 0}>
            <TaskCardTagButton
              tags={props.task.tags!}
              color={LILY_PAD.accent}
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
              'flex-shrink': 0,
            }}
          >
            <TaskCardDuration duration={props.task.duration} color={LILY_PAD.accent} />
            <TaskCardAge task={props.task} color={LILY_PAD.accent} />
            <TaskCardDueDate task={props.task} />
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
                background: logic.showActions() ? LILY_PAD.accentBg : 'transparent',
                color: LILY_PAD.accent,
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
