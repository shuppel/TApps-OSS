/**
 * Shared hooks and sub-components for QueueTaskCard & FrogTaskCard.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { type Component, type JSX, Show, createSignal, onCleanup } from 'solid-js';
import { Portal } from 'solid-js/web';
import { createDraggable } from '@thisbeyond/solid-dnd';
import {
  Clock,
  CalendarBlank,
  Trash,
  Calendar,
  PencilSimple,
  Tag,
  Hourglass,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { TagChipGroup, RichText } from '../../shared';
import { ResponsiveTitle } from '../../ui/responsive-title';
import { type QueueTask, formatDuration, formatDueDate, formatAgeCompact, isStale } from '../types';

/* ── Shared hook: state, refs, scheduling, positioning, drag ── */

export interface TaskCardLogic {
  showActions: () => boolean;
  setShowActions: (v: boolean) => void;
  isHovered: () => boolean;
  setIsHovered: (v: boolean) => void;
  dropdownPos: () => { x: number; y: number };
  setDropdownPos: (v: { x: number; y: number }) => void;
  showTagPopout: () => boolean;
  setShowTagPopout: (v: boolean) => void;
  tagPopoutPos: () => { x: number; y: number };
  setTagPopoutPos: (v: { x: number; y: number }) => void;
  showDetailPopover: () => boolean;
  setShowDetailPopover: (v: boolean) => void;
  actionsButtonRef: HTMLButtonElement | undefined;
  tagIndicatorRef: HTMLButtonElement | undefined;
  draggable: ReturnType<typeof createDraggable>;
  openActionsMenu: () => void;
  openTagPopout: () => void;
  handleSchedule: (
    taskId: string,
    onSchedule: (id: string, date: string) => void,
    offsetDays?: number
  ) => void;
  dueInfo: (task: QueueTask) => ReturnType<typeof formatDueDate> | null;
  taskIsStale: (task: QueueTask) => boolean;
  ageCompact: (task: QueueTask) => string;
}

export function useTaskCardLogic(taskId: string): TaskCardLogic {
  const [showActions, setShowActions] = createSignal(false);
  const [isHovered, setIsHovered] = createSignal(false);
  const [dropdownPos, setDropdownPos] = createSignal({ x: 0, y: 0 });
  const [showTagPopout, setShowTagPopout] = createSignal(false);
  const [tagPopoutPos, setTagPopoutPos] = createSignal({ x: 0, y: 0 });
  const [showDetailPopover, setShowDetailPopover] = createSignal(false);

  let actionsButtonRef: HTMLButtonElement | undefined;
  let tagIndicatorRef: HTMLButtonElement | undefined;

  const draggable = createDraggable(taskId);

  /* click-outside close for actions dropdown */
  const handleClickOutside = (e: MouseEvent) => {
    if (showActions() && actionsButtonRef && !actionsButtonRef.contains(e.target as Node)) {
      setShowActions(false);
    }
  };
  document.addEventListener('click', handleClickOutside);
  onCleanup(() => document.removeEventListener('click', handleClickOutside));

  const openActionsMenu = () => {
    if (actionsButtonRef) {
      const rect = actionsButtonRef.getBoundingClientRect();
      const menuWidth = 160;
      const menuHeight = 200;
      const offset = 4;
      const edgePadding = 10;

      const x = rect.right - menuWidth;
      let y = rect.bottom + offset;

      if (y + menuHeight > window.innerHeight - edgePadding) {
        y = rect.top - menuHeight - offset;
      }
      if (y < edgePadding) {
        y = edgePadding;
      }

      setDropdownPos({ x, y });
    }
    setShowActions(true);
  };

  const openTagPopout = () => {
    if (tagIndicatorRef) {
      const rect = tagIndicatorRef.getBoundingClientRect();
      const popoutWidth = 200;
      let x = rect.left;

      if (x + popoutWidth > window.innerWidth - 10) {
        x = window.innerWidth - popoutWidth - 10;
      }

      setTagPopoutPos({ x, y: rect.bottom + 4 });
    }
    setShowTagPopout(true);
  };

  const handleSchedule = (
    taskId: string,
    onSchedule: (id: string, date: string) => void,
    offsetDays = 0
  ) => {
    const date = new Date();
    date.setDate(date.getDate() + offsetDays);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    onSchedule(taskId, `${year}-${month}-${day}`);
    setShowActions(false);
  };

  const dueInfo = (task: QueueTask) => (task.dueDate ? formatDueDate(task.dueDate) : null);
  const taskIsStale = (task: QueueTask) => isStale(task);
  const ageCompact = (task: QueueTask) => formatAgeCompact(task.createdAt);

  return {
    showActions,
    setShowActions,
    isHovered,
    setIsHovered,
    dropdownPos,
    setDropdownPos,
    showTagPopout,
    setShowTagPopout,
    tagPopoutPos,
    setTagPopoutPos,
    showDetailPopover,
    setShowDetailPopover,
    /* refs are returned so JSX can bind: ref={logic.actionsButtonRef} */
    get actionsButtonRef() {
      return actionsButtonRef;
    },
    set actionsButtonRef(v) {
      actionsButtonRef = v;
    },
    get tagIndicatorRef() {
      return tagIndicatorRef;
    },
    set tagIndicatorRef(v) {
      tagIndicatorRef = v;
    },
    draggable,
    openActionsMenu,
    openTagPopout,
    handleSchedule,
    dueInfo,
    taskIsStale,
    ageCompact,
  };
}

