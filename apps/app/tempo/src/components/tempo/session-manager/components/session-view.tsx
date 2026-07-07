import { createSignal, createEffect, createMemo, onCleanup, Show } from 'solid-js';
import { useNavigate, useParams } from '@tanstack/solid-router';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../ui/card';
import { Button } from '../../ui/button';
import { XCircle, CircleDashed, Calendar, CaretLeft } from 'phosphor-solid';
import { useSessionReducer as useSession } from '../hooks/useSessionReducer';
import { SessionStorageService } from '../../services/session-storage.service';
import { VerticalTimeline } from './vertical-timeline';
import { TimerCompletionModal } from './timer-completion-modal';
import { TaskCompletionModal } from './task-completion-modal';
import { MoveToBacklogModal } from './move-to-backlog-modal';
import { DeleteStoryBlockModal } from './delete-storyblock-modal';
import { FloatingTimer } from './floating-timer';
import { SessionHeader } from './session-header';
import { SessionMetrics, computeSessionMetrics } from './session-metrics';
import { ActiveTimerCard } from './active-timer-card';
import { ZenBreakScreen } from './zen-break/ZenBreakScreen';
import { tempoDesign } from '../../theme/tempo-design';
import {
  injectAuroraStyles,
  auroraBackgroundStyle,
  floatingOrbStyle,
  contentWrapperStyle,
} from '../../ui/aurora-effects';
import { CalendarWidget } from '../../cadence/CalendarWidget';
import { QueueService } from '../../queue/services/queue.service';
import { logger } from '@shared/auth';
import { browserNotificationService } from '../../services/browser-notification.service';
import { timerAlertService } from '../../services/timer-alert.service';
import { TempoProfileService } from '../../services/tempo-profile.service';
import { BreakAnalyticsService } from '../lib/break-analytics';
import { DebriefModal, YourTempoStorageService } from '../../your-tempo';
import type { SessionMetricsSnapshot } from '../../your-tempo/types';
import type { TimeBoxType } from '../../lib/types';
import { Grid, Col, Column } from '@shared/ui';
import { useMobile } from '../../../tenure/lib/use-mobile';
import { MobileSessionViewWithZenBreak } from './MobileSessionView';

interface SessionViewProps {
  id?: string;
  date?: string;
  storageService?: SessionStorageService;
}

