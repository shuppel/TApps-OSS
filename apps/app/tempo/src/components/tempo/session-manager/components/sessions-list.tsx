/**
 * SessionsList Component - S-Tier Design
 *
 * A clean, confident sessions dashboard. Each session card tells its story
 * at a glance without visual noise. The page breathes.
 *
 * Design Philosophy:
 * - Sessions are the content, not the chrome
 * - Status is communicated through subtle cues, not shouting
 * - Actions appear when needed, not always
 * - Information density without visual density
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  createEffect,
  createSignal,
  createMemo,
  For,
  Show,
  type Component as ComponentType,
} from 'solid-js';
import { useNavigate, useLocation } from '@tanstack/solid-router';
import { useMobile } from '../../../tenure/lib/use-mobile';
import { useOnboarding, ContextualHint, TEMPO_STEPS } from '../../onboarding';
import { format, isToday, isYesterday } from 'date-fns';
import {
  Calendar,
  ClockClockwise,
  CheckCircle,
  ArrowRight,
  Plus,
  PencilSimple,
  Trash,
  Warning,
  Archive,
  CalendarX,
  Timer,
  Target,
} from 'phosphor-solid';
import { Button } from '../../ui/button';
import { tempoDesign } from '../../theme/tempo-design';
import {
  auroraBackgroundStyle,
  auroraBackgroundStyleMobile,
  floatingOrbStyle,
  injectAuroraStyles,
  contentWrapperStyle,
} from '../../ui/aurora-effects';
import type { Session, SessionStatus } from '../../lib/types';
import { logger } from '@shared/auth';
import { useSessionCrud } from '../hooks/useSessionCrud';
import { SessionFormModal } from './SessionFormModal';
import { SessionDeleteModal } from './session-delete-modal';
import { SessionDuplicateModal } from './session-duplicate-modal';
import { SessionFilterBar } from './session-filter-bar';
import { SessionCloseoutModal } from './session-closeout-modal';
import { SessionLifecycleService } from '../../services/session-lifecycle.service';
import { TempoSettingsService } from '../../services/tempo-settings.service';
import { getLocalToday, parseLocalDate } from '../../lib/date-utils';

interface SessionsListProps {
  onSessionSelect?: (sessionId: string) => void;
}

// Status configuration
const STATUS_CONFIG: Record<
  SessionStatus,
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
  'in-progress': {
    label: 'In Progress',
    icon: ClockClockwise,
    color: tempoDesign.colors.primary,
    bgOpacity: '12',
  },
  incomplete: {
    label: 'Incomplete',
    icon: Warning,
    color: '#EF4444',
    bgOpacity: '12',
  },
  planned: {
    label: 'Planned',
    icon: Calendar,
    color: tempoDesign.colors.amber[600],
    bgOpacity: '12',
  },
  archived: {
    label: 'Archived',
    icon: Archive,
    color: tempoDesign.colors.mutedForeground,
    bgOpacity: '08',
  },
};

export const SessionsList: Component<SessionsListProps> = (_props) => {
  const navigate = useNavigate();
  const isMobile = useMobile();
  const { sessions, allSessions, loading, error, refreshSessions, filterByStatus } =
    useSessionCrud();
  const [hoveredCard, setHoveredCard] = createSignal<string | null>(null);

  // Modal state
  const [showCreateModal, setShowCreateModal] = createSignal(false);
  const [showEditModal, setShowEditModal] = createSignal(false);
  const [showDeleteModal, setShowDeleteModal] = createSignal(false);
  const [showDuplicateModal, setShowDuplicateModal] = createSignal(false);
  const [showCloseoutModal, setShowCloseoutModal] = createSignal(false);
  const [selectedSession, setSelectedSession] = createSignal<Session | null>(null);
  const [activeFilter, setActiveFilter] = createSignal<SessionStatus | 'all'>(
    TempoSettingsService.getDefaultSessionFilter()
  );

  const lifecycleService = new SessionLifecycleService();
  const location = useLocation();

  // Inject aurora animation styles
  createEffect(() => {
    injectAuroraStyles();
  });

  // Run auto-transitions on mount/navigation
  createEffect(() => {
    const _pathname = location.pathname;
    lifecycleService.runAutoTransitions().then(() => refreshSessions());
  });

  createEffect(() => {
    const initialFilter = TempoSettingsService.getDefaultSessionFilter();
    filterByStatus(initialFilter);
  });

  // Session counts
  const sessionCounts = createMemo(() => {
    const all = allSessions();
    return {
      all: all.filter((s) => s.status !== 'archived').length,
      planned: all.filter((s) => s.status === 'planned').length,
      'in-progress': all.filter((s) => s.status === 'in-progress').length,
      incomplete: all.filter((s) => s.status === 'incomplete').length,
      completed: all.filter((s) => s.status === 'completed').length,
      archived: all.filter((s) => s.status === 'archived').length,
    };
  });

  const overduePlannedSessions = createMemo(() => {
    const today = getLocalToday();
    return allSessions().filter((s) => s.status === 'planned' && s.date < today);
  });

  const needsAttentionCount = createMemo(() => {
    return sessionCounts().incomplete + overduePlannedSessions().length;
  });

  // Handlers
  const handleEdit = (session: Session) => {
    setSelectedSession(session);
    setShowEditModal(true);
  };

  const handleDelete = (session: Session) => {
    setSelectedSession(session);
    setShowDeleteModal(true);
  };

  const handleCloseout = (session: Session) => {
    setSelectedSession(session);
    setShowCloseoutModal(true);
  };

  const handleCloseoutComplete = () => {
    setShowCloseoutModal(false);
    setSelectedSession(null);
    refreshSessions();
  };

  const handleRescheduleToToday = async (session: Session) => {
    const today = getLocalToday();
    const todaySession = allSessions().find((s) => s.date === today);
    if (todaySession) {
      logger.tasks.warn('A session already exists for today. Please close out or delete it first.');
      return;
    }

    try {
      const { SessionStorageService } = await import('../../services/session-storage.service');
      const storageService = new SessionStorageService();
      await storageService.updateSessionMetadata(session.date, { date: today });
      refreshSessions();
    } catch (err) {
      logger.tasks.error('Failed to reschedule session:', err);
    }
  };

  const handleModalClose = () => {
    setSelectedSession(null);
    setShowEditModal(false);
    setShowDeleteModal(false);
    setShowDuplicateModal(false);
  };

  const handleFilterChange = (filter: SessionStatus | 'all') => {
    setActiveFilter(filter);
    filterByStatus(filter);
  };

  // Helpers
  const getDateLabel = (date: string) => {
    const sessionDate = parseLocalDate(date);
    if (isToday(sessionDate)) return 'Today';
    if (isYesterday(sessionDate)) return 'Yesterday';
    return format(sessionDate, 'EEEE, MMM d');
  };

  const calculateProgress = (session: Session) => {
    const totalTimeboxes = session.storyBlocks.reduce(
      (sum, block) => sum + block.timeBoxes.length,
      0
    );
    const completedTimeboxes = session.storyBlocks.reduce(
      (sum, block) => sum + block.timeBoxes.filter((tb) => tb.status === 'completed').length,
      0
    );
    return totalTimeboxes > 0 ? Math.round((completedTimeboxes / totalTimeboxes) * 100) : 0;
  };

  const formatDuration = (minutes: number) => {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hrs === 0) return `${mins}m`;
    if (mins === 0) return `${hrs}h`;
    return `${hrs}h ${mins}m`;
  };

  // Check if a session needs attention (incomplete or overdue planned)
  const needsAttention = (session: Session): 'incomplete' | 'overdue' | null => {
    if (session.status === 'incomplete') return 'incomplete';
    const today = getLocalToday();
    if (session.status === 'planned' && session.date < today) return 'overdue';
    return null;
  };

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: '24px',
        position: 'relative',
        // Mobile: Fill available height to ensure background extends
        flex: isMobile() ? '1' : '0 0 auto',
        'min-height': isMobile() ? '100%' : 'auto',
      }}
    >
      {/* Aurora Background - Subtle atmospheric gradient */}
      <div style={isMobile() ? auroraBackgroundStyleMobile : auroraBackgroundStyle} />

      {/* Floating orb for extra atmosphere */}
      <div style={floatingOrbStyle} />

      {/* Content wrapper with relative positioning */}
      <div style={contentWrapperStyle}>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            'justify-content': 'space-between',
            'align-items': 'center',
          }}
        >
          <div>
            {/* Title hidden on mobile - shown in header breadcrumb instead */}
            <Show when={!isMobile()}>
              <h1
                style={{
                  'font-size': '24px',
                  'font-weight': '600',
                  color: tempoDesign.colors.foreground,
                  margin: 0,
                  'letter-spacing': '-0.02em',
                }}
              >
                Sessions
              </h1>
            </Show>
            <p
              style={{
                'font-size': '14px',
                color: tempoDesign.colors.mutedForeground,
                margin: '4px 0 0 0',
              }}
            >
              {sessionCounts().all} total
              <Show when={needsAttentionCount() > 0}>
                <span style={{ color: '#EF4444', 'margin-left': '8px' }}>
                  {needsAttentionCount()} need attention
                </span>
              </Show>
            </p>
          </div>

          <div data-onboarding-id="tempo-new-session-btn">
            <Button
              onClick={() => setShowCreateModal(true)}
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                height: '40px',
                'padding-left': '16px',
                'padding-right': '16px',
                'font-size': '14px',
                'font-weight': '600',
                background: tempoDesign.colors.primary,
                color: '#FFFFFF',
                border: 'none',
                'border-radius': '10px',
              }}
            >
              <Plus size={18} weight="bold" />
              New Session
            </Button>
          </div>
        </div>

        {/* Filter Bar */}
        <div data-onboarding-id="tempo-session-filter-bar">
          <SessionFilterBar
            activeFilter={activeFilter()}
            sessionCounts={sessionCounts()}
            onFilterChange={handleFilterChange}
          />
        </div>

        {/* Loading State */}
        <Show when={loading()}>
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              padding: '64px 24px',
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            <div style={{ 'text-align': 'center' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  'border-radius': '50%',
                  border: `2px solid ${tempoDesign.colors.border}`,
                  'border-top-color': tempoDesign.colors.primary,
                  animation: 'spin 0.8s linear infinite',
                  margin: '0 auto 12px',
                }}
              />
              <span style={{ 'font-size': '14px' }}>Loading sessions...</span>
            </div>
          </div>
        </Show>

        {/* Error State */}
        <Show when={error()}>
          <div
            style={{
              padding: '20px',
              background: `#EF444410`,
              border: `1px solid #EF444430`,
              'border-radius': '12px',
              color: '#EF4444',
            }}
          >
            <p style={{ margin: 0, 'font-size': '14px' }}>
              Error loading sessions: {error()?.message || 'Unknown error'}
            </p>
          </div>
        </Show>

        {/* Empty State - enhanced with onboarding */}
        <Show when={!loading() && !error() && sessions().length === 0}>
          {(() => {
            const onboarding = useOnboarding();
            const showHint = () => onboarding?.shouldShowHint('sessions') ?? false;
            return (
              <Show
                when={showHint() && !isMobile()}
                fallback={
                  <div
                    style={{
                      display: 'flex',
                      'flex-direction': 'column',
                      'align-items': 'center',
                      'justify-content': 'center',
                      padding: '80px 24px',
                      'text-align': 'center',
                    }}
                  >
                    <div
                      style={{
                        width: '56px',
                        height: '56px',
                        'border-radius': '16px',
                        background: `${tempoDesign.colors.primary}15`,
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                        'margin-bottom': '16px',
                      }}
                    >
                      <Calendar size={28} color={tempoDesign.colors.primary} weight="duotone" />
                    </div>
                    <h2
                      style={{
                        'font-size': '18px',
                        'font-weight': '600',
                        color: tempoDesign.colors.foreground,
                        margin: '0 0 8px 0',
                      }}
                    >
                      No sessions yet
                    </h2>
                    <p
                      style={{
                        'font-size': '14px',
                        color: tempoDesign.colors.mutedForeground,
                        margin: 0,
                        'max-width': '280px',
                      }}
                    >
                      Create your first focus session to start tracking your productivity
                    </p>
                  </div>
                }
              >
                <ContextualHint
                  title="No Sessions Yet"
                  description="Focus sessions turn your tasks into timed work blocks. Create one to start — you pick the tasks, set the durations, and Tempo keeps you on track."
                  icon={() => () => (
                    <Calendar size={28} weight="duotone" color={tempoDesign.colors.primary} />
                  )}
                  ctaLabel="Create Session"
                  onCtaClick={() => setShowCreateModal(true)}
                  onDismiss={() => onboarding?.dismissStep(TEMPO_STEPS.SESSIONS_EMPTY_HINT)}
                  showSkipAll={true}
                  onSkipAll={() => onboarding?.skipAll()}
                />
              </Show>
            );
          })()}
        </Show>

        {/* Sessions List */}
        <div
          data-onboarding-id="tempo-session-list"
          style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}
        >
          <For each={sessions()}>
            {(session) => {
              const statusConfig = STATUS_CONFIG[session.status];
              const progress = calculateProgress(session);
              const sessionId = session.date;
              const isHovered = () => hoveredCard() === sessionId;
              const StatusIcon = statusConfig.icon;
              const attentionType = needsAttention(session);
              const attentionColor =
                attentionType === 'incomplete' ? '#EF4444' : tempoDesign.colors.amber[600];

              return (
                <div
                  onClick={() => navigate({ to: `/tempo/sessions/${sessionId}` })}
                  onMouseEnter={() => setHoveredCard(sessionId)}
                  onMouseLeave={() => setHoveredCard(null)}
                  style={{
                    background: tempoDesign.colors.card,
                    border: `1px solid ${isHovered() ? `${statusConfig.color}40` : tempoDesign.colors.border}`,
                    'border-left': attentionType
                      ? `3px solid ${attentionColor}`
                      : `1px solid ${isHovered() ? `${statusConfig.color}40` : tempoDesign.colors.border}`,
                    'border-radius': '14px',
                    padding: '20px',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    transform: isHovered() ? 'translateY(-1px)' : 'none',
                    'box-shadow': isHovered() ? `0 4px 20px ${statusConfig.color}15` : 'none',
                  }}
                >
                  {/* Top Row: Date + Status */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'flex-start',
                      'justify-content': 'space-between',
                      'margin-bottom': '16px',
                    }}
                  >
                    <div>
                      <h3
                        style={{
                          'font-size': '17px',
                          'font-weight': '600',
                          color: tempoDesign.colors.foreground,
                          margin: 0,
                          'letter-spacing': '-0.01em',
                        }}
                      >
                        {getDateLabel(session.date)}
                      </h3>
                      <p
                        style={{
                          'font-size': '13px',
                          color: tempoDesign.colors.mutedForeground,
                          margin: '4px 0 0 0',
                        }}
                      >
                        {format(parseLocalDate(session.date), 'MMMM d, yyyy')}
                      </p>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '6px',
                        padding: '6px 10px',
                        'border-radius': '8px',
                        background: `${statusConfig.color}${statusConfig.bgOpacity}`,
                      }}
                    >
                      <StatusIcon size={14} color={statusConfig.color} weight="fill" />
                      <span
                        style={{
                          'font-size': '12px',
                          'font-weight': '500',
                          color: statusConfig.color,
                        }}
                      >
                        {statusConfig.label}
                      </span>
                    </div>
                  </div>

                  {/* Stats Row */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '24px',
                      'margin-bottom': '16px',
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
                        {formatDuration(session.totalDuration)}
                      </span>
                    </div>

                    {/* Blocks */}
                    <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                      <Target size={16} color={tempoDesign.colors.mutedForeground} />
                      <span
                        style={{
                          'font-size': '14px',
                          'font-weight': '600',
                          'font-family': tempoDesign.typography.monoFamily,
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        {session.storyBlocks.length} blocks
                      </span>
                    </div>

                    {/* Progress */}
                    <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                      <span
                        style={{
                          'font-size': '14px',
                          'font-weight': '600',
                          'font-family': tempoDesign.typography.monoFamily,
                          color: statusConfig.color,
                        }}
                      >
                        {progress}%
                      </span>
                      <div
                        style={{
                          width: '60px',
                          height: '4px',
                          'border-radius': '2px',
                          background: tempoDesign.colors.secondary,
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            height: '100%',
                            width: `${progress}%`,
                            background: statusConfig.color,
                            'border-radius': '2px',
                            transition: 'width 0.3s ease',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Actions Row */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                    }}
                  >
                    {/* Quick Actions for sessions needing attention */}
                    <Show when={attentionType}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCloseout(session);
                        }}
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '6px',
                          height: '40px',
                          padding: '0 14px',
                          'font-size': '13px',
                          'font-weight': '500',
                          color: attentionColor,
                          background: `${attentionColor}12`,
                          border: `1px solid ${attentionColor}30`,
                          'border-radius': '8px',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        Close Out
                      </button>
                      <Show when={attentionType === 'overdue'}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRescheduleToToday(session);
                          }}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '6px',
                            height: '40px',
                            padding: '0 14px',
                            'font-size': '13px',
                            'font-weight': '500',
                            color: '#FFFFFF',
                            background: tempoDesign.colors.amber[600],
                            border: 'none',
                            'border-radius': '8px',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <CalendarX size={16} />
                          Move to Today
                        </button>
                      </Show>
                    </Show>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate({ to: `/tempo/sessions/${sessionId}` });
                      }}
                      style={{
                        flex: 1,
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                        gap: '8px',
                        height: '40px',
                        'font-size': '14px',
                        'font-weight': '600',
                        color: isHovered() ? '#FFFFFF' : statusConfig.color,
                        background: isHovered() ? statusConfig.color : `${statusConfig.color}12`,
                        border: 'none',
                        'border-radius': '8px',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      Open Session
                      <ArrowRight
                        size={16}
                        weight="bold"
                        style={{
                          transition: 'transform 0.15s ease',
                          transform: isHovered() ? 'translateX(2px)' : 'none',
                        }}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEdit(session);
                      }}
                      title="Edit"
                      style={{
                        width: '40px',
                        height: '40px',
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                        background: tempoDesign.colors.secondary,
                        border: 'none',
                        'border-radius': '8px',
                        color: tempoDesign.colors.mutedForeground,
                        cursor: 'pointer',
                      }}
                    >
                      <PencilSimple size={18} />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(session);
                      }}
                      title="Delete"
                      style={{
                        width: '40px',
                        height: '40px',
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                        background: tempoDesign.colors.secondary,
                        border: 'none',
                        'border-radius': '8px',
                        color: tempoDesign.colors.mutedForeground,
                        cursor: 'pointer',
                      }}
                    >
                      <Trash size={18} />
                    </button>
                  </div>
                </div>
              );
            }}
          </For>
        </div>

        {/* Modals */}
        <SessionFormModal
          isOpen={showCreateModal()}
          mode="create"
          onClose={() => setShowCreateModal(false)}
          onSessionCreated={() => {
            setShowCreateModal(false);
            refreshSessions();
          }}
        />
        <SessionFormModal
          isOpen={showEditModal()}
          mode="edit"
          session={selectedSession()}
          onClose={handleModalClose}
          onSessionUpdated={() => {
            handleModalClose();
            refreshSessions();
          }}
        />
        <SessionDeleteModal
          isOpen={showDeleteModal()}
          session={selectedSession()}
          onClose={handleModalClose}
          onDeleted={() => {
            handleModalClose();
            refreshSessions();
          }}
        />
        <SessionDuplicateModal
          isOpen={showDuplicateModal()}
          session={selectedSession()}
          onClose={handleModalClose}
          onDuplicated={() => {
            handleModalClose();
            refreshSessions();
          }}
        />
        <SessionCloseoutModal
          isOpen={showCloseoutModal()}
          session={selectedSession()}
          onClose={() => {
            setShowCloseoutModal(false);
            setSelectedSession(null);
          }}
          onCloseout={handleCloseoutComplete}
        />

        {/* Keyframes */}
        <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
      </div>
    </div>
  );
};