/* ── Actions dropdown menu ── */

export interface TaskCardActionsMenuProps {
  show: boolean;
  pos: { x: number; y: number };
  task: QueueTask;
  onEdit: (task: QueueTask) => void;
  onDiscard: (taskId: string) => void;
  onSchedule: (offsetDays: number) => void;
  onToggleFrog: (taskId: string) => void;
  onClose: () => void;
}

const menuItemBase: JSX.CSSProperties = {
  display: 'flex',
  'align-items': 'center',
  gap: '8px',
  width: '100%',
  padding: '10px 12px',
  background: 'transparent',
  border: 'none',
  color: tempoDesign.colors.foreground,
  'font-size': tempoDesign.typography.sizes.sm,
  cursor: 'pointer',
  'text-align': 'left',
};

const MenuItem: Component<{
  icon: JSX.Element;
  label: string;
  color?: string;
  onClick: () => void;
}> = (props) => (
  <button
    type="button"
    onClick={props.onClick}
    style={{ ...menuItemBase, color: props.color ?? tempoDesign.colors.foreground }}
    onMouseEnter={(e) => (e.currentTarget.style.background = tempoDesign.colors.secondary)}
    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
  >
    {props.icon}
    {props.label}
  </button>
);

const MenuDivider = () => (
  <div style={{ height: '1px', background: tempoDesign.colors.border, margin: '4px 0' }} />
);

export const TaskCardActionsMenu: Component<TaskCardActionsMenuProps> = (props) => {
  const frogLabel = () => (props.task.isFrog ? 'Remove Frog' : 'Mark as Frog');
  const frogColor = () =>
    props.task.isFrog ? tempoDesign.colors.frog : tempoDesign.colors.foreground;

  return (
    <Show when={props.show}>
      <Portal>
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: `${props.pos.y}px`,
            left: `${props.pos.x}px`,
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.border}`,
            'border-radius': tempoDesign.radius.md,
            'box-shadow': tempoDesign.shadows.lg,
            'z-index': '10000',
            'min-width': '160px',
            overflow: 'hidden',
          }}
        >
          <MenuItem
            icon={<PencilSimple size={16} />}
            label="Edit"
            onClick={() => {
              props.onEdit(props.task);
              props.onClose();
            }}
          />
          <MenuItem
            icon={<Trash size={16} />}
            label="Discard"
            color={tempoDesign.colors.destructive}
            onClick={() => {
              props.onDiscard(props.task.id);
              props.onClose();
            }}
          />
          <MenuDivider />
          <MenuItem
            icon={<Calendar size={16} />}
            label="Schedule Today"
            onClick={() => props.onSchedule(0)}
          />
          <MenuItem
            icon={<CalendarBlank size={16} />}
            label="Schedule Tomorrow"
            onClick={() => props.onSchedule(1)}
          />
          <MenuDivider />
          <MenuItem
            icon={null}
            label={frogLabel()}
            color={frogColor()}
            onClick={() => {
              props.onToggleFrog(props.task.id);
              props.onClose();
            }}
          />
        </div>
      </Portal>
    </Show>
  );
};

/* ── Tag popout ── */

export interface TaskCardTagPopoutProps {
  show: boolean;
  pos: { x: number; y: number };
  tags: string[];
  onTagClick?: (tag: string) => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

export const TaskCardTagPopout: Component<TaskCardTagPopoutProps> = (props) => {
  return (
    <Show when={props.show}>
      <Portal>
        <div
          onMouseEnter={() => props.onMouseEnter?.()}
          onMouseLeave={() => props.onMouseLeave?.()}
          style={{
            position: 'fixed',
            top: `${props.pos.y}px`,
            left: `${props.pos.x}px`,
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.border}`,
            'border-radius': tempoDesign.radius.md,
            'box-shadow': tempoDesign.shadows.lg,
            'z-index': 9999,
            padding: '8px',
            'max-width': '200px',
          }}
        >
          <TagChipGroup tags={props.tags} onClick={props.onTagClick} size="sm" />
        </div>
      </Portal>
    </Show>
  );
};

/* ── Compact title with truncation ── */

export interface TaskCardCompactTitleProps {
  task: QueueTask;
  style?: Record<string, string | number>;
}

