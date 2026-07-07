/**
 * MobileSessionView - S-Tier Mobile Session Experience
 *
 * A swipeable, three-screen mobile session interface:
 * - Dashboard: Metrics, progress, session overview
 * - Calendar: Daily schedule and cadence events
 * - Timeline: Interactive task management and timer
 *
 * Design Philosophy (from design.xml):
 * - Mobile-first: Touch targets minimum 48px
 * - No horizontal scroll: Content stacks vertically
 * - Full-screen modals on mobile
 * - Percentage-based sizing (no vh/vw for containers)
 * - GPU-accelerated animations only
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  createSignal,
  createMemo,
  Show,
  For,
  createEffect,
  onCleanup,
  type Component as ComponentType,
} from 'solid-js';
import {
  ChartBar,
  Calendar,
  ListDashes,
  Play,
  Pause,
  CheckCircle,
  Lightning,
  Coffee,
  ArrowsOutSimple,
  ArrowsInSimple,
  DotsThree,
  Tray,
  Trash,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { haptics } from '../../../../lib/haptics';
import { CalendarWidget } from '../../cadence/CalendarWidget';
import { ZenBreakScreen } from './zen-break/ZenBreakScreen';
import { BreakAnalyticsService } from '../lib/break-analytics';
import { TempoProfileService } from '../../services/tempo-profile.service';
import { YourTempoStorageService } from '../../your-tempo';
import type { Session, TimeBoxTask } from '../../lib/types';
import type { SessionMetricsData } from './session-metrics';

type MobileSessionTab = 'dashboard' | 'calendar' | 'timeline';

interface MobileSessionViewProps {
  session: Session;
  metrics: SessionMetricsData;
  activeTimeBox: { storyId: string; timeBoxIndex: number } | null;
  timeRemaining: number | null;
  isTimerRunning: boolean;
  timerProgress: number;
  completedPercentage: number;
  workDuration: number;
  breakDuration: number;
  isSessionComplete: boolean;
  onBack: () => void;
  onStartTimeBox: (storyId: string, timeBoxIndex: number, duration: number) => void;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onCompleteTimeBox: (storyId: string, timeBoxIndex: number) => void;
  onUndoCompleteTimeBox: (storyId: string, timeBoxIndex: number) => void;
  onTaskClick: (
    storyId: string,
    timeBoxIndex: number,
    taskIndex: number,
    task: TimeBoxTask
  ) => void;
  onMoveToBacklog: (storyId: string, storyTitle: string) => void;
  onDeleteStoryBlock: (storyId: string, storyTitle: string) => void;
  onOpenDebrief: () => void;
}

// ============================================================================
// DESIGN TOKENS - Mobile Session Specific
// ============================================================================

const SESSION_TOKENS = {
  headerHeight: '56px',
  tabBarHeight: '56px',
  timerCompactHeight: '80px',
  timerExpandedHeight: '60vh',
  contentPadding: '16px',
  cardBorderRadius: '16px',
  touchTarget: '48px',
  // Bottom spacing: bottom nav (68px) + tab bar (56px) + timer (80px) + breathing room (16px)
  contentPaddingBottomWithTimer: '220px',
  contentPaddingBottomNoTimer: '140px',
  colors: {
    primary: '#5E6AD2',
    success: '#10B981',
    warning: '#F59E0B',
    break: '#10B981',
    background: '#0F0F12',
    surface: '#1A1A1F',
    surfaceElevated: '#25252C',
  },
};

// ============================================================================
// TAB BAR COMPONENT
// ============================================================================

const TabBar: Component<{
  activeTab: MobileSessionTab;
  onTabChange: (tab: MobileSessionTab) => void;
}> = (props) => {
  const tabs: {
    id: MobileSessionTab;
    label: string;
    icon: Component<{ size?: number; color?: string; weight?: string }>;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: ChartBar },
    { id: 'calendar', label: 'Calendar', icon: Calendar },
    { id: 'timeline', label: 'Timeline', icon: ListDashes },
  ];

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'space-around',
        height: SESSION_TOKENS.tabBarHeight,
        background: SESSION_TOKENS.colors.surface,
        'border-top': `1px solid ${tempoDesign.colors.border}`,
        position: 'fixed',
        bottom: '68px',
        left: 0,
        right: 0,
        'z-index': 100,
      }}
    >
      <For each={tabs}>
        {(tab) => {
          const isActive = () => props.activeTab === tab.id;
          const Icon = tab.icon;

          return (
            <button
              onClick={() => {
                haptics.light();
                props.onTabChange(tab.id);
              }}
              style={{
                display: 'flex',
                'flex-direction': 'column',
                'align-items': 'center',
                'justify-content': 'center',
                gap: '4px',
                flex: 1,
                height: '100%',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                position: 'relative',
                '-webkit-tap-highlight-color': 'transparent',
                'touch-action': 'manipulation',
              }}
            >
              <Show when={isActive()}>
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: '20%',
                    right: '20%',
                    height: '3px',
                    'border-radius': '0 0 3px 3px',
                    background: SESSION_TOKENS.colors.primary,
                  }}
                />
              </Show>

              <Icon
                size={22}
                weight={isActive() ? 'fill' : 'regular'}
                color={isActive() ? SESSION_TOKENS.colors.primary : 'rgba(255,255,255,0.5)'}
              />
              <span
                style={{
                  'font-size': '11px',
                  'font-weight': isActive() ? '600' : '500',
                  color: isActive() ? SESSION_TOKENS.colors.primary : 'rgba(255,255,255,0.5)',
                }}
              >
                {tab.label}
              </span>
            </button>
          );
        }}
      </For>
    </div>
  );
};

// ============================================================================
// COLLAPSIBLE TIMER COMPONENT
// ============================================================================

const CollapsibleTimer: Component<{
  storyTitle: string;
  timeRemaining: number | null;
  isTimerRunning: boolean;
  progress: number;
  timeBoxType: string;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onPause: () => void;
  onResume: () => void;
  onComplete: () => void;
}> = (props) => {
  const formatTime = (seconds: number | null): string => {
    if (seconds === null) return '--:--';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const isBreak = () => props.timeBoxType === 'short-break' || props.timeBoxType === 'long-break';

  const accentColor = () => {
    if (isBreak()) return SESSION_TOKENS.colors.break;
    return SESSION_TOKENS.colors.primary;
  };

  return (
    <div
      style={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: `calc(68px + ${SESSION_TOKENS.tabBarHeight})`,
        'z-index': 90,
        background: SESSION_TOKENS.colors.surfaceElevated,
        'border-top': `1px solid ${tempoDesign.colors.border}`,
        'box-shadow': '0 -4px 20px rgba(0,0,0,0.3)',
        transition: 'height 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        height: props.isExpanded
          ? SESSION_TOKENS.timerExpandedHeight
          : SESSION_TOKENS.timerCompactHeight,
        display: 'flex',
        'flex-direction': 'column',
        overflow: 'hidden',
      }}
    >
      <button
        onClick={props.onToggleExpand}
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          padding: '12px 16px',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          '-webkit-tap-highlight-color': 'transparent',
          'touch-action': 'manipulation',
          height: SESSION_TOKENS.timerCompactHeight,
          'flex-shrink': 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '10px',
            'min-width': 0,
            flex: 1,
          }}
        >
          <div
            style={{
              width: '36px',
              height: '36px',
              'border-radius': '10px',
              background: `${accentColor()}20`,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              'flex-shrink': 0,
            }}
          >
            <Show
              when={isBreak()}
              fallback={<Lightning size={18} color={accentColor()} weight="fill" />}
            >
              <Coffee size={18} color={accentColor()} weight="fill" />
            </Show>
          </div>
          <div style={{ 'min-width': 0, flex: 1 }}>
            <p
              style={{
                margin: '0 0 4px 0',
                'font-size': '13px',
                color: 'rgba(255,255,255,0.6)',
                'line-height': '1.3',
              }}
            >
              {isBreak() ? 'Break Time' : 'Current Focus'}
            </p>
            <p
              style={{
                margin: 0,
                'font-size': '15px',
                'font-weight': '600',
                color: 'white',
                'white-space': 'nowrap',
                overflow: 'hidden',
                'text-overflow': 'ellipsis',
                'line-height': '1.3',
              }}
            >
              {props.storyTitle}
            </p>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '12px',
          }}
        >
          <span
            style={{
              'font-size': '28px',
              'font-weight': '700',
              'font-family': tempoDesign.typography.monoFamily,
              color: accentColor(),
            }}
          >
            {formatTime(props.timeRemaining)}
          </span>
          <div style={{ color: 'rgba(255,255,255,0.4)' }}>
            <Show when={props.isExpanded} fallback={<ArrowsOutSimple size={20} />}>
              <ArrowsInSimple size={20} />
            </Show>
          </div>
        </div>
      </button>

      <Show when={props.isExpanded}>
        <div
          style={{
            flex: 1,
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            'justify-content': 'center',
            padding: '24px',
            gap: '32px',
          }}
        >
          <div
            style={{
              width: '200px',
              height: '200px',
              'border-radius': '50%',
              border: `8px solid ${tempoDesign.colors.secondary}`,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              position: 'relative',
            }}
          >
            <svg
              style={{
                position: 'absolute',
                top: '-8px',
                left: '-8px',
                right: '-8px',
                bottom: '-8px',
                transform: 'rotate(-90deg)',
              }}
              width="216"
              height="216"
            >
              <circle
                cx="108"
                cy="108"
                r="100"
                fill="none"
                stroke={accentColor()}
                stroke-width="8"
                stroke-linecap="round"
                stroke-dasharray={`${2 * Math.PI * 100}`}
                stroke-dashoffset={`${2 * Math.PI * 100 * (1 - props.progress / 100)}`}
                style={{ transition: 'stroke-dashoffset 0.3s ease' }}
              />
            </svg>

            <span
              style={{
                'font-size': '48px',
                'font-weight': '700',
                'font-family': tempoDesign.typography.monoFamily,
                color: 'white',
              }}
            >
              {formatTime(props.timeRemaining)}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '16px',
            }}
          >
            <button
              onClick={props.isTimerRunning ? props.onPause : props.onResume}
              style={{
                width: '72px',
                height: '72px',
                'border-radius': '50%',
                background: props.isTimerRunning
                  ? tempoDesign.colors.warning
                  : SESSION_TOKENS.colors.primary,
                border: 'none',
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                cursor: 'pointer',
                '-webkit-tap-highlight-color': 'transparent',
                'touch-action': 'manipulation',
                'box-shadow': `0 4px 20px ${props.isTimerRunning ? tempoDesign.colors.warning : SESSION_TOKENS.colors.primary}40`,
              }}
            >
              <Show
                when={props.isTimerRunning}
                fallback={<Play size={32} color="white" weight="fill" />}
              >
                <Pause size={32} color="white" weight="fill" />
              </Show>
            </button>

            <button
              onClick={props.onComplete}
              style={{
                width: '56px',
                height: '56px',
                'border-radius': '50%',
                background: SESSION_TOKENS.colors.success,
                border: 'none',
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                cursor: 'pointer',
                '-webkit-tap-highlight-color': 'transparent',
                'touch-action': 'manipulation',
              }}
            >
              <CheckCircle size={24} color="white" weight="fill" />
            </button>
          </div>
        </div>
      </Show>
    </div>
  );
};

// ============================================================================
// DASHBOARD VIEW
// ============================================================================

const DashboardView: Component<{
  session: Session;
  metrics: SessionMetricsData;
  completedPercentage: number;
  workDuration: number;
  breakDuration: number;
  isSessionComplete: boolean;
  hasDebrief: boolean;
  onOpenDebrief: () => void;
  hasActiveTimer?: boolean;
}> = (props) => {
  const formatDuration = (minutes: number) => {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hrs === 0) return `${mins}m`;
    if (mins === 0) return `${hrs}h`;
    return `${hrs}h ${mins}m`;
  };

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: '16px',
        padding: SESSION_TOKENS.contentPadding,
        'padding-bottom': props.hasActiveTimer
          ? SESSION_TOKENS.contentPaddingBottomWithTimer
          : SESSION_TOKENS.contentPaddingBottomNoTimer,
      }}
    >
      <div
        style={{
          background: SESSION_TOKENS.colors.surface,
          'border-radius': SESSION_TOKENS.cardBorderRadius,
          padding: '20px',
          border: `1px solid ${tempoDesign.colors.border}`,
        }}
      >
        <p
          style={{
            margin: '0 0 4px 0',
            'font-size': '14px',
            color: 'rgba(255,255,255,0.6)',
          }}
        >
          Session Date
        </p>
        <p
          style={{
            margin: 0,
            'font-size': '24px',
            'font-weight': '700',
            color: 'white',
          }}
        >
          {new Date(props.session.date).toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })}
        </p>
      </div>

      <div
        style={{
          background: SESSION_TOKENS.colors.surface,
          'border-radius': SESSION_TOKENS.cardBorderRadius,
          padding: '20px',
          border: `1px solid ${tempoDesign.colors.border}`,
        }}
      >
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'space-between',
            'margin-bottom': '12px',
          }}
        >
          <span
            style={{
              'font-size': '14px',
              color: 'rgba(255,255,255,0.6)',
            }}
          >
            Overall Progress
          </span>
          <span
            style={{
              'font-size': '18px',
              'font-weight': '700',
              color:
                props.completedPercentage === 100
                  ? SESSION_TOKENS.colors.success
                  : SESSION_TOKENS.colors.primary,
            }}
          >
            {props.completedPercentage}%
          </span>
        </div>
        <div
          style={{
            height: '8px',
            'border-radius': '4px',
            background: tempoDesign.colors.secondary,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${props.completedPercentage}%`,
              'border-radius': '4px',
              background:
                props.completedPercentage === 100
                  ? SESSION_TOKENS.colors.success
                  : `linear-gradient(90deg, ${SESSION_TOKENS.colors.primary}, ${SESSION_TOKENS.colors.success})`,
              transition: 'width 0.5s ease',
            }}
          />
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          'grid-template-columns': '1fr 1fr',
          gap: '12px',
        }}
      >
        <div
          style={{
            background: SESSION_TOKENS.colors.surface,
            'border-radius': SESSION_TOKENS.cardBorderRadius,
            padding: '16px',
            border: `1px solid ${tempoDesign.colors.border}`,
            display: 'flex',
            'flex-direction': 'column',
            gap: '8px',
          }}
        >
          <Lightning size={24} color={SESSION_TOKENS.colors.primary} weight="fill" />
          <div>
            <p
              style={{
                margin: '0 0 2px 0',
                'font-size': '12px',
                color: 'rgba(255,255,255,0.5)',
              }}
            >
              Focus Time
            </p>
            <p
              style={{
                margin: 0,
                'font-size': '20px',
                'font-weight': '700',
                color: 'white',
              }}
            >
              {formatDuration(props.workDuration)}
            </p>
          </div>
        </div>

        <div
          style={{
            background: SESSION_TOKENS.colors.surface,
            'border-radius': SESSION_TOKENS.cardBorderRadius,
            padding: '16px',
            border: `1px solid ${tempoDesign.colors.border}`,
            display: 'flex',
            'flex-direction': 'column',
            gap: '8px',
          }}
        >
          <Coffee size={24} color={SESSION_TOKENS.colors.break} weight="fill" />
          <div>
            <p
              style={{
                margin: '0 0 2px 0',
                'font-size': '12px',
                color: 'rgba(255,255,255,0.5)',
              }}
            >
              Break Time
            </p>
            <p
              style={{
                margin: 0,
                'font-size': '20px',
                'font-weight': '700',
                color: 'white',
              }}
            >
              {formatDuration(props.breakDuration)}
            </p>
          </div>
        </div>

        <div
          style={{
            background: SESSION_TOKENS.colors.surface,
            'border-radius': SESSION_TOKENS.cardBorderRadius,
            padding: '16px',
            border: `1px solid ${tempoDesign.colors.border}`,
            display: 'flex',
            'flex-direction': 'column',
            gap: '8px',
          }}
        >
          <ListDashes size={24} color={tempoDesign.colors.amber[600]} weight="fill" />
          <div>
            <p
              style={{
                margin: '0 0 2px 0',
                'font-size': '12px',
                color: 'rgba(255,255,255,0.5)',
              }}
            >
              Story Blocks
            </p>
            <p
              style={{
                margin: 0,
                'font-size': '20px',
                'font-weight': '700',
                color: 'white',
              }}
            >
              {props.metrics.tasksCompleted} / {props.metrics.tasksTotal}
            </p>
          </div>
        </div>

        <div
          style={{
            background: SESSION_TOKENS.colors.surface,
            'border-radius': SESSION_TOKENS.cardBorderRadius,
            padding: '16px',
            border: `1px solid ${tempoDesign.colors.border}`,
            display: 'flex',
            'flex-direction': 'column',
            gap: '8px',
          }}
        >
          <CheckCircle size={24} color={SESSION_TOKENS.colors.success} weight="fill" />
          <div>
            <p
              style={{
                margin: '0 0 2px 0',
                'font-size': '12px',
                color: 'rgba(255,255,255,0.5)',
              }}
            >
              Tasks Done
            </p>
            <p
              style={{
                margin: 0,
                'font-size': '20px',
                'font-weight': '700',
                color: 'white',
              }}
            >
              {props.metrics.tasksCompleted} / {props.metrics.tasksTotal}
            </p>
          </div>
        </div>
      </div>

      <Show when={props.isSessionComplete}>
        <div
          style={{
            background: `${SESSION_TOKENS.colors.success}15`,
            'border-radius': SESSION_TOKENS.cardBorderRadius,
            padding: '20px',
            border: `1px solid ${SESSION_TOKENS.colors.success}30`,
            display: 'flex',
            'align-items': 'center',
            gap: '16px',
          }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              'border-radius': '12px',
              background: `${SESSION_TOKENS.colors.success}20`,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
            }}
          >
            <CheckCircle size={24} color={SESSION_TOKENS.colors.success} weight="fill" />
          </div>
          <div style={{ flex: 1 }}>
            <p
              style={{
                margin: '0 0 4px 0',
                'font-size': '16px',
                'font-weight': '600',
                color: SESSION_TOKENS.colors.success,
              }}
            >
              Session Complete!
            </p>
            <p
              style={{
                margin: 0,
                'font-size': '13px',
                color: 'rgba(255,255,255,0.6)',
              }}
            >
              {props.hasDebrief
                ? 'Great work! Your reflection has been saved.'
                : 'Take a moment to reflect on your session.'}
            </p>
          </div>
          <button
            onClick={props.onOpenDebrief}
            style={{
              padding: '10px 16px',
              background: SESSION_TOKENS.colors.success,
              border: 'none',
              'border-radius': '10px',
              color: 'white',
              'font-size': '14px',
              'font-weight': '600',
              cursor: 'pointer',
              '-webkit-tap-highlight-color': 'transparent',
              'touch-action': 'manipulation',
            }}
          >
            {props.hasDebrief ? 'View' : 'Reflect'}
          </button>
        </div>
      </Show>
    </div>
  );
};

// ============================================================================
// CALENDAR VIEW
// ============================================================================

const CalendarView: Component<{
  hasActiveTimer?: boolean;
}> = (props) => {
  return (
    <div
      style={{
        padding: SESSION_TOKENS.contentPadding,
        'padding-bottom': props.hasActiveTimer
          ? SESSION_TOKENS.contentPaddingBottomWithTimer
          : SESSION_TOKENS.contentPaddingBottomNoTimer,
      }}
    >
      <div
        style={{
          background: SESSION_TOKENS.colors.surface,
          'border-radius': SESSION_TOKENS.cardBorderRadius,
          padding: '16px',
          border: `1px solid ${tempoDesign.colors.border}`,
        }}
      >
        <CalendarWidget
          compact={false}
          onCadenceClick={(cadence) => {
            if (cadence.eventMeta?.virtualLink) {
              window.open(cadence.eventMeta.virtualLink, '_blank');
            }
          }}
        />
      </div>
    </div>
  );
};

// ============================================================================
// MOBILE TIMELINE VIEW - Compact timeline with vertical connector
// ============================================================================

const MobileTimelineView: Component<{
  session: Session;
  activeTimeBoxId: string | undefined;
  isTimerRunning: boolean;
  timerProgress: number;
  onStartTimeBox: (storyId: string, timeBoxIndex: number, duration: number) => void;
  onCompleteTimeBox: (storyId: string, timeBoxIndex: number) => void;
  onUndoCompleteTimeBox: (storyId: string, timeBoxIndex: number) => void;
  onTaskClick: (
    storyId: string,
    timeBoxIndex: number,
    taskIndex: number,
    task: TimeBoxTask
  ) => void;
  onMoveToBacklog: (storyId: string, storyTitle: string) => void;
  onDeleteStoryBlock: (storyId: string, storyTitle: string) => void;
  hasActiveTimer?: boolean;
}> = (props) => {
  const [openMenuId, setOpenMenuId] = createSignal<string | null>(null);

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

  const getTypeConfig = (type: string) => {
    switch (type) {
      case 'work':
        return {
          label: 'Focus',
          color: SESSION_TOKENS.colors.primary,
          bg: `${SESSION_TOKENS.colors.primary}15`,
          icon: Lightning,
        };
      case 'short-break':
        return {
          label: 'Short Break',
          color: SESSION_TOKENS.colors.break,
          bg: `${SESSION_TOKENS.colors.break}15`,
          icon: Coffee,
        };
      case 'long-break':
        return {
          label: 'Long Break',
          color: SESSION_TOKENS.colors.break,
          bg: `${SESSION_TOKENS.colors.break}15`,
          icon: Coffee,
        };
      default:
        return {
          label: 'Debrief',
          color: tempoDesign.colors.amber[600],
          bg: `${tempoDesign.colors.amber[600]}15`,
          icon: CheckCircle,
        };
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: '12px',
        padding: SESSION_TOKENS.contentPadding,
        'padding-bottom': props.hasActiveTimer
          ? SESSION_TOKENS.contentPaddingBottomWithTimer
          : SESSION_TOKENS.contentPaddingBottomNoTimer,
      }}
    >
      <For each={props.session.storyBlocks}>
        {(story, storyIdx) => {
          const completedCount = () =>
            story.timeBoxes.filter((tb) => tb.status === 'completed').length;
          const isStoryComplete = () => completedCount() === story.timeBoxes.length;

          return (
            <div
              style={{
                background: SESSION_TOKENS.colors.surface,
                'border-radius': SESSION_TOKENS.cardBorderRadius,
                border: `1px solid ${isStoryComplete() ? `${SESSION_TOKENS.colors.success}30` : tempoDesign.colors.border}`,
                overflow: 'hidden',
              }}
            >
              {/* Compact Story Header */}
              <div
                style={{
                  padding: '12px 16px',
                  'border-bottom': `1px solid ${tempoDesign.colors.border}30`,
                  display: 'flex',
                  'align-items': 'center',
                  gap: '10px',
                }}
              >
                {/* Story Number Badge */}
                <div
                  style={{
                    width: '26px',
                    height: '26px',
                    'border-radius': '8px',
                    background: isStoryComplete()
                      ? `${SESSION_TOKENS.colors.success}20`
                      : `${SESSION_TOKENS.colors.primary}15`,
                    border: `1.5px solid ${isStoryComplete() ? SESSION_TOKENS.colors.success : SESSION_TOKENS.colors.primary}40`,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    'flex-shrink': 0,
                  }}
                >
                  <Show
                    when={isStoryComplete()}
                    fallback={
                      <span
                        style={{
                          'font-size': '12px',
                          'font-weight': '700',
                          color: SESSION_TOKENS.colors.primary,
                        }}
                      >
                        {storyIdx() + 1}
                      </span>
                    }
                  >
                    <CheckCircle size={14} color={SESSION_TOKENS.colors.success} weight="fill" />
                  </Show>
                </div>

                {/* Story Title */}
                <h3
                  style={{
                    flex: 1,
                    margin: 0,
                    'font-size': '15px',
                    'font-weight': '600',
                    color: 'white',
                    'white-space': 'nowrap',
                    overflow: 'hidden',
                    'text-overflow': 'ellipsis',
                  }}
                >
                  {story.title}
                </h3>

                {/* Progress Counter */}
                <span
                  style={{
                    'font-size': '12px',
                    color: 'rgba(255,255,255,0.5)',
                    'flex-shrink': 0,
                  }}
                >
                  {completedCount()}/{story.timeBoxes.length}
                </span>

                {/* Actions Menu */}
                <div style={{ position: 'relative' }} data-story-menu>
                  <button
                    onClick={() => setOpenMenuId(openMenuId() === story.id ? null : story.id)}
                    style={{
                      width: '32px',
                      height: '32px',
                      'border-radius': '8px',
                      background: 'transparent',
                      border: 'none',
                      color: 'rgba(255,255,255,0.4)',
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      cursor: 'pointer',
                      '-webkit-tap-highlight-color': 'transparent',
                      'touch-action': 'manipulation',
                    }}
                  >
                    <DotsThree size={18} weight="bold" />
                  </button>

                  <Show when={openMenuId() === story.id}>
                    <div
                      style={{
                        position: 'absolute',
                        top: '100%',
                        right: 0,
                        'margin-top': '4px',
                        'min-width': '140px',
                        padding: '6px',
                        background: SESSION_TOKENS.colors.surfaceElevated,
                        border: `1px solid ${tempoDesign.colors.border}`,
                        'border-radius': '10px',
                        'box-shadow': '0 8px 32px rgba(0,0,0,0.4)',
                        'z-index': 100,
                      }}
                    >
                      <button
                        onClick={() => {
                          setOpenMenuId(null);
                          props.onMoveToBacklog(story.id, story.title);
                        }}
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '8px',
                          width: '100%',
                          padding: '8px 10px',
                          background: 'transparent',
                          border: 'none',
                          'border-radius': '6px',
                          color: 'white',
                          'font-size': '13px',
                          cursor: 'pointer',
                          'text-align': 'left',
                        }}
                      >
                        <Tray size={16} />
                        Move to Backlog
                      </button>
                      <button
                        onClick={() => {
                          setOpenMenuId(null);
                          props.onDeleteStoryBlock(story.id, story.title);
                        }}
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '8px',
                          width: '100%',
                          padding: '8px 10px',
                          background: 'transparent',
                          border: 'none',
                          'border-radius': '6px',
                          color: tempoDesign.colors.destructive,
                          'font-size': '13px',
                          cursor: 'pointer',
                          'text-align': 'left',
                        }}
                      >
                        <Trash size={16} />
                        Delete
                      </button>
                    </div>
                  </Show>
                </div>
              </div>

              {/* Timeline TimeBoxes */}
              <div style={{ padding: '8px 0' }}>
                <For each={story.timeBoxes}>
                  {(timeBox, boxIdx) => {
                    const isActive = () => props.activeTimeBoxId === `${story.id}-box-${boxIdx()}`;
                    const typeConfig = getTypeConfig(timeBox.type);
                    const Icon = typeConfig.icon;
                    const isCompleted = () => timeBox.status === 'completed';
                    const isDeferred = () =>
                      timeBox.status === 'deferred' || timeBox.status === 'cancelled';
                    const isTodo = () => timeBox.status === 'todo';
                    const isLast = () => boxIdx() === story.timeBoxes.length - 1;

                    return (
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'stretch',
                          position: 'relative',
                          opacity: isDeferred() ? 0.5 : 1,
                        }}
                      >
                        {/* Timeline Connector */}
                        <div
                          style={{
                            width: '40px',
                            'flex-shrink': 0,
                            display: 'flex',
                            'flex-direction': 'column',
                            'align-items': 'center',
                            position: 'relative',
                          }}
                        >
                          <Show when={boxIdx() > 0}>
                            <div
                              style={{
                                width: '2px',
                                height: '8px',
                                background: isCompleted()
                                  ? `${SESSION_TOKENS.colors.success}40`
                                  : `${tempoDesign.colors.border}60`,
                              }}
                            />
                          </Show>

                          <button
                            onClick={() => {
                              if (isTodo()) {
                                props.onStartTimeBox(story.id, boxIdx(), timeBox.duration);
                              } else if (isCompleted()) {
                                props.onUndoCompleteTimeBox(story.id, boxIdx());
                              }
                            }}
                            style={{
                              width: isActive() ? '28px' : '22px',
                              height: isActive() ? '28px' : '22px',
                              'border-radius': '50%',
                              background: isCompleted()
                                ? SESSION_TOKENS.colors.success
                                : isActive()
                                  ? SESSION_TOKENS.colors.primary
                                  : SESSION_TOKENS.colors.background,
                              border: `2px solid ${isCompleted() ? SESSION_TOKENS.colors.success : isActive() ? SESSION_TOKENS.colors.primary : tempoDesign.colors.border}`,
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'center',
                              cursor: isTodo() || isCompleted() ? 'pointer' : 'default',
                              '-webkit-tap-highlight-color': 'transparent',
                              'touch-action': 'manipulation',
                              'flex-shrink': 0,
                              transition: 'all 0.15s ease',
                            }}
                          >
                            <Show when={isCompleted()}>
                              <CheckCircle size={14} color="white" weight="fill" />
                            </Show>
                            <Show when={isActive() && !isCompleted()}>
                              <div
                                style={{
                                  width: '8px',
                                  height: '8px',
                                  'border-radius': '50%',
                                  background: 'white',
                                }}
                              />
                            </Show>
                          </button>

                          <Show when={!isLast()}>
                            <div
                              style={{
                                width: '2px',
                                flex: 1,
                                'min-height': '8px',
                                background: isCompleted()
                                  ? `${SESSION_TOKENS.colors.success}40`
                                  : `${tempoDesign.colors.border}60`,
                              }}
                            />
                          </Show>
                        </div>

                        {/* Content Card */}
                        <div
                          style={{
                            flex: 1,
                            padding: '0 12px 8px 4px',
                            'min-width': 0,
                          }}
                        >
                          <div
                            style={{
                              background: isActive()
                                ? `${SESSION_TOKENS.colors.primary}08`
                                : SESSION_TOKENS.colors.background,
                              'border-radius': '10px',
                              border: `1px solid ${isActive() ? `${SESSION_TOKENS.colors.primary}40` : tempoDesign.colors.border}`,
                              padding: '10px 12px',
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                'align-items': 'center',
                                gap: '8px',
                              }}
                            >
                              <div
                                style={{
                                  width: '28px',
                                  height: '28px',
                                  'border-radius': '7px',
                                  background: typeConfig.bg,
                                  display: 'flex',
                                  'align-items': 'center',
                                  'justify-content': 'center',
                                  'flex-shrink': 0,
                                }}
                              >
                                <Icon
                                  size={14}
                                  color={typeConfig.color}
                                  weight={isCompleted() ? 'fill' : 'regular'}
                                />
                              </div>

                              <span
                                style={{
                                  'font-size': '12px',
                                  'font-weight': '600',
                                  color: typeConfig.color,
                                  'flex-shrink': 0,
                                }}
                              >
                                {typeConfig.label}
                              </span>

                              <span
                                style={{
                                  'font-size': '12px',
                                  color: 'rgba(255,255,255,0.5)',
                                  'flex-shrink': 0,
                                }}
                              >
                                {timeBox.duration}m
                              </span>
                            </div>

                            <Show when={isActive() && props.isTimerRunning}>
                              <div
                                style={{
                                  height: '3px',
                                  'border-radius': '2px',
                                  background: tempoDesign.colors.secondary,
                                  overflow: 'hidden',
                                  margin: '8px 0 0 0',
                                }}
                              >
                                <div
                                  style={{
                                    height: '100%',
                                    width: `${props.timerProgress}%`,
                                    'border-radius': '2px',
                                    background: SESSION_TOKENS.colors.primary,
                                    transition: 'width 0.3s ease',
                                  }}
                                />
                              </div>
                            </Show>

                            <Show when={timeBox.tasks && timeBox.tasks.length > 0}>
                              <div
                                style={{
                                  display: 'flex',
                                  'flex-direction': 'column',
                                  gap: '4px',
                                  'margin-top': '8px',
                                  'padding-top': '8px',
                                  'border-top': `1px solid ${tempoDesign.colors.border}40`,
                                }}
                              >
                                <For each={timeBox.tasks}>
                                  {(task, taskIdx) => {
                                    const isTaskCompleted = () => task.status === 'completed';

                                    return (
                                      <button
                                        onClick={() =>
                                          !isDeferred() &&
                                          props.onTaskClick(story.id, boxIdx(), taskIdx(), {
                                            ...task,
                                            status:
                                              task.status === 'completed' ? 'todo' : 'completed',
                                          })
                                        }
                                        disabled={isDeferred()}
                                        style={{
                                          display: 'flex',
                                          'align-items': 'center',
                                          gap: '8px',
                                          padding: '4px 0',
                                          background: 'transparent',
                                          border: 'none',
                                          cursor: isDeferred() ? 'default' : 'pointer',
                                          'text-align': 'left',
                                          width: '100%',
                                          '-webkit-tap-highlight-color': 'transparent',
                                          'touch-action': 'manipulation',
                                        }}
                                      >
                                        <div
                                          style={{
                                            width: '16px',
                                            height: '16px',
                                            'border-radius': '4px',
                                            border: `2px solid ${isTaskCompleted() ? SESSION_TOKENS.colors.success : 'rgba(255,255,255,0.3)'}`,
                                            background: isTaskCompleted()
                                              ? `${SESSION_TOKENS.colors.success}20`
                                              : 'transparent',
                                            display: 'flex',
                                            'align-items': 'center',
                                            'justify-content': 'center',
                                            'flex-shrink': 0,
                                          }}
                                        >
                                          <Show when={isTaskCompleted()}>
                                            <CheckCircle
                                              size={10}
                                              color={SESSION_TOKENS.colors.success}
                                              weight="fill"
                                            />
                                          </Show>
                                        </div>

                                        <span
                                          style={{
                                            'font-size': '13px',
                                            color: isTaskCompleted()
                                              ? 'rgba(255,255,255,0.5)'
                                              : 'white',
                                            'text-decoration': isTaskCompleted()
                                              ? 'line-through'
                                              : 'none',
                                            flex: 1,
                                          }}
                                        >
                                          {task.title}
                                        </span>
                                      </button>
                                    );
                                  }}
                                </For>
                              </div>
                            </Show>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                </For>
              </div>
            </div>
          );
        }}
      </For>
    </div>
  );
};

