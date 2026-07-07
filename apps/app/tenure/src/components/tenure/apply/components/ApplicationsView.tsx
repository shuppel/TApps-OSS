/**
 * ApplicationsView
 *
 * Shows all agentic job applications with live status.
 * Polls /api/apply/applications every 10s while any are in_progress or queued.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createEffect, For, Show, onCleanup } from 'solid-js';
import { authFetch } from '@shared/auth'
import { logger } from '@shared/auth'

const log = logger.create('Apply:ApplicationsView');

// ============================================================================
// TYPES
// ============================================================================

export interface Application {
  id: string;
  jobId: string;
  jobTitle: string;
  company: string;
  applicationUrl: string;
  status:
    | 'queued'
    | 'in_progress'
    | 'submitted'
    | 'captcha_required'
    | 'failed'
    | 'manual_required'
    | 'skipped';
  attemptNumber: number;
  fieldsDetected: number;
  fieldsFilled: number;
  stepsCompleted: number;
  stepsTotal: number;
  confirmationUrl?: string;
  confirmationText?: string;
  errorMessage?: string;
  failReason?: string;
  coverLetter?: string;
  answers?: { question: string; answer: string }[];
  queuedAt: string;
  startedAt?: string;
  completedAt?: string;
}

// ============================================================================
// STATUS CONFIG
// ============================================================================

const STATUS_CONFIG: Record<
  Application['status'],
  { label: string; color: string; bg: string; icon: string; pulse?: boolean }
> = {
  queued: { label: 'Queued', color: '#94A3B8', bg: '#94A3B820', icon: '◷' },
  in_progress: { label: 'Applying...', color: '#60A5FA', bg: '#60A5FA20', icon: '⟳', pulse: true },
  submitted: { label: 'Submitted', color: '#34D399', bg: '#34D39920', icon: '✓' },
  captcha_required: { label: 'CAPTCHA Required', color: '#FBBF24', bg: '#FBBF2420', icon: '!' },
  manual_required: { label: 'Manual Required', color: '#F97316', bg: '#F9731620', icon: '↗' },
  failed: { label: 'Failed', color: '#F87171', bg: '#F8717120', icon: '✕' },
  skipped: { label: 'Skipped', color: '#64748B', bg: '#64748B20', icon: '—' },
};

// ============================================================================
// COMPONENT
// ============================================================================

interface ApplicationsViewProps {
  currentTheme: () => {
    colors: {
      primary: string;
      secondary: string;
      text: string;
      textMuted: string;
      textOnPrimary: string;
      background: string;
      surface: string;
      border: string;
      success: string;
      warning: string;
      error: string;
    };
    fonts: { body: string; heading: string };
    gradients: { primary: string };
  };
}

export const ApplicationsView: Component<ApplicationsViewProps> = (props) => {
  const t = () => props.currentTheme();
  const [applications, setApplications] = createSignal<Application[]>([]);
  const [isLoading, setIsLoading] = createSignal(true);
  const [selectedApp, setSelectedApp] = createSignal<Application | null>(null);
  const [pollInterval, setPollInterval] = createSignal<ReturnType<typeof setInterval> | null>(null);

  const hasActiveJobs = () =>
    applications().some((a) => a.status === 'queued' || a.status === 'in_progress');

  const fetchApplications = async () => {
    try {
      const res = await authFetch('/api/apply/applications');
      if (!res.ok) return;
      const data = (await res.json()) as { success: boolean; applications: Application[] };
      if (data.success) setApplications(data.applications);
    } catch (err) {
      log.warn('Failed to fetch applications', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Initial load
  fetchApplications();

  // Poll while jobs are active
  createEffect(() => {
    const active = hasActiveJobs();

    if (active && !pollInterval()) {
      const id = setInterval(fetchApplications, 10_000);
      setPollInterval(id);
    } else if (!active && pollInterval()) {
      clearInterval(pollInterval()!);
      setPollInterval(null);
    }
  });

  onCleanup(() => {
    if (pollInterval()) clearInterval(pollInterval()!);
  });

  // Stats
  const stats = () => {
    const apps = applications();
    return {
      total: apps.length,
      submitted: apps.filter((a) => a.status === 'submitted').length,
      inProgress: apps.filter((a) => a.status === 'in_progress' || a.status === 'queued').length,
      needsAttention: apps.filter(
        (a) => a.status === 'captcha_required' || a.status === 'manual_required'
      ).length,
      failed: apps.filter((a) => a.status === 'failed').length,
    };
  };

  // ============================================================================
  return (
    <div>
      <Show
        when={!isLoading()}
        fallback={
          <div style={{ padding: '40px', 'text-align': 'center', color: t().colors.textMuted }}>
            Loading applications...
          </div>
        }
      >
        {/* Stats bar */}
        <Show when={applications().length > 0}>
          <div
            style={{
              display: 'grid',
              'grid-template-columns': 'repeat(4, 1fr)',
              gap: '12px',
              'margin-bottom': '24px',
            }}
          >
            <For
              each={[
                { label: 'Submitted', value: stats().submitted, color: '#34D399' },
                { label: 'In Progress', value: stats().inProgress, color: '#60A5FA' },
                { label: 'Needs Attention', value: stats().needsAttention, color: '#FBBF24' },
                { label: 'Failed', value: stats().failed, color: '#F87171' },
              ]}
            >
              {(s) => (
                <div
                  style={{
                    padding: '16px',
                    background: t().colors.surface,
                    'border-radius': '10px',
                    border: `1px solid ${t().colors.border}`,
                    'text-align': 'center',
                  }}
                >
                  <div style={{ 'font-size': '28px', 'font-weight': '700', color: s.color }}>
                    {s.value}
                  </div>
                  <div
                    style={{
                      'font-size': '12px',
                      color: t().colors.textMuted,
                      'margin-top': '4px',
                    }}
                  >
                    {s.label}
                  </div>
                </div>
              )}
            </For>
          </div>
        </Show>

        {/* Application list */}
        <Show
          when={applications().length > 0}
          fallback={
            <div
              style={{
                padding: '60px 24px',
                'text-align': 'center',
                color: t().colors.textMuted,
                background: t().colors.surface,
                'border-radius': '12px',
                border: `1px dashed ${t().colors.border}`,
              }}
            >
              <div style={{ 'font-size': '32px', 'margin-bottom': '12px' }}>⚡</div>
              <div
                style={{
                  'font-size': '16px',
                  'font-weight': '600',
                  color: t().colors.text,
                  'margin-bottom': '8px',
                }}
              >
                No applications yet
              </div>
              <div style={{ 'font-size': '14px' }}>
                Use the Scanner to find jobs, evaluate them, then click Apply to start applying.
              </div>
            </div>
          }
        >
          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '10px' }}>
            <For each={applications()}>
              {(app) => {
                const cfg = STATUS_CONFIG[app.status];
                return (
                  <div
                    style={{
                      padding: '16px 20px',
                      background: t().colors.surface,
                      border: `1px solid ${
                        app.status === 'captcha_required' || app.status === 'manual_required'
                          ? cfg.color + '60'
                          : t().colors.border
                      }`,
                      'border-radius': '10px',
                      display: 'flex',
                      'align-items': 'center',
                      gap: '14px',
                      cursor: 'pointer',
                      transition: 'border-color 0.15s ease',
                    }}
                    onClick={() => setSelectedApp(app)}
                  >
                    {/* Status icon */}
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        'border-radius': '8px',
                        background: cfg.bg,
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                        'font-size': '16px',
                        color: cfg.color,
                        'flex-shrink': 0,
                        animation: cfg.pulse ? 'spin 2s linear infinite' : 'none',
                      }}
                    >
                      {cfg.icon}
                    </div>

                    {/* Job info */}
                    <div style={{ flex: 1, 'min-width': 0 }}>
                      <div
                        style={{
                          'font-weight': '600',
                          'font-size': '14px',
                          color: t().colors.text,
                          overflow: 'hidden',
                          'text-overflow': 'ellipsis',
                          'white-space': 'nowrap',
                        }}
                      >
                        {app.jobTitle}
                      </div>
                      <div style={{ 'font-size': '12px', color: t().colors.textMuted }}>
                        {app.company}
                      </div>
                    </div>

                    {/* Progress (for in_progress) */}
                    <Show when={app.status === 'in_progress' && app.stepsTotal > 0}>
                      <div
                        style={{
                          'font-size': '12px',
                          color: t().colors.textMuted,
                          'white-space': 'nowrap',
                        }}
                      >
                        Step {app.stepsCompleted}/{app.stepsTotal}
                      </div>
                    </Show>

                    {/* Fields filled */}
                    <Show when={app.fieldsDetected > 0 && app.status !== 'queued'}>
                      <div
                        style={{
                          'font-size': '12px',
                          color: t().colors.textMuted,
                          'white-space': 'nowrap',
                        }}
                      >
                        {app.fieldsFilled}/{app.fieldsDetected} fields
                      </div>
                    </Show>

                    {/* Status badge */}
                    <span
                      style={{
                        padding: '4px 10px',
                        'border-radius': '12px',
                        background: cfg.bg,
                        color: cfg.color,
                        'font-size': '12px',
                        'font-weight': '600',
                        'white-space': 'nowrap',
                        'flex-shrink': 0,
                      }}
                    >
                      {cfg.label}
                    </span>

                    {/* Manual action button for attention-needed */}
                    <Show
                      when={app.status === 'captcha_required' || app.status === 'manual_required'}
                    >
                      <a
                        href={app.applicationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          padding: '6px 12px',
                          'border-radius': '8px',
                          border: `1px solid ${cfg.color}`,
                          background: 'transparent',
                          color: cfg.color,
                          'font-size': '12px',
                          'font-weight': '600',
                          'text-decoration': 'none',
                          'white-space': 'nowrap',
                          'flex-shrink': 0,
                        }}
                      >
                        Complete Manually
                      </a>
                    </Show>
                  </div>
                );
              }}
            </For>
          </div>
        </Show>

        {/* Detail drawer */}
        <Show when={selectedApp()}>
          {(app) => (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                'z-index': 1000,
                display: 'flex',
                'align-items': 'flex-end',
                background: 'rgba(0,0,0,0.6)',
              }}
              onClick={() => setSelectedApp(null)}
            >
              <div
                style={{
                  width: '100%',
                  'max-width': '640px',
                  margin: '0 auto',
                  background: t().colors.background,
                  'border-radius': '20px 20px 0 0',
                  padding: '24px',
                  'max-height': '80vh',
                  'overflow-y': 'auto',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div
                  style={{
                    display: 'flex',
                    'justify-content': 'space-between',
                    'margin-bottom': '20px',
                  }}
                >
                  <div>
                    <div
                      style={{ 'font-size': '18px', 'font-weight': '700', color: t().colors.text }}
                    >
                      {app().jobTitle}
                    </div>
                    <div style={{ 'font-size': '14px', color: t().colors.textMuted }}>
                      {app().company}
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedApp(null)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: t().colors.textMuted,
                      'font-size': '20px',
                    }}
                  >
                    ×
                  </button>
                </div>

                {/* Status */}
                <div style={{ 'margin-bottom': '16px' }}>
                  <span
                    style={{
                      padding: '6px 14px',
                      'border-radius': '14px',
                      background: STATUS_CONFIG[app().status].bg,
                      color: STATUS_CONFIG[app().status].color,
                      'font-size': '13px',
                      'font-weight': '600',
                    }}
                  >
                    {STATUS_CONFIG[app().status].label}
                  </span>
                </div>

                {/* Metrics */}
                <div
                  style={{
                    display: 'grid',
                    'grid-template-columns': 'repeat(3, 1fr)',
                    gap: '10px',
                    'margin-bottom': '16px',
                  }}
                >
                  <For
                    each={[
                      { label: 'Fields Detected', value: app().fieldsDetected },
                      { label: 'Fields Filled', value: app().fieldsFilled },
                      {
                        label: 'Steps Completed',
                        value: `${app().stepsCompleted}/${app().stepsTotal}`,
                      },
                    ]}
                  >
                    {(m) => (
                      <div
                        style={{
                          padding: '12px',
                          background: t().colors.surface,
                          'border-radius': '8px',
                          'text-align': 'center',
                        }}
                      >
                        <div
                          style={{
                            'font-size': '20px',
                            'font-weight': '700',
                            color: t().colors.text,
                          }}
                        >
                          {m.value}
                        </div>
                        <div style={{ 'font-size': '11px', color: t().colors.textMuted }}>
                          {m.label}
                        </div>
                      </div>
                    )}
                  </For>
                </div>

                {/* Confirmation */}
                <Show when={app().confirmationText}>
                  <div
                    style={{
                      padding: '12px',
                      background: '#34D39915',
                      'border-radius': '8px',
                      'margin-bottom': '12px',
                      'font-size': '13px',
                      color: '#34D399',
                    }}
                  >
                    {app().confirmationText}
                  </div>
                </Show>

                {/* Error */}
                <Show when={app().errorMessage}>
                  <div
                    style={{
                      padding: '12px',
                      background: '#F8717115',
                      'border-radius': '8px',
                      'margin-bottom': '12px',
                      'font-size': '13px',
                      color: '#F87171',
                    }}
                  >
                    {app().errorMessage}
                  </div>
                </Show>

                {/* Custom Q&A */}
                <Show when={(app().answers ?? []).length > 0}>
                  <div style={{ 'margin-bottom': '12px' }}>
                    <div
                      style={{
                        'font-size': '13px',
                        'font-weight': '600',
                        color: t().colors.text,
                        'margin-bottom': '8px',
                      }}
                    >
                      Custom Questions Answered
                    </div>
                    <For each={app().answers}>
                      {(qa) => (
                        <div
                          style={{
                            'margin-bottom': '8px',
                            padding: '10px',
                            background: t().colors.surface,
                            'border-radius': '8px',
                          }}
                        >
                          <div
                            style={{
                              'font-size': '12px',
                              color: t().colors.textMuted,
                              'margin-bottom': '4px',
                            }}
                          >
                            {qa.question}
                          </div>
                          <div style={{ 'font-size': '13px', color: t().colors.text }}>
                            {qa.answer}
                          </div>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>

                {/* Manual complete button */}
                <Show
                  when={app().status === 'captcha_required' || app().status === 'manual_required'}
                >
                  <a
                    href={app().applicationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'block',
                      'text-align': 'center',
                      padding: '14px',
                      'border-radius': '10px',
                      background: t().gradients.primary,
                      color: t().colors.textOnPrimary,
                      'font-weight': '700',
                      'font-size': '15px',
                      'text-decoration': 'none',
                      'margin-top': '8px',
                    }}
                  >
                    Complete Application Manually →
                  </a>
                </Show>
              </div>
            </div>
          )}
        </Show>
      </Show>
    </div>
  );
};
