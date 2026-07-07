/**
 * DashboardView - Home screen for Prospect with stats overview, recent activity, and quick actions
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createMemo, For, Show, JSX, createSignal } from 'solid-js';
import { pipelineStore } from '../store';
import { liquidTenure, statusColors, pipelineAnimations } from '../theme/liquid-tenure';
import { useMobile } from '../../lib/use-mobile';
import { getCurrentDuotone, getStatusDuotone } from '../theme/riasec-colors';
import { FluidCard, AgingIndicator, StatusBadge } from '../ui';
import { StatDetailModal } from '../../ui/StatDetailModal';
import { Grid } from '@shared/ui'
import { calmTokens } from '@/theme/calm-tokens';
import {
  IconBriefcaseDuotone,
  IconSendDuotone,
  IconMessageDuotone,
  IconStarDuotone,
  IconClockDuotone,
  IconPlus,
  IconUpload,
  IconChevronRight,
} from '../ui/Icons';
import { Lightbulb } from 'phosphor-solid';
import {
  JobApplication,
  ApplicationStatus,
  ACTIVE_STATUSES,
  APPLICATION_STATUS_LABELS,
  daysSince,
} from '../../../../schemas/tenure';
import { exportAndDownload } from '../utils/csv-export';
import { PageHeader } from '../../lib/PageHeader';
import { CompactPipelineSummary } from './dashboard/CompactPipelineSummary';
import { GoalConfigPanel } from './dashboard/GoalConfigPanel';
import { ActionableChecklist } from './dashboard/ActionableChecklist';
import { PredictiveMiniCards } from './dashboard/PredictiveMiniCards';

interface DashboardViewProps {
  currentTheme: () => Partial<typeof liquidTenure> & typeof liquidTenure;
  onSelectJob: (job: JobApplication) => void;
  onAddJob: () => void;
  onImportCSV: () => void;
  onNavigateToPipeline?: () => void;
  onNavigateToPrepare?: () => void;
}

interface ActivityItem {
  id: string;
  type: 'status_change' | 'new_application' | 'deadline';
  application: JobApplication;
  timestamp: Date;
  description: string;
  previousStatus?: ApplicationStatus;
  newStatus?: ApplicationStatus;
}

export const DashboardView: Component<DashboardViewProps> = (props) => {
  const theme = createMemo(() => props.currentTheme());
  const isMobile = useMobile();
  const applications = () => pipelineStore.state.applications;
  const duotoneColors = createMemo(() => getCurrentDuotone());

  // Mobile stat detail modal state
  const [selectedStat, setSelectedStat] = createSignal<{
    label: string;
    value: string | number;
    icon: Component<{ size?: number; color?: string }>;
    color: string;
    metrics?: Array<{
      label: string;
      value: string | number;
      color?: string;
      trend?: 'up' | 'down' | 'neutral';
    }>;
    insight?: string | JSX.Element;
  } | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = createSignal(false);

  const handleStatClick = (statData: {
    label: string;
    value: string | number;
    icon: Component<{ size?: number; color?: string }>;
    color: string;
    metrics?: Array<{
      label: string;
      value: string | number;
      color?: string;
      trend?: 'up' | 'down' | 'neutral';
    }>;
    insight?: string | JSX.Element;
  }) => {
    setSelectedStat(statData);
    setIsDetailModalOpen(true);
  };

  const closeDetailModal = () => {
    setIsDetailModalOpen(false);
    setTimeout(() => setSelectedStat(null), 300);
  };

  // Export CSV handler
  const handleExportCSV = () => {
    exportAndDownload(pipelineStore.state.applications);
  };

  const activeApplications = createMemo(() =>
    applications().filter((app) => ACTIVE_STATUSES.includes(app.status))
  );

  const applicationsByStatus = createMemo(() => {
    const grouped: Record<ApplicationStatus, JobApplication[]> = {
      saved: [],
      applied: [],
      screening: [],
      interviewing: [],
      offered: [],
      accepted: [],
      rejected: [],
      withdrawn: [],
    };

    for (const app of applications()) {
      grouped[app.status].push(app);
    }

    return grouped;
  });

  const followUpsDue = createMemo(() => pipelineStore.getFollowUpsDue());

  // Calculate aggregate stats
  const aggregateStats = createMemo(() => {
    const apps = applications();
    const active = activeApplications();

    // Average score across all analyzed applications
    const analyzedApps = apps.filter((a) => a.analysis?.overallScore);
    const avgScore =
      analyzedApps.length > 0
        ? Math.round(
            analyzedApps.reduce((sum, a) => sum + (a.analysis?.overallScore || 0), 0) /
              analyzedApps.length
          )
        : null;

    // Applications added this week
    const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const addedThisWeek = apps.filter((a) => new Date(a.createdAt).getTime() > oneWeekAgo).length;

    // Applications needing attention (stale > 14 days)
    const stale = active.filter((a) => daysSince(a.lastActivityAt) >= 14).length;

    return { avgScore, addedThisWeek, stale, total: apps.length, active: active.length };
  });

  // Calculate conversion rates
  const conversionRates = createMemo(() => {
    const apps = applications();
    if (apps.length === 0) return { toApplied: null, toInterview: null, toOffer: null };

    // Count applications that have been in each status at any point
    const everSaved = apps.filter((a) => a.statusHistory?.some((h) => h.status === 'saved')).length;
    const everApplied = apps.filter((a) =>
      a.statusHistory?.some((h) => h.status === 'applied')
    ).length;
    const everInterviewing = apps.filter((a) =>
      a.statusHistory?.some((h) => h.status === 'interviewing')
    ).length;

    // Count applications that progressed FROM one status TO the next
    const savedToApplied = apps.filter(
      (a) =>
        a.statusHistory?.some((h) => h.status === 'saved') &&
        a.statusHistory?.some((h) => h.status === 'applied')
    ).length;

    const appliedToInterviewing = apps.filter(
      (a) =>
        a.statusHistory?.some((h) => h.status === 'applied') &&
        a.statusHistory?.some((h) => h.status === 'interviewing')
    ).length;

    const interviewingToOffered = apps.filter(
      (a) =>
        a.statusHistory?.some((h) => h.status === 'interviewing') &&
        a.statusHistory?.some((h) => h.status === 'offered')
    ).length;

    return {
      toApplied: everSaved > 0 ? Math.round((savedToApplied / everSaved) * 100) : null,
      toInterview: everApplied > 0 ? Math.round((appliedToInterviewing / everApplied) * 100) : null,
      toOffer:
        everInterviewing > 0 ? Math.round((interviewingToOffered / everInterviewing) * 100) : null,
    };
  });

  // Response time metrics
  const responseTimeMetrics = createMemo(() => {
    const apps = applications();

    // Calculate average time from Applied to first response (Screening or Interviewing)
    const appsWithResponse = apps.filter(
      (a) =>
        a.statusHistory?.some((h) => h.status === 'applied') &&
        a.statusHistory?.some((h) => ['screening', 'interviewing', 'rejected'].includes(h.status))
    );

    let totalResponseDays = 0;
    let fastestResponse = Infinity;
    let slowestResponse = 0;

    appsWithResponse.forEach((app) => {
      const appliedEntry = app.statusHistory?.find((h) => h.status === 'applied');
      const responseEntry = app.statusHistory?.find((h) =>
        ['screening', 'interviewing', 'rejected'].includes(h.status)
      );

      if (appliedEntry && responseEntry) {
        const days = Math.floor(
          (new Date(responseEntry.timestamp).getTime() -
            new Date(appliedEntry.timestamp).getTime()) /
            (1000 * 60 * 60 * 24)
        );
        totalResponseDays += days;
        fastestResponse = Math.min(fastestResponse, days);
        slowestResponse = Math.max(slowestResponse, days);
      }
    });

    const avgResponseDays =
      appsWithResponse.length > 0 ? Math.round(totalResponseDays / appsWithResponse.length) : null;

    return {
      avgResponseDays,
      fastestResponse: fastestResponse !== Infinity ? fastestResponse : null,
      slowestResponse: slowestResponse > 0 ? slowestResponse : null,
      responseRate:
        apps.filter((a) => a.statusHistory?.some((h) => h.status === 'applied')).length > 0
          ? Math.round(
              (appsWithResponse.length /
                apps.filter((a) => a.statusHistory?.some((h) => h.status === 'applied')).length) *
                100
            )
          : null,
    };
  });

  // Interview stage breakdown
  const interviewMetrics = createMemo(() => {
    const interviewing = applicationsByStatus().interviewing;

    // Count by interview round (based on notes or tags if available, otherwise estimate)
    const withMultipleRounds = interviewing.filter((a) => {
      const interviewHistory = a.statusHistory?.filter((h) => h.status === 'interviewing') || [];
      return (
        interviewHistory.length > 1 ||
        a.notes?.toLowerCase().includes('round 2') ||
        a.notes?.toLowerCase().includes('final')
      );
    });

    // Average match score for interviewing apps
    const analyzedInterviewing = interviewing.filter((a) => a.analysis?.overallScore);
    const avgInterviewScore =
      analyzedInterviewing.length > 0
        ? Math.round(
            analyzedInterviewing.reduce((sum, a) => sum + (a.analysis?.overallScore || 0), 0) /
              analyzedInterviewing.length
          )
        : null;

    // How many came from high match scores
    const highScoreInterviews = interviewing.filter(
      (a) => (a.analysis?.overallScore || 0) >= 70
    ).length;

    return {
      totalInterviewing: interviewing.length,
      advancedRounds: withMultipleRounds.length,
      avgMatchScore: avgInterviewScore,
      highScoreCount: highScoreInterviews,
    };
  });

  // Offer metrics
  const offerMetrics = createMemo(() => {
    const apps = applications();
    const offered = applicationsByStatus().offered;
    const accepted = applicationsByStatus().accepted;

    // Total offers ever received (offered + accepted)
    const totalOffersReceived = apps.filter((a) =>
      a.statusHistory?.some((h) => h.status === 'offered')
    ).length;

    // Offer acceptance rate
    const acceptanceRate =
      totalOffersReceived > 0 ? Math.round((accepted.length / totalOffersReceived) * 100) : null;

    // Average time from first application to offer
    const appsWithOffer = apps.filter((a) => a.statusHistory?.some((h) => h.status === 'offered'));
    let avgDaysToOffer = null;

    if (appsWithOffer.length > 0) {
      const totalDays = appsWithOffer.reduce((sum, app) => {
        const created = new Date(app.createdAt).getTime();
        const offerEntry = app.statusHistory?.find((h) => h.status === 'offered');
        if (offerEntry) {
          return (
            sum +
            Math.floor((new Date(offerEntry.timestamp).getTime() - created) / (1000 * 60 * 60 * 24))
          );
        }
        return sum;
      }, 0);
      avgDaysToOffer = Math.round(totalDays / appsWithOffer.length);
    }

    return {
      totalOffersReceived,
      pendingOffers: offered.length,
      acceptedOffers: accepted.length,
      acceptanceRate,
      avgDaysToOffer,
    };
  });

  // Weekly activity metrics
  const weeklyMetrics = createMemo(() => {
    const apps = applications();
    const now = Date.now();
    const oneWeekAgo = now - 7 * 24 * 60 * 60 * 1000;
    const twoWeeksAgo = now - 14 * 24 * 60 * 60 * 1000;

    const addedThisWeek = apps.filter((a) => new Date(a.createdAt).getTime() > oneWeekAgo).length;
    const addedLastWeek = apps.filter((a) => {
      const created = new Date(a.createdAt).getTime();
      return created > twoWeeksAgo && created <= oneWeekAgo;
    }).length;

    // Status changes this week
    let statusChangesThisWeek = 0;
    apps.forEach((app) => {
      app.statusHistory?.forEach((h) => {
        if (new Date(h.timestamp).getTime() > oneWeekAgo) {
          statusChangesThisWeek++;
        }
      });
    });

    const weeklyTrend =
      addedLastWeek > 0
        ? Math.round(((addedThisWeek - addedLastWeek) / addedLastWeek) * 100)
        : addedThisWeek > 0
          ? 100
          : 0;

    return {
      addedThisWeek,
      addedLastWeek,
      weeklyTrend,
      statusChangesThisWeek,
    };
  });

  // Generate recent activity (last 7 items)
  const recentActivity = createMemo(() => {
    const items: ActivityItem[] = [];

    // Collect status changes
    for (const app of applications()) {
      if (app.statusHistory && app.statusHistory.length > 1) {
        // Get the most recent status change
        const latestChange = app.statusHistory[app.statusHistory.length - 1];
        const previousChange = app.statusHistory[app.statusHistory.length - 2];

        items.push({
          id: `${app.id}-status-${app.statusHistory.length}`,
          type: 'status_change',
          application: app,
          timestamp: new Date(latestChange.timestamp),
          description: `${app.companyName} moved to ${APPLICATION_STATUS_LABELS[latestChange.status]}`,
          previousStatus: previousChange.status,
          newStatus: latestChange.status,
        });
      }
    }

    // Collect new applications (within last week)
    const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    for (const app of applications()) {
      if (new Date(app.createdAt).getTime() > oneWeekAgo) {
        items.push({
          id: `${app.id}-created`,
          type: 'new_application',
          application: app,
          timestamp: new Date(app.createdAt),
          description: `Added ${app.companyName} - ${app.roleName}`,
        });
      }
    }

    // Collect upcoming deadlines
    for (const app of followUpsDue()) {
      items.push({
        id: `${app.id}-deadline`,
        type: 'deadline',
        application: app,
        timestamp: new Date(app.followUpDue!),
        description: `Follow-up due for ${app.companyName}`,
      });
    }

    // Sort by timestamp (most recent first) and take 7
    return items.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()).slice(0, 7);
  });

  const avgDaysInStatus = createMemo(() => {
    const result: Record<ApplicationStatus, number | null> = {
      saved: null,
      applied: null,
      screening: null,
      interviewing: null,
      offered: null,
      accepted: null,
      rejected: null,
      withdrawn: null,
    };

    for (const status of ACTIVE_STATUSES) {
      const apps = applicationsByStatus()[status];
      if (apps.length === 0) continue;

      const totalDays = apps.reduce((sum, app) => {
        return sum + daysSince(app.lastActivityAt);
      }, 0);
      result[status] = Math.round(totalDays / apps.length);
    }

    return result;
  });

  const applicationsPerWeek = createMemo(() => {
    const apps = applications();
    if (apps.length === 0) return 0;
    const earliest = apps.reduce(
      (min, app) => Math.min(min, new Date(app.createdAt).getTime()),
      Date.now()
    );
    const weeks = Math.max(1, Math.floor((Date.now() - earliest) / (7 * 24 * 60 * 60 * 1000)));
    return Math.round((apps.length / weeks) * 10) / 10;
  });

  const buildStatDetailData = (statId: string) => {
    let metrics: Array<{
      label: string;
      value: string | number;
      color?: string;
      trend?: 'up' | 'down' | 'neutral';
    }> = [];
    let insight: string | JSX.Element = '';
    let label = '';
    let value: string | number = 0;
    let icon: Component<{ size?: number; color?: string }> = IconBriefcaseDuotone;
    let color = '';

    switch (statId) {
      case 'active':
        label = 'Active';
        value = activeApplications().length;
        icon = IconBriefcaseDuotone;
        color = duotoneColors().primary;
        metrics = [
          { label: 'Total ever tracked', value: aggregateStats().total },
          {
            label: 'Added this week',
            value: weeklyMetrics().addedThisWeek,
            trend:
              weeklyMetrics().weeklyTrend > 0
                ? 'up'
                : weeklyMetrics().weeklyTrend < 0
                  ? 'down'
                  : 'neutral',
          },
          {
            label: 'Status changes',
            value: weeklyMetrics().statusChangesThisWeek,
            color: weeklyMetrics().statusChangesThisWeek > 0 ? '#10B981' : undefined,
          },
          {
            label: 'Needing attention',
            value: aggregateStats().stale,
            color: aggregateStats().stale > 0 ? '#F59E0B' : '#10B981',
          },
        ];
        insight =
          weeklyMetrics().weeklyTrend > 0
            ? `${weeklyMetrics().weeklyTrend}% more activity than last week`
            : aggregateStats().avgScore
              ? `Avg match score: ${aggregateStats().avgScore}%`
              : 'Start adding jobs to track your search';
        break;
      case 'applied':
        label = 'Applied';
        value = applicationsByStatus().applied.length;
        icon = IconSendDuotone;
        color = getStatusDuotone('applied').primary;
        metrics = [
          { label: 'Awaiting response', value: applicationsByStatus().applied.length },
          {
            label: 'Avg. days waiting',
            value: avgDaysInStatus().applied ?? '—',
            color: (avgDaysInStatus().applied || 0) > 14 ? '#F59E0B' : undefined,
          },
          {
            label: 'Response rate',
            value: responseTimeMetrics().responseRate
              ? `${responseTimeMetrics().responseRate}%`
              : '—',
            color: (responseTimeMetrics().responseRate || 0) >= 30 ? '#10B981' : '#F59E0B',
          },
          {
            label: 'Avg. response time',
            value: responseTimeMetrics().avgResponseDays
              ? `${responseTimeMetrics().avgResponseDays} days`
              : '—',
          },
          {
            label: 'Conversion',
            value: conversionRates().toInterview ? `${conversionRates().toInterview}%` : '—',
          },
        ];
        insight =
          responseTimeMetrics().fastestResponse !== null
            ? `Fastest response: ${responseTimeMetrics().fastestResponse} days`
            : 'Track responses to see timing insights';
        break;
      case 'interviewing':
        label = 'Interviewing';
        value = applicationsByStatus().interviewing.length;
        icon = IconMessageDuotone;
        color = getStatusDuotone('interviewing').primary;
        metrics = [
          { label: 'Active', value: applicationsByStatus().interviewing.length },
          {
            label: 'Avg. days in stage',
            value: avgDaysInStatus().interviewing ?? '—',
            color: (avgDaysInStatus().interviewing || 0) > 21 ? '#F59E0B' : undefined,
          },
          {
            label: 'Advanced rounds',
            value: interviewMetrics().advancedRounds,
            color: interviewMetrics().advancedRounds > 0 ? '#10B981' : undefined,
          },
          {
            label: 'High match (70%+)',
            value: interviewMetrics().highScoreCount,
            color: '#8B5CF6',
          },
          {
            label: 'Conversion',
            value: conversionRates().toOffer ? `${conversionRates().toOffer}%` : '—',
          },
        ];
        insight = interviewMetrics().avgMatchScore
          ? `Avg match score: ${interviewMetrics().avgMatchScore}%`
          : 'High match scores correlate with better outcomes';
        break;
      case 'offers':
        label = 'Offers';
        value = applicationsByStatus().offered.length;
        icon = IconStarDuotone;
        color = getStatusDuotone('offered').primary;
        metrics = [
          { label: 'Pending', value: offerMetrics().pendingOffers },
          {
            label: 'Total received',
            value: offerMetrics().totalOffersReceived,
            color: offerMetrics().totalOffersReceived > 0 ? '#10B981' : undefined,
          },
          { label: 'Accepted', value: offerMetrics().acceptedOffers, color: '#22C55E' },
          {
            label: 'Acceptance rate',
            value: offerMetrics().acceptanceRate ? `${offerMetrics().acceptanceRate}%` : '—',
          },
          {
            label: 'Avg. days to offer',
            value: offerMetrics().avgDaysToOffer ? `${offerMetrics().avgDaysToOffer} days` : '—',
          },
        ];
        insight =
          offerMetrics().pendingOffers > 0
            ? 'You have offers to review!'
            : offerMetrics().totalOffersReceived > 0
              ? `Success rate: ${Math.round((offerMetrics().totalOffersReceived / aggregateStats().total) * 100)}%`
              : 'Keep going - offers come to those who persist!';
        break;
      case 'followups':
        label = 'Follow-ups';
        value = followUpsDue().length;
        icon = IconClockDuotone;
        color = calmTokens.colors.accent;
        metrics = [
          {
            label: 'Overdue',
            value: followUpsDue().length,
            color: followUpsDue().length > 0 ? '#EF4444' : '#10B981',
          },
          {
            label: 'Stale (14+ days)',
            value: aggregateStats().stale,
            color: aggregateStats().stale > 0 ? '#F59E0B' : '#10B981',
          },
          {
            label: 'In Applied',
            value: applicationsByStatus().applied.filter((a) => daysSince(a.lastActivityAt) >= 7)
              .length,
            color: '#60A5FA',
          },
          {
            label: 'In Interviewing',
            value: applicationsByStatus().interviewing.filter(
              (a) => daysSince(a.lastActivityAt) >= 7
            ).length,
            color: '#A78BFA',
          },
        ];
        insight =
          followUpsDue().length > 0
            ? `${followUpsDue().length} follow-up${followUpsDue().length !== 1 ? 's' : ''} overdue`
            : aggregateStats().stale > 0
              ? `${aggregateStats().stale} going stale`
              : 'All caught up!';
        break;
    }

    return { label, value, icon, color, metrics, insight };
  };

  return (
    <>
      <PageHeader
        title="DASHBOARD"
        subtitle={isMobile() ? undefined : 'Overview of your job search progress'}
        showTitleOnMobile={true}
        titleStyle={isMobile() ? { 'text-align': 'center', 'font-size': '20px' } : undefined}
        containerStyle={
          isMobile() ? { 'text-align': 'center', 'margin-bottom': '16px' } : undefined
        }
        theme={props.currentTheme}
        actions={
          <>
            <button
              class="pipeline-btn"
              onClick={() => props.onAddJob()}
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                padding: '10px 16px',
                background: `linear-gradient(135deg, ${theme().colors.primary}15, ${theme().colors.primary}05)`,
                border: `1px solid ${theme().colors.primary}30`,
                'border-radius': '10px',
                color: theme().colors.text,
                cursor: 'pointer',
                'font-size': '14px',
                'font-family': "'Space Grotesk', system-ui, sans-serif",
                'font-weight': '500',
              }}
            >
              <IconPlus size={16} />
              Add Job
            </button>
            <button
              class="pipeline-btn"
              onClick={() => props.onImportCSV()}
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                padding: '10px 16px',
                background: calmTokens.colors.surfaceElevated,
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '10px',
                color: theme().colors.text,
                cursor: 'pointer',
                'font-size': '14px',
                'font-family': "'Space Grotesk', system-ui, sans-serif",
                'font-weight': '500',
              }}
            >
              <IconUpload size={16} />
              Import CSV
            </button>
          </>
        }
      />

      {/* Row 1: Pipeline Summary + Goals */}
      <Grid
        templateColumns={() => (isMobile() ? '1fr' : '360px 1fr')}
        gap={isMobile() ? 'md' : 'lg'}
        style={{ 'margin-bottom': isMobile() ? '16px' : '24px' }}
      >
        <div>
          <CompactPipelineSummary
            currentTheme={props.currentTheme}
            onOpenDetail={(statId) => {
              const data = buildStatDetailData(statId);
              handleStatClick(data);
            }}
          />
        </div>
        <div>
          <GoalConfigPanel currentTheme={props.currentTheme} onAddJob={props.onAddJob} />
        </div>
      </Grid>

      {/* Row 2: Actionable Checklist + Predictive Insights */}
      <Grid
        templateColumns={() => (isMobile() ? '1fr' : '1fr 420px')}
        gap={isMobile() ? 'md' : 'lg'}
        style={{ 'margin-bottom': isMobile() ? '16px' : '24px' }}
      >
        <div>
          <ActionableChecklist
            currentTheme={props.currentTheme}
            onNavigateToPipeline={() => props.onNavigateToPipeline?.()}
            onNavigateToPrepare={() => props.onNavigateToPrepare?.()}
            onAddJob={props.onAddJob}
          />
        </div>
        <div>
          <PredictiveMiniCards
            currentTheme={props.currentTheme}
            applications={applications()}
            applicationsPerWeek={applicationsPerWeek()}
          />
        </div>
      </Grid>

      {/* Row 3: Recent Activity + Quick Actions */}
      <Grid
        templateColumns={() => (isMobile() ? '1fr' : '1fr 420px')}
        gap={isMobile() ? 'md' : 'lg'}
        style={{
          padding: isMobile() ? '0 16px' : '0',
          'margin-top': isMobile() ? '32px' : '32px',
        }}
      >
        {/* Recent Activity */}
        <div data-onboarding-id="tenure-prospect-recent-activity">
          <FluidCard
            variant="elevated"
            style={{
              padding: isMobile() ? '16px' : '28px',
              'min-height': isMobile() ? '320px' : '450px',
            }}
          >
            <h2
              style={{
                margin: '0 0 20px',
                'font-size': '20px',
                'font-family': "'Playfair Display', Georgia, serif",
                'font-weight': '600',
                color: theme().colors.text,
              }}
            >
              Recent Activity
            </h2>

            <Show
              when={recentActivity().length > 0}
              fallback={
                <div
                  style={{
                    'text-align': 'center',
                    padding: '60px 20px',
                    color: theme().colors.textMuted,
                  }}
                >
                  <div
                    style={{
                      width: '48px',
                      height: '48px',
                      margin: '0 auto 16px',
                      background: calmTokens.colors.surfaceElevated,
                      'border-radius': '12px',
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                    }}
                  >
                    <IconClockDuotone size={24} opacity={0.3} />
                  </div>
                  <p style={{ margin: 0, 'font-size': '15px' }}>No recent activity</p>
                </div>
              }
            >
              <div style={{ display: 'flex', 'flex-direction': 'column', gap: '2px' }}>
                <For each={recentActivity()}>
                  {(item) => (
                    <ActivityItemCard
                      item={item}
                      theme={theme}
                      onClick={() => props.onSelectJob(item.application)}
                    />
                  )}
                </For>
              </div>
            </Show>
          </FluidCard>
        </div>

        {/* Quick Actions */}
        <div data-onboarding-id="tenure-prospect-quick-actions">
          <FluidCard
            variant="elevated"
            style={{
              padding: isMobile() ? '16px' : '28px',
              display: 'flex',
              'flex-direction': 'column',
              gap: isMobile() ? '12px' : '20px',
            }}
          >
            <h2
              style={{
                margin: '0 0 8px',
                'font-size': '20px',
                'font-family': "'Playfair Display', Georgia, serif",
                'font-weight': '600',
                color: theme().colors.text,
              }}
            >
              Quick Actions
            </h2>

            <button
              class="pipeline-btn"
              onClick={() => props.onAddJob()}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'space-between',
                padding: isMobile() ? '12px 16px' : '16px 20px',
                background: `linear-gradient(135deg, ${theme().colors.primary}15, ${theme().colors.primary}05)`,
                border: `1px solid ${theme().colors.primary}30`,
                'border-radius': isMobile() ? '8px' : '12px',
                color: theme().colors.text,
                cursor: 'pointer',
                transition: `all ${pipelineAnimations.fast}`,
                'font-size': isMobile() ? '15px' : '16px',
                'font-family': "'Space Grotesk', system-ui, sans-serif",
                'font-weight': '500',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: isMobile() ? '8px' : '12px',
                }}
              >
                <div
                  style={{
                    width: isMobile() ? '32px' : '36px',
                    height: isMobile() ? '32px' : '36px',
                    background: `${theme().colors.primary}20`,
                    'border-radius': isMobile() ? '8px' : '10px',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    color: theme().colors.primary,
                  }}
                >
                  <IconPlus size={isMobile() ? 16 : 18} />
                </div>
                <span>Add New Job</span>
              </div>
              <IconChevronRight size={16} color={theme().colors.textMuted} />
            </button>

            <button
              class="pipeline-btn"
              onClick={() => props.onImportCSV()}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'space-between',
                padding: isMobile() ? '12px 16px' : '16px 20px',
                background: calmTokens.colors.surfaceElevated,
                border: `1px solid ${theme().colors.border}`,
                'border-radius': isMobile() ? '8px' : '12px',
                color: theme().colors.text,
                cursor: 'pointer',
                transition: `all ${pipelineAnimations.fast}`,
                'font-size': isMobile() ? '15px' : '16px',
                'font-family': "'Space Grotesk', system-ui, sans-serif",
                'font-weight': '500',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: isMobile() ? '8px' : '12px',
                }}
              >
                <div
                  style={{
                    width: isMobile() ? '32px' : '36px',
                    height: isMobile() ? '32px' : '36px',
                    background: calmTokens.colors.surface,
                    'border-radius': isMobile() ? '8px' : '10px',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    color: theme().colors.textMuted,
                  }}
                >
                  <IconUpload size={18} />
                </div>
                <span>Import from CSV</span>
              </div>
              <IconChevronRight size={16} color={theme().colors.textMuted} />
            </button>

            <button
              class="pipeline-btn"
              onClick={handleExportCSV}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'space-between',
                padding: '16px 20px',
                background: calmTokens.colors.surfaceElevated,
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '12px',
                color: theme().colors.text,
                cursor: 'pointer',
                transition: `all ${pipelineAnimations.fast}`,
                'font-size': '16px',
                'font-family': "'Space Grotesk', system-ui, sans-serif",
                'font-weight': '500',
              }}
            >
              <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    background: calmTokens.colors.surface,
                    'border-radius': '10px',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    color: theme().colors.textMuted,
                  }}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                </div>
                <span>Export to CSV</span>
              </div>
              <IconChevronRight size={16} color={theme().colors.textMuted} />
            </button>

            {/* Helpful Tips Section */}
            <div
              style={{
                'margin-top': '16px',
                padding: '16px',
                background: `${theme().colors.primary}0D`,
                border: `1px solid ${theme().colors.primary}33`,
                'border-radius': '10px',
              }}
            >
              <div
                style={{
                  'font-size': '15px',
                  'font-family': "'Space Grotesk', system-ui, sans-serif",
                  'font-weight': '600',
                  display: 'flex',
                  'align-items': 'center',
                  gap: '6px',
                  color: theme().colors.primary,
                  'margin-bottom': '8px',
                }}
              >
                <Lightbulb width={16} height={16} />
                <span>Pro Tip</span>
              </div>
              <p
                style={{
                  margin: 0,
                  'font-size': '14px',
                  'font-family': "'Space Grotesk', system-ui, sans-serif",
                  color: theme().colors.textMuted,
                  'line-height': '1.5',
                }}
              >
                <Show
                  when={aggregateStats().stale > 0}
                  fallback="Keep your pipeline active by following up every 7-14 days."
                >
                  You have {aggregateStats().stale} stale application
                  {aggregateStats().stale !== 1 ? 's' : ''}. Consider sending follow-ups!
                </Show>
              </p>
            </div>
          </FluidCard>
        </div>
      </Grid>

      <StatDetailModal
        isOpen={isDetailModalOpen()}
        onClose={closeDetailModal}
        title={selectedStat()?.label || ''}
        value={selectedStat()?.value || ''}
        icon={selectedStat()?.icon || IconBriefcaseDuotone}
        accentColor={selectedStat()?.color || '#8B5CF6'}
        metrics={selectedStat()?.metrics}
        insight={selectedStat()?.insight}
        theme={theme}
      />
    </>
  );
};