// ============================================================================
// MAIN MOBILE SESSION VIEW
// ============================================================================

export const MobileSessionView: Component<MobileSessionViewProps> = (props) => {
  const [activeTab, setActiveTab] = createSignal<MobileSessionTab>('dashboard');
  const [isTimerExpanded, setIsTimerExpanded] = createSignal(false);

  const activeStoryTitle = createMemo(() => {
    if (!props.activeTimeBox) return 'No active timebox';
    const story = props.session.storyBlocks.find((s) => s.id === props.activeTimeBox!.storyId);
    return story?.title || 'Unknown story';
  });

  const activeTimeBoxType = createMemo(() => {
    if (!props.activeTimeBox) return 'work';
    const story = props.session.storyBlocks.find((s) => s.id === props.activeTimeBox!.storyId);
    return story?.timeBoxes[props.activeTimeBox.timeBoxIndex]?.type || 'work';
  });

  const hasDebrief = createMemo(() => YourTempoStorageService.hasDebrief(props.session.date));

  return (
    <div
      style={{
        width: '100%',
        'min-height': '100%',
        background: SESSION_TOKENS.colors.background,
        display: 'flex',
        'flex-direction': 'column',
      }}
    >
      {/* Mobile Header - Clean, minimal */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          'z-index': 50,
          height: SESSION_TOKENS.headerHeight,
          background: SESSION_TOKENS.colors.background,
          'border-bottom': `1px solid ${tempoDesign.colors.border}`,
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          padding: '0 16px',
        }}
      >
        <span
          style={{
            'font-size': '17px',
            'font-weight': '600',
            color: 'white',
          }}
        >
          Session
        </span>
      </header>

      {/* Scrollable Content Area */}
      <div
        style={{
          flex: 1,
          overflow: 'auto',
          '-webkit-overflow-scrolling': 'touch',
        }}
      >
        <Show when={activeTab() === 'dashboard'}>
          <DashboardView
            session={props.session}
            metrics={props.metrics}
            completedPercentage={props.completedPercentage}
            workDuration={props.workDuration}
            breakDuration={props.breakDuration}
            isSessionComplete={props.isSessionComplete}
            hasDebrief={hasDebrief()}
            onOpenDebrief={props.onOpenDebrief}
            hasActiveTimer={!!props.activeTimeBox}
          />
        </Show>

        <Show when={activeTab() === 'calendar'}>
          <CalendarView hasActiveTimer={!!props.activeTimeBox} />
        </Show>

        <Show when={activeTab() === 'timeline'}>
          <MobileTimelineView
            session={props.session}
            activeTimeBoxId={
              props.activeTimeBox
                ? `${props.activeTimeBox.storyId}-box-${props.activeTimeBox.timeBoxIndex}`
                : undefined
            }
            isTimerRunning={props.isTimerRunning}
            timerProgress={props.timerProgress}
            onStartTimeBox={props.onStartTimeBox}
            onCompleteTimeBox={props.onCompleteTimeBox}
            onUndoCompleteTimeBox={props.onUndoCompleteTimeBox}
            onTaskClick={props.onTaskClick}
            onMoveToBacklog={props.onMoveToBacklog}
            onDeleteStoryBlock={props.onDeleteStoryBlock}
            hasActiveTimer={!!props.activeTimeBox}
          />
        </Show>
      </div>

      <Show when={props.activeTimeBox}>
        <CollapsibleTimer
          storyTitle={activeStoryTitle()}
          timeRemaining={props.timeRemaining}
          isTimerRunning={props.isTimerRunning}
          progress={props.timerProgress}
          timeBoxType={activeTimeBoxType()}
          isExpanded={isTimerExpanded()}
          onToggleExpand={() => setIsTimerExpanded(!isTimerExpanded())}
          onPause={props.onPauseTimer}
          onResume={props.onResumeTimer}
          onComplete={() => {
            if (props.activeTimeBox) {
              props.onCompleteTimeBox(
                props.activeTimeBox.storyId,
                props.activeTimeBox.timeBoxIndex
              );
            }
          }}
        />
      </Show>

      <TabBar activeTab={activeTab()} onTabChange={setActiveTab} />
    </div>
  );
};

