/**
 * Your Tempo Dashboard Component
 *
 * The main dashboard view for "Your Tempo" productivity insights hub.
 * Shows summary statistics, recent debriefs, and quick access to features.
 *
 * Features:
 * - Summary cards (total debriefs, average ratings, top tags)
 * - Recent debriefs list with quick preview
 * - Productivity trends chart (future)
 * - Quick actions (new debrief, view all, generate report)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  createSignal,
  createMemo,
  onMount,
  onCleanup,
  For,
  Show,
  createEffect,
} from 'solid-js';
import { subscribeToTempoSync } from '@shared/sync';
import {
  ChartLine,
  CalendarCheck,
  Tag,
  TrendUp,
  TrendDown,
  Minus,
  CaretRight,
  FileText,
  Trophy,
  ChartLineUp,
  Crown,
  ChartBar,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { useMobile } from '../../../tenure/lib/use-mobile';
import { Grid } from '@shared/ui';
import { Button } from '../../ui/button';
import { Accordion } from '../../ui/accordion';
import { logger } from '@shared/auth';
import { YourTempoStorageService } from '../services/your-tempo-storage.service';
import { DebriefsListView } from './DebriefsListView';
import { AccomplishmentsView } from './AccomplishmentsView';
import { StatementViewer } from './StatementViewer';
import { ProductivityTrendsChart } from './ProductivityTrendsChart';
import { WeeklyReportModal } from './WeeklyReportModal';
import type { SessionDebrief } from '../types';
import { JOURNAL_SECTION_CONFIG } from '../types';
import { formatLocalDate, parseLocalDate } from '../../lib/date-utils';
import { canUseTempoAI } from '@shared/auth';
import {
  injectAuroraStyles,
  auroraBackgroundStyle,
  floatingOrbStyle,
  contentWrapperStyle,
} from '../../ui/aurora-effects';
import { useOnboarding, ContextualHint, TEMPO_STEPS } from '../../onboarding';

// formatLocalDate is used in getWeekStart helper

const log = logger.create('YourTempoDashboard');

// ============================================================================
// TYPES
// ============================================================================

interface DashboardStats {
  totalDebriefs: number;
  thisWeekDebriefs: number;
  averageProductivity: number;
  averageSatisfaction: number;
  productivityTrend: 'up' | 'down' | 'stable';
  topTags: Array<{ tag: string; count: number }>;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function getWeekStart(): string {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const diff = now.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1); // Monday
  const monday = new Date(now.setDate(diff));
  return formatLocalDate(monday);
}

function formatDateDisplay(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (formatLocalDate(today) === dateStr) {
    return 'Today';
  }
  if (formatLocalDate(yesterday) === dateStr) {
    return 'Yesterday';
  }

  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function getRatingColor(value: number): string {
  if (value <= 3) return tempoDesign.colors.destructive;
  if (value <= 5) return tempoDesign.colors.amber[600];
  if (value <= 7) return tempoDesign.colors.amber[200];
  return tempoDesign.colors.frog;
}

// ============================================================================
// SUMMARY CARD COMPONENT
// ============================================================================

interface SummaryCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: any; // Phosphor icon component
  trend?: 'up' | 'down' | 'stable';
  color?: string;
}

const SummaryCard: Component<SummaryCardProps> = (props) => {
  const IconComponent = props.icon;

  return (
    <div
      style={{
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.border}`,
        'border-radius': tempoDesign.radius.lg,
        padding: '20px',
        display: 'flex',
        'flex-direction': 'column',
        gap: '12px',
      }}
    >
      <div style={{ display: 'flex', 'align-items': 'center', 'justify-content': 'space-between' }}>
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.sm,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          {props.title}
        </span>
        <div
          style={{
            width: '32px',
            height: '32px',
            'border-radius': tempoDesign.radius.md,
            background: `${props.color || tempoDesign.colors.primary}15`,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
          }}
        >
          <IconComponent size={18} />
        </div>
      </div>

      <div style={{ display: 'flex', 'align-items': 'baseline', gap: '8px' }}>
        <span
          style={{
            'font-size': tempoDesign.typography.sizes['2xl'],
            'font-weight': tempoDesign.typography.weights.bold,
            color: props.color || tempoDesign.colors.foreground,
          }}
        >
          {props.value}
        </span>

        <Show when={props.trend}>
          <span
            style={{
              display: 'flex',
              'align-items': 'center',
              'font-size': tempoDesign.typography.sizes.xs,
              color:
                props.trend === 'up'
                  ? tempoDesign.colors.frog
                  : props.trend === 'down'
                    ? tempoDesign.colors.destructive
                    : tempoDesign.colors.mutedForeground,
            }}
          >
            <Show when={props.trend === 'up'}>
              <TrendUp size={14} />
            </Show>
            <Show when={props.trend === 'down'}>
              <TrendDown size={14} />
            </Show>
            <Show when={props.trend === 'stable'}>
              <Minus size={14} />
            </Show>
          </span>
        </Show>
      </div>

      <Show when={props.subtitle}>
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.xs,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          {props.subtitle}
        </span>
      </Show>
    </div>
  );
};

// ============================================================================
// DEBRIEF PREVIEW CARD
// ============================================================================

interface DebriefPreviewCardProps {
  debrief: SessionDebrief;
  onClick: () => void;
}

const DebriefPreviewCard: Component<DebriefPreviewCardProps> = (props) => {
  const journalPreview = createMemo(() => {
    const firstSection = props.debrief.journal[0];
    if (!firstSection) return null;

    const label = JOURNAL_SECTION_CONFIG[firstSection.type].label.replace('?', '');
    const preview =
      firstSection.content.length > 100
        ? firstSection.content.substring(0, 100) + '...'
        : firstSection.content;

    return { label, preview };
  });

  return (
    <button
      type="button"
      onClick={props.onClick}
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: '16px',
        padding: '16px',
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.border}`,
        'border-radius': tempoDesign.radius.md,
        cursor: 'pointer',
        'text-align': 'left',
        width: '100%',
        transition: 'background 0.15s ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = tempoDesign.colors.muted;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = tempoDesign.colors.card;
      }}
    >
      {/* Date */}
      <div
        style={{
          'min-width': '80px',
          'text-align': 'center',
        }}
      >
        <div
          style={{
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.medium,
            color: tempoDesign.colors.foreground,
          }}
        >
          {formatDateDisplay(props.debrief.sessionDate)}
        </div>
      </div>

      {/* Ratings */}
      <div style={{ display: 'flex', gap: '12px', 'min-width': '120px' }}>
        <div style={{ 'text-align': 'center' }}>
          <div
            style={{
              'font-size': tempoDesign.typography.sizes.lg,
              'font-weight': tempoDesign.typography.weights.bold,
              color: getRatingColor(props.debrief.ratings.productivity),
            }}
          >
            {props.debrief.ratings.productivity}
          </div>
          <div style={{ 'font-size': '10px', color: tempoDesign.colors.mutedForeground }}>Prod</div>
        </div>
        <div style={{ 'text-align': 'center' }}>
          <div
            style={{
              'font-size': tempoDesign.typography.sizes.lg,
              'font-weight': tempoDesign.typography.weights.bold,
              color: getRatingColor(props.debrief.ratings.satisfaction),
            }}
          >
            {props.debrief.ratings.satisfaction}
          </div>
          <div style={{ 'font-size': '10px', color: tempoDesign.colors.mutedForeground }}>
            Satis
          </div>
        </div>
      </div>

      {/* Journal preview */}
      <div style={{ flex: 1, overflow: 'hidden' }}>
        <Show when={journalPreview()}>
          <div
            style={{
              'font-size': tempoDesign.typography.sizes.xs,
              color: tempoDesign.colors.mutedForeground,
              'margin-bottom': '4px',
            }}
          >
            {journalPreview()!.label}
          </div>
          <div
            style={{
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.foreground,
              'white-space': 'nowrap',
              overflow: 'hidden',
              'text-overflow': 'ellipsis',
            }}
          >
            {journalPreview()!.preview}
          </div>
        </Show>
        <Show when={!journalPreview()}>
          <div
            style={{
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.mutedForeground,
              'font-style': 'italic',
            }}
          >
            No journal entries
          </div>
        </Show>
      </div>

      {/* Tags */}
      <div style={{ display: 'flex', gap: '4px', 'flex-wrap': 'wrap', 'max-width': '150px' }}>
        <For each={props.debrief.extracted.tags.slice(0, 3)}>
          {(tag) => (
            <span
              style={{
                'font-size': '10px',
                padding: '2px 6px',
                background: tempoDesign.colors.secondary,
                'border-radius': tempoDesign.radius.full,
                color: tempoDesign.colors.secondaryForeground,
              }}
            >
              #{tag.name}
            </span>
          )}
        </For>
      </div>

      {/* Arrow */}
      <CaretRight size={16} color={tempoDesign.colors.mutedForeground} />
    </button>
  );
};

