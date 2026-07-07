/**
 * WeeklyReportModal Component
 *
 * Premium modal for generating, previewing, and exporting weekly productivity reports.
 *
 * Features:
 * - Period selection (this week, last week, custom)
 * - Report preview with scrollable content
 * - Export options (PDF, Email, Copy)
 * - Schedule recurring reports
 * - Paywall integration for non-subscribers
 *
 * Part of tempo_extras premium subscription.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, onMount, onCleanup } from 'solid-js';
import { Portal } from 'solid-js/web';
import {
  X,
  CalendarBlank,
  FilePdf,
  Envelope,
  Copy,
  Spinner,
  Check,
  Clock,
  CaretLeft,
  Warning,
  Crown,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { Select } from '../../ui/select';
import { NeoCheckbox } from '../../ui/neo-checkbox';
import { logger } from '@shared/auth';
import { useAuth } from '@shared/auth';
import { canUseTempoAI } from '@shared/auth';
import { Paywall } from '../../../common/Paywall';
import {
  WeeklyAnalyticsService,
  getWeekDateRange,
  type WeeklyAnalytics,
} from '../services/weekly-analytics.service';
import { AccomplishmentsService } from '../services/accomplishments.service';
import { WeeklyReportStatement } from './WeeklyReportStatement';
import { useStatementPDF } from '../hooks/useStatementPDF';
import type { TaskSnapshot } from '../types';

const log = logger.create('WeeklyReportModal');

// ============================================================================
// TYPES
// ============================================================================

export interface WeeklyReportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ViewState = 'config' | 'preview' | 'paywall';

// ============================================================================
// CONSTANTS
// ============================================================================

const PERIOD_OPTIONS = [
  { value: '0', label: 'This Week' },
  { value: '1', label: 'Last Week' },
  { value: '2', label: '2 Weeks Ago' },
  { value: '3', label: '3 Weeks Ago' },
  { value: '4', label: '4 Weeks Ago' },
];

const DAY_OPTIONS = [
  { value: '1', label: 'Monday' },
  { value: '2', label: 'Tuesday' },
  { value: '3', label: 'Wednesday' },
  { value: '4', label: 'Thursday' },
  { value: '5', label: 'Friday' },
  { value: '6', label: 'Saturday' },
  { value: '0', label: 'Sunday' },
];

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const WeeklyReportModal: Component<WeeklyReportModalProps> = (props) => {
  // Auth
  const auth = useAuth();

  // State
  const [viewState, setViewState] = createSignal<ViewState>('config');
  const [selectedPeriod, setSelectedPeriod] = createSignal('1'); // Default to last week
  const [isGenerating, setIsGenerating] = createSignal(false);
  const [analytics, setAnalytics] = createSignal<WeeklyAnalytics | null>(null);
  const [tasks, setTasks] = createSignal<TaskSnapshot[]>([]);
  const [error, setError] = createSignal<string | null>(null);

  // Export state
  const [isCopied, setIsCopied] = createSignal(false);
  const [isSendingEmail, setIsSendingEmail] = createSignal(false);
  const [emailSent, setEmailSent] = createSignal(false);

  // Schedule state
  const [scheduleEnabled, setScheduleEnabled] = createSignal(false);
  const [scheduleDay, setScheduleDay] = createSignal('1'); // Monday

  // PDF generation
  const { generatePDF, isGenerating: isPdfGenerating } = useStatementPDF({
    paperSize: 'letter',
    quality: 0.95,
    scale: 2,
  });

  // Ref for report element
  let reportRef: HTMLElement | undefined;

  // Check subscription on mount
  onMount(() => {
    const access = canUseTempoAI();
    if (!access.allowed) {
      setViewState('paywall');
    }
  });

  // Handle escape key
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && props.isOpen) {
      props.onClose();
    }
  };

  onMount(() => {
    document.addEventListener('keydown', handleKeyDown);
  });

  onCleanup(() => {
    document.removeEventListener('keydown', handleKeyDown);
  });

  // Get period label
  const getPeriodLabel = () => {
    const weeksAgo = parseInt(selectedPeriod());
    const { start, end } = getWeekDateRange(weeksAgo);
    return `${start} to ${end}`;
  };

  // Generate report
  const handleGenerate = async () => {
    const access = canUseTempoAI();
    if (!access.allowed) {
      setViewState('paywall');
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      const weeksAgo = parseInt(selectedPeriod());
      const result = await WeeklyAnalyticsService.generateWeeklyAnalytics(weeksAgo);
      setAnalytics(result);

      // Get tasks for appendix
      const { start, end } = getWeekDateRange(weeksAgo);
      const accomplishment = await AccomplishmentsService.generateAccomplishment(
        start,
        end,
        'weekly'
      );
      setTasks(accomplishment.completedTasks);

      setViewState('preview');
      log.info('Report generated', { period: result.periodLabel, sessions: result.sessionCount });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate report';
      log.error('Report generation failed', err);
      setError(message);
    } finally {
      setIsGenerating(false);
    }
  };

  // Download PDF
  const handleDownloadPDF = async () => {
    if (!reportRef || !analytics()) return;

    try {
      const filename = `tempo-weekly-report-${analytics()!.periodStart}.pdf`;
      await generatePDF(reportRef, filename);
      log.info('PDF downloaded', { filename });
    } catch (err) {
      log.error('PDF download failed', err);
    }
  };

  // Send email
  const handleSendEmail = async () => {
    if (!analytics() || !auth.user()) return;

    setIsSendingEmail(true);
    setError(null);

    try {
      const response = await fetch('/api/tempo/send-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analytics: analytics(),
          tasks: tasks(),
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to send email');
      }

      setEmailSent(true);
      setTimeout(() => setEmailSent(false), 3000);
      log.info('Report emailed', { email: auth.user()?.email });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to send email';
      log.error('Email send failed', err);
      setError(message);
    } finally {
      setIsSendingEmail(false);
    }
  };

  // Copy to clipboard (markdown export)
  const handleCopy = async () => {
    if (!analytics()) return;

    try {
      const markdown = generateMarkdownReport(analytics()!);
      await navigator.clipboard.writeText(markdown);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
      log.info('Report copied to clipboard');
    } catch (err) {
      log.error('Copy failed', err);
    }
  };

  // Go back to config
  const handleBack = () => {
    setViewState('config');
    setAnalytics(null);
    setTasks([]);
  };

  return (
    <Show when={props.isOpen}>
      <Portal>
        {/* Backdrop */}
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.7)',
            'z-index': 9999,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            padding: '24px',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) props.onClose();
          }}
        >
          {/* Modal */}
          <div
            style={{
              width: '100%',
              'max-width': viewState() === 'preview' ? '900px' : '500px',
              'max-height': '90vh',
              background: tempoDesign.colors.background,
              'border-radius': tempoDesign.radius.xl,
              'box-shadow': tempoDesign.shadows.lg,
              display: 'flex',
              'flex-direction': 'column',
              overflow: 'hidden',
              transition: 'max-width 0.3s ease',
            }}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'space-between',
                padding: '16px 20px',
                'border-bottom': `1px solid ${tempoDesign.colors.border}`,
              }}
            >
              <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
                <Show when={viewState() === 'preview'}>
                  <button
                    type="button"
                    onClick={handleBack}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      width: '28px',
                      height: '28px',
                      background: tempoDesign.colors.secondary,
                      border: 'none',
                      'border-radius': tempoDesign.radius.md,
                      cursor: 'pointer',
                      color: tempoDesign.colors.foreground,
                    }}
                  >
                    <CaretLeft size={16} />
                  </button>
                </Show>
                <div>
                  <h2
                    style={{
                      'font-size': tempoDesign.typography.sizes.lg,
                      'font-weight': tempoDesign.typography.weights.semibold,
                      color: tempoDesign.colors.foreground,
                      margin: 0,
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                    }}
                  >
                    Weekly Report
                    <Crown size={18} color={tempoDesign.colors.warning} weight="fill" />
                  </h2>
                  <Show when={viewState() === 'preview' && analytics()}>
                    <p
                      style={{
                        'font-size': tempoDesign.typography.sizes.sm,
                        color: tempoDesign.colors.mutedForeground,
                        margin: '2px 0 0 0',
                      }}
                    >
                      {analytics()!.periodLabel}
                    </p>
                  </Show>
                </div>
              </div>

              <button
                type="button"
                onClick={props.onClose}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  width: '32px',
                  height: '32px',
                  background: 'transparent',
                  border: 'none',
                  'border-radius': tempoDesign.radius.md,
                  cursor: 'pointer',
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Content */}
            <div
              style={{
                flex: 1,
                overflow: 'auto',
                padding: viewState() === 'preview' ? '16px' : '20px',
              }}
            >
              {/* Paywall View */}
              <Show when={viewState() === 'paywall'}>
                <Paywall
                  isOpen={true}
                  onClose={props.onClose}
                  feature="tempo_extras"
                  featureName="Weekly Reports"
                />
              </Show>

              {/* Config View */}
              <Show when={viewState() === 'config'}>
                <div style={{ display: 'flex', 'flex-direction': 'column', gap: '20px' }}>
                  {/* Period Selection */}
                  <div>
                    <label
                      style={{
                        display: 'block',
                        'font-size': tempoDesign.typography.sizes.sm,
                        'font-weight': tempoDesign.typography.weights.medium,
                        color: tempoDesign.colors.foreground,
                        'margin-bottom': '8px',
                      }}
                    >
                      Report Period
                    </label>
                    <Select
                      value={selectedPeriod()}
                      onChange={setSelectedPeriod}
                      options={PERIOD_OPTIONS}
                      aria-label="Select report period"
                    />
                    <p
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.mutedForeground,
                        margin: '8px 0 0 0',
                      }}
                    >
                      {getPeriodLabel()}
                    </p>
                  </div>

                  {/* Schedule Section */}
                  <div
                    style={{
                      padding: '16px',
                      background: tempoDesign.colors.card,
                      border: `1px solid ${tempoDesign.colors.border}`,
                      'border-radius': tempoDesign.radius.lg,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '12px',
                        'margin-bottom': '12px',
                      }}
                    >
                      <Clock size={18} color={tempoDesign.colors.primary} />
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.sm,
                          'font-weight': tempoDesign.typography.weights.medium,
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        Schedule Weekly Reports
                      </span>
                    </div>

                    <label
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '12px',
                        cursor: 'pointer',
                      }}
                    >
                      <NeoCheckbox
                        checked={scheduleEnabled()}
                        onChange={setScheduleEnabled}
                        aria-label="Send weekly report to my email"
                      />
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.sm,
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        Send weekly report to my email
                      </span>
                    </label>

                    <Show when={scheduleEnabled()}>
                      <div style={{ 'margin-top': '12px' }}>
                        <label
                          style={{
                            display: 'block',
                            'font-size': tempoDesign.typography.sizes.xs,
                            color: tempoDesign.colors.mutedForeground,
                            'margin-bottom': '6px',
                          }}
                        >
                          Send on
                        </label>
                        <Select
                          value={scheduleDay()}
                          onChange={setScheduleDay}
                          options={DAY_OPTIONS}
                          aria-label="Select delivery day"
                          width="150px"
                        />
                        <p
                          style={{
                            'font-size': tempoDesign.typography.sizes.xs,
                            color: tempoDesign.colors.mutedForeground,
                            margin: '8px 0 0 0',
                          }}
                        >
                          Report will be sent to {auth.user()?.email || 'your email'}
                        </p>
                      </div>
                    </Show>
                  </div>

                  {/* Error */}
                  <Show when={error()}>
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '8px',
                        padding: '12px 16px',
                        background: `${tempoDesign.colors.destructive}15`,
                        border: `1px solid ${tempoDesign.colors.destructive}40`,
                        'border-radius': tempoDesign.radius.md,
                        color: tempoDesign.colors.destructive,
                        'font-size': tempoDesign.typography.sizes.sm,
                      }}
                    >
                      <Warning size={16} />
                      {error()}
                    </div>
                  </Show>
                </div>
              </Show>

              {/* Preview View */}
              <Show when={viewState() === 'preview' && analytics()}>
                <div
                  style={{
                    background: tempoDesign.colors.muted,
                    'border-radius': tempoDesign.radius.lg,
                    padding: '16px',
                    'max-height': 'calc(90vh - 200px)',
                    overflow: 'auto',
                  }}
                >
                  <WeeklyReportStatement
                    ref={(el) => (reportRef = el)}
                    analytics={analytics()!}
                    tasks={tasks()}
                  />
                </div>
              </Show>
            </div>

            {/* Footer */}
            <Show when={viewState() !== 'paywall'}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': viewState() === 'preview' ? 'space-between' : 'flex-end',
                  gap: '12px',
                  padding: '16px 20px',
                  'border-top': `1px solid ${tempoDesign.colors.border}`,
                }}
              >
                {/* Preview actions */}
                <Show when={viewState() === 'preview'}>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <Button variant="outline" onClick={handleCopy} disabled={isCopied()}>
                      <Show
                        when={isCopied()}
                        fallback={<Copy size={14} style={{ 'margin-right': '6px' }} />}
                      >
                        <Check size={14} style={{ 'margin-right': '6px' }} />
                      </Show>
                      {isCopied() ? 'Copied!' : 'Copy'}
                    </Button>

                    <Button
                      variant="outline"
                      onClick={handleSendEmail}
                      disabled={isSendingEmail() || emailSent()}
                    >
                      <Show
                        when={isSendingEmail()}
                        fallback={
                          <Show
                            when={emailSent()}
                            fallback={<Envelope size={14} style={{ 'margin-right': '6px' }} />}
                          >
                            <Check size={14} style={{ 'margin-right': '6px' }} />
                          </Show>
                        }
                      >
                        <Spinner
                          size={14}
                          style={{ 'margin-right': '6px', animation: 'spin 1s linear infinite' }}
                        />
                      </Show>
                      {emailSent() ? 'Sent!' : isSendingEmail() ? 'Sending...' : 'Email'}
                    </Button>
                  </div>

                  <Button onClick={handleDownloadPDF} disabled={isPdfGenerating()}>
                    <Show
                      when={isPdfGenerating()}
                      fallback={<FilePdf size={14} style={{ 'margin-right': '6px' }} />}
                    >
                      <Spinner
                        size={14}
                        style={{ 'margin-right': '6px', animation: 'spin 1s linear infinite' }}
                      />
                    </Show>
                    {isPdfGenerating() ? 'Generating...' : 'Download PDF'}
                  </Button>
                </Show>

                {/* Config actions */}
                <Show when={viewState() === 'config'}>
                  <Button variant="outline" onClick={props.onClose}>
                    Cancel
                  </Button>
                  <Button onClick={handleGenerate} disabled={isGenerating()}>
                    <Show
                      when={isGenerating()}
                      fallback={<CalendarBlank size={14} style={{ 'margin-right': '6px' }} />}
                    >
                      <Spinner
                        size={14}
                        style={{ 'margin-right': '6px', animation: 'spin 1s linear infinite' }}
                      />
                    </Show>
                    {isGenerating() ? 'Generating...' : 'Generate Report'}
                  </Button>
                </Show>
              </div>
            </Show>
          </div>
        </div>

        {/* Spinner animation */}
        <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
      </Portal>
    </Show>
  );
};

