/**
 * VerticalTimeline Component - S-Tier Design
 *
 * A living, breathing timeline that tells the story of your session.
 * Every element serves a purpose. Every transition feels inevitable.
 * The design disappears, leaving only the experience.
 *
 * Design Philosophy:
 * - Time flows downward like water, natural and unstoppable
 * - Completed work glows with earned satisfaction
 * - Active work pulses with focused energy
 * - Future work waits patiently, ready to receive attention
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, createEffect, onCleanup, For, Show } from 'solid-js';
import {
  Clock,
  CheckCircle,
  Play,
  Coffee,
  FileText,
  ArrowCounterClockwise,
  DotsThree,
  Trash,
  Tray,
  Lightning,
  Sparkle,
  ArrowSquareOut,
} from 'phosphor-solid';
import { Button } from '../../ui/button';
import { CelebrationIcon } from '../../ui/icons';
import type { StoryBlock, TimeBox, TimeBoxTask, TimeBoxStatus } from '../../lib/types';
import { tempoDesign } from '../../theme/tempo-design';
import { TagChipGroup } from '../../shared';
import { YourTempoStorageService } from '../../your-tempo';
import { RichText } from '../../shared/components/RichText';

// Inject keyframe animations once - subtle, refined effects
if (typeof document !== 'undefined' && !document.getElementById('timeline-animations')) {
  const styleSheet = document.createElement('style');
  styleSheet.id = 'timeline-animations';
  styleSheet.textContent = `
    @keyframes timeline-glow-breathe {
      0%, 100% { box-shadow: 0 0 12px rgba(94, 106, 210, 0.08); }
      50% { box-shadow: 0 0 18px rgba(94, 106, 210, 0.12); }
    }
    @keyframes timeline-complete-enter {
      0% { transform: scale(0.9); opacity: 0.5; }
      100% { transform: scale(1); opacity: 1; }
    }
    @keyframes float-gentle {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-2px); }
    }
    .timeline-node-running {
      animation: timeline-glow-breathe 4s ease-in-out infinite;
    }
    .timeline-complete-enter {
      animation: timeline-complete-enter 0.25s ease-out forwards;
    }
    .timeline-card:hover {
      transform: translateX(2px);
    }
    .timeline-task:hover .timeline-task-checkbox {
      border-color: #10B981;
      background: rgba(16, 185, 129, 0.08);
    }
  `;
  document.head.appendChild(styleSheet);
}

// Design constants - The rhythm of the timeline
const TIMELINE = {
  nodeSize: 48,
  nodeInner: 32,
  lineWidth: 3,
  cardGap: 20,
  storyGap: 48,
};

// Color system - Refined, subtle emotional cues
const palette = {
  // Completed: Quiet satisfaction
  completed: {
    node: tempoDesign.colors.frog,
    nodeBg: tempoDesign.colors.frogBg,
    line: tempoDesign.colors.frog,
    card: tempoDesign.colors.card,
    glow: 'none',
    border: `rgba(16, 185, 129, 0.3)`,
  },
  // Active/Running: Gentle focus indicator
  active: {
    node: tempoDesign.colors.primary,
    nodeBg: `${tempoDesign.colors.primary}18`,
    line: tempoDesign.colors.primary,
    card: tempoDesign.colors.card,
    glow: `0 0 16px rgba(94, 106, 210, 0.12)`,
    border: `${tempoDesign.colors.primary}80`,
  },
  // Todo: Waiting patiently
  pending: {
    node: tempoDesign.colors.mutedForeground,
    nodeBg: tempoDesign.colors.secondary,
    line: tempoDesign.colors.border,
    card: tempoDesign.colors.card,
    glow: 'none',
    border: tempoDesign.colors.border,
  },
  // Deferred: Moved to backlog - neutral grey with subtle indication
  deferred: {
    node: tempoDesign.colors.mutedForeground,
    nodeBg: `${tempoDesign.colors.mutedForeground}15`,
    line: tempoDesign.colors.border,
    card: tempoDesign.colors.card,
    glow: 'none',
    border: `${tempoDesign.colors.mutedForeground}40`,
  },
};

// Status style resolver
interface StatusPalette {
  node: string;
  nodeBg: string;
  line: string;
  card: string;
  glow: string;
  border: string;
}

const getStatusPalette = (status: TimeBoxStatus | undefined, isActive: boolean): StatusPalette => {
  if (isActive || status === 'in-progress') return palette.active;
  if (status === 'completed') return palette.completed;
  if (status === 'deferred' || status === 'cancelled') return palette.deferred;
  return palette.pending;
};

// Props interface
export interface VerticalTimelineProps {
  storyBlocks: StoryBlock[];
  sessionDate?: string;
  activeTimeBoxId?: string;
  activeStoryId?: string;
  activeTimeBoxIndex?: number;
  isTimerRunning?: boolean;
  startTime?: string;
  completedPercentage: number;
  timerProgress?: number;
  onTaskClick?: (
    storyId: string,
    timeBoxIndex: number,
    taskIndex: number,
    task: TimeBoxTask
  ) => void;
  onTimeBoxClick?: (storyId: string, timeBoxIndex: number) => void;
  onStartTimeBox?: (storyId: string, timeBoxIndex: number, duration: number) => void;
  onCompleteTimeBox?: (storyId: string, timeBoxIndex: number) => void;
  onUndoCompleteTimeBox?: (storyId: string, timeBoxIndex: number) => void;
  onStartSessionDebrief?: (duration: number) => void;
  onOpenDebriefModal?: () => void;
  onMoveToBacklog?: (storyId: string, storyTitle: string) => void;
  onDeleteStoryBlock?: (storyId: string, storyTitle: string) => void;
  isCompactView?: boolean;
}

/**
 * Animated Progress Ring
 * A circular progress indicator that wraps around the timeline node
 */