// ============================================================================
// MAIN DASHBOARD COMPONENT
// ============================================================================

type DashboardView = 'dashboard' | 'debriefs' | 'accomplishments';

export const YourTempoDashboard: Component = () => {
  const isMobile = useMobile();

  // View state
  const [currentView, setCurrentView] = createSignal<DashboardView>('dashboard');

  // State
  const [debriefs, setDebriefs] = createSignal<SessionDebrief[]>([]);
  const [stats, setStats] = createSignal<DashboardStats | null>(null);
  const [selectedStatementDate, setSelectedStatementDate] = createSignal<string | null>(null);

  // Weekly Report modal
  const [showWeeklyReport, setShowWeeklyReport] = createSignal(false);

  // Load data on mount
  onMount(() => {
    loadData();

    // Listen for sync updates from other tabs/devices (centralized via StorageEventBus)
    const unsubscribeSync = subscribeToTempoSync(() => {
      log.debug('Sync update detected, reloading dashboard data');
      loadData();
    });
    onCleanup(() => unsubscribeSync());
  });

  // Inject aurora animation styles
  createEffect(() => {
    injectAuroraStyles();
  });

  const loadData = () => {
    const allDebriefs = YourTempoStorageService.getAllDebriefs();
    setDebriefs(allDebriefs);

    // Calculate stats
    const weekStart = getWeekStart();
    const thisWeekDebriefs = allDebriefs.filter((d) => d.sessionDate >= weekStart);

    const avgProductivity =
      allDebriefs.length > 0
        ? allDebriefs.reduce((sum, d) => sum + d.ratings.productivity, 0) / allDebriefs.length
        : 0;

    const avgSatisfaction =
      allDebriefs.length > 0
        ? allDebriefs.reduce((sum, d) => sum + d.ratings.satisfaction, 0) / allDebriefs.length
        : 0;

    // Calculate trend (compare this week to last week)
    let trend: 'up' | 'down' | 'stable' = 'stable';
    if (thisWeekDebriefs.length >= 2) {
      const thisWeekAvg =
        thisWeekDebriefs.reduce((sum, d) => sum + d.ratings.productivity, 0) /
        thisWeekDebriefs.length;
      const olderDebriefs = allDebriefs.filter((d) => d.sessionDate < weekStart);
      if (olderDebriefs.length > 0) {
        const olderAvg =
          olderDebriefs.slice(0, 7).reduce((sum, d) => sum + d.ratings.productivity, 0) /
          Math.min(olderDebriefs.length, 7);
        if (thisWeekAvg > olderAvg + 0.5) trend = 'up';
        else if (thisWeekAvg < olderAvg - 0.5) trend = 'down';
      }
    }

    // Get top tags
    const topTags = YourTempoStorageService.getAllTags().slice(0, 5);

    setStats({
      totalDebriefs: allDebriefs.length,
      thisWeekDebriefs: thisWeekDebriefs.length,
      averageProductivity: Math.round(avgProductivity * 10) / 10,
      averageSatisfaction: Math.round(avgSatisfaction * 10) / 10,
      productivityTrend: trend,
      topTags,
    });

    log.info('Dashboard data loaded', {
      totalDebriefs: allDebriefs.length,
      thisWeek: thisWeekDebriefs.length,
    });
  };

  const handleDebriefClick = (debrief: SessionDebrief) => {
    setSelectedStatementDate(debrief.sessionDate);
  };

  const handleStatementBack = () => {
    setSelectedStatementDate(null);
    loadData(); // Refresh data in case of edits
  };

  const handleViewAllDebriefs = () => {
    setCurrentView('debriefs');
  };

  const handleViewAccomplishments = () => {
    setCurrentView('accomplishments');
  };

  const handleBackToDashboard = () => {
    setCurrentView('dashboard');
    loadData(); // Refresh in case of changes
  };

  const recentDebriefs = createMemo(() => debriefs().slice(0, 5));

  return (
    <>
      {/* Statement Viewer - shown when a debrief is selected */}
      <Show when={selectedStatementDate()}>
        <StatementViewer
          sessionDate={selectedStatementDate()!}
          onBack={handleStatementBack}
          onSaved={handleStatementBack}
        />
      </Show>

      {/* Debriefs List View */}
      <Show when={!selectedStatementDate() && currentView() === 'debriefs'}>
        <DebriefsListView onBack={handleBackToDashboard} />
      </Show>

      {/* Accomplishments View */}
      <Show when={!selectedStatementDate() && currentView() === 'accomplishments'}>
        <AccomplishmentsView onBack={handleBackToDashboard} />
      </Show>

      {/* Main Dashboard */}
      <Show when={!selectedStatementDate() && currentView() === 'dashboard'}>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            gap: '24px',
            position: 'relative',
          }}
        >
          {/* Aurora Background - Subtle atmospheric gradient */}
          <div style={auroraBackgroundStyle} />

          {/* Floating orb for extra atmosphere */}
          <div style={floatingOrbStyle} />

          {/* Content wrapper with relative positioning */}
          <div style={contentWrapperStyle}>
            {/* Header */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'space-between',
                padding: '0 4px',
              }}
            >
              <div>
                <h2
                  style={{
                    'font-size': tempoDesign.typography.sizes['2xl'],
                    'font-weight': tempoDesign.typography.weights.bold,
                    color: tempoDesign.colors.foreground,
                    margin: '0 0 8px 0',
                    'letter-spacing': '-0.02em',
                    'text-shadow': '0 2px 12px rgba(94, 106, 210, 0.3)',
                  }}
                >
                  {/* Title hidden on mobile - shown in header breadcrumb instead */}
                  <Show when={!isMobile()}>Your Tempo</Show>
                </h2>
                <p
                  style={{
                    'font-size': tempoDesign.typography.sizes.base,
                    color: tempoDesign.colors.mutedForeground,
                    margin: 0,
                    'line-height': tempoDesign.typography.lineHeights.relaxed,
                  }}
                >
                  Track your productivity, reflect on sessions, and identify patterns
                </p>
              </div>
            </div>

            {/* Summary Cards */}
            <Show when={stats()}>
              <Grid autoFit="200px" gap="lg" data-onboarding-id="tempo-your-tempo-summary">
                <SummaryCard
                  title="Total Debriefs"
                  value={stats()!.totalDebriefs}
                  subtitle={`${stats()!.thisWeekDebriefs} this week`}
                  icon={CalendarCheck}
                  color={tempoDesign.colors.primary}
                />

                <SummaryCard
                  title="Avg Productivity"
                  value={stats()!.averageProductivity || '-'}
                  subtitle="out of 10"
                  icon={ChartLine}
                  trend={stats()!.productivityTrend}
                  color={getRatingColor(stats()!.averageProductivity)}
                />

                <SummaryCard
                  title="Avg Satisfaction"
                  value={stats()!.averageSatisfaction || '-'}
                  subtitle="out of 10"
                  icon={TrendUp}
                  color={getRatingColor(stats()!.averageSatisfaction)}
                />

                <SummaryCard
                  title="Top Tags"
                  value={stats()!.topTags.length}
                  subtitle={
                    stats()!.topTags[0]?.tag ? `#${stats()!.topTags[0].tag}` : 'No tags yet'
                  }
                  icon={Tag}
                  color={tempoDesign.colors.amber[600]}
                />
              </Grid>
            </Show>

            {/* Productivity Trends Chart (in Accordion) */}
            <Show when={debriefs().length >= 2}>
              <div data-onboarding-id="tempo-your-tempo-trends">
                <Accordion
                  title="Productivity Trends"
                  subtitle="Track your ratings over time"
                  icon={<ChartLineUp size={18} weight="duotone" />}
                  count={debriefs().length}
                  defaultExpanded={true}
                  accentColor={tempoDesign.colors.primary}
                >
                  <ProductivityTrendsChart debriefs={debriefs()} height={220} embedded />
                </Accordion>
              </div>
            </Show>

            {/* Recent Debriefs */}
            <div data-onboarding-id="tempo-your-tempo-debriefs">
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'space-between',
                  'margin-bottom': '12px',
                }}
              >
                <h3
                  style={{
                    'font-size': tempoDesign.typography.sizes.md,
                    'font-weight': tempoDesign.typography.weights.medium,
                    color: tempoDesign.colors.foreground,
                    margin: 0,
                  }}
                >
                  Recent Debriefs
                </h3>

                <Show when={debriefs().length > 5}>
                  <Button variant="ghost" size="sm" onClick={handleViewAllDebriefs}>
                    View All
                    <CaretRight size={14} style={{ 'margin-left': '4px' }} />
                  </Button>
                </Show>
              </div>

              <Show
                when={recentDebriefs().length > 0}
                fallback={(() => {
                  const onboarding = useOnboarding();
                  const showHint = () => onboarding?.shouldShowHint('insights') ?? false;
                  return (
                    <Show
                      when={showHint()}
                      fallback={
                        <div
                          style={{
                            padding: '48px',
                            'text-align': 'center',
                            background: tempoDesign.colors.card,
                            border: `1px solid ${tempoDesign.colors.border}`,
                            'border-radius': tempoDesign.radius.lg,
                          }}
                        >
                          <FileText
                            size={48}
                            color={tempoDesign.colors.mutedForeground}
                            style={{ 'margin-bottom': '16px' }}
                          />
                          <h3
                            style={{
                              'font-size': tempoDesign.typography.sizes.md,
                              'font-weight': tempoDesign.typography.weights.medium,
                              color: tempoDesign.colors.foreground,
                              margin: '0 0 8px 0',
                            }}
                          >
                            No debriefs yet
                          </h3>
                          <p
                            style={{
                              'font-size': tempoDesign.typography.sizes.sm,
                              color: tempoDesign.colors.mutedForeground,
                              margin: 0,
                            }}
                          >
                            Complete focus sessions from the "Your Sessions" tab to start tracking
                            your productivity. Debriefs are created when you finish a session.
                          </p>
                        </div>
                      }
                    >
                      <ContextualHint
                        title="Your Tempo"
                        description="After completing sessions, your productivity patterns emerge here. Debriefs, trends, accomplishments — the more you use Tempo, the richer the picture."
                        icon={() => () => (
                          <ChartLine
                            size={28}
                            weight="duotone"
                            color={tempoDesign.colors.primary}
                          />
                        )}
                        onDismiss={() => onboarding?.dismissStep(TEMPO_STEPS.YOUR_TEMPO_INTRO)}
                        showSkipAll={true}
                        onSkipAll={() => onboarding?.skipAll()}
                      />
                    </Show>
                  );
                })()}
              >
                <div style={{ display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
                  <For each={recentDebriefs()}>
                    {(debrief) => (
                      <DebriefPreviewCard
                        debrief={debrief}
                        onClick={() => handleDebriefClick(debrief)}
                      />
                    )}
                  </For>
                </div>
              </Show>
            </div>

            {/* Accomplishments Quick Access */}
            <div
              data-onboarding-id="tempo-your-tempo-accomplishments"
              style={{
                padding: '20px',
                background: tempoDesign.colors.card,
                border: `1px solid ${tempoDesign.colors.border}`,
                'border-radius': tempoDesign.radius.lg,
                display: 'flex',
                'align-items': 'center',
                gap: '16px',
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  'border-radius': tempoDesign.radius.lg,
                  background: `${tempoDesign.colors.primary}15`,
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                }}
              >
                <Trophy size={24} color={tempoDesign.colors.primary} />
              </div>
              <div style={{ flex: 1 }}>
                <h3
                  style={{
                    'font-size': tempoDesign.typography.sizes.md,
                    'font-weight': tempoDesign.typography.weights.medium,
                    color: tempoDesign.colors.foreground,
                    margin: 0,
                  }}
                >
                  View Your Accomplishments
                </h3>
                <p
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.mutedForeground,
                    margin: '4px 0 0 0',
                  }}
                >
                  Generate summaries for reviews, 1-1s, or your brag document
                </p>
              </div>
              <Button variant="outline" onClick={handleViewAccomplishments}>
                View
                <CaretRight size={14} style={{ 'margin-left': '4px' }} />
              </Button>
            </div>

            {/* Weekly Report Quick Access (Premium) */}
            <div
              data-onboarding-id="tempo-your-tempo-weekly-report"
              style={{
                padding: '20px',
                background: tempoDesign.colors.card,
                border: `1px solid ${tempoDesign.colors.border}`,
                'border-radius': tempoDesign.radius.lg,
                display: 'flex',
                'align-items': 'center',
                gap: '16px',
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  'border-radius': tempoDesign.radius.lg,
                  background: `${tempoDesign.colors.warning}15`,
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                }}
              >
                <ChartBar size={24} color={tempoDesign.colors.warning} />
              </div>
              <div style={{ flex: 1 }}>
                <h3
                  style={{
                    'font-size': tempoDesign.typography.sizes.md,
                    'font-weight': tempoDesign.typography.weights.medium,
                    color: tempoDesign.colors.foreground,
                    margin: 0,
                    display: 'flex',
                    'align-items': 'center',
                    gap: '8px',
                  }}
                >
                  Weekly Productivity Report
                  <Crown
                    size={16}
                    color={tempoDesign.colors.warning}
                    weight="fill"
                    style={{ opacity: canUseTempoAI().allowed ? 0.5 : 1 }}
                  />
                </h3>
                <p
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.mutedForeground,
                    margin: '4px 0 0 0',
                  }}
                >
                  Analytics, insights, and trends for your productivity patterns
                </p>
              </div>
              <Button variant="outline" onClick={() => setShowWeeklyReport(true)}>
                Generate
                <CaretRight size={14} style={{ 'margin-left': '4px' }} />
              </Button>
            </div>

            {/* Weekly Report Modal */}
            <WeeklyReportModal
              isOpen={showWeeklyReport()}
              onClose={() => setShowWeeklyReport(false)}
            />

            {/* Top Tags Section */}
            <Show when={stats()?.topTags && stats()!.topTags.length > 0}>
              <div>
                <h3
                  style={{
                    'font-size': tempoDesign.typography.sizes.md,
                    'font-weight': tempoDesign.typography.weights.medium,
                    color: tempoDesign.colors.foreground,
                    margin: '0 0 12px 0',
                  }}
                >
                  Your Top Tags
                </h3>

                <div style={{ display: 'flex', gap: '8px', 'flex-wrap': 'wrap' }}>
                  <For each={stats()!.topTags}>
                    {(tag) => (
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '8px',
                          padding: '8px 12px',
                          background: tempoDesign.colors.card,
                          border: `1px solid ${tempoDesign.colors.border}`,
                          'border-radius': tempoDesign.radius.md,
                        }}
                      >
                        <span
                          style={{
                            'font-size': tempoDesign.typography.sizes.sm,
                            color: tempoDesign.colors.foreground,
                          }}
                        >
                          #{tag.tag}
                        </span>
                        <span
                          style={{
                            'font-size': tempoDesign.typography.sizes.xs,
                            color: tempoDesign.colors.mutedForeground,
                            padding: '2px 6px',
                            background: tempoDesign.colors.secondary,
                            'border-radius': tempoDesign.radius.full,
                          }}
                        >
                          {tag.count}
                        </span>
                      </div>
                    )}
                  </For>
                </div>
              </div>
            </Show>
          </div>
        </div>
      </Show>
    </>
  );
};

export default YourTempoDashboard;