// Activity Item Card Component
interface ActivityItemCardProps {
  item: ActivityItem;
  theme: () => typeof liquidTenure;
  onClick: () => void;
}

const ActivityItemCard: Component<ActivityItemCardProps> = (props) => {
  const item = () => props.item;
  const theme = () => props.theme();

  const getIcon = () => {
    switch (item().type) {
      case 'status_change':
        return item().newStatus ? statusColors[item().newStatus!] : null;
      case 'new_application':
        return { text: '#60A5FA' };
      case 'deadline':
        return { text: calmTokens.colors.accent };
      default:
        return null;
    }
  };

  const iconColor = () => getIcon()?.text || theme().colors.textMuted;

  const timeAgo = () => {
    const now = Date.now();
    const timestamp = item().timestamp.getTime();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <div
      onClick={() => props.onClick()}
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: '14px',
        padding: '14px 18px',
        'border-radius': '12px',
        cursor: 'pointer',
        transition: `all ${pipelineAnimations.fast}`,
        background: 'transparent',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = calmTokens.colors.surfaceElevated;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent';
      }}
    >
      {/* Icon/Status indicator */}
      <div
        style={{
          width: '8px',
          height: '8px',
          'border-radius': '50%',
          background: iconColor(),
          'box-shadow': `0 0 8px ${iconColor()}50`,
          'flex-shrink': 0,
        }}
      />

      {/* Content */}
      <div style={{ flex: 1, 'min-width': 0 }}>
        <div
          style={{
            'font-size': '15px',
            'font-family': "'Space Grotesk', system-ui, sans-serif",
            color: theme().colors.text,
            'margin-bottom': '2px',
            'white-space': 'nowrap',
            overflow: 'hidden',
            'text-overflow': 'ellipsis',
          }}
        >
          {item().description}
        </div>
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
            'font-size': '13px',
            color: theme().colors.textMuted,
          }}
        >
          <span>{timeAgo()}</span>
          <Show when={item().type === 'status_change' && item().newStatus}>
            <StatusBadge status={item().newStatus!} size="sm" />
          </Show>
        </div>
      </div>

      {/* Aging indicator for applications */}
      <Show when={item().type === 'status_change' || item().type === 'deadline'}>
        <AgingIndicator lastActivityAt={item().application.lastActivityAt} size="sm" />
      </Show>
    </div>
  );
};

export default DashboardView;