const ProgressRing = (props: { progress: number; size: number; strokeWidth: number }) => {
  const radius = () => (props.size - props.strokeWidth) / 2;
  const circumference = () => 2 * Math.PI * radius();
  const offset = () => circumference() - (props.progress / 100) * circumference();

  return (
    <svg
      width={props.size}
      height={props.size}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        transform: 'rotate(-90deg)',
        'pointer-events': 'none',
      }}
    >
      {/* Background track */}
      <circle
        cx={props.size / 2}
        cy={props.size / 2}
        r={radius()}
        fill="none"
        stroke={tempoDesign.colors.secondary}
        stroke-width={props.strokeWidth}
      />
      {/* Progress arc */}
      <circle
        cx={props.size / 2}
        cy={props.size / 2}
        r={radius()}
        fill="none"
        stroke={`url(#progress-gradient-${props.size})`}
        stroke-width={props.strokeWidth}
        stroke-linecap="round"
        stroke-dasharray={`${circumference()}`}
        stroke-dashoffset={offset()}
        style={{ transition: 'stroke-dashoffset 0.3s ease-out' }}
      />
      <defs>
        <linearGradient id={`progress-gradient-${props.size}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color={tempoDesign.colors.primary} />
          <stop offset="100%" stop-color={tempoDesign.colors.frog} />
        </linearGradient>
      </defs>
    </svg>
  );
};

/**
 * Timeline Node - The beating heart of each timebox
 * Only shows glow animation when timer is actively running
 */
const TimelineNode = (props: {
  status: TimeBoxStatus | undefined;
  type: string;
  isActive: boolean;
  isTimerRunning: boolean;
  isFirst: boolean;
  isLast: boolean;
  progress?: number;
  showLine: boolean;
}) => {
  // Only show "running" state when timer is actively counting down
  const isRunning = () => props.isActive && props.isTimerRunning;
  const isCompleted = () => props.status === 'completed';
  const isDeferred = () => props.status === 'deferred' || props.status === 'cancelled';
  const isPaused = () => props.isActive && !props.isTimerRunning;

  // Colors based on actual running state, not just status
  const colors = () => {
    if (isRunning()) return palette.active;
    if (isCompleted()) return palette.completed;
    if (isDeferred()) return palette.deferred;
    // Paused gets a dimmed version of active
    if (isPaused())
      return {
        ...palette.active,
        glow: 'none', // No glow when paused
        nodeBg: `${tempoDesign.colors.primary}15`,
      };
    return palette.pending;
  };

  const getIcon = () => {
    if (isCompleted()) {
      return (
        <CheckCircle
          size={22}
          weight="fill"
          style={{ color: tempoDesign.colors.frog }}
          class="timeline-complete-enter"
        />
      );
    }
    if (isDeferred()) {
      return (
        <ArrowSquareOut
          size={20}
          weight="regular"
          style={{ color: tempoDesign.colors.mutedForeground }}
        />
      );
    }
    if (isRunning()) {
      return <Lightning size={20} weight="fill" style={{ color: tempoDesign.colors.primary }} />;
    }
    if (isPaused()) {
      // Paused state - show clock, not lightning
      return (
        <Clock
          size={20}
          weight="regular"
          style={{ color: tempoDesign.colors.primary, opacity: 0.8 }}
        />
      );
    }
    if (props.type === 'short-break' || props.type === 'long-break') {
      return <Coffee size={18} style={{ color: colors().node, opacity: 0.7 }} />;
    }
    return <Clock size={18} style={{ color: colors().node, opacity: 0.5 }} />;
  };

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        'flex-direction': 'column',
        'align-items': 'center',
        width: `${TIMELINE.nodeSize}px`,
        'flex-shrink': 0,
        'z-index': 2,
      }}
    >
      {/* The node itself - only animate when timer is running */}
      <div
        class={isRunning() ? 'timeline-node-running' : ''}
        style={{
          position: 'relative',
          width: `${TIMELINE.nodeSize}px`,
          height: `${TIMELINE.nodeSize}px`,
          'border-radius': '50%',
          // Solid background to cover the timeline line, then status color on top
          background: `${tempoDesign.colors.card}`,
          border: `2px solid ${colors().node}`,
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          transition: 'all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)',
          'box-shadow': colors().glow,
          // Subtle scale for running, none for paused
          ...(isRunning()
            ? { transform: 'scale(1.05)' }
            : isPaused()
              ? { transform: 'scale(1)' }
              : {}),
        }}
      >
        {/* Solid background layer to block the timeline line from showing through */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            'border-radius': '50%',
            background: colors().nodeBg,
            'z-index': 0,
          }}
        />
        {/* Progress ring - show for both running and paused active states */}
        <Show when={props.isActive && props.progress !== undefined}>
          <ProgressRing progress={props.progress!} size={TIMELINE.nodeSize} strokeWidth={3} />
        </Show>

        {/* Inner icon container - z-index 1 to be above the background layer */}
        <div
          style={{
            position: 'relative',
            'z-index': 1,
            width: `${TIMELINE.nodeInner}px`,
            height: `${TIMELINE.nodeInner}px`,
            'border-radius': '50%',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            background: isCompleted()
              ? tempoDesign.colors.frogBg
              : props.isActive
                ? `${tempoDesign.colors.primary}15`
                : 'transparent',
          }}
        >
          {getIcon()}
        </div>
      </div>

      {/* Connecting line - the flow of time 
          Line starts at bottom of current node and connects to top of next node.
          We subtract the node size so the line doesn't overlap with the next node's circle. */}
      <Show when={props.showLine}>
        <div
          style={{
            position: 'absolute',
            top: `${TIMELINE.nodeSize}px`,
            left: '50%',
            transform: 'translateX(-50%)',
            width: `${TIMELINE.lineWidth}px`,
            height: `calc(100% + ${TIMELINE.cardGap}px - ${TIMELINE.nodeSize}px)`,
            background: isCompleted()
              ? colors().line
              : `linear-gradient(180deg, ${colors().node}60 0%, ${tempoDesign.colors.border} 100%)`,
            'border-radius': `${TIMELINE.lineWidth}px`,
            'z-index': 0,
          }}
        >
          {/* Flowing animation for active line - only when running */}
          <Show when={isRunning()}>
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: `linear-gradient(180deg, 
                  ${tempoDesign.colors.primary}00 0%, 
                  ${tempoDesign.colors.primary} 30%, 
                  ${tempoDesign.colors.primary}00 60%)`,
                'background-size': '100% 200%',
                animation: 'timeline-flow 2s linear infinite',
                'border-radius': `${TIMELINE.lineWidth}px`,
              }}
            />
          </Show>
        </div>
      </Show>
    </div>
  );
};

/**
 * TimeBox Card - Where work happens
 */
const TimeBoxCard = (props: {
  timeBox: TimeBox;
  storyId: string;
  boxIndex: number;
  isActive: boolean;
  timerProgress?: number;
  onStartTimeBox?: (storyId: string, timeBoxIndex: number, duration: number) => void;
  onCompleteTimeBox?: (storyId: string, timeBoxIndex: number) => void;
  onUndoCompleteTimeBox?: (storyId: string, timeBoxIndex: number) => void;
  onTaskClick?: (
    storyId: string,
    timeBoxIndex: number,
    taskIndex: number,
    task: TimeBoxTask
  ) => void;
}) => {
  const colors = () => getStatusPalette(props.timeBox.status, props.isActive);
  const isCompleted = () => props.timeBox.status === 'completed';
  const isDeferred = () =>
    props.timeBox.status === 'deferred' || props.timeBox.status === 'cancelled';
  const isInProgress = () => props.isActive || props.timeBox.status === 'in-progress';

  const getTypeConfig = () => {
    const type = props.timeBox.type;
    if (type === 'work') {
      return {
        label: 'Focus',
        color: tempoDesign.colors.primary,
        bg: `${tempoDesign.colors.primary}15`,
        icon: <Lightning size={12} weight="fill" />,
      };
    }
    if (type === 'short-break') {
      return {
        label: 'Short Break',
        color: tempoDesign.colors.frog,
        bg: `${tempoDesign.colors.frog}15`,
        icon: <Coffee size={12} />,
      };
    }
    if (type === 'long-break') {
      return {
        label: 'Long Break',
        color: tempoDesign.colors.frog,
        bg: `${tempoDesign.colors.frog}15`,
        icon: <Coffee size={12} weight="fill" />,
      };
    }
    return {
      label: 'Debrief',
      color: tempoDesign.colors.amber[600],
      bg: `${tempoDesign.colors.amber[600]}15`,
      icon: <FileText size={12} />,
    };
  };

  const typeConfig = () => getTypeConfig();

  return (
    <div
      data-id={`${props.storyId}-box-${props.boxIndex}`}
      class="timeline-card"
      style={{
        flex: 1,
        'min-height': '72px',
        padding: '20px 24px',
        'border-radius': '16px',
        border: props.isActive ? `2px solid ${colors().border}` : `1.5px solid ${colors().border}`,
        background: colors().card,
        transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
        position: 'relative',
        overflow: 'hidden',
        ...(props.isActive
          ? { 'box-shadow': colors().glow }
          : isCompleted()
            ? { opacity: 0.9 }
            : isDeferred()
              ? { opacity: 0.7 }
              : {}),
      }}
    >
      {/* Content */}
      <div style={{ position: 'relative', 'z-index': 1 }}>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'space-between',
            gap: '16px',
          }}
        >
          {/* Left: Type and duration */}
          <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
            <div
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                gap: '6px',
                padding: '6px 12px',
                'border-radius': '20px',
                background: typeConfig().bg,
                color: typeConfig().color,
                'font-size': '12px',
                'font-weight': '600',
                'letter-spacing': '0.02em',
              }}
            >
              {typeConfig().icon}
              {typeConfig().label}
            </div>
            <span
              style={{
                'font-size': '14px',
                color: tempoDesign.colors.mutedForeground,
                'font-weight': '500',
                'font-family': tempoDesign.typography.monoFamily,
              }}
            >
              {props.timeBox.duration}m
            </span>
          </div>

          {/* Right: Actions - mutually exclusive based on state */}
          <Show when={props.timeBox.status === 'todo' && !props.isActive}>
            <Button
              size="sm"
              onClick={() =>
                props.onStartTimeBox?.(props.storyId, props.boxIndex, props.timeBox.duration)
              }
              style={{
                background: tempoDesign.colors.primary,
                border: 'none',
                'font-weight': '500',
                padding: '8px 14px',
                'border-radius': '8px',
                gap: '6px',
              }}
            >
              <Play size={14} weight="fill" />
              Start
            </Button>
          </Show>

          <Show when={isInProgress()}>
            <Button
              size="sm"
              onClick={() => props.onCompleteTimeBox?.(props.storyId, props.boxIndex)}
              style={{
                background: tempoDesign.colors.frog,
                border: 'none',
                'font-weight': '500',
                padding: '8px 14px',
                'border-radius': '8px',
                gap: '6px',
              }}
            >
              <CheckCircle size={14} weight="fill" />
              Done
            </Button>
          </Show>

          <Show when={isCompleted()}>
            <button
              type="button"
              onClick={() => props.onUndoCompleteTimeBox?.(props.storyId, props.boxIndex)}
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                gap: '4px',
                padding: '6px 12px',
                background: 'transparent',
                border: 'none',
                color: tempoDesign.colors.mutedForeground,
                'font-size': '12px',
                cursor: 'pointer',
                'border-radius': '8px',
                transition: 'all 0.15s',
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
              <ArrowCounterClockwise size={12} />
              Undo
            </button>
          </Show>

          <Show when={isDeferred()}>
            <div
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                gap: '6px',
                padding: '6px 12px',
                'border-radius': '20px',
                background: `${tempoDesign.colors.mutedForeground}15`,
                color: tempoDesign.colors.mutedForeground,
                'font-size': '12px',
                'font-weight': '500',
              }}
            >
              <ArrowSquareOut size={14} />
              Deferred
            </div>
          </Show>
        </div>

        {/* Progress indicator */}
        <Show when={isInProgress() && props.timerProgress !== undefined}>
          <div
            style={{
              'margin-top': '16px',
              height: '4px',
              'border-radius': '2px',
              background: tempoDesign.colors.secondary,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${props.timerProgress}%`,
                'border-radius': '2px',
                background: `linear-gradient(90deg, ${tempoDesign.colors.primary} 0%, ${tempoDesign.colors.frog} 100%)`,
                transition: 'width 0.3s ease-out',
              }}
            />
          </div>
        </Show>

        {/* Tasks */}
        <Show when={props.timeBox.tasks && props.timeBox.tasks.length > 0}>
          <div
            style={{
              'margin-top': '16px',
              'padding-top': '16px',
              'border-top': `1px solid ${tempoDesign.colors.border}40`,
              display: 'flex',
              'flex-direction': 'column',
              gap: '4px',
            }}
          >
            <For each={props.timeBox.tasks}>
              {(task, taskIdx) => (
                <TaskRow
                  task={task}
                  isTimeboxCompleted={isCompleted()}
                  isTimeboxDeferred={isDeferred()}
                  onClick={() => {
                    // Don't allow toggling tasks in deferred timeboxes
                    if (isDeferred()) return;
                    const newTask = {
                      ...task,
                      status: task.status === 'completed' ? 'todo' : 'completed',
                    } as TimeBoxTask;
                    props.onTaskClick?.(props.storyId, props.boxIndex, taskIdx(), newTask);
                  }}
                />
              )}
            </For>
          </div>
        </Show>
      </div>
    </div>
  );
};

