/**
 * Tempo - Time-Block Task Management App
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 *
 * This software is proprietary and confidential. Unauthorized copying, modification,
 * or distribution of this code is strictly prohibited. The frontend logic is local-first
 * and protected intellectual property. No infringement or unauthorized use is permitted.
 */

import {
  Component,
  createSignal,
  Show,
  createMemo,
  onMount,
  onCleanup,
  createEffect,
  untrack,
} from 'solid-js';
import { useNavigate, useLocation, useParams } from '@tanstack/solid-router';
import { BrainDump } from './brain-dump';
import { Gear, User, Lock } from 'phosphor-solid';
import { QueueView } from './queue';
import { LedgerView } from './ledger';
import { tempoDesign } from './theme/tempo-design';
import { TempoLogo } from './ui/logo';
import { Button } from './ui/button';
import { SettingsSidebar } from './ui/settings-sidebar';
import { ProfileSidebar } from './ui/profile-sidebar';
import { TempoSettingsService } from './services/tempo-settings.service';
import { Tabs, type Tab } from './ui/tabs';
import { SessionsList } from './session-manager/components/sessions-list';
import { SessionView } from './session-manager/components/session-view';
import { ApiConfigService } from './services/api-config.service';
import { AppMenuTrigger } from '../common/AppMenuTrigger';
import { ProfileBadges } from '@shared/auth';
import { useAuth } from '@shared/auth';
import { TempoNotificationService, type NotificationState } from './services/notification.service';
import { TempoToastContainer } from './ui/Toast';
import { usePurchaseSuccess } from '../../lib/use-purchase-success';
import { logger } from '@shared/auth';
import { isTempoCreateEnabled, canUseTempoAI } from '@shared/auth';
import { migrateTasksToQueue } from './services/task-migration.service';
import { LedgerService } from './ledger/services/ledger.service';
import {
  NotificationBell,
  NotificationCenter,
  CompleteTaskConfirmModal,
  RescheduleTaskModal,
} from './notifications';
import { tempoToast } from './ui/toast-store';
import { SessionStorageService } from './services/session-storage.service';
import { getLocalToday } from './lib/date-utils';
import { PostMeetingModal } from './cadence/PostMeetingModal';
import { ActiveSessionBanner } from './ui/active-session-banner';
import { MeetingTransitionBanner } from './ui/meeting-transition-banner';
import { activeSessionService } from './services/active-session.service';
import type { CadenceWithOccurrences } from './cadence/services/occurrence.service';
import {
  threatAggregationService,
  type Threat,
} from './notifications/services/threat-aggregation.service';
import type { EventOccurrence } from '@shared/core';
import { occurrenceService } from './cadence/services/occurrence.service';
import { QueueService } from './queue/services/queue.service';
import { YourTempoDashboard } from './your-tempo';
import { TempoOnboardingProvider } from './onboarding';
import { getTempoSyncManager } from '@shared/sync';
import { useMobile } from '../tenure/lib/use-mobile';
import { MobileMenuProvider, TempoMobileDrawer } from './lib/mobile-menu-context';
import { TempoMobileHeader, TEMPO_MOBILE_HEADER_HEIGHT } from './lib/TempoMobileHeader';
import { TempoBottomNav, type TempoTabId, TEMPO_BOTTOM_NAV_HEIGHT } from './lib/TempoBottomNav';
import { Grid, Col, Row, Column } from '@shared/ui';

interface Stats {
  totalTasks: number;
  totalDuration: number;
  totalStories: number;
  totalFrogs: number;
}

// Responsive header styles (grid styles now handled by Grid component)
const responsiveStyles = document.createElement('style');
responsiveStyles.textContent = `
  @media (max-width: 768px) {
    .tempo-header {
      margin-bottom: 24px !important;
      padding-bottom: 16px !important;
    }
  }

  @media (max-width: 640px) {
    .tempo-header {
      margin-bottom: 16px !important;
    }

    /* Mobile only: prevent horizontal scrollbar line */
    .tempo-main {
      overflow-x: hidden !important;
    }
    .tempo-main::-webkit-scrollbar:horizontal {
      display: none;
    }
  }
`;
document.head.appendChild(responsiveStyles);