export const SessionView = (props: SessionViewProps) => {
  const params = useParams<{ date?: string }>();
  const isMobile = useMobile();

  // Use route param first, then fall back to props for backward compatibility
  const sessionId = params.date || props.id || props.date;

  // Refs for timer section to detect when it's out of viewport
  let timerCardRef: HTMLDivElement | undefined;
  let containerRef: HTMLDivElement | undefined;
  let timelineRef: HTMLDivElement | undefined;

  // Track intersection ratio for smooth animation
  const [isTimerVisible, setIsTimerVisible] = createSignal(true);
  const [viewportHeight, setViewportHeight] = createSignal(0);

  const {
    session,
    loading,
    error,
    activeTimeBox,
    timeRemaining,
    isTimerRunning,
    completedPercentage,
    isSessionComplete,
    handleTaskClick,
    startTimeBox,
    pauseTimer,
    resumeTimer,
    resetTimer,
    completeTimeBox,
    undoCompleteTimeBox,
    isCurrentTimeBox,
    updateTimeRemaining,
    completionModal,
    hideCompletionModal,
    taskCompletionModal,
    hideTaskCompletionModal,
    confirmTaskCompletion,
  } = useSession({ id: sessionId, storageService: props.storageService });

  // Inject aurora animation styles
  createEffect(() => {
    injectAuroraStyles();
  });

  // Request notification permission on first visit
  createEffect(() => {
    if (
      session() &&
      !browserNotificationService.isEnabled() &&
      !browserNotificationService.isDenied()
    ) {
      // Request permission after a short delay to not overwhelm the user
      setTimeout(() => {
        browserNotificationService.requestPermission();
      }, 2000);
    }
  });

  // Show warning if notifications are denied
  const [notificationWarning, setNotificationWarning] = createSignal<string | null>(null);

  createEffect(() => {
    const warning = browserNotificationService.getPermissionWarning();
    if (warning && session()) {
      setNotificationWarning(warning);
    }
  });

  // Stable visibility state for floating timer
  const [stableFloatingVisible, setStableFloatingVisible] = createSignal(false);

  // Function to scroll to the active timeBox in the timeline
  const scrollToActiveTimeBox = () => {
    if (!activeTimeBox()) return;

    const timeBoxId = `${activeTimeBox()!.storyId}-box-${activeTimeBox()!.timeBoxIndex}`;

    // Find the timeline item
    const timelineItem = document.querySelector(`[data-id="${timeBoxId}"]`);

    if (timelineItem) {
      // Add a visual highlight effect to the element temporarily
      timelineItem.classList.add('timeline-highlight-pulse');

      // Scroll to the timeline first if needed
      if (timelineRef) {
        timelineRef.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }

      // Then after a short delay, scroll to the specific item
      setTimeout(() => {
        timelineItem.scrollIntoView({ behavior: 'smooth', block: 'center' });

        // Remove the highlight effect after animation
        setTimeout(() => {
          timelineItem.classList.remove('timeline-highlight-pulse');
        }, 2000);
      }, 500);

      // Hide the floating timer
      setStableFloatingVisible(false);
    }
  };

  // Calculate the active timebox type and details
  const getActiveTimeBoxDetails = () => {
    if (!session() || !activeTimeBox()) return null;

    const storyIndex = session()!.storyBlocks.findIndex(
      (story) => story.id === activeTimeBox()!.storyId
    );
    if (storyIndex === -1) return null;

    const timeBox = session()!.storyBlocks[storyIndex].timeBoxes[activeTimeBox()!.timeBoxIndex];
    const storyTitle = session()!.storyBlocks[storyIndex].title;

    return {
      title: storyTitle,
      timeBox,
      totalDuration: timeBox.duration * 60,
      type: timeBox.type,
      progress:
        timeRemaining() !== null
          ? 100 - Math.round((timeRemaining()! / (timeBox.duration * 60)) * 100)
          : 0,
    };
  };

  const activeTimeBoxDetails = createMemo(() => getActiveTimeBoxDetails());

  // Update viewport measurements
  createEffect(() => {
    if (!activeTimeBox()) return;

    const updateMeasurements = () => {
      setViewportHeight(window.innerHeight);
    };

    // Initial measurement
    updateMeasurements();

    // Throttle resize events
    let resizeTimeout: ReturnType<typeof setTimeout>;
    const handleResize = () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(updateMeasurements, 100);
    };

    // Update on resize with throttling
    window.addEventListener('resize', handleResize);
    onCleanup(() => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(resizeTimeout);
    });
  });

  // Scroll detection for floating timer visibility
  createEffect(() => {
    if (!activeTimeBox() || !timerCardRef) return;

    const handleScroll = () => {
      if (!timerCardRef || !viewportHeight()) return;

      const rect = timerCardRef.getBoundingClientRect();

      // Calculate visibility
      const shouldBeVisible =
        rect.bottom > viewportHeight() * 0.3 && rect.top < viewportHeight() * 0.6;

      if (
        shouldBeVisible !== isTimerVisible() &&
        Math.abs(rect.top - viewportHeight() * 0.5) > 50
      ) {
        setIsTimerVisible(shouldBeVisible);
      }
    };

    window.addEventListener('scroll', handleScroll);
    onCleanup(() => window.removeEventListener('scroll', handleScroll));
  });

  // Set up intersection observer as a backup and for initial detection
  createEffect(() => {
    if (!activeTimeBox() || !timerCardRef) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        // Trigger visibility update based on intersection
        if (entry.intersectionRatio < 0.5) {
          setIsTimerVisible(false);
        } else {
          setIsTimerVisible(true);
        }
      },
      {
        threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
        rootMargin: '-10% 0px',
      }
    );

    observer.observe(timerCardRef);

    onCleanup(() => observer.disconnect());
  });

  // Calculate work and break durations
  const workDuration = createMemo(() =>
    session()
      ? session()!.storyBlocks.reduce(
          (total, story) =>
            total +
            story.timeBoxes
              .filter((box) => box.type === 'work')
              .reduce((sum, box) => sum + box.duration, 0),
          0
        )
      : 0
  );

  const breakDuration = createMemo(() =>
    session()
      ? session()!.storyBlocks.reduce(
          (total, story) =>
            total +
            story.timeBoxes
              .filter((box) => box.type !== 'work')
              .reduce((sum, box) => sum + box.duration, 0),
          0
        )
      : 0
  );

  // Handle complete action for floating timer
  const handleFloatingComplete = () => {
    if (activeTimeBox()) {
      completeTimeBox(activeTimeBox()!.storyId, activeTimeBox()!.timeBoxIndex);
    }
  };

  // Initialize the floating timer visibility when a timebox is active
  createEffect(() => {
    if (activeTimeBox() !== null && timeRemaining() !== null) {
      if (!isTimerVisible()) {
        setStableFloatingVisible(true);
      }
    }
  });

  // Debounce the visibility changes to prevent flickering
  createEffect(() => {
    const shouldShow = !isTimerVisible() && activeTimeBox() !== null && timeRemaining() !== null;
    const debounceTime = 200; // ms

    const timer = setTimeout(() => {
      setStableFloatingVisible(shouldShow);
    }, debounceTime);

    onCleanup(() => clearTimeout(timer));
  });

  const navigate = useNavigate();

  // Story block action modals state
  const [showMoveToBacklogModal, setShowMoveToBacklogModal] = createSignal(false);
  const [showDeleteBlockModal, setShowDeleteBlockModal] = createSignal(false);
  const [storyToAction, setStoryToAction] = createSignal<{ id: string; title: string } | null>(
    null
  );

  // Debrief modal state
  const [showDebriefModal, setShowDebriefModal] = createSignal(false);
  const [debriefTriggered, setDebriefTriggered] = createSignal(false);

  // Zen Break state
  const [zenBreakActive, setZenBreakActive] = createSignal(false);
  const [zenBreakType, setZenBreakType] = createSignal<'short-break' | 'long-break'>('short-break');
  const [zenBreakTotalDuration, setZenBreakTotalDuration] = createSignal(0);
  // Track the break timebox identity to prevent re-triggering for the same break
  let lastZenBreakId: string | null = null;

  // Auto-trigger debrief modal when session is complete (with 2s delay)
  createEffect(() => {
    if (!session() || debriefTriggered()) return;

    if (isSessionComplete()) {
      // Check if debrief already exists
      const existingDebrief = YourTempoStorageService.getDebrief(session()!.date);
      if (!existingDebrief) {
        // Trigger with delay so user sees the completion state
        const timer = setTimeout(() => {
          setShowDebriefModal(true);
          setDebriefTriggered(true);
        }, 2000);
        onCleanup(() => clearTimeout(timer));
      }
    }
  });

  // Compute session metrics for debrief
  const sessionMetricsForDebrief = createMemo((): SessionMetricsSnapshot | undefined => {
    const s = session();
    if (!s) return undefined;

    const totalFocusTime = s.storyBlocks.reduce(
      (acc, block) =>
        acc +
        block.timeBoxes
          .filter((tb) => tb.type === 'work' && tb.status === 'completed')
          .reduce((sum, tb) => sum + (tb.actualDuration || tb.duration * 60), 0),
      0
    );

    const totalBreakTime = s.storyBlocks.reduce(
      (acc, block) =>
        acc +
        block.timeBoxes
          .filter((tb) => tb.type !== 'work' && tb.status === 'completed')
          .reduce((sum, tb) => sum + (tb.actualDuration || tb.duration * 60), 0),
      0
    );

    const completedTasks = s.storyBlocks.reduce(
      (acc, block) =>
        acc +
        block.timeBoxes.reduce(
          (sum, tb) => sum + (tb.tasks?.filter((t) => t.status === 'completed').length || 0),
          0
        ),
      0
    );

    const totalTasks = s.storyBlocks.reduce(
      (acc, block) => acc + block.timeBoxes.reduce((sum, tb) => sum + (tb.tasks?.length || 0), 0),
      0
    );

    const completedStoryBlocks = s.storyBlocks.filter((block) =>
      block.timeBoxes.every((tb) => tb.status === 'completed' || tb.type !== 'work')
    ).length;

    return {
      totalFocusTime,
      totalBreakTime,
      completedTasks,
      totalTasks,
      completedStoryBlocks,
      totalStoryBlocks: s.storyBlocks.length,
    };
  });

  // ===========================================================================
  // ZEN BREAK DETECTION & MANAGEMENT
  // ===========================================================================

  // Detect when a break timebox becomes active and show the zen screen
  createEffect(() => {
    const details = activeTimeBoxDetails();
    const running = isTimerRunning();

    if (!details || !running) {
      // Timer stopped or no active timebox - don't auto-close zen screen here
      // (zen screen handles its own lifecycle via onBreakComplete / onEndBreak)
      return;
    }

    const tbType = details.type as TimeBoxType;
    const isBreak = tbType === 'short-break' || tbType === 'long-break';

    if (isBreak) {
      const breakId = `${activeTimeBox()!.storyId}-${activeTimeBox()!.timeBoxIndex}`;

      // Only activate if this is a new break (not one we already activated)
      if (breakId !== lastZenBreakId) {
        lastZenBreakId = breakId;
        setZenBreakType(tbType);
        setZenBreakTotalDuration(details.totalDuration);
        setZenBreakActive(true);

        // Record break start in analytics
        if (session()) {
          BreakAnalyticsService.recordBreakStart(
            session()!.date,
            activeTimeBox()!.storyId,
            activeTimeBox()!.timeBoxIndex,
            tbType,
            details.totalDuration
          );
        }

        log.info('Zen break activated', { breakId, type: tbType });
      }
    }
  });

  // Check for break-ending notifications on each timer tick
  createEffect(() => {
    const remaining = timeRemaining();
    const details = activeTimeBoxDetails();

    if (zenBreakActive() && remaining !== null && remaining > 0 && details) {
      const tbType = details.type as TimeBoxType;
      if (tbType === 'short-break' || tbType === 'long-break') {
        timerAlertService.checkBreakEnding(remaining, tbType);
      }
    }
  });

  /**
   * Handle zen break natural completion (timer reached 0).
   * Auto-advance: complete the break timebox and start next work timebox.
   */
  const handleZenBreakComplete = () => {
    setZenBreakActive(false);
    lastZenBreakId = null;

    const active = activeTimeBox();
    if (!active) return;

    // Record break completed in analytics
    if (session()) {
      BreakAnalyticsService.recordBreakComplete(
        session()!.date,
        active.storyId,
        active.timeBoxIndex
      );
    }

    // Complete the break timebox
    completeTimeBox(active.storyId, active.timeBoxIndex);

    log.info('Zen break completed, auto-advancing');
  };

  /**
   * Handle zen break early exit (user clicked tiny exit button).
   * Complete the break but record as skipped.
   */
  const handleZenBreakEarlyExit = () => {
    setZenBreakActive(false);
    lastZenBreakId = null;

    const active = activeTimeBox();
    if (!active) return;

    // Record break skipped in analytics
    if (session()) {
      BreakAnalyticsService.recordBreakSkipped(
        session()!.date,
        active.storyId,
        active.timeBoxIndex
      );
    }

    // Complete the break timebox (marks as done, moves on)
    completeTimeBox(active.storyId, active.timeBoxIndex);

    log.info('Zen break ended early by user');
  };

  const log = logger.create('SessionView');

  // Function to refresh session data without full page reload
  const refreshSession = async () => {
    window.location.reload();
  };

  // Move to backlog handlers
  const handleMoveToBacklog = (storyId: string, storyTitle: string) => {
    setStoryToAction({ id: storyId, title: storyTitle });
    setShowMoveToBacklogModal(true);
  };

  const handleConfirmMoveToBacklog = async () => {
    const toMove = storyToAction();
    if (!toMove || !session()) return;

    const storageService = props.storageService ?? new SessionStorageService();

    // Mark the story block as deferred in the session (keeps it visible with "deferred" status)
    const result = await storageService.deferStoryBlock(session()!.date, toMove.id);

    if (result.success) {
      // Move the underlying tasks back to backlog in the queue
      const deferredBlock = result.deferredBlock;
      if (deferredBlock && deferredBlock.taskIds && deferredBlock.taskIds.length > 0) {
        for (const taskId of deferredBlock.taskIds) {
          try {
            await QueueService.updateTask(taskId, {
              status: 'backlog',
              scheduledFor: undefined,
            });
          } catch (error) {
            // Task might not exist in queue anymore, that's okay
            log.debug(`Could not restore task ${taskId} to backlog:`, error);
          }
        }
      }

      // Refresh to show the deferred state
      await refreshSession();
    }

    setShowMoveToBacklogModal(false);
    setStoryToAction(null);
  };

  // Delete permanently handlers
  const handleDeleteStoryBlock = (storyId: string, storyTitle: string) => {
    setStoryToAction({ id: storyId, title: storyTitle });
    setShowDeleteBlockModal(true);
  };

  const handleConfirmDeleteBlock = async () => {
    const toDelete = storyToAction();
    if (!toDelete || !session()) return;

    const storageService = props.storageService ?? new SessionStorageService();
    const result = await storageService.removeStoryBlock(session()!.date, toDelete.id);

    if (result.success) {
      // Don't restore to backlog - permanently deleted
      if (result.sessionDeleted) {
        navigate({ to: '/tempo/sessions' });
      } else {
        await refreshSession();
      }
    }

    setShowDeleteBlockModal(false);
    setStoryToAction(null);
  };

  const handleCancelAction = () => {
    setShowMoveToBacklogModal(false);
    setShowDeleteBlockModal(false);
    setStoryToAction(null);
  };

  // Function to adjust timer
  const adjustTimer = (minutes: number) => {
    if (timeRemaining() !== null && activeTimeBox()) {
      // Ensure we don't go below zero
      const newTime = Math.max(0, timeRemaining()! + minutes * 60);
      // Use the updateTimeRemaining function from the useSession hook
      updateTimeRemaining(newTime);
    }
  };

  return (
    <Show
      when={!loading()}
      fallback={
        <div
          style={{
            display: 'flex',
            height: '192px',
            'align-items': 'center',
            'justify-content': 'center',
          }}
        >
          <CircleDashed
            size={32}
            style={{
              animation: 'spin 1s linear infinite',
              color: tempoDesign.colors.mutedForeground,
            }}
          />
          <span
            style={{
              'margin-left': '8px',
              'font-size': tempoDesign.typography.sizes.lg,
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            Loading session...
          </span>
        </div>
      }
    >
      <Show
        when={!error()}
        fallback={
          <div
            style={{
              'border-radius': tempoDesign.radius.lg,
              border: `1px solid ${tempoDesign.colors.destructive}40`,
              background: `${tempoDesign.colors.destructive}10`,
              padding: '16px',
              color: tempoDesign.colors.destructive,
            }}
          >
            <div style={{ display: 'flex', 'align-items': 'center' }}>
              <XCircle size={20} style={{ color: tempoDesign.colors.destructive }} />
              <h3
                style={{
                  'margin-left': '8px',
                  'font-size': tempoDesign.typography.sizes.lg,
                  'font-weight': tempoDesign.typography.weights.medium,
                }}
              >
                Error loading session
              </h3>
            </div>
            <p style={{ 'margin-top': '8px', 'font-size': tempoDesign.typography.sizes.sm }}>
              {error()!.message}
            </p>
            <Button
              style={{ 'margin-top': '16px' }}
              variant="outline"
              onClick={() => window.location.reload()}
            >
              Try Again
            </Button>
          </div>
        }
      >
        <Show
          when={session()}
          fallback={
            <div
              style={{
                'border-radius': tempoDesign.radius.lg,
                border: `1px solid ${tempoDesign.colors.amber[600]}40`,
                background: `${tempoDesign.colors.amber[600]}10`,
                padding: '16px',
                color: tempoDesign.colors.amber[700],
              }}
            >
              <div style={{ display: 'flex', 'align-items': 'center' }}>
                <Calendar size={16} style={{ 'margin-right': '8px' }} />
                <h3
                  style={{
                    'margin-left': '8px',
                    'font-size': tempoDesign.typography.sizes.lg,
                    'font-weight': tempoDesign.typography.weights.medium,
                  }}
                >
                  No session found
                </h3>
              </div>
              <p style={{ 'margin-top': '8px', 'font-size': tempoDesign.typography.sizes.sm }}>
                There is no session scheduled for this date.
              </p>
            </div>
          }
        >
          {/* Mobile Session View */}
          <Show when={isMobile()}>
            <MobileSessionViewWithZenBreak
              session={session()!}
              metrics={computeSessionMetrics(
                session()!.storyBlocks,
                session()!.totalDuration,
                completedPercentage()
              )}
              activeTimeBox={activeTimeBox()}
              timeRemaining={timeRemaining()}
              isTimerRunning={isTimerRunning()}
              timerProgress={activeTimeBoxDetails()?.progress || 0}
              completedPercentage={completedPercentage()}
              workDuration={workDuration()}
              breakDuration={breakDuration()}
              isSessionComplete={isSessionComplete()}
              onBack={() => navigate({ to: '/tempo/sessions' })}
              onStartTimeBox={startTimeBox}
              onPauseTimer={pauseTimer}
              onResumeTimer={resumeTimer}
              onCompleteTimeBox={completeTimeBox}
              onUndoCompleteTimeBox={undoCompleteTimeBox}
              onTaskClick={handleTaskClick}
              onMoveToBacklog={handleMoveToBacklog}
              onDeleteStoryBlock={handleDeleteStoryBlock}
              onOpenDebrief={() => setShowDebriefModal(true)}
            />
          </Show>

          {/* Desktop Session View */}
          <Show when={!isMobile()}>
            <div
              style={{
                display: 'flex',
                'flex-direction': 'column',
                gap: '24px',
                position: 'relative',
              }}
              ref={containerRef}
            >
              {/* Aurora Background - Subtle atmospheric gradient */}
              <div style={auroraBackgroundStyle} />

              {/* Floating orb for extra atmosphere */}
              <div style={floatingOrbStyle} />

              {/* Content wrapper with relative positioning */}
              <div style={contentWrapperStyle}>
                {/* Back to Sessions Button */}
                <Button
                  variant="ghost"
                  onClick={() => navigate({ to: '/tempo/sessions' })}
                  style={{
                    'align-self': 'flex-start',
                    display: 'flex',
                    'align-items': 'center',
                    gap: '8px',
                    'margin-bottom': '8px',
                  }}
                >
                  <CaretLeft size={16} />
                  Back to Sessions
                </Button>

                {/* Notification Permission Warning */}
                <Show when={notificationWarning()}>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '12px',
                      padding: '12px 16px',
                      'border-radius': tempoDesign.radius.md,
                      background: `${tempoDesign.colors.amber[600]}15`,
                      border: `1px solid ${tempoDesign.colors.amber[600]}30`,
                      'margin-bottom': '16px',
                    }}
                  >
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.sm,
                        color: tempoDesign.colors.amber[600],
                      }}
                    >
                      {notificationWarning()}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setNotificationWarning(null)}
                      style={{ 'margin-left': 'auto', color: tempoDesign.colors.amber[600] }}
                    >
                      Dismiss
                    </Button>
                  </div>
                </Show>

                {/* Floating Timer */}
                <FloatingTimer
                  isVisible={stableFloatingVisible()}
                  title={activeTimeBoxDetails()?.title || 'Current Timebox'}
                  timeRemaining={timeRemaining()}
                  isTimerRunning={isTimerRunning()}
                  timeBoxType={activeTimeBoxDetails()?.timeBox.type}
                  onPause={pauseTimer}
                  onResume={resumeTimer}
                  onComplete={handleFloatingComplete}
                  onAdjustTime={adjustTimer}
                  onGoToTimeline={scrollToActiveTimeBox}
                />

                {/* Session Header with Card Design */}
                <Grid columns={1} columnsLg={12} gap="lg">
                  {/* Main content column */}
                  <Col spanLg={8}>
                    <Column gap="lg">
                      <div data-onboarding-id="tempo-session-header">
                        <SessionHeader
                          date={session()!.date}
                          totalDuration={session()!.totalDuration}
                          workDuration={workDuration()}
                          breakDuration={breakDuration()}
                          isSessionComplete={isSessionComplete()}
                          hasActiveTimeBox={activeTimeBox() !== null}
                          hasDebrief={YourTempoStorageService.hasDebrief(session()!.date)}
                          onOpenDebrief={() => setShowDebriefModal(true)}
                        >
                          <SessionMetrics
                            metrics={computeSessionMetrics(
                              session()!.storyBlocks,
                              session()!.totalDuration,
                              completedPercentage()
                            )}
                          />
                        </SessionHeader>
                      </div>

                      {/* Active Timer Card - Responsive position */}
                      <Show when={activeTimeBox() !== null}>
                        <div ref={timerCardRef} data-onboarding-id="tempo-session-active-timer">
                          <ActiveTimerCard
                            timeRemaining={timeRemaining()}
                            isTimerRunning={isTimerRunning()}
                            progress={activeTimeBoxDetails()?.progress || 0}
                            storyTitle={activeTimeBoxDetails()?.title || ''}
                            timeBoxType={activeTimeBoxDetails()?.timeBox.type || 'work'}
                            onPause={pauseTimer}
                            onResume={resumeTimer}
                            onReset={resetTimer}
                            onComplete={() =>
                              activeTimeBox() &&
                              completeTimeBox(
                                activeTimeBox()!.storyId,
                                activeTimeBox()!.timeBoxIndex
                              )
                            }
                            onAdjustTime={adjustTimer}
                          />
                        </div>
                      </Show>
                    </Column>
                  </Col>

                  {/* Sidebar column with Calendar Widget - shows first on mobile, right on desktop */}
                  <Col spanLg={4} orderLg={2} order={-1}>
                    <div
                      data-onboarding-id="tempo-session-calendar"
                      style={{
                        position: 'sticky',
                        top: '24px',
                        height: 'fit-content',
                      }}
                    >
                      <CalendarWidget
                        compact={true}
                        onCadenceClick={(cadence) => {
                          if (cadence.eventMeta?.virtualLink) {
                            window.open(cadence.eventMeta.virtualLink, '_blank');
                          }
                        }}
                      />
                    </div>
                  </Col>
                </Grid>

                {/* Add vertical timeline view */}
                <div
                  style={{ 'margin-top': '32px' }}
                  ref={timelineRef}
                  data-onboarding-id="tempo-session-timeline"
                >
                  <Card style={{ border: `1px solid ${tempoDesign.colors.border}` }}>
                    <CardHeader class="pb-2">
                      <CardTitle style={{ 'font-size': tempoDesign.typography.sizes.xl }}>
                        Session Progress
                      </CardTitle>
                      <CardDescription>
                        Track your progress through the session with this interactive timeline
                      </CardDescription>
                    </CardHeader>
                    <CardContent style={{ 'padding-top': '24px' }}>
                      <VerticalTimeline
                        storyBlocks={session()!.storyBlocks}
                        sessionDate={session()!.date}
                        activeTimeBoxId={
                          activeTimeBox()
                            ? `${activeTimeBox()!.storyId}-box-${activeTimeBox()!.timeBoxIndex}`
                            : undefined
                        }
                        activeStoryId={activeTimeBox()?.storyId}
                        activeTimeBoxIndex={activeTimeBox()?.timeBoxIndex}
                        isTimerRunning={isTimerRunning()}
                        startTime={session()!.lastUpdated || new Date().toISOString()}
                        completedPercentage={completedPercentage()}
                        timerProgress={activeTimeBoxDetails()?.progress}
                        onTaskClick={handleTaskClick}
                        onTimeBoxClick={(storyId: string, timeBoxIndex: number) => {
                          const story = session()!.storyBlocks.find((s) => s.id === storyId);
                          if (!story) return;

                          const timeBox = story.timeBoxes[timeBoxIndex];
                          if (!timeBox) return;

                          if (isCurrentTimeBox(timeBox)) {
                            // Current timebox clicked - no action needed
                          }
                        }}
                        onStartTimeBox={startTimeBox}
                        onCompleteTimeBox={(storyId: string, timeBoxIndex: number) => {
                          completeTimeBox(storyId, timeBoxIndex);
                        }}
                        onUndoCompleteTimeBox={(storyId: string, timeBoxIndex: number) => {
                          undoCompleteTimeBox(storyId, timeBoxIndex);
                        }}
                        onStartSessionDebrief={(duration: number) => {
                          // Create a synthetic timebox for the debrief
                          const debriefId = 'session-debrief';

                          // Set up a special timer for the debrief
                          // In a real implementation, we could add this to the storyBlocks,
                          // but for simplicity we'll just run the timer
                          startTimeBox(debriefId, 0, duration);
                        }}
                        onOpenDebriefModal={() => setShowDebriefModal(true)}
                        onMoveToBacklog={handleMoveToBacklog}
                        onDeleteStoryBlock={handleDeleteStoryBlock}
                        isCompactView={false}
                      />
                    </CardContent>
                  </Card>
                </div>

                {/* Zen Break Screen Overlay */}
                <ZenBreakScreen
                  isOpen={zenBreakActive()}
                  breakType={zenBreakType()}
                  timeRemaining={timeRemaining()}
                  totalDuration={zenBreakTotalDuration()}
                  isTimerRunning={isTimerRunning()}
                  onBreakComplete={handleZenBreakComplete}
                  onEndBreak={handleZenBreakEarlyExit}
                  ambientSound={TempoProfileService.getZenBreakAmbientSound()}
                  ambientVolume={TempoProfileService.getZenBreakAmbientVolume()}
                />

                {/* Timer Completion Modal */}
                <TimerCompletionModal
                  isOpen={completionModal().isOpen}
                  title={completionModal().title}
                  storyTitle={completionModal().storyTitle}
                  completedTasks={completionModal().completedTasks}
                  metrics={completionModal().metrics}
                  actionLabel={completionModal().actionLabel}
                  onAction={completionModal().onAction}
                  onClose={hideCompletionModal}
                  variant={completionModal().variant}
                />

                {/* Task Completion Modal */}
                <TaskCompletionModal
                  isOpen={taskCompletionModal().isOpen}
                  taskName={taskCompletionModal().taskName}
                  onConfirm={confirmTaskCompletion}
                  onCancel={hideTaskCompletionModal}
                />

                {/* Move to Backlog Modal */}
                <MoveToBacklogModal
                  isOpen={showMoveToBacklogModal()}
                  storyTitle={storyToAction()?.title || ''}
                  isLastBlock={session()?.storyBlocks.length === 1}
                  onConfirm={handleConfirmMoveToBacklog}
                  onCancel={handleCancelAction}
                />

                {/* Delete Story Block Modal */}
                <DeleteStoryBlockModal
                  isOpen={showDeleteBlockModal()}
                  storyTitle={storyToAction()?.title || ''}
                  isLastBlock={session()?.storyBlocks.length === 1}
                  onConfirm={handleConfirmDeleteBlock}
                  onCancel={handleCancelAction}
                />

                {/* Debrief Modal */}
                <DebriefModal
                  sessionDate={session()!.date}
                  isOpen={showDebriefModal()}
                  onClose={() => setShowDebriefModal(false)}
                  sessionMetrics={sessionMetricsForDebrief()}
                />
              </div>
            </div>
          </Show>
        </Show>
      </Show>
    </Show>
  );
};
