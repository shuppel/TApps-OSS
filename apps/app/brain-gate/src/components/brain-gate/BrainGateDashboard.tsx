/**
 * Brain Gate Dashboard - Authenticated User Analytics
 *
 * Displays synced extension analytics, device status, and account features.
 * Requires authentication. Redirects to /braingate if not logged in.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createEffect, onMount, Show, For } from 'solid-js';
import { useNavigate } from '@tanstack/solid-router';
import { useAuth } from '@shared/auth';
import { canUseBrainGate } from '@shared/auth';
import { authFetch } from '@shared/auth';
import { logger } from '@shared/auth';
import { Paywall } from '@shared/auth';
import { AppMenuTrigger } from '@shared/auth';
import { BrainGateLogo } from './BrainGateLogo';
import {
  BrainGateOnboardingService,
  BrainGateSpotlightOverlay,
  BrainGateWalkthroughPrompt,
} from './onboarding';
import type { WalkthroughStatus } from '../../lib/onboarding';
import {
  Gear,
  Shield,
  ChartBar,
  Clock,
  Fire,
  Desktop,
  Users,
  Globe,
  ArrowLeft,
  ArrowsClockwise,
  Lock,
} from 'phosphor-solid';

// ============================================================================
// DESIGN TOKENS - Brain Gate Brand (Nightfall + Papermorphic)
// ============================================================================

const tokens = {
  colors: {
    background: '#0D0F0D',
    surface: '#151815',
    surfaceElevated: '#1C1F1C',
    border: '#353835',
    text: {
      primary: '#F0F4EF',
      secondary: '#E0E4DF',
      muted: '#808580',
    },
    brand: {
      primary: '#D84727',
      primaryHover: '#E85A3A',
      secondary: '#FFB30F',
      success: '#1D9E5C',
    },
    category: {
      pornography: '#D84727',
      socialMedia: '#FFB30F',
      entertainment: '#1D9E5C',
    },
  },
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '32px',
    xxl: '48px',
  },
  radius: {
    sm: '6px',
    md: '8px',
    lg: '12px',
    xl: '16px',
  },
  font: {
    family: "'Inter', 'Helvetica Neue', Helvetica, Arial, system-ui, sans-serif",
    brandFamily: "'Shupp', 'DM Sans', system-ui, sans-serif",
    monoFamily: "'JetBrains Mono', 'SF Mono', 'Fira Code', 'Consolas', monospace",
    sizes: {
      xs: '12px',
      sm: '14px',
      base: '16px',
      lg: '20px',
      xl: '24px',
      xxl: '32px',
      xxxl: '48px',
    },
    weights: {
      normal: '400',
      medium: '500',
      semibold: '600',
      bold: '700',
    },
  },
};

// ============================================================================
// TYPES
// ============================================================================

interface DashboardData {
  stats: {
    today: {
      sitesBlocked: number;
      puzzlesSolved: number;
      puzzlesFailed: number;
      timeSavedMs: number;
      fatigueEvents: number;
      accessGranted: number;
    };
    week: {
      sitesBlocked: number;
      puzzlesSolved: number;
      timeSavedMs: number;
    };
    month: {
      sitesBlocked: number;
      puzzlesSolved: number;
      timeSavedMs: number;
    };
    allTime: {
      sitesBlocked: number;
      puzzlesSolved: number;
      timeSavedMs: number;
    };
  };
  categories: {
    today: {
      pornography: number;
      socialMedia: number;
      entertainment: number;
    };
    week: {
      pornography: number;
      socialMedia: number;
      entertainment: number;
    };
  };
  streak: {
    current: number;
    longest: number;
    lastActiveDate: string | null;
  };
  devices: Array<{
    deviceId: string;
    deviceType: string;
    browserName: string | null;
    osName: string | null;
    lastHeartbeatAt: number;
    isActive: boolean;
  }>;
  buddies: Array<{
    id: string;
    name: string;
    email: string;
    relationship: string | null;
    verified: boolean;
  }>;
  topDomains: Array<{
    domain: string;
    category: string;
    count: number;
  }>;
  dailyBreakdown: Array<{
    date: string;
    sitesBlocked: number;
    puzzlesSolved: number;
    timeSavedMs: number;
    pornBlocks: number;
    socialBlocks: number;
    entertainmentBlocks: number;
  }>;
}

// ============================================================================
// HELPERS
// ============================================================================

function formatTimeSaved(ms: number): string {
  if (ms < 60000) return '<1m';
  const totalMinutes = Math.floor(ms / 60000);
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours < 24) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return remainingHours > 0 ? `${days}d ${remainingHours}h` : `${days}d`;
}

function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function isDeviceOnline(lastHeartbeatAt: number): boolean {
  const twentyFourHours = 24 * 60 * 60 * 1000;
  return Date.now() - lastHeartbeatAt < twentyFourHours;
}

// ============================================================================
// COMPONENT
// ============================================================================

export const BrainGateDashboard: Component = () => {
  const auth = useAuth();
  const navigate = useNavigate();
  const [data, setData] = createSignal<DashboardData | null>(null);
  const [loading, setLoading] = createSignal(true);
  const [error, setError] = createSignal<string | null>(null);
  const [showPaywall, setShowPaywall] = createSignal(false);
  const [hasExtras, setHasExtras] = createSignal(false);

  // Onboarding state
  const [walkthroughPrompt, setWalkthroughPrompt] = createSignal<{
    group: string;
    displayName: string;
  } | null>(null);
  const [walkthroughStatus, setWalkthroughStatus] = createSignal<WalkthroughStatus>({
    inProgress: false,
    currentIndex: 0,
    totalSteps: 0,
    currentStep: null,
  });

  const log = logger.create('BrainGateDashboard');

  // Auth guard: redirect to marketing page if not logged in
  createEffect(() => {
    if (!auth.isLoading() && !auth.isAuthenticated()) {
      log.info('Unauthenticated user attempted dashboard access, redirecting');
      navigate({ to: '/braingate', ...{ replace: true } });
    }
  });

  // Show onboarding prompt after dashboard data loads
  createEffect(() => {
    if (data() && !loading() && !walkthroughStatus().inProgress) {
      const prompt = BrainGateOnboardingService.shouldShowWalkthroughPrompt('/braingate/dashboard');
      setWalkthroughPrompt(prompt);
    }
  });

  // Check extras access reactively
  createEffect(() => {
    if (auth.isAuthenticated()) {
      auth.user();
      const access = canUseBrainGate();
      setHasExtras(access.allowed);
    } else {
      setHasExtras(false);
    }
  });

  async function fetchDashboard(): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      const response = await authFetch('/api/brain-gate/dashboard');
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error((errorData as { error?: string }).error || `HTTP ${response.status}`);
      }
      const result: DashboardData = await response.json();
      setData(result);
      log.info('Dashboard data loaded');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load dashboard';
      setError(message);
      log.error('Failed to load dashboard data', err);
    } finally {
      setLoading(false);
    }
  }

  onMount(() => {
    if (auth.isAuthenticated()) {
      fetchDashboard();
    }
  });

  // Refetch when auth completes loading
  createEffect(() => {
    if (!auth.isLoading() && auth.isAuthenticated() && !data() && !error()) {
      fetchDashboard();
    }
  });

  return (
    <div
      style={{
        'min-height': '100vh',
        background: tokens.colors.background,
        color: tokens.colors.text.primary,
        'font-family': tokens.font.family,
      }}
    >
      {/* Header */}
      <header
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          padding: tokens.spacing.lg,
          'border-bottom': `1px solid ${tokens.colors.border}`,
          background: tokens.colors.surface,
        }}
      >
        <div style={{ display: 'flex', 'align-items': 'center', gap: tokens.spacing.md }}>
          <AppMenuTrigger>
            <div style={{ cursor: 'pointer' }}>
              <BrainGateLogo size={36} withText={false} />
            </div>
          </AppMenuTrigger>
          <div>
            <h1
              style={{
                margin: 0,
                'font-size': tokens.font.sizes.xl,
                'font-weight': tokens.font.weights.bold,
              }}
            >
              Dashboard
            </h1>
            <Show when={auth.user()}>
              <p
                style={{
                  margin: 0,
                  'font-size': tokens.font.sizes.xs,
                  color: tokens.colors.text.muted,
                }}
              >
                {auth.user()?.email}
              </p>
            </Show>
          </div>
        </div>

        <div style={{ display: 'flex', 'align-items': 'center', gap: tokens.spacing.sm }}>
          <button
            type="button"
            onClick={() => navigate({ to: '/braingate' })}
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: tokens.spacing.xs,
              padding: `${tokens.spacing.sm} ${tokens.spacing.md}`,
              background: 'transparent',
              border: `1px solid ${tokens.colors.border}`,
              'border-radius': tokens.radius.md,
              color: tokens.colors.text.secondary,
              cursor: 'pointer',
              'font-size': tokens.font.sizes.sm,
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = tokens.colors.brand.primary;
              e.currentTarget.style.color = tokens.colors.brand.primary;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = tokens.colors.border;
              e.currentTarget.style.color = tokens.colors.text.secondary;
            }}
          >
            <ArrowLeft size={16} />
            Back
          </button>
          <button
            type="button"
            onClick={() => navigate({ to: '/brain-gate/settings' })}
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              width: '40px',
              height: '40px',
              background: 'transparent',
              border: `1px solid ${tokens.colors.border}`,
              'border-radius': '50%',
              color: tokens.colors.text.secondary,
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = tokens.colors.brand.primary;
              e.currentTarget.style.color = tokens.colors.brand.primary;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = tokens.colors.border;
              e.currentTarget.style.color = tokens.colors.text.secondary;
            }}
            aria-label="Settings"
            title="Extension Settings"
          >
            <Gear size={20} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main
        style={{
          'max-width': '1100px',
          margin: '0 auto',
          padding: tokens.spacing.xl,
        }}
      >
        {/* Loading State */}
        <Show when={loading()}>
          <div
            style={{
              display: 'flex',
              'flex-direction': 'column',
              'align-items': 'center',
              'justify-content': 'center',
              'min-height': '400px',
              gap: tokens.spacing.md,
            }}
          >
            <ArrowsClockwise
              size={32}
              color={tokens.colors.brand.primary}
              style={{ animation: 'spin 1s linear infinite' }}
            />
            <p style={{ color: tokens.colors.text.muted, 'font-size': tokens.font.sizes.sm }}>
              Loading dashboard...
            </p>
          </div>
        </Show>

        {/* Error State */}
        <Show when={error() && !loading()}>
          <div
            style={{
              display: 'flex',
              'flex-direction': 'column',
              'align-items': 'center',
              'justify-content': 'center',
              'min-height': '400px',
              gap: tokens.spacing.md,
            }}
          >
            <p style={{ color: tokens.colors.brand.primary, 'font-size': tokens.font.sizes.base }}>
              {error()}
            </p>
            <button
              type="button"
              onClick={() => fetchDashboard()}
              style={{
                padding: `${tokens.spacing.sm} ${tokens.spacing.lg}`,
                background: tokens.colors.brand.primary,
                color: 'white',
                border: 'none',
                'border-radius': tokens.radius.md,
                'font-size': tokens.font.sizes.sm,
                'font-weight': tokens.font.weights.semibold,
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = tokens.colors.brand.primaryHover;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = tokens.colors.brand.primary;
              }}
            >
              Retry
            </button>
          </div>
        </Show>

        {/* Dashboard Content */}
        <Show when={data() && !loading()}>
          {/* Stats Overview */}
          <section
            data-onboarding-id="braingate-stats-grid"
            style={{ 'margin-bottom': tokens.spacing.xl }}
          >
            <div
              style={{
                display: 'grid',
                'grid-template-columns': 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: tokens.spacing.md,
              }}
            >
              <StatCard
                icon={<Shield size={24} weight="duotone" />}
                iconColor={tokens.colors.brand.primary}
                label="Blocked Today"
                value={String(data()!.stats.today.sitesBlocked)}
                subtext={`${data()!.stats.week.sitesBlocked} this week`}
              />
              <StatCard
                icon={<Clock size={24} weight="duotone" />}
                iconColor={tokens.colors.brand.secondary}
                label="Time Saved"
                value={formatTimeSaved(data()!.stats.week.timeSavedMs)}
                subtext={`${formatTimeSaved(data()!.stats.allTime.timeSavedMs)} all time`}
              />
              <StatCard
                icon={<ChartBar size={24} weight="duotone" />}
                iconColor={tokens.colors.brand.success}
                label="Puzzles Solved"
                value={String(data()!.stats.today.puzzlesSolved)}
                subtext={`${data()!.stats.allTime.puzzlesSolved} total`}
              />
              <StatCard
                icon={<Fire size={24} weight="duotone" />}
                iconColor={tokens.colors.brand.secondary}
                label="Streak"
                value={`${data()!.streak.current}d`}
                subtext={`Longest: ${data()!.streak.longest}d`}
              />
            </div>
          </section>

          {/* Category Breakdown + Top Domains */}
          <section style={{ 'margin-bottom': tokens.spacing.xl }}>
            <div
              style={{
                display: 'grid',
                'grid-template-columns': 'repeat(auto-fit, minmax(340px, 1fr))',
                gap: tokens.spacing.md,
              }}
            >
              {/* Category Breakdown */}
              <div
                data-onboarding-id="braingate-category-breakdown"
                style={{
                  background: tokens.colors.surface,
                  border: `1px solid ${tokens.colors.border}`,
                  'border-radius': tokens.radius.lg,
                  padding: tokens.spacing.lg,
                }}
              >
                <h3
                  style={{
                    margin: `0 0 ${tokens.spacing.md}`,
                    'font-size': tokens.font.sizes.base,
                    'font-weight': tokens.font.weights.semibold,
                    color: tokens.colors.text.secondary,
                  }}
                >
                  Category Breakdown (This Week)
                </h3>
                <CategoryBar
                  label="Pornography"
                  count={data()!.categories.week.pornography}
                  total={data()!.stats.week.sitesBlocked}
                  color={tokens.colors.category.pornography}
                />
                <CategoryBar
                  label="Social Media"
                  count={data()!.categories.week.socialMedia}
                  total={data()!.stats.week.sitesBlocked}
                  color={tokens.colors.category.socialMedia}
                />
                <CategoryBar
                  label="Entertainment"
                  count={data()!.categories.week.entertainment}
                  total={data()!.stats.week.sitesBlocked}
                  color={tokens.colors.category.entertainment}
                />
              </div>

              {/* Top Blocked Domains */}
              <div
                data-onboarding-id="braingate-top-blocked"
                style={{
                  background: tokens.colors.surface,
                  border: `1px solid ${tokens.colors.border}`,
                  'border-radius': tokens.radius.lg,
                  padding: tokens.spacing.lg,
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'space-between',
                    'margin-bottom': tokens.spacing.md,
                  }}
                >
                  <h3
                    style={{
                      margin: 0,
                      'font-size': tokens.font.sizes.base,
                      'font-weight': tokens.font.weights.semibold,
                      color: tokens.colors.text.secondary,
                    }}
                  >
                    Top Blocked Sites
                  </h3>
                  <Show when={!hasExtras()}>
                    <span
                      style={{
                        'font-size': tokens.font.sizes.xs,
                        color: tokens.colors.brand.secondary,
                        'font-weight': tokens.font.weights.medium,
                      }}
                    >
                      Extras
                    </span>
                  </Show>
                </div>

                <Show
                  when={hasExtras()}
                  fallback={
                    <div style={{ position: 'relative' }}>
                      {/* Blurred preview */}
                      <div
                        style={{ filter: 'blur(4px)', 'pointer-events': 'none', opacity: '0.5' }}
                      >
                        <DomainRow domain="example.com" category="social_media" count={42} />
                        <DomainRow domain="sample.org" category="entertainment" count={28} />
                        <DomainRow domain="test.net" category="pornography" count={15} />
                      </div>
                      {/* Upgrade overlay */}
                      <div
                        style={{
                          position: 'absolute',
                          top: '0',
                          left: '0',
                          right: '0',
                          bottom: '0',
                          display: 'flex',
                          'flex-direction': 'column',
                          'align-items': 'center',
                          'justify-content': 'center',
                          gap: tokens.spacing.sm,
                        }}
                      >
                        <Lock size={24} color={tokens.colors.brand.secondary} />
                        <button
                          type="button"
                          onClick={() => setShowPaywall(true)}
                          style={{
                            padding: `${tokens.spacing.sm} ${tokens.spacing.md}`,
                            background: tokens.colors.brand.primary,
                            color: 'white',
                            border: 'none',
                            'border-radius': tokens.radius.md,
                            'font-size': tokens.font.sizes.sm,
                            'font-weight': tokens.font.weights.semibold,
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = tokens.colors.brand.primaryHover;
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = tokens.colors.brand.primary;
                          }}
                        >
                          Upgrade for Details
                        </button>
                      </div>
                    </div>
                  }
                >
                  <Show
                    when={data()!.topDomains.length > 0}
                    fallback={
                      <p
                        style={{
                          margin: 0,
                          color: tokens.colors.text.muted,
                          'font-size': tokens.font.sizes.sm,
                          'text-align': 'center',
                          padding: tokens.spacing.lg,
                        }}
                      >
                        No blocked sites yet. Install the extension to start tracking.
                      </p>
                    }
                  >
                    <For each={data()!.topDomains.slice(0, 5)}>
                      {(domain) => (
                        <DomainRow
                          domain={domain.domain}
                          category={domain.category}
                          count={domain.count}
                        />
                      )}
                    </For>
                  </Show>
                </Show>
              </div>
            </div>
          </section>

          {/* Daily Activity Chart (Extras only) */}
          <Show when={hasExtras() && data()!.dailyBreakdown.length > 0}>
            <section style={{ 'margin-bottom': tokens.spacing.xl }}>
              <div
                style={{
                  background: tokens.colors.surface,
                  border: `1px solid ${tokens.colors.border}`,
                  'border-radius': tokens.radius.lg,
                  padding: tokens.spacing.lg,
                }}
              >
                <h3
                  style={{
                    margin: `0 0 ${tokens.spacing.md}`,
                    'font-size': tokens.font.sizes.base,
                    'font-weight': tokens.font.weights.semibold,
                    color: tokens.colors.text.secondary,
                  }}
                >
                  Daily Activity (Last 7 Days)
                </h3>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'flex-end',
                    gap: tokens.spacing.sm,
                    height: '120px',
                    'padding-top': tokens.spacing.md,
                  }}
                >
                  <For each={data()!.dailyBreakdown}>
                    {(day) => {
                      const maxBlocked = Math.max(
                        ...data()!.dailyBreakdown.map((d) => d.sitesBlocked),
                        1
                      );
                      const heightPercent = (day.sitesBlocked / maxBlocked) * 100;
                      const dayLabel = new Date(day.date + 'T12:00:00').toLocaleDateString(
                        'en-US',
                        {
                          weekday: 'short',
                        }
                      );
                      return (
                        <div
                          style={{
                            flex: '1',
                            display: 'flex',
                            'flex-direction': 'column',
                            'align-items': 'center',
                            gap: tokens.spacing.xs,
                          }}
                        >
                          <span
                            style={{
                              'font-size': '10px',
                              color: tokens.colors.text.muted,
                              'font-family': tokens.font.monoFamily,
                            }}
                          >
                            {day.sitesBlocked}
                          </span>
                          <div
                            style={{
                              width: '100%',
                              'max-width': '40px',
                              height: `${Math.max(heightPercent, 4)}%`,
                              'min-height': '4px',
                              background: `linear-gradient(180deg, ${tokens.colors.brand.primary}, ${tokens.colors.brand.primary}80)`,
                              'border-radius': `${tokens.radius.sm} ${tokens.radius.sm} 0 0`,
                              transition: 'height 0.3s ease',
                            }}
                          />
                          <span
                            style={{
                              'font-size': '10px',
                              color: tokens.colors.text.muted,
                            }}
                          >
                            {dayLabel}
                          </span>
                        </div>
                      );
                    }}
                  </For>
                </div>
              </div>
            </section>
          </Show>

          {/* Devices + Buddies */}
          <section style={{ 'margin-bottom': tokens.spacing.xl }}>
            <div
              style={{
                display: 'grid',
                'grid-template-columns': 'repeat(auto-fit, minmax(340px, 1fr))',
                gap: tokens.spacing.md,
              }}
            >
              {/* Devices */}
              <div
                data-onboarding-id="braingate-devices"
                style={{
                  background: tokens.colors.surface,
                  border: `1px solid ${tokens.colors.border}`,
                  'border-radius': tokens.radius.lg,
                  padding: tokens.spacing.lg,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: tokens.spacing.sm,
                    'margin-bottom': tokens.spacing.md,
                  }}
                >
                  <Desktop size={20} color={tokens.colors.text.muted} />
                  <h3
                    style={{
                      margin: 0,
                      'font-size': tokens.font.sizes.base,
                      'font-weight': tokens.font.weights.semibold,
                      color: tokens.colors.text.secondary,
                    }}
                  >
                    Connected Devices
                  </h3>
                </div>
                <Show
                  when={data()!.devices.length > 0}
                  fallback={
                    <p
                      style={{
                        margin: 0,
                        color: tokens.colors.text.muted,
                        'font-size': tokens.font.sizes.sm,
                        'text-align': 'center',
                        padding: tokens.spacing.md,
                      }}
                    >
                      No devices connected. Install the Brain Gate extension and sign in.
                    </p>
                  }
                >
                  <For each={data()!.devices}>
                    {(device) => {
                      const online = isDeviceOnline(device.lastHeartbeatAt);
                      return (
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'space-between',
                            padding: `${tokens.spacing.sm} 0`,
                            'border-bottom': `1px solid ${tokens.colors.border}20`,
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              gap: tokens.spacing.sm,
                            }}
                          >
                            <div
                              style={{
                                width: '8px',
                                height: '8px',
                                'border-radius': '50%',
                                background: online
                                  ? tokens.colors.brand.success
                                  : tokens.colors.text.muted,
                                'box-shadow': online
                                  ? `0 0 6px ${tokens.colors.brand.success}60`
                                  : 'none',
                              }}
                            />
                            <div>
                              <div
                                style={{
                                  'font-size': tokens.font.sizes.sm,
                                  'font-weight': tokens.font.weights.medium,
                                  color: tokens.colors.text.primary,
                                }}
                              >
                                {device.browserName || 'Browser'}
                                {device.osName ? ` on ${device.osName}` : ''}
                              </div>
                            </div>
                          </div>
                          <span
                            style={{
                              'font-size': tokens.font.sizes.xs,
                              color: online
                                ? tokens.colors.brand.success
                                : tokens.colors.text.muted,
                            }}
                          >
                            {online ? 'Online' : formatRelativeTime(device.lastHeartbeatAt)}
                          </span>
                        </div>
                      );
                    }}
                  </For>
                </Show>
              </div>

              {/* Accountability Buddies */}
              <div
                data-onboarding-id="braingate-buddies"
                style={{
                  background: tokens.colors.surface,
                  border: `1px solid ${tokens.colors.border}`,
                  'border-radius': tokens.radius.lg,
                  padding: tokens.spacing.lg,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: tokens.spacing.sm,
                    'margin-bottom': tokens.spacing.md,
                  }}
                >
                  <Users size={20} color={tokens.colors.text.muted} />
                  <h3
                    style={{
                      margin: 0,
                      'font-size': tokens.font.sizes.base,
                      'font-weight': tokens.font.weights.semibold,
                      color: tokens.colors.text.secondary,
                    }}
                  >
                    Accountability Buddies
                  </h3>
                </div>
                <Show
                  when={data()!.buddies.length > 0}
                  fallback={
                    <p
                      style={{
                        margin: 0,
                        color: tokens.colors.text.muted,
                        'font-size': tokens.font.sizes.sm,
                        'text-align': 'center',
                        padding: tokens.spacing.md,
                      }}
                    >
                      No accountability buddies added yet. Add buddies in the extension settings to
                      receive deletion alerts.
                    </p>
                  }
                >
                  <For each={data()!.buddies}>
                    {(buddy) => (
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'space-between',
                          padding: `${tokens.spacing.sm} 0`,
                          'border-bottom': `1px solid ${tokens.colors.border}20`,
                        }}
                      >
                        <div>
                          <div
                            style={{
                              'font-size': tokens.font.sizes.sm,
                              'font-weight': tokens.font.weights.medium,
                              color: tokens.colors.text.primary,
                            }}
                          >
                            {buddy.name}
                          </div>
                          <div
                            style={{
                              'font-size': tokens.font.sizes.xs,
                              color: tokens.colors.text.muted,
                            }}
                          >
                            {buddy.email}
                          </div>
                        </div>
                        <span
                          style={{
                            'font-size': tokens.font.sizes.xs,
                            padding: `2px ${tokens.spacing.sm}`,
                            'border-radius': tokens.radius.sm,
                            background: buddy.verified
                              ? `${tokens.colors.brand.success}20`
                              : `${tokens.colors.brand.secondary}20`,
                            color: buddy.verified
                              ? tokens.colors.brand.success
                              : tokens.colors.brand.secondary,
                            'font-weight': tokens.font.weights.medium,
                          }}
                        >
                          {buddy.verified ? 'Verified' : 'Pending'}
                        </span>
                      </div>
                    )}
                  </For>
                </Show>
              </div>
            </div>
          </section>

          {/* Effectiveness Summary (Extras only) */}
          <Show when={hasExtras()}>
            <section style={{ 'margin-bottom': tokens.spacing.xl }}>
              <div
                style={{
                  background: tokens.colors.surface,
                  border: `1px solid ${tokens.colors.border}`,
                  'border-radius': tokens.radius.lg,
                  padding: tokens.spacing.lg,
                }}
              >
                <h3
                  style={{
                    margin: `0 0 ${tokens.spacing.md}`,
                    'font-size': tokens.font.sizes.base,
                    'font-weight': tokens.font.weights.semibold,
                    color: tokens.colors.text.secondary,
                  }}
                >
                  Effectiveness Summary
                </h3>
                <div
                  style={{
                    display: 'grid',
                    'grid-template-columns': 'repeat(auto-fit, minmax(160px, 1fr))',
                    gap: tokens.spacing.md,
                  }}
                >
                  <MiniStat
                    label="Fatigue Rate"
                    value={
                      data()!.stats.today.sitesBlocked > 0
                        ? `${Math.round((data()!.stats.today.fatigueEvents / data()!.stats.today.sitesBlocked) * 100)}%`
                        : '--'
                    }
                    description="Blocks that deterred access"
                  />
                  <MiniStat
                    label="Puzzle Accuracy"
                    value={
                      data()!.stats.today.puzzlesSolved + data()!.stats.today.puzzlesFailed > 0
                        ? `${Math.round(
                            (data()!.stats.today.puzzlesSolved /
                              (data()!.stats.today.puzzlesSolved +
                                data()!.stats.today.puzzlesFailed)) *
                              100
                          )}%`
                        : '--'
                    }
                    description="Correct puzzle answers today"
                  />
                  <MiniStat
                    label="Access Granted"
                    value={String(data()!.stats.today.accessGranted)}
                    description="Times access was unlocked today"
                  />
                  <MiniStat
                    label="All-Time Blocks"
                    value={String(data()!.stats.allTime.sitesBlocked)}
                    description="Total sites blocked since install"
                  />
                </div>
              </div>
            </section>
          </Show>

          {/* No Data State */}
          <Show when={data()!.stats.allTime.sitesBlocked === 0 && data()!.devices.length === 0}>
            <section
              style={{
                background: tokens.colors.surface,
                border: `1px solid ${tokens.colors.border}`,
                'border-radius': tokens.radius.lg,
                padding: tokens.spacing.xxl,
                'text-align': 'center',
              }}
            >
              <Shield size={48} color={tokens.colors.brand.primary} weight="duotone" />
              <h3
                style={{
                  margin: `${tokens.spacing.md} 0 ${tokens.spacing.sm}`,
                  'font-size': tokens.font.sizes.xl,
                  'font-weight': tokens.font.weights.bold,
                }}
              >
                Get Started with Brain Gate
              </h3>
              <p
                style={{
                  margin: `0 auto ${tokens.spacing.lg}`,
                  'max-width': '500px',
                  color: tokens.colors.text.secondary,
                  'font-size': tokens.font.sizes.sm,
                  'line-height': '1.6',
                }}
              >
                Install the Brain Gate browser extension and sign in with your TACo account to start
                tracking your browsing habits and building better digital discipline.
              </p>
              <button
                type="button"
                onClick={() => navigate({ to: '/braingate' })}
                style={{
                  padding: `${tokens.spacing.md} ${tokens.spacing.xl}`,
                  background: tokens.colors.brand.primary,
                  color: 'white',
                  border: 'none',
                  'border-radius': tokens.radius.md,
                  'font-size': tokens.font.sizes.base,
                  'font-weight': tokens.font.weights.semibold,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = tokens.colors.brand.primaryHover;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = tokens.colors.brand.primary;
                }}
              >
                Download Extension
              </button>
            </section>
          </Show>
        </Show>
      </main>

      {/* Paywall */}
      <Paywall isOpen={showPaywall()} onClose={() => setShowPaywall(false)} feature="brain_gate" />

      {/* Onboarding: Walkthrough prompt */}
      <Show when={walkthroughPrompt()}>
        {(prompt) => (
          <BrainGateWalkthroughPrompt
            viewName={prompt().displayName}
            onAccept={() => {
              const status = BrainGateOnboardingService.acceptGroupWalkthrough(prompt().group);
              setWalkthroughStatus(status);
              setWalkthroughPrompt(null);
            }}
            onDecline={() => {
              BrainGateOnboardingService.declineGroupWalkthrough(prompt().group);
              setWalkthroughPrompt(null);
            }}
            showSkipAll={true}
            onSkipAll={() => {
              BrainGateOnboardingService.skipAll();
              setWalkthroughPrompt(null);
              setWalkthroughStatus({
                inProgress: false,
                currentIndex: 0,
                totalSteps: 0,
                currentStep: null,
              });
            }}
          />
        )}
      </Show>

      {/* Onboarding: Spotlight overlay */}
      <Show when={walkthroughStatus().inProgress && walkthroughStatus().currentStep}>
        {(currentStep) => (
          <BrainGateSpotlightOverlay
            step={currentStep()}
            currentIndex={walkthroughStatus().currentIndex}
            totalSteps={walkthroughStatus().totalSteps}
            onNext={() => setWalkthroughStatus(BrainGateOnboardingService.nextWalkthroughStep())}
            onBack={() =>
              setWalkthroughStatus(BrainGateOnboardingService.previousWalkthroughStep())
            }
            onClose={() => setWalkthroughStatus(BrainGateOnboardingService.endWalkthrough())}
          />
        )}
      </Show>
    </div>
  );
};

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