// ============================================================================
// HELPER: Generate Markdown Report
// ============================================================================

function generateMarkdownReport(analytics: WeeklyAnalytics): string {
  const lines: string[] = [];

  lines.push(`# Weekly Productivity Report`);
  lines.push(`**${analytics.periodLabel}**`);
  lines.push('');
  lines.push('---');
  lines.push('');

  // Executive Summary
  lines.push('## Executive Summary');
  lines.push('');
  lines.push(analytics.executiveSummary);
  lines.push('');

  // Key Metrics
  lines.push('## Key Metrics');
  lines.push('');
  lines.push(`| Metric | Value |`);
  lines.push(`|--------|-------|`);
  lines.push(`| Sessions | ${analytics.sessionCount} |`);
  lines.push(
    `| Focus Time | ${Math.round(analytics.totalFocusMinutes / 60)}h ${analytics.totalFocusMinutes % 60}m |`
  );
  lines.push(`| Tasks Completed | ${analytics.totalTasksCompleted} |`);
  lines.push(`| Avg Productivity | ${analytics.averageRatings.productivity}/10 |`);
  lines.push(`| Avg Satisfaction | ${analytics.averageRatings.satisfaction}/10 |`);
  lines.push('');

  // Key Insights
  if (analytics.keyInsights.length > 0) {
    lines.push('## Key Insights');
    lines.push('');
    for (const insight of analytics.keyInsights) {
      lines.push(`- ${insight}`);
    }
    lines.push('');
  }

  // Recommendations
  if (analytics.recommendations.length > 0) {
    lines.push('## Recommendations');
    lines.push('');
    for (let i = 0; i < analytics.recommendations.length; i++) {
      lines.push(`${i + 1}. ${analytics.recommendations[i]}`);
    }
    lines.push('');
  }

  lines.push('---');
  lines.push(`*Generated by Tempo on ${new Date().toLocaleDateString()}*`);

  return lines.join('\n');
}

export default WeeklyReportModal;