/**
 * Task Row - Delightful task interactions
 */
const TaskRow = (props: {
  task: TimeBoxTask;
  isTimeboxCompleted: boolean;
  isTimeboxDeferred?: boolean;
  onClick: () => void;
}) => {
  const isCompleted = () => props.task.status === 'completed';
  const isDeferred = () =>
    props.task.status === 'deferred' ||
    props.task.status === 'cancelled' ||
    props.isTimeboxDeferred;

  // Determine checkbox styling based on status
  const getCheckboxStyle = () => {
    if (isCompleted()) {
      return {
        border: `2px solid ${tempoDesign.colors.frog}`,
        background: tempoDesign.colors.frogBg,
      };
    }
    if (isDeferred()) {
      return {
        border: `2px solid ${tempoDesign.colors.mutedForeground}`,
        background: `${tempoDesign.colors.mutedForeground}15`,
      };
    }
    return {
      border: `2px solid ${tempoDesign.colors.mutedForeground}`,
      background: 'transparent',
    };
  };

  return (
    <button
      type="button"
      class="timeline-task"
      onClick={props.onClick}
      disabled={isDeferred()}
      style={{
        display: 'flex',
        'align-items': 'flex-start',
        gap: '12px',
        padding: '10px 12px',
        'margin-left': '-12px',
        'margin-right': '-12px',
        'border-radius': '10px',
        background: 'transparent',
        border: 'none',
        cursor: isDeferred() ? 'default' : 'pointer',
        'text-align': 'left',
        width: 'calc(100% + 24px)',
        transition: 'all 0.15s ease',
        opacity: props.isTimeboxCompleted || isDeferred() ? 0.6 : 1,
      }}
      onMouseEnter={(e) => {
        if (!isDeferred()) {
          e.currentTarget.style.background = tempoDesign.colors.secondary;
        }
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent';
      }}
    >
      {/* Custom checkbox */}
      <div
        class="timeline-task-checkbox"
        style={{
          width: '22px',
          height: '22px',
          'border-radius': '7px',
          ...getCheckboxStyle(),
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          'flex-shrink': 0,
          transition: 'all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
          'margin-top': '1px',
        }}
      >
        <Show when={isCompleted()}>
          <CheckCircle
            size={14}
            weight="fill"
            style={{ color: tempoDesign.colors.frog }}
            class="timeline-complete-enter"
          />
        </Show>
        <Show when={isDeferred() && !isCompleted()}>
          <ArrowSquareOut size={12} style={{ color: tempoDesign.colors.mutedForeground }} />
        </Show>
      </div>

      {/* Task content */}
      <div style={{ flex: 1, display: 'flex', 'flex-direction': 'column', gap: '4px' }}>
        <span
          style={{
            'font-size': '14px',
            color:
              isCompleted() || isDeferred()
                ? tempoDesign.colors.mutedForeground
                : tempoDesign.colors.foreground,
            'text-decoration': isCompleted() ? 'line-through' : 'none',
            'font-style': isDeferred() && !isCompleted() ? 'italic' : 'normal',
            'line-height': '1.4',
          }}
        >
          {props.task.title}
        </span>
        <Show when={props.task.tags && props.task.tags.length > 0}>
          <TagChipGroup tags={props.task.tags!} size="sm" />
        </Show>
      </div>
    </button>
  );
};