const StatCard: Component<{
  icon: Component<{ size?: number; color?: string }>;
  iconColor: string;
  label: string;
  value: string;
  subtext: string;
}> = (props) => {
  return (
    <div
      style={{
        background: tokens.colors.surface,
        border: `1px solid ${tokens.colors.border}`,
        'border-radius': tokens.radius.lg,
        padding: tokens.spacing.lg,
        transition: 'border-color 0.2s',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = `${tokens.colors.brand.primary}40`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = tokens.colors.border;
      }}
    >
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: tokens.spacing.sm,
          'margin-bottom': tokens.spacing.md,
          color: props.iconColor,
        }}
      >
        {props.icon}
        <span
          style={{
            'font-size': tokens.font.sizes.sm,
            color: tokens.colors.text.muted,
            'font-weight': tokens.font.weights.medium,
          }}
        >
          {props.label}
        </span>
      </div>
      <div
        style={{
          'font-size': tokens.font.sizes.xxl,
          'font-weight': tokens.font.weights.bold,
          'font-family': tokens.font.monoFamily,
          color: tokens.colors.text.primary,
          'margin-bottom': tokens.spacing.xs,
        }}
      >
        {props.value}
      </div>
      <div
        style={{
          'font-size': tokens.font.sizes.xs,
          color: tokens.colors.text.muted,
        }}
      >
        {props.subtext}
      </div>
    </div>
  );
};