// ============================================================================
// MOBILE SESSION VIEW WITH ZEN BREAK SUPPORT
// ============================================================================

export const MobileSessionViewWithZenBreak: Component<MobileSessionViewProps> = (props) => {
  const [zenBreakActive, setZenBreakActive] = createSignal(false);
  const [zenBreakType, setZenBreakType] = createSignal<'short-break' | 'long-break'>('short-break');
  const [zenBreakTotalDuration, setZenBreakTotalDuration] = createSignal(0);

  let lastZenBreakId: string | null = null;

  const activeTimeBoxDetails = createMemo(() => {
    if (!props.activeTimeBox) return null;
    const story = props.session.storyBlocks.find((s) => s.id === props.activeTimeBox!.storyId);
    if (!story) return null;
    const timeBox = story.timeBoxes[props.activeTimeBox.timeBoxIndex];
    return {
      story,
      timeBox,
      totalDuration: timeBox.duration * 60,
      type: timeBox.type,
    };
  });

  createEffect(() => {
    const details = activeTimeBoxDetails();
    if (!details || !props.isTimerRunning) {
      return;
    }

    const tbType = details.type;
    const isBreak = tbType === 'short-break' || tbType === 'long-break';

    if (isBreak) {
      const breakId = `${props.activeTimeBox!.storyId}-${props.activeTimeBox!.timeBoxIndex}`;

      if (breakId !== lastZenBreakId) {
        lastZenBreakId = breakId;
        setZenBreakType(tbType as 'short-break' | 'long-break');
        setZenBreakTotalDuration(details.totalDuration);
        setZenBreakActive(true);

        BreakAnalyticsService.recordBreakStart(
          props.session.date,
          props.activeTimeBox!.storyId,
          props.activeTimeBox!.timeBoxIndex,
          tbType as 'short-break' | 'long-break',
          details.totalDuration
        );
      }
    }
  });

  const handleZenBreakComplete = () => {
    setZenBreakActive(false);
    lastZenBreakId = null;

    if (props.activeTimeBox) {
      BreakAnalyticsService.recordBreakComplete(
        props.session.date,
        props.activeTimeBox.storyId,
        props.activeTimeBox.timeBoxIndex
      );
      props.onCompleteTimeBox(props.activeTimeBox.storyId, props.activeTimeBox.timeBoxIndex);
    }
  };

  const handleZenBreakEarlyExit = () => {
    setZenBreakActive(false);
    lastZenBreakId = null;

    if (props.activeTimeBox) {
      BreakAnalyticsService.recordBreakSkipped(
        props.session.date,
        props.activeTimeBox.storyId,
        props.activeTimeBox.timeBoxIndex
      );
      props.onCompleteTimeBox(props.activeTimeBox.storyId, props.activeTimeBox.timeBoxIndex);
    }
  };

  return (
    <>
      <MobileSessionView {...props} />

      <ZenBreakScreen
        isOpen={zenBreakActive()}
        breakType={zenBreakType()}
        timeRemaining={props.timeRemaining}
        totalDuration={zenBreakTotalDuration()}
        isTimerRunning={props.isTimerRunning}
        onBreakComplete={handleZenBreakComplete}
        onEndBreak={handleZenBreakEarlyExit}
        ambientSound={TempoProfileService.getZenBreakAmbientSound()}
        ambientVolume={TempoProfileService.getZenBreakAmbientVolume()}
      />
    </>
  );
};

export default MobileSessionView;