export const TempoApp: Component = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams<{ date?: string }>();
  const auth = useAuth();
  const isMobile = useMobile();

  const [stats, setStats] = createSignal<Stats>({
    totalTasks: 0,
    totalDuration: 0,
    totalStories: 0,
    totalFrogs: 0,
  });

  const [showSettings, setShowSettings] = createSignal(false);
  const [showProfile, setShowProfile] = createSignal(false);
  const [showNotificationCenter, setShowNotificationCenter] = createSignal(false);
  const [mobileOpenDrawer, setMobileOpenDrawer] = createSignal<
    'notifications' | 'settings' | 'profile' | null
  >(null);
  const [showPostMeetingModal, setShowPostMeetingModal] = createSignal(false);
  const [activeCadence, setActiveCadence] = createSignal<CadenceWithOccurrences | null>(null);

  // Complete task confirmation modal state
  const [showCompleteConfirm, setShowCompleteConfirm] = createSignal(false);
  const [pendingCompleteThreat, setPendingCompleteThreat] = createSignal<Threat | null>(null);
  const [hasSessionForToday, setHasSessionForToday] = createSignal(false);

  // Reschedule task modal state
  const [showRescheduleModal, setShowRescheduleModal] = createSignal(false);
  const [pendingRescheduleThreat, setPendingRescheduleThreat] = createSignal<Threat | null>(null);

  // Check if user has AI access (either via own API key OR tempo_extras subscription)
  const [hasAIAccess, setHasAIAccess] = createSignal(
    ApiConfigService.hasApiKey() || canUseTempoAI().allowed
  );

  // Notification state for tab badges
  const [notifications, setNotifications] = createSignal<NotificationState>({
    sessions: { count: 0, hasUrgent: false, scheduledForToday: 0, overdueSessions: 0 },
    queue: { count: 0, hasOverdue: false, overdueCount: 0 },
    ledger: { count: 0, hasOverdue: false, overdueCount: 0, dueTodayCount: 0 },
  });

  // Handle post-purchase success (user returning from Stripe checkout)
  const [showPurchaseSuccess, setShowPurchaseSuccess] = createSignal(false);
  usePurchaseSuccess({
    onSuccess: () => {
      logger.billing.info('Tempo Extras purchase completed successfully');
      setShowPurchaseSuccess(true);
      // Auto-hide after 5 seconds
      setTimeout(() => setShowPurchaseSuccess(false), 5000);
    },
  });

  // Load notification state
  const refreshNotifications = async () => {
    const state = await TempoNotificationService.getNotificationState();
    setNotifications(state);
  };

  // Load notifications on mount, run migrations, and initialize sync
  onMount(async () => {
    // Initialize sync manager for cross-device sync (on-demand, not at login).
    // SyncManager.init() is idempotent and awaitable - safe if already called
    // from useTempoSync().
    //
    // Local-first: We do NOT show a blocking overlay during initial sync.
    // The app starts immediately with empty/default local data. If this is
    // a fresh device with server data, it will merge in the background.
    // Push guards in SyncManager prevent empty local state from overwriting
    // server data during the initial sync window.
    const syncManager = getTempoSyncManager();
    if (syncManager) {
      syncManager.init().catch((err) => {
        logger.sync.warn('Tempo sync init failed:', err);
      });
    }

    // Run task migration (will no-op if already done)
    await migrateTasksToQueue();

    // Auto-archive one-time events that have passed their end-of-day deadline
    const archivedCount = await LedgerService.archiveCompletedOneTimeEvents();
    if (archivedCount > 0) {
      logger.tasks.info(`Auto-archived ${archivedCount} completed one-time event(s)`);
    }

    // Then refresh notifications
    refreshNotifications();
  });

  // Warn user before leaving the page if a timer is actively running
  // Uses synchronous localStorage check for beforeunload compatibility
  const handleBeforeUnload = (e: BeforeUnloadEvent) => {
    const activeTimer = activeSessionService.getActiveTimer();
    if (activeTimer && activeTimer.isRunning) {
      e.preventDefault();
      // Modern browsers ignore custom messages, but returnValue must be set
      e.returnValue = '';
    }
  };

  window.addEventListener('beforeunload', handleBeforeUnload);
  onCleanup(() => {
    window.removeEventListener('beforeunload', handleBeforeUnload);
  });

  // Navigate to default tab on initial load (when at /tempo root or /tempo/braindump when feature disabled)
  createEffect(() => {
    const path = location.pathname;
    const createEnabled = isTempoCreateEnabled();

    // Redirect /tempo/braindump to /tempo/queue when feature is disabled
    if (!createEnabled && (path === '/tempo/braindump' || path === '/tempo/braindump/')) {
      navigate({ to: '/tempo/queue', ...{ replace: true } });
      return;
    }

    if (path === '/tempo' || path === '/tempo/') {
      const defaultTab = TempoSettingsService.getDefaultTab();

      // If default tab is 'tasks' but feature is disabled, fall back to 'backlog'
      const effectiveDefault = defaultTab === 'tasks' && !createEnabled ? 'backlog' : defaultTab;

      const tabRoutes: Record<string, string> = {
        tasks: '/tempo/braindump',
        sessions: '/tempo/sessions',
        backlog: '/tempo/queue',
        ledger: '/tempo/ledger',
      };
      navigate(tabRoutes[effectiveDefault] || '/tempo/queue', { replace: true });
    }
  });

  // Determine active tab from current route (define BEFORE effects that use it)
  const activeTab = createMemo(() => {
    const path = location.pathname;
    if (path.includes('/braindump')) return 'tasks';
    if (path.includes('/sessions')) return 'sessions';
    if (path.includes('/queue')) return 'backlog';
    if (path.includes('/ledger')) return 'ledger';
    if (path.includes('/insights')) return 'insights';
    return 'backlog'; // Default to queue
  });

  // Refresh notifications when tab changes
  createEffect(() => {
    // Track activeTab to trigger refresh on tab change
    const _tab = activeTab();
    // Use untrack to prevent refreshNotifications from creating reactive dependencies
    // that could cause infinite recursion
    untrack(() => refreshNotifications());
  });

  // Check if we're viewing a specific session
  const isViewingSession = createMemo(() => {
    return location.pathname.includes('/sessions/') && params.date;
  });

  const handleTasksProcessed = (
    stories: { tasks: { isFrog?: boolean; duration?: number }[]; estimatedDuration?: number }[]
  ) => {
    const totalTasks = stories.reduce((acc, story) => acc + story.tasks.length, 0);
    const totalDuration = stories.reduce((acc, story) => {
      // Ensure we're using the correct duration field and handling potential undefined values
      const storyDuration =
        story.estimatedDuration ||
        story.tasks.reduce((taskSum: number, task) => taskSum + (task.duration || 0), 0) ||
        0;
      return acc + storyDuration;
    }, 0);
    const totalFrogs = stories.reduce(
      (acc, story) => acc + story.tasks.filter((task) => task.isFrog).length,
      0
    );

    setStats({
      totalTasks,
      totalDuration: Math.round(totalDuration), // Ensure integer duration
      totalStories: stories.length,
      totalFrogs,
    });
  };

  const handleSettingsSave = () => {
    setHasAIAccess(ApiConfigService.hasApiKey() || canUseTempoAI().allowed);
  };

  const handleNotificationCenterOpen = () => {
    setShowNotificationCenter(true);
  };

  const handleNotificationCenterClose = () => {
    setShowNotificationCenter(false);
    setMobileOpenDrawer(null);
  };

  const handleThreatAction = async (threat: Threat, action: string) => {
    const actionPayload = threat.actions.find((a) => a.action === action)?.payload;

    switch (action) {
      case 'join': {
        const url = actionPayload?.url as string | undefined;
        if (url) {
          window.open(url, '_blank');
        }
        break;
      }

      case 'add-notes': {
        // Load the cadence and open post-meeting modal
        const cadences = await occurrenceService.getTodaysCadences();
        const cadence = cadences.find((c) => c.id === threat.sourceId);
        if (cadence) {
          setActiveCadence(cadence);
          setShowPostMeetingModal(true);
        }
        break;
      }

      case 'open': {
        // Handle opening different source types
        if (threat.type === 'session-incomplete') {
          const sessionDate = actionPayload?.date as string | undefined;
          if (sessionDate) {
            // Navigate to the session view for that date
            navigate({ to: `/tempo/sessions/${sessionDate}` });
          }
        } else if (threat.sourceType === 'entry') {
          // Navigate to ledger entry
          navigate({ to: `/tempo/ledger/${threat.sourceId}` });
        } else if (threat.sourceType === 'task') {
          // Navigate to queue (task is there)
          navigate({ to: '/tempo/queue' });
        }
        break;
      }

      case 'complete': {
        // Show confirmation modal before completing
        if (threat.sourceType === 'task') {
          // Check if session exists for today
          const sessionService = new SessionStorageService();
          const todaySession = await sessionService.getSession(getLocalToday());
          setHasSessionForToday(!!todaySession);
          setPendingCompleteThreat(threat);
          setShowCompleteConfirm(true);
          // Don't close notification center yet - let the confirm handler do it
          return;
        }
        break;
      }

      case 'reschedule': {
        if (threat.sourceType === 'task') {
          setPendingRescheduleThreat(threat);
          setShowRescheduleModal(true);
          // Don't close notification center yet - let the reschedule handler do it
          return;
        }
        break;
      }

      case 'snooze': {
        const minutes = (actionPayload?.minutes as number) || 5;
        threatAggregationService.snoozeThreat(threat.id, minutes);
        break;
      }

      case 'dismiss': {
        threatAggregationService.dismissThreat(threat.id);
        break;
      }
    }

    setShowNotificationCenter(false);
    setMobileOpenDrawer(null);
  };

  const handleConfirmCompleteTask = async () => {
    const threat = pendingCompleteThreat();
    if (!threat || threat.sourceType !== 'task') {
      setShowCompleteConfirm(false);
      setPendingCompleteThreat(null);
      return;
    }

    const log = logger.create('CompleteTask');

    try {
      // Get the task from the queue
      const task = await QueueService.getTaskById(threat.sourceId);
      if (!task) {
        log.error('Task not found', { taskId: threat.sourceId });
        tempoToast.error('Task not found');
        setShowCompleteConfirm(false);
        setPendingCompleteThreat(null);
        setShowNotificationCenter(false);
        return;
      }

      const today = getLocalToday();
      const sessionService = new SessionStorageService();
      const existingSession = await sessionService.getSession(today);

      // Create a completed focus block for this task
      const completedStoryBlock = {
        id: `story-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        title: task.title,
        totalDuration: task.duration,
        progress: 100,
        taskIds: [task.id],
        timeBoxes: [
          {
            type: 'work' as const,
            duration: task.duration,
            status: 'completed' as const,
            actualDuration: task.duration,
            tasks: task.description
              ? [
                  {
                    title: task.description,
                    duration: 0,
                    status: 'completed' as const,
                  },
                ]
              : undefined,
          },
        ],
      };

      if (existingSession) {
        // Add to existing session
        const updatedStoryBlocks = [...existingSession.storyBlocks, completedStoryBlock];

        await sessionService.updateSessionMetadata(today, {
          storyBlocks: updatedStoryBlocks,
          totalDuration: existingSession.totalDuration + task.duration,
        });

        log.info('Added completed task to existing session', {
          taskId: task.id,
          taskTitle: task.title,
          sessionDate: today,
        });

        tempoToast.success(`Completed "${task.title}" - added to today's session`);
      } else {
        // Create new session with this completed task
        await sessionService.createSession({
          date: today,
          storyBlocks: [completedStoryBlock],
          totalDuration: task.duration,
          status: 'in-progress',
        });

        log.info('Created new session with completed task', {
          taskId: task.id,
          taskTitle: task.title,
          sessionDate: today,
        });

        tempoToast.success(`Completed "${task.title}" - created today's session`);
      }

      // Mark the queue task as completed - MUST succeed before dismissing threat
      await QueueService.updateTask(threat.sourceId, {
        status: 'completed',
        completedAt: new Date().toISOString(),
      });

      // Only dismiss threat if all operations succeeded
      threatAggregationService.dismissThreat(threat.id);

      // Refresh notifications
      refreshNotifications();

      // Close modals on success
      setShowCompleteConfirm(false);
      setPendingCompleteThreat(null);
      setShowNotificationCenter(false);
    } catch (error) {
      log.error('Failed to complete task', error);
      tempoToast.error('Failed to complete task');
      // Keep modals open so user can see error and retry
      setShowCompleteConfirm(false);
      setPendingCompleteThreat(null);
    }
  };

  const handleCancelCompleteTask = () => {
    setShowCompleteConfirm(false);
    setPendingCompleteThreat(null);
  };

  const handleConfirmReschedule = async (newDueDate: string) => {
    const threat = pendingRescheduleThreat();
    if (!threat || threat.sourceType !== 'task') {
      setShowRescheduleModal(false);
      setPendingRescheduleThreat(null);
      return;
    }

    const log = logger.create('RescheduleTask');

    try {
      await QueueService.setDueDate(threat.sourceId, newDueDate);
      threatAggregationService.dismissThreat(threat.id);
      refreshNotifications();
      tempoToast.success(`Rescheduled "${threat.title}" to ${newDueDate}`);
      log.info('Task rescheduled from notification center', {
        taskId: threat.sourceId,
        taskTitle: threat.title,
        newDueDate,
      });
    } catch (error) {
      log.error('Failed to reschedule task', error);
      tempoToast.error('Failed to reschedule task');
    } finally {
      setShowRescheduleModal(false);
      setPendingRescheduleThreat(null);
      setShowNotificationCenter(false);
      setMobileOpenDrawer(null);
    }
  };

  const handleCancelReschedule = () => {
    setShowRescheduleModal(false);
    setPendingRescheduleThreat(null);
  };

  const handleCadenceClick = (cadence: CadenceWithOccurrences) => {
    setActiveCadence(cadence);
    setShowPostMeetingModal(true);
    setShowNotificationCenter(false);
  };

  const handlePostMeetingSave = async (
    occurrence: Omit<EventOccurrence, 'id' | 'loggedAt'>,
    followUpTexts: string[]
  ) => {
    const cadence = activeCadence();
    if (!cadence) {
      setShowPostMeetingModal(false);
      setActiveCadence(null);
      return;
    }

    // Create Queue tasks for each follow-up
    const createdTaskIds: string[] = [];
    if (followUpTexts.length > 0) {
      const log = logger.create('PostMeetingSave');
      log.info('Creating follow-up tasks', {
        cadenceId: cadence.id,
        cadenceName: cadence.name,
        count: followUpTexts.length,
      });

      for (const text of followUpTexts) {
        try {
          const task = await QueueService.createTask({
            title: text,
            duration: 25, // Default duration for follow-up tasks
            priority: 'medium',
            source: {
              type: 'cadence-followup',
              cadenceId: cadence.id,
              cadenceName: cadence.name,
              occurrenceDate: occurrence.date,
              extractedAt: new Date().toISOString(),
            },
          });
          createdTaskIds.push(task.id);
          log.debug('Created follow-up task', { taskId: task.id, title: text });
        } catch (error) {
          log.error('Failed to create follow-up task', { text, error });
        }
      }
    }

    // Update occurrence with created task IDs
    const occurrenceWithTaskIds: Omit<EventOccurrence, 'id' | 'loggedAt'> = {
      ...occurrence,
      followUpTaskIds: createdTaskIds,
    };

    await occurrenceService.logOccurrence(cadence.id, occurrenceWithTaskIds);

    // Refresh notifications to show new tasks
    refreshNotifications();

    setShowPostMeetingModal(false);
    setActiveCadence(null);
  };

  const handleTabChange = (tabId: string | TempoTabId) => {
    if (tabId === 'tasks' || tabId === 'braindump') {
      navigate({ to: '/tempo/braindump' });
    } else if (tabId === 'sessions') {
      navigate({ to: '/tempo/sessions' });
    } else if (tabId === 'backlog' || tabId === 'queue') {
      navigate({ to: '/tempo/queue' });
    } else if (tabId === 'ledger') {
      navigate({ to: '/tempo/ledger' });
    } else if (tabId === 'insights') {
      navigate({ to: '/tempo/insights' });
    }
  };

  // Build tabs with dynamic badge data
  // Tab order: Queue -> Braindump (when enabled) -> Sessions -> Ledger -> Your Tempo
  const tabs = createMemo((): Tab[] => {
    const notifs = notifications();
    const createEnabled = isTempoCreateEnabled();

    const tabList: Tab[] = [
      {
        id: 'backlog',
        label: 'The Queue',
        badge:
          notifs.queue.count > 0
            ? {
                count: notifs.queue.count,
                variant: notifs.queue.hasOverdue ? 'warning' : 'default',
              }
            : undefined,
      },
    ];

    // Add Braindump tab in second position when feature is enabled
    if (createEnabled) {
      const hasAccess = hasAIAccess();
      tabList.push({
        id: 'tasks',
        label: 'Braindump',
        icon: !hasAccess ? () => <Lock size={16} /> : undefined,
        tooltip: !hasAccess ? 'Configure API key or subscribe to use AI features' : undefined,
      });
    }

    // Add remaining tabs
    tabList.push(
      {
        id: 'sessions',
        label: 'Your Sessions',
        dataOnboardingId: 'tempo-tab-sessions',
        badge:
          notifs.sessions.count > 0
            ? {
                count: notifs.sessions.count,
                variant: notifs.sessions.hasUrgent ? 'urgent' : 'default',
              }
            : undefined,
      },
      {
        id: 'ledger',
        label: 'The Ledger',
        badge:
          notifs.ledger.count > 0
            ? {
                count: notifs.ledger.count,
                variant: notifs.ledger.hasOverdue ? 'urgent' : 'default',
              }
            : undefined,
      },
      {
        id: 'insights',
        label: 'Your Tempo',
      }
    );

    return tabList;
  });

  return (
    <MobileMenuProvider>
      {/* Purchase Success Toast */}
      <Show when={showPurchaseSuccess()}>
        <div
          style={{
            position: 'fixed',
            top: '80px',
            right: '24px',
            background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
            color: 'white',
            padding: '16px 20px',
            'border-radius': '12px',
            'box-shadow': '0 8px 24px rgba(0, 0, 0, 0.3)',
            'font-family': tempoDesign.typography.fontFamily,
            'font-size': '14px',
            'font-weight': '500',
            'z-index': 10000,
            display: 'flex',
            'align-items': 'center',
            gap: '10px',
            animation: 'slideInRight 0.3s ease',
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span>Tempo Extras activated! AI features are now available.</span>
          <button
            onClick={() => setShowPurchaseSuccess(false)}
            style={{
              background: 'rgba(255,255,255,0.2)',
              border: 'none',
              color: 'white',
              cursor: 'pointer',
              padding: '4px',
              'border-radius': '4px',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              'margin-left': '8px',
            }}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      </Show>
      <style>{`
        @keyframes slideInRight {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
      `}</style>

      {/* Mobile Header */}
      <TempoMobileHeader
        notificationCount={
          notifications().sessions.count +
          notifications().queue.count +
          notifications().ledger.count
        }
        onNotificationClick={() => {
          // Close any open drawer first
          setShowSettings(false);
          setShowProfile(false);
          setShowNotificationCenter(false);
          // Toggle: if already open, close it; otherwise open it
          if (mobileOpenDrawer() === 'notifications') {
            setMobileOpenDrawer(null);
          } else {
            setMobileOpenDrawer('notifications');
            setShowNotificationCenter(true);
          }
        }}
        onSettingsClick={() => {
          // Close any open drawer first
          setShowNotificationCenter(false);
          setShowProfile(false);
          setShowSettings(false);
          // Toggle: if already open, close it; otherwise open it
          if (mobileOpenDrawer() === 'settings') {
            setMobileOpenDrawer(null);
          } else {
            setMobileOpenDrawer('settings');
            setShowSettings(true);
          }
        }}
        onProfileClick={() => {
          // Close any open drawer first
          setShowNotificationCenter(false);
          setShowSettings(false);
          setShowProfile(false);
          // Toggle: if already open, close it; otherwise open it
          if (mobileOpenDrawer() === 'profile') {
            setMobileOpenDrawer(null);
          } else {
            setMobileOpenDrawer('profile');
            setShowProfile(true);
          }
        }}
        openDrawer={mobileOpenDrawer()}
        breadcrumb={
          activeTab() === 'backlog'
            ? 'The Queue'
            : activeTab() === 'sessions'
              ? 'Sessions'
              : activeTab() === 'ledger'
                ? 'The Ledger'
                : activeTab() === 'insights'
                  ? 'Your Tempo'
                  : activeTab() === 'tasks'
                    ? 'Braindump'
                    : 'Tempo'
        }
      />

      {/* Mobile Drawer */}
      <TempoMobileDrawer
        activeTab={activeTab() === 'tasks' ? 'braindump' : activeTab()}
        onNavigate={handleTabChange}
        braindumpEnabled={isTempoCreateEnabled()}
      />

      <main
        class="tempo-main"
        style={{
          'max-width': isMobile() ? '100%' : '1280px',
          margin: '0 auto',
          padding: isMobile()
            ? `${TEMPO_MOBILE_HEADER_HEIGHT} 16px ${TEMPO_BOTTOM_NAV_HEIGHT} 16px`
            : '24px',
          'font-family': tempoDesign.typography.fontFamily,
          // Transparent background to allow aurora effects through
          background: 'transparent',
          color: tempoDesign.colors.foreground,
          width: isMobile() ? '100%' : 'auto',
          'box-sizing': 'border-box',
          display: 'flex',
          'flex-direction': 'column',
          // Mobile: Grow to fill space between fixed header and bottom nav
          // Do NOT set a fixed height — let content push height naturally so
          // the background fills to the bottom without an abrupt cutoff.
          'min-height': isMobile()
            ? `calc(100dvh - ${TEMPO_MOBILE_HEADER_HEIGHT} - ${TEMPO_BOTTOM_NAV_HEIGHT})`
            : '100vh',
          // Mobile: clip horizontal to kill the white scrollbar line; desktop: let content breathe
          'overflow-x': isMobile() ? 'hidden' : 'visible',
          'overflow-y': isMobile() ? 'auto' : 'visible',
          '-webkit-overflow-scrolling': 'touch',
          // Ensure proper stacking context
          position: 'relative',
          'z-index': 1,
        }}
      >
        {/* Desktop Header - Hidden on Mobile */}
        <Show when={!isMobile()}>
          <header
            class="tempo-header"
            style={{
              'margin-bottom': '32px',
              'padding-bottom': '24px',
              'border-bottom': `1px solid ${tempoDesign.colors.border}`,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
            }}
          >
            {/* Left side: Logo + Premium badge */}
            <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
              <AppMenuTrigger>
                <TempoLogo size={48} />
              </AppMenuTrigger>

              {/* Inline Premium Badge - only show if user has extras */}
              <Show when={auth.hasAppExtras('tempo')}>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '6px',
                    padding: '4px 10px',
                    background: `${tempoDesign.colors.primary}15`,
                    border: `1px solid ${tempoDesign.colors.primary}30`,
                    'border-radius': '16px',
                  }}
                  title="Tempo Extras Active - You have access to premium AI features"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill={tempoDesign.colors.primary}>
                    <path d="M12 0L14.472 9.528L24 12L14.472 14.472L12 24L9.528 14.472L0 12L9.528 9.528L12 0Z" />
                  </svg>
                  <span
                    style={{
                      'font-size': '11px',
                      'font-weight': '600',
                      color: tempoDesign.colors.primary,
                      'letter-spacing': '0.3px',
                    }}
                  >
                    Extras
                  </span>
                </div>
              </Show>
            </div>

            {/* Right side: Notification Bell, Profile and Settings buttons */}
            <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
              {/* Notification Bell */}
              <NotificationBell onClick={handleNotificationCenterOpen} />

              {/* Profile button - navigates to /settings */}
              <ProfileBadges
                isAuthenticated={auth.isAuthenticated()}
                hasExtras={auth.hasAppExtras('tempo')}
                isTacoClub={auth.isTacoClubMember()}
                size={40}
              >
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowProfile(true)}
                  style={{
                    height: '40px',
                    width: '40px',
                    'border-radius': tempoDesign.radius.full,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                  }}
                  title="Profile"
                >
                  <User size={20} />
                </Button>
              </ProfileBadges>

              {/* Settings button - opens Tempo-specific settings sidebar */}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowSettings(true)}
                style={{
                  height: '40px',
                  width: '40px',
                  'border-radius': tempoDesign.radius.full,
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                }}
                title="Tempo Settings (API Configuration)"
              >
                <Gear size={20} />
              </Button>
            </div>
          </header>
        </Show>

        {/* Settings Sidebar */}
        <SettingsSidebar
          isOpen={showSettings()}
          onClose={() => {
            setShowSettings(false);
            setMobileOpenDrawer(null);
          }}
          onSave={handleSettingsSave}
        />

        {/* Profile Sidebar */}
        <ProfileSidebar
          isOpen={showProfile()}
          onClose={() => {
            setShowProfile(false);
            setMobileOpenDrawer(null);
          }}
        />

        {/* Notification Center */}
        <NotificationCenter
          isOpen={showNotificationCenter()}
          onClose={handleNotificationCenterClose}
          onThreatAction={handleThreatAction}
          onCadenceClick={handleCadenceClick}
        />

        {/* Post-Meeting Modal */}
        <PostMeetingModal
          isOpen={showPostMeetingModal()}
          cadence={activeCadence()}
          onClose={() => {
            setShowPostMeetingModal(false);
            setActiveCadence(null);
          }}
          onSave={handlePostMeetingSave}
        />

        {/* Complete Task Confirmation Modal */}
        <CompleteTaskConfirmModal
          isOpen={showCompleteConfirm()}
          taskTitle={pendingCompleteThreat()?.title || ''}
          hasExistingSession={hasSessionForToday()}
          onConfirm={handleConfirmCompleteTask}
          onCancel={handleCancelCompleteTask}
        />

        {/* Reschedule Task Modal */}
        <RescheduleTaskModal
          isOpen={showRescheduleModal()}
          taskTitle={pendingRescheduleThreat()?.title || ''}
          onConfirm={handleConfirmReschedule}
          onCancel={handleCancelReschedule}
        />

        {/* AI Access Warning - Only show if user has NO access (no API key AND no subscription) */}
        <Show when={!hasAIAccess()}>
          <div
            style={{
              'background-color': `${tempoDesign.colors.amber[600]}10`,
              border: `1px solid ${tempoDesign.colors.amber[600]}30`,
              'border-radius': tempoDesign.radius.lg,
              padding: '12px 16px',
              'margin-bottom': '16px',
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.amber[700],
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              gap: '12px',
            }}
          >
            <span>Please configure your Claude API key in settings to use Tempo</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowSettings(true)}
              style={{
                color: tempoDesign.colors.amber[600],
                'text-decoration': 'underline',
                'white-space': 'nowrap',
              }}
            >
              Configure Now
            </Button>
          </div>
        </Show>

        {/* Active Session Banner - shows when a timer is running and user navigated away */}
        <ActiveSessionBanner />

        {/* Meeting Transition Banner - shows when a meeting is approaching */}
        <MeetingTransitionBanner
          onStartMeeting={async (cadence) => {
            // Navigate to today's session to start the meeting timer
            const today = getLocalToday();
            const sessionService = new SessionStorageService();
            const existingSession = await sessionService.getSession(today);

            if (existingSession) {
              // Has session - navigate to it, user can pause work and start meeting
              navigate({ to: `/tempo/sessions/${today}` });
              tempoToast.info(`Navigate to your session to start "${cadence.name}" meeting timer`);
            } else {
              // No session for today - open the cadence in Ledger to add notes
              navigate({ to: `/tempo/ledger/${cadence.id}` });
              tempoToast.info(`Opening "${cadence.name}" - you can add meeting notes here`);
            }
          }}
          onDismiss={(cadenceId) => {
            logger.tasks.debug(`Meeting reminder dismissed for cadence ${cadenceId}`);
          }}
        />

        {/* Tab Navigation - Only show on desktop when not viewing a session */}
        <Show when={!isViewingSession() && !isMobile()}>
          <Tabs tabs={tabs()} defaultTab={activeTab()} onChange={handleTabChange} />
        </Show>

        {/* Content Area — wrapped in onboarding provider */}
        <TempoOnboardingProvider currentRoute={location.pathname}>
          {/* Content Container */}
          <div
            style={{
              flex: 1,
              display: 'flex',
              'flex-direction': 'column',
              width: '100%',
            }}
          >
            {/* Tab order: Queue (default) -> Sessions -> Ledger -> Tasks (feature-flagged) */}
            <Show
              when={isViewingSession()}
              fallback={
                <Show
                  when={activeTab() === 'backlog'}
                  fallback={
                    <Show
                      when={activeTab() === 'sessions'}
                      fallback={
                        <Show
                          when={activeTab() === 'ledger'}
                          fallback={
                            <Show
                              when={activeTab() === 'insights'}
                              fallback={
                                /* Create Tasks View (feature-flagged) */
                                <Show when={isTempoCreateEnabled() && activeTab() === 'tasks'}>
                                  <Grid
                                    columns={1}
                                    columnsMd={12}
                                    gap={isMobile() ? 'lg' : 'xl'}
                                    style={{
                                      'margin-top': isMobile() ? '0' : '24px',
                                      padding: isMobile() ? '16px' : '0',
                                    }}
                                  >
                                    <Col spanMd={7}>
                                      <BrainDump
                                        onTasksProcessed={handleTasksProcessed}
                                        onOpenSettings={() => setShowSettings(true)}
                                      />
                                    </Col>

                                    <Col spanMd={5} hiddenMd={stats().totalTasks === 0}>
                                      <Show when={stats().totalTasks > 0 && !isMobile()}>
                                        <div
                                          style={{
                                            'border-radius': tempoDesign.radius.lg,
                                            border: `1px solid ${tempoDesign.colors.cardBorder}`,
                                            background: tempoDesign.colors.card,
                                            'box-shadow': tempoDesign.shadows.sm,
                                            height: 'fit-content',
                                          }}
                                        >
                                          {/* Header */}
                                          <div style={{ padding: '24px 24px 8px' }}>
                                            <h3
                                              style={{
                                                'font-size': tempoDesign.typography.sizes.lg,
                                                'font-weight':
                                                  tempoDesign.typography.weights.medium,
                                                margin: 0,
                                                color: tempoDesign.colors.foreground,
                                              }}
                                            >
                                              Session Preview
                                            </h3>
                                          </div>

                                          {/* Content */}
                                          <div style={{ padding: '24px 24px', 'padding-top': 0 }}>
                                            <Column as="dl" gap="lg">
                                              <Row
                                                justify="space-between"
                                                align="baseline"
                                                wrap={false}
                                              >
                                                <dt
                                                  style={{
                                                    color: tempoDesign.colors.mutedForeground,
                                                    'font-size': tempoDesign.typography.sizes.sm,
                                                  }}
                                                >
                                                  Tasks
                                                </dt>
                                                <dd
                                                  style={{
                                                    'font-size':
                                                      tempoDesign.typography.sizes['2xl'],
                                                    'font-weight':
                                                      tempoDesign.typography.weights.medium,
                                                    margin: 0,
                                                  }}
                                                >
                                                  {stats().totalTasks}
                                                </dd>
                                              </Row>
                                              <Row
                                                justify="space-between"
                                                align="baseline"
                                                wrap={false}
                                              >
                                                <dt
                                                  style={{
                                                    color: tempoDesign.colors.mutedForeground,
                                                    'font-size': tempoDesign.typography.sizes.sm,
                                                  }}
                                                >
                                                  Estimated Time
                                                </dt>
                                                <dd
                                                  style={{
                                                    'font-size':
                                                      tempoDesign.typography.sizes['2xl'],
                                                    'font-weight':
                                                      tempoDesign.typography.weights.medium,
                                                    margin: 0,
                                                  }}
                                                >
                                                  {stats().totalDuration > 59
                                                    ? `${Math.floor(stats().totalDuration / 60)}h ${stats().totalDuration % 60}m`
                                                    : `${stats().totalDuration}m`}
                                                </dd>
                                              </Row>
                                              <Row
                                                justify="space-between"
                                                align="baseline"
                                                wrap={false}
                                              >
                                                <dt
                                                  style={{
                                                    color: tempoDesign.colors.mutedForeground,
                                                    'font-size': tempoDesign.typography.sizes.sm,
                                                  }}
                                                >
                                                  Focus Stories
                                                </dt>
                                                <dd
                                                  style={{
                                                    'font-size':
                                                      tempoDesign.typography.sizes['2xl'],
                                                    'font-weight':
                                                      tempoDesign.typography.weights.medium,
                                                    margin: 0,
                                                  }}
                                                >
                                                  {stats().totalStories}
                                                </dd>
                                              </Row>
                                              <Show when={stats().totalFrogs > 0}>
                                                <Row
                                                  justify="space-between"
                                                  align="baseline"
                                                  wrap={false}
                                                >
                                                  <Row
                                                    as="dt"
                                                    gap="xs"
                                                    align="center"
                                                    wrap={false}
                                                    style={{
                                                      color: tempoDesign.colors.mutedForeground,
                                                      'font-size': tempoDesign.typography.sizes.sm,
                                                    }}
                                                  >
                                                    <span>Frogs</span>
                                                  </Row>
                                                  <dd
                                                    style={{
                                                      'font-size':
                                                        tempoDesign.typography.sizes['2xl'],
                                                      'font-weight':
                                                        tempoDesign.typography.weights.medium,
                                                      color: tempoDesign.colors.primary,
                                                      margin: 0,
                                                    }}
                                                  >
                                                    {stats().totalFrogs}
                                                  </dd>
                                                </Row>
                                              </Show>
                                            </Column>
                                          </div>
                                        </div>
                                      </Show>
                                    </Col>
                                  </Grid>
                                </Show>
                              }
                            >
                              {/* Your Tempo / Insights View */}
                              <div
                                style={{
                                  'margin-top': isMobile() ? '0' : '24px',
                                  padding: isMobile() ? '16px' : '0',
                                  width: '100%',
                                  'box-sizing': 'border-box',
                                  flex: 1,
                                }}
                              >
                                <YourTempoDashboard />
                              </div>
                            </Show>
                          }
                        >
                          {/* The Ledger View */}
                          <div
                            style={{
                              'margin-top': isMobile() ? '0' : '24px',
                              padding: isMobile() ? '16px' : '0',
                              width: '100%',
                              'box-sizing': 'border-box',
                              flex: 1,
                            }}
                          >
                            <LedgerView />
                          </div>
                        </Show>
                      }
                    >
                      {/* Sessions View */}
                      <div
                        style={{
                          'margin-top': isMobile() ? '0' : '24px',
                          padding: isMobile() ? '16px' : '0',
                          width: '100%',
                          'box-sizing': 'border-box',
                          flex: 1,
                          display: 'flex',
                          'flex-direction': 'column',
                          gap: '16px',
                        }}
                      >
                        <SessionsList />
                      </div>
                    </Show>
                  }
                >
                  {/* The Queue View (default) */}
                  <div
                    style={{
                      'margin-top': isMobile() ? '0' : '24px',
                      padding: isMobile() ? '16px' : '0',
                      width: '100%',
                      'box-sizing': 'border-box',
                      flex: 1,
                    }}
                  >
                    <QueueView />
                  </div>
                </Show>
              }
            >
              {/* Session View */}
              <div
                style={{
                  'margin-top': isMobile() ? '0' : '24px',
                  padding: isMobile() ? '16px' : '0',
                  width: '100%',
                  'box-sizing': 'border-box',
                  flex: 1,
                  display: 'flex',
                  'flex-direction': 'column',
                }}
              >
                <SessionView />
              </div>
            </Show>
          </div>
        </TempoOnboardingProvider>
      </main>

      {/* Mobile Bottom Navigation */}
      <TempoBottomNav
        activeTab={activeTab() === 'tasks' ? 'braindump' : (activeTab() as TempoTabId)}
        onTabChange={handleTabChange}
        braindumpEnabled={isTempoCreateEnabled()}
        badges={{
          queue: notifications().queue.count,
          sessions: notifications().sessions.count,
          ledger: notifications().ledger.count,
        }}
      />

      <TempoToastContainer />
    </MobileMenuProvider>
  );
};