const CategoryBar: Component<{
  label: string;
  count: number;
  total: number;
  color: string;
}> = (props) => {
  const percentage = () => (props.total > 0 ? Math.round((props.count / props.total) * 100) : 0);

  return (
    <div style={{ 'margin-bottom': tokens.spacing.md }}>
      <div
        style={{
          display: 'flex',
          'justify-content': 'space-between',
          'margin-bottom': tokens.spacing.xs,
        }}
      >
        <span style={{ 'font-size': tokens.font.sizes.sm, color: tokens.colors.text.secondary }}>
          {props.label}
        </span>
        <span
          style={{
            'font-size': tokens.font.sizes.sm,
            color: tokens.colors.text.muted,
            'font-family': tokens.font.monoFamily,
          }}
        >
          {props.count} ({percentage()}%)
        </span>
      </div>
      <div
        style={{
          height: '6px',
          background: tokens.colors.surfaceElevated,
          'border-radius': '3px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${percentage()}%`,
            background: props.color,
            'border-radius': '3px',
            transition: 'width 0.3s ease',
          }}
        />
      </div>
    </div>
  );
};

const DomainRow: Component<{
  domain: string;
  category: string;
  count: number;
}> = (props) => {
  const categoryColor = () => {
    switch (props.category) {
      case 'pornography':
        return tokens.colors.category.pornography;
      case 'social_media':
      case 'socialMedia':
        return tokens.colors.category.socialMedia;
      case 'entertainment':
        return tokens.colors.category.entertainment;
      default:
        return tokens.colors.text.muted;
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'space-between',
        padding: `${tokens.spacing.sm} 0`,
        'border-bottom': `1px solid ${tokens.colors.border}20`,
      }}
    >
      <div style={{ display: 'flex', 'align-items': 'center', gap: tokens.spacing.sm }}>
        <Globe size={14} color={categoryColor()} />
        <span style={{ 'font-size': tokens.font.sizes.sm, color: tokens.colors.text.primary }}>
          {props.domain}
        </span>
      </div>
      <span
        style={{
          'font-size': tokens.font.sizes.xs,
          color: tokens.colors.text.muted,
          'font-family': tokens.font.monoFamily,
        }}
      >
        {props.count}
      </span>
    </div>
  );
};

const MiniStat: Component<{
  label: string;
  value: string;
  description: string;
}> = (props) => {
  return (
    <div
      style={{
        padding: tokens.spacing.md,
        background: tokens.colors.surfaceElevated,
        'border-radius': tokens.radius.md,
      }}
    >
      <div
        style={{
          'font-size': tokens.font.sizes.xs,
          color: tokens.colors.text.muted,
          'margin-bottom': tokens.spacing.xs,
          'text-transform': 'uppercase',
          'letter-spacing': '0.5px',
        }}
      >
        {props.label}
      </div>
      <div
        style={{
          'font-size': tokens.font.sizes.xl,
          'font-weight': tokens.font.weights.bold,
          'font-family': tokens.font.monoFamily,
          color: tokens.colors.text.primary,
          'margin-bottom': tokens.spacing.xs,
        }}
      >
        {props.value}
      </div>
      <div
        style={{
          'font-size': '11px',
          color: tokens.colors.text.muted,
        }}
      >
        {props.description}
      </div>
    </div>
  );
};