export const TaskCardCompactTitle: Component<TaskCardCompactTitleProps> = (props) => {
  return (
    <ResponsiveTitle
      plainText={props.task.title}
      mode="end"
      minChars={20}
      showTooltip={false}
      style={{
        flex: 1,
        'font-size': tempoDesign.typography.sizes.sm,
        'font-weight': tempoDesign.typography.weights.medium,
        color: tempoDesign.colors.foreground,
        'min-width': 0,
        ...props.style,
      }}
    >
      <RichText content={props.task.title} />
    </ResponsiveTitle>
  );
};

/* ── Card-mode full title (multi-line clamp) ── */

export interface TaskCardFullTitleProps {
  task: QueueTask;
  style?: Record<string, string | number>;
}

export const TaskCardFullTitle: Component<TaskCardFullTitleProps> = (props) => {
  return (
    <span
      style={{
        'font-size': tempoDesign.typography.sizes.sm,
        'font-weight': tempoDesign.typography.weights.medium,
        color: tempoDesign.colors.foreground,
        'line-height': '1.4',
        display: '-webkit-box',
        '-webkit-line-clamp': '2',
        '-webkit-box-orient': 'vertical',
        overflow: 'hidden',
        'word-break': 'break-word',
        ...props.style,
      }}
    >
      <RichText content={props.task.title} />
    </span>
  );
};

/* ── Tag button (compact / card mode) ── */

export interface TaskCardTagButtonProps {
  tags: string[];
  color: string;
  compact?: boolean;
  onClick?: (e: MouseEvent) => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  ref?: HTMLButtonElement;
}

export const TaskCardTagButton: Component<TaskCardTagButtonProps> = (props) => {
  const tagCount = () => props.tags.length;
  return (
    <button
      ref={props.ref}
      type="button"
      onClick={props.onClick}
      onMouseEnter={() => props.onMouseEnter?.()}
      onMouseLeave={() => props.onMouseLeave?.()}
      style={{
        display: 'inline-flex',
        'align-items': 'center',
        gap: '4px',
        padding: '2px 8px',
        'flex-shrink': props.compact ? 1 : 0,
        'min-width': 0,
        'max-width': props.compact ? '120px' : undefined,
        'margin-top': props.compact ? undefined : '4px',
        background: `${props.color}15`,
        border: 'none',
        'border-radius': tempoDesign.radius.full,
        'font-size': tempoDesign.typography.sizes.xs,
        color: props.color,
        cursor: 'pointer',
        'white-space': 'nowrap',
        overflow: 'hidden',
        'text-overflow': 'ellipsis',
      }}
    >
      <Tag size={10} />
      {tagCount() === 1 ? props.tags[0] : `${tagCount()} tags`}
    </button>
  );
};

/* ── Metadata fragments ── */

export interface TaskCardDurationProps {
  duration: number;
  color?: string;
}

export const TaskCardDuration: Component<TaskCardDurationProps> = (props) => {
  return (
    <span
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: '4px',
        'font-size': tempoDesign.typography.sizes.xs,
        color: props.color ?? tempoDesign.colors.mutedForeground,
      }}
    >
      <Clock size={12} />
      {formatDuration(props.duration)}
    </span>
  );
};

export interface TaskCardAgeProps {
  task: QueueTask;
  color?: string;
}

export const TaskCardAge: Component<TaskCardAgeProps> = (props) => {
  const stl = () => isStale(props.task);
  const age = () => formatAgeCompact(props.task.createdAt);
  return (
    <span
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: '3px',
        'font-size': tempoDesign.typography.sizes.xs,
        color:
          props.color ??
          (stl() ? tempoDesign.colors.destructive : tempoDesign.colors.mutedForeground),
        'font-weight': stl() ? '500' : '400',
      }}
      title={`Created ${props.task.createdAt ? new Date(props.task.createdAt).toLocaleDateString() : 'unknown'}`}
    >
      <Hourglass size={11} weight={stl() ? 'fill' : 'regular'} />
      {age()}
    </span>
  );
};

export interface TaskCardDueDateProps {
  task: QueueTask;
}

export const TaskCardDueDate: Component<TaskCardDueDateProps> = (props) => {
  const info = () => (props.task.dueDate ? formatDueDate(props.task.dueDate) : null);
  return (
    <Show when={info()}>
      <span
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: '4px',
          'font-size': tempoDesign.typography.sizes.xs,
          color: info()!.isOverdue
            ? tempoDesign.colors.destructive
            : info()!.isDueSoon
              ? tempoDesign.colors.amber[600]
              : tempoDesign.colors.mutedForeground,
          'font-weight': info()!.isOverdue || info()!.isDueSoon ? '500' : '400',
        }}
      >
        <CalendarBlank size={12} />
        {info()!.text}
      </span>
    </Show>
  );
};