/**
 * Story Block Container
 */
const StoryBlockComponent = (props: {
  story: StoryBlock;
  storyIndex: number;
  totalStories: number;
  activeTimeBoxId?: string;
  isTimerRunning?: boolean;
  timerProgress?: number;
  openMenuId: string | null;
  setOpenMenuId: (id: string | null) => void;
  onStartTimeBox?: (storyId: string, timeBoxIndex: number, duration: number) => void;
  onCompleteTimeBox?: (storyId: string, timeBoxIndex: number) => void;
  onUndoCompleteTimeBox?: (storyId: string, timeBoxIndex: number) => void;
  onTaskClick?: (
    storyId: string,
    timeBoxIndex: number,
    taskIndex: number,
    task: TimeBoxTask
  ) => void;
  onMoveToBacklog?: (storyId: string, storyTitle: string) => void;
  onDeleteStoryBlock?: (storyId: string, storyTitle: string) => void;
}) => {
  const completedCount = () =>
    props.story.timeBoxes.filter((tb) => tb.status === 'completed').length;
  const deferredCount = () =>
    props.story.timeBoxes.filter((tb) => tb.status === 'deferred' || tb.status === 'cancelled')
      .length;
  const totalCount = () => props.story.timeBoxes.length;
  const isStoryComplete = () => completedCount() === totalCount();
  const isStoryDeferred = () => deferredCount() === totalCount() && totalCount() > 0;
  const progressPercent = () =>
    totalCount() > 0 ? Math.round((completedCount() / totalCount()) * 100) : 0;

  return (
    <div
      style={{
        position: 'relative',
        padding: '28px',
        'border-radius': '20px',
        background: isStoryComplete()
          ? `linear-gradient(135deg, ${tempoDesign.colors.card} 0%, rgba(16, 185, 129, 0.03) 100%)`
          : isStoryDeferred()
            ? `linear-gradient(135deg, ${tempoDesign.colors.card} 0%, rgba(128, 128, 128, 0.03) 100%)`
            : tempoDesign.colors.card,
        border: `1px solid ${isStoryComplete() ? `${tempoDesign.colors.frog}30` : isStoryDeferred() ? `${tempoDesign.colors.mutedForeground}30` : tempoDesign.colors.border}`,
        transition: 'all 0.3s ease',
        opacity: isStoryDeferred() ? 0.8 : 1,
      }}
    >
      {/* Story Header */}
      <div
        style={{
          display: 'flex',
          'align-items': 'flex-start',
          'justify-content': 'space-between',
          'margin-bottom': '24px',
          'padding-bottom': '20px',
          'border-bottom': `1px solid ${tempoDesign.colors.border}40`,
        }}
      >
        <div style={{ display: 'flex', 'align-items': 'center', gap: '16px' }}>
          {/* Story indicator */}
          <div
            style={{
              width: '36px',
              height: '36px',
              'border-radius': '12px',
              background: isStoryComplete()
                ? `linear-gradient(135deg, ${tempoDesign.colors.frog}20 0%, ${tempoDesign.colors.frog}10 100%)`
                : isStoryDeferred()
                  ? `linear-gradient(135deg, ${tempoDesign.colors.mutedForeground}20 0%, ${tempoDesign.colors.mutedForeground}10 100%)`
                  : `linear-gradient(135deg, ${tempoDesign.colors.primary}20 0%, ${tempoDesign.colors.primary}10 100%)`,
              border: `1.5px solid ${isStoryComplete() ? tempoDesign.colors.frog : isStoryDeferred() ? tempoDesign.colors.mutedForeground : tempoDesign.colors.primary}40`,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              'flex-shrink': 0,
            }}
          >
            <Show
              when={isStoryComplete()}
              fallback={
                <Show
                  when={isStoryDeferred()}
                  fallback={
                    <span
                      style={{
                        'font-size': '14px',
                        'font-weight': '700',
                        color: tempoDesign.colors.primary,
                      }}
                    >
                      {props.storyIndex + 1}
                    </span>
                  }
                >
                  <ArrowSquareOut
                    size={18}
                    weight="regular"
                    style={{ color: tempoDesign.colors.mutedForeground }}
                  />
                </Show>
              }
            >
              <Sparkle
                size={18}
                weight="fill"
                style={{ color: tempoDesign.colors.frog }}
                class="timeline-complete-enter"
              />
            </Show>
          </div>

          {/* Title and meta */}
          <div>
            <h3
              style={{
                'font-size': '17px',
                'font-weight': '600',
                color: tempoDesign.colors.foreground,
                margin: 0,
                'line-height': '1.3',
              }}
            >
              <RichText content={props.story.title} />
            </h3>
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                'margin-top': '6px',
              }}
            >
              <span
                style={{
                  'font-size': '12px',
                  color: isStoryComplete()
                    ? tempoDesign.colors.frog
                    : isStoryDeferred()
                      ? tempoDesign.colors.mutedForeground
                      : tempoDesign.colors.mutedForeground,
                  'font-weight': isStoryComplete() || isStoryDeferred() ? '500' : '400',
                  'font-style': isStoryDeferred() ? 'italic' : 'normal',
                }}
              >
                {isStoryComplete()
                  ? 'Completed'
                  : isStoryDeferred()
                    ? 'Deferred to Backlog'
                    : `${completedCount()} of ${totalCount()} timeboxes`}
              </span>
              <Show when={!isStoryComplete() && progressPercent() > 0}>
                <div
                  style={{
                    width: '48px',
                    height: '4px',
                    'border-radius': '2px',
                    background: tempoDesign.colors.secondary,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${progressPercent()}%`,
                      'border-radius': '2px',
                      background: tempoDesign.colors.primary,
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>
              </Show>
            </div>
          </div>
        </div>

        {/* Actions menu */}
        <Show when={props.onMoveToBacklog || props.onDeleteStoryBlock}>
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() =>
                props.setOpenMenuId(props.openMenuId === props.story.id ? null : props.story.id)
              }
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
                transition: 'all 0.15s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = tempoDesign.colors.secondary;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
              }}
            >
              <DotsThree size={20} weight="bold" />
            </button>

            <Show when={props.openMenuId === props.story.id}>
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  right: 0,
                  'margin-top': '4px',
                  'min-width': '160px',
                  padding: '4px',
                  background: tempoDesign.colors.card,
                  border: `1px solid ${tempoDesign.colors.border}`,
                  'border-radius': '12px',
                  'box-shadow': '0 10px 40px rgba(0,0,0,0.4)',
                  'z-index': 100,
                }}
              >
                <Show when={props.onMoveToBacklog}>
                  <button
                    type="button"
                    onClick={() => {
                      props.setOpenMenuId(null);
                      props.onMoveToBacklog?.(props.story.id, props.story.title);
                    }}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                      width: '100%',
                      padding: '10px 12px',
                      background: 'transparent',
                      border: 'none',
                      'border-radius': '8px',
                      color: tempoDesign.colors.foreground,
                      'font-size': '13px',
                      cursor: 'pointer',
                      'text-align': 'left',
                      transition: 'background 0.1s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = tempoDesign.colors.secondary;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <Tray size={16} />
                    Move to Backlog
                  </button>
                </Show>
                <Show when={props.onDeleteStoryBlock}>
                  <button
                    type="button"
                    onClick={() => {
                      props.setOpenMenuId(null);
                      props.onDeleteStoryBlock?.(props.story.id, props.story.title);
                    }}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                      width: '100%',
                      padding: '10px 12px',
                      background: 'transparent',
                      border: 'none',
                      'border-radius': '8px',
                      color: tempoDesign.colors.destructive,
                      'font-size': '13px',
                      cursor: 'pointer',
                      'text-align': 'left',
                      transition: 'background 0.1s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = tempoDesign.colors.secondary;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <Trash size={16} />
                    Delete
                  </button>
                </Show>
              </div>
            </Show>
          </div>
        </Show>
      </div>

      {/* Timeboxes */}
      <div style={{ display: 'flex', 'flex-direction': 'column' }}>
        <For each={props.story.timeBoxes}>
          {(timeBox, boxIdx) => {
            const isActive = () => props.activeTimeBoxId === `${props.story.id}-box-${boxIdx()}`;
            const showLine = () => boxIdx() < props.story.timeBoxes.length - 1;

            return (
              <div
                style={{
                  display: 'flex',
                  gap: `${TIMELINE.cardGap}px`,
                  'padding-bottom': showLine() ? `${TIMELINE.cardGap}px` : '0',
                  'min-height': '80px',
                }}
              >
                <TimelineNode
                  status={timeBox.status}
                  type={timeBox.type}
                  isActive={isActive()}
                  isTimerRunning={props.isTimerRunning ?? false}
                  isFirst={boxIdx() === 0}
                  isLast={boxIdx() === props.story.timeBoxes.length - 1}
                  progress={isActive() ? props.timerProgress : undefined}
                  showLine={showLine()}
                />
                <TimeBoxCard
                  timeBox={timeBox}
                  storyId={props.story.id}
                  boxIndex={boxIdx()}
                  isActive={isActive()}
                  timerProgress={isActive() ? props.timerProgress : undefined}
                  onStartTimeBox={props.onStartTimeBox}
                  onCompleteTimeBox={props.onCompleteTimeBox}
                  onUndoCompleteTimeBox={props.onUndoCompleteTimeBox}
                  onTaskClick={props.onTaskClick}
                />
              </div>
            );
          }}
        </For>
      </div>
    </div>
  );
};

/**
 * Session Complete Celebration - Clean and understated
 */
const SessionComplete = (props: { sessionDate?: string; onOpenDebriefModal?: () => void }) => {
  const hasDebrief = () =>
    props.sessionDate ? YourTempoStorageService.hasDebrief(props.sessionDate) : false;

  return (
    <div
      style={{
        'margin-top': `${TIMELINE.storyGap}px`,
        padding: '24px 28px',
        'border-radius': '16px',
        background: tempoDesign.colors.frogBg,
        border: `1px solid ${tempoDesign.colors.frog}30`,
      }}
    >
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          gap: '20px',
        }}
      >
        <div style={{ display: 'flex', 'align-items': 'center', gap: '16px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              'border-radius': '12px',
              background: `${tempoDesign.colors.frog}15`,
              border: `1px solid ${tempoDesign.colors.frog}25`,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
            }}
          >
            <CelebrationIcon size={22} color={tempoDesign.colors.frog} />
          </div>
          <div>
            <h3
              style={{
                'font-size': '16px',
                'font-weight': '600',
                color: tempoDesign.colors.frog,
                margin: 0,
                'letter-spacing': '-0.01em',
              }}
            >
              Session Complete
            </h3>
            <p
              style={{
                'font-size': '14px',
                color: tempoDesign.colors.frog,
                opacity: 0.8,
                margin: '4px 0 0 0',
              }}
            >
              {hasDebrief()
                ? 'Great work! Your reflection has been saved.'
                : 'Take a moment to reflect on your session.'}
            </p>
          </div>
        </div>

        <Button
          onClick={() => props.onOpenDebriefModal?.()}
          size="sm"
          style={{
            background: hasDebrief() ? 'transparent' : tempoDesign.colors.frog,
            color: hasDebrief() ? tempoDesign.colors.frog : '#fff',
            border: hasDebrief() ? `1px solid ${tempoDesign.colors.frog}40` : 'none',
            'font-weight': '500',
            padding: '8px 16px',
            'border-radius': '8px',
            gap: '6px',
          }}
        >
          <FileText size={16} />
          {hasDebrief() ? 'View Debrief' : 'Reflect'}
        </Button>
      </div>
    </div>
  );
};

/**
 * Main Timeline Component
 */
export const VerticalTimeline = (props: VerticalTimelineProps) => {
  const [openMenuId, setOpenMenuId] = createSignal<string | null>(null);

  // Close menu on outside click
  createEffect(() => {
    if (openMenuId()) {
      const handleClick = (e: MouseEvent) => {
        const target = e.target as HTMLElement;
        if (!target.closest('[data-story-menu]')) {
          setOpenMenuId(null);
        }
      };
      document.addEventListener('click', handleClick);
      onCleanup(() => document.removeEventListener('click', handleClick));
    }
  });

  return (
    <div style={{ position: 'relative' }}>
      {/* Story blocks */}
      <div
        style={{
          display: 'flex',
          'flex-direction': 'column',
          gap: `${TIMELINE.storyGap}px`,
        }}
      >
        <For each={props.storyBlocks}>
          {(story, storyIdx) => (
            <StoryBlockComponent
              story={story}
              storyIndex={storyIdx()}
              totalStories={props.storyBlocks.length}
              activeTimeBoxId={props.activeTimeBoxId}
              isTimerRunning={props.isTimerRunning}
              timerProgress={props.timerProgress}
              openMenuId={openMenuId()}
              setOpenMenuId={setOpenMenuId}
              onStartTimeBox={props.onStartTimeBox}
              onCompleteTimeBox={props.onCompleteTimeBox}
              onUndoCompleteTimeBox={props.onUndoCompleteTimeBox}
              onTaskClick={props.onTaskClick}
              onMoveToBacklog={props.onMoveToBacklog}
              onDeleteStoryBlock={props.onDeleteStoryBlock}
            />
          )}
        </For>
      </div>

      {/* Session complete */}
      <Show when={props.completedPercentage === 100}>
        <SessionComplete
          sessionDate={props.sessionDate}
          onOpenDebriefModal={props.onOpenDebriefModal}
        />
      </Show>
    </div>
  );
};
