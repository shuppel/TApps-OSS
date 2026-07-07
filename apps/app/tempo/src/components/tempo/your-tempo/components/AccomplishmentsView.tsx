/**
 * Accomplishments View Component
 *
 * Displays and manages accomplishment records with:
 * - Period selection (weekly, monthly, quarterly, custom)
 * - Summary statistics
 * - Completed tasks list with grouping
 * - Export functionality (text, markdown, JSON)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createMemo, For, Show, onMount } from 'solid-js';
import {
  CalendarBlank,
  Trophy,
  Clock,
  CheckCircle,
  Tag,
  Export,
  Copy,
  Download,
  CaretDown,
  Spinner,
  FileText,
  ArrowLeft,
  Star,
  X,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { logger } from '@shared/auth';
import {
  AccomplishmentsService,
  type AccomplishmentPeriod,
  type AccomplishmentSummary,
} from '../services/accomplishments.service';
import type { Accomplishment, TaskSnapshot } from '../types';

const log = logger.create('AccomplishmentsView');

// ============================================================================
// TYPES
// ============================================================================

type ExportFormat = 'text' | 'markdown' | 'json';

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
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

interface SummaryStatProps {
  label: string;
  value: string | number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: any;
  color?: string;
}

const SummaryStat: Component<SummaryStatProps> = (props) => {
  const IconComponent = props.icon;

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: '8px',
        padding: '16px',
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.border}`,
        'border-radius': tempoDesign.radius.lg,
        'min-width': '140px',
      }}
    >
      <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
        <IconComponent size={16} color={props.color || tempoDesign.colors.primary} />
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.xs,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          {props.label}
        </span>
      </div>
      <span
        style={{
          'font-size': tempoDesign.typography.sizes.xl,
          'font-weight': tempoDesign.typography.weights.bold,
          color: props.color || tempoDesign.colors.foreground,
        }}
      >
        {props.value}
      </span>
    </div>
  );
};

// ============================================================================
// TASK ITEM COMPONENT
// ============================================================================

interface TaskItemProps {
  task: TaskSnapshot;
}

const TaskItem: Component<TaskItemProps> = (props) => {
  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: '12px',
        padding: '12px 16px',
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.border}`,
        'border-radius': tempoDesign.radius.md,
      }}
    >
      <CheckCircle size={18} weight="fill" color={tempoDesign.colors.frog} />

      <div style={{ flex: 1 }}>
        <div
          style={{
            'font-size': tempoDesign.typography.sizes.sm,
            color: tempoDesign.colors.foreground,
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
          }}
        >
          {props.task.title}
          <Show when={props.task.isFrog}>
            <span
              style={{
                'font-size': '10px',
                padding: '2px 6px',
                background: tempoDesign.colors.primary + '15',
                color: tempoDesign.colors.primary,
                'border-radius': tempoDesign.radius.full,
                'font-weight': tempoDesign.typography.weights.medium,
              }}
            >
              FROG
            </span>
          </Show>
        </div>
        <div
          style={{
            'font-size': tempoDesign.typography.sizes.xs,
            color: tempoDesign.colors.mutedForeground,
            'margin-top': '2px',
          }}
        >
          {props.task.sessionDate} - {formatDuration(props.task.duration)}
        </div>
      </div>

      <Show when={props.task.tags && props.task.tags.length > 0}>
        <div style={{ display: 'flex', gap: '4px' }}>
          <For each={props.task.tags!.slice(0, 2)}>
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
                #{tag}
              </span>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
};

// ============================================================================
// EXPORT MODAL COMPONENT
// ============================================================================

interface ExportModalProps {
  isOpen: boolean;
  accomplishment: Accomplishment;
  onClose: () => void;
}

const ExportModal: Component<ExportModalProps> = (props) => {
  const [selectedFormat, setSelectedFormat] = createSignal<ExportFormat>('markdown');
  const [copied, setCopied] = createSignal(false);

  const exportContent = createMemo(() => {
    switch (selectedFormat()) {
      case 'text':
        return AccomplishmentsService.exportAsText(props.accomplishment);
      case 'markdown':
        return AccomplishmentsService.exportAsMarkdown(props.accomplishment);
      case 'json':
        return AccomplishmentsService.exportAsJSON(props.accomplishment);
    }
  });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportContent());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      AccomplishmentsService.markAsExported(props.accomplishment.id, selectedFormat());
      log.info('Copied accomplishment to clipboard', { format: selectedFormat() });
    } catch (error) {
      log.error('Failed to copy to clipboard', error);
    }
  };

  const handleDownload = () => {
    const content = exportContent();
    const extensions: Record<ExportFormat, string> = {
      text: 'txt',
      markdown: 'md',
      json: 'json',
    };
    const mimeTypes: Record<ExportFormat, string> = {
      text: 'text/plain',
      markdown: 'text/markdown',
      json: 'application/json',
    };

    const blob = new Blob([content], { type: mimeTypes[selectedFormat()] });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `accomplishments-${props.accomplishment.periodStart}-${props.accomplishment.periodEnd}.${extensions[selectedFormat()]}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    AccomplishmentsService.markAsExported(props.accomplishment.id, selectedFormat());
    log.info('Downloaded accomplishment', { format: selectedFormat() });
  };

  return (
    <Show when={props.isOpen}>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          'z-index': 1000,
          padding: '24px',
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) props.onClose();
        }}
      >
        <div
          style={{
            background: tempoDesign.colors.background,
            'border-radius': tempoDesign.radius.xl,
            'box-shadow': tempoDesign.shadows.lg,
            'max-width': '800px',
            width: '100%',
            'max-height': '80vh',
            display: 'flex',
            'flex-direction': 'column',
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '20px 24px',
              'border-bottom': `1px solid ${tempoDesign.colors.border}`,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
            }}
          >
            <div>
              <h3
                style={{
                  'font-size': tempoDesign.typography.sizes.lg,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.foreground,
                  margin: 0,
                }}
              >
                Export Accomplishments
              </h3>
              <p
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                  margin: '4px 0 0 0',
                }}
              >
                {props.accomplishment.periodStart} to {props.accomplishment.periodEnd}
              </p>
            </div>
            <button
              type="button"
              onClick={props.onClose}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '8px',
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              <X size={20} />
            </button>
          </div>

          {/* Format Selection */}
          <div
            style={{
              padding: '16px 24px',
              'border-bottom': `1px solid ${tempoDesign.colors.border}`,
              display: 'flex',
              gap: '12px',
            }}
          >
            <For each={['markdown', 'text', 'json'] as ExportFormat[]}>
              {(format) => (
                <button
                  type="button"
                  onClick={() => setSelectedFormat(format)}
                  style={{
                    padding: '8px 16px',
                    background:
                      selectedFormat() === format
                        ? tempoDesign.colors.primary
                        : tempoDesign.colors.muted,
                    border: 'none',
                    'border-radius': tempoDesign.radius.md,
                    cursor: 'pointer',
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: selectedFormat() === format ? 'white' : tempoDesign.colors.foreground,
                    'text-transform': 'capitalize',
                  }}
                >
                  {format}
                </button>
              )}
            </For>
          </div>

          {/* Preview */}
          <div
            style={{
              flex: 1,
              padding: '16px 24px',
              overflow: 'auto',
            }}
          >
            <pre
              style={{
                'font-family': 'monospace',
                'font-size': '12px',
                'white-space': 'pre-wrap',
                'word-break': 'break-word',
                background: tempoDesign.colors.muted,
                padding: '16px',
                'border-radius': tempoDesign.radius.md,
                color: tempoDesign.colors.foreground,
                margin: 0,
                'max-height': '300px',
                overflow: 'auto',
              }}
            >
              {exportContent()}
            </pre>
          </div>

          {/* Actions */}
          <div
            style={{
              padding: '16px 24px',
              'border-top': `1px solid ${tempoDesign.colors.border}`,
              display: 'flex',
              gap: '12px',
              'justify-content': 'flex-end',
            }}
          >
            <Button variant="outline" onClick={handleCopy}>
              <Copy size={16} style={{ 'margin-right': '6px' }} />
              {copied() ? 'Copied!' : 'Copy to Clipboard'}
            </Button>
            <Button onClick={handleDownload}>
              <Download size={16} style={{ 'margin-right': '6px' }} />
              Download
            </Button>
          </div>

          {/* Tenure cross-promotion */}
          <div
            style={{
              padding: '12px 24px',
              background: tempoDesign.colors.muted,
              'border-radius': `0 0 ${tempoDesign.radius.xl} ${tempoDesign.radius.xl}`,
              'font-size': tempoDesign.typography.sizes.xs,
              color: tempoDesign.colors.mutedForeground,
              'text-align': 'center',
            }}
          >
            Tip: Track your accomplishments for performance reviews in{' '}
            <a
              href="/tenure"
              style={{
                color: tempoDesign.colors.primary,
                'text-decoration': 'none',
              }}
            >
              Tenure
            </a>
          </div>
        </div>
      </div>
    </Show>
  );
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export interface AccomplishmentsViewProps {
  onBack?: () => void;
}

export const AccomplishmentsView: Component<AccomplishmentsViewProps> = (props) => {
  // State
  const [availablePeriods, setAvailablePeriods] = createSignal<AccomplishmentPeriod[]>([]);
  const [selectedPeriod, setSelectedPeriod] = createSignal<AccomplishmentPeriod | null>(null);
  const [summary, setSummary] = createSignal<AccomplishmentSummary | null>(null);
  const [accomplishment, setAccomplishment] = createSignal<Accomplishment | null>(null);
  const [isLoading, setIsLoading] = createSignal(false);
  const [isGenerating, setIsGenerating] = createSignal(false);
  const [showPeriodDropdown, setShowPeriodDropdown] = createSignal(false);
  const [showExportModal, setShowExportModal] = createSignal(false);

  // Load available periods on mount
  onMount(() => {
    const periods = AccomplishmentsService.getAvailablePeriods();
    setAvailablePeriods(periods);

    // Select current week by default
    if (periods.length > 0) {
      handlePeriodSelect(periods[0]);
    }
  });

  // Handle period selection
  const handlePeriodSelect = async (period: AccomplishmentPeriod) => {
    setSelectedPeriod(period);
    setShowPeriodDropdown(false);
    setIsLoading(true);

    try {
      // Get summary without generating full accomplishment
      const summaryData = await AccomplishmentsService.getAccomplishmentSummary(
        period.start,
        period.end,
        period.type
      );
      setSummary(summaryData);
      setAccomplishment(null); // Clear any existing full accomplishment

      log.info('Loaded period summary', { period: period.label, tasks: summaryData.taskCount });
    } catch (error) {
      log.error('Failed to load period summary', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Generate full accomplishment
  const handleGenerateAccomplishment = async () => {
    const period = selectedPeriod();
    if (!period) return;

    setIsGenerating(true);

    try {
      const generated = await AccomplishmentsService.generateAccomplishment(
        period.start,
        period.end,
        period.type
      );
      setAccomplishment(generated);
      log.info('Generated accomplishment', { id: generated.id });
    } catch (error) {
      log.error('Failed to generate accomplishment', error);
    } finally {
      setIsGenerating(false);
    }
  };

  // Group tasks by story block
  const tasksByStory = createMemo(() => {
    const acc = accomplishment();
    if (!acc) return new Map<string, TaskSnapshot[]>();

    const map = new Map<string, TaskSnapshot[]>();
    for (const task of acc.completedTasks) {
      const existing = map.get(task.storyBlockTitle) || [];
      existing.push(task);
      map.set(task.storyBlockTitle, existing);
    }
    return map;
  });

  return (
    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '24px' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
        }}
      >
        <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
          <Show when={props.onBack}>
            <Button variant="ghost" size="sm" onClick={props.onBack}>
              <ArrowLeft size={16} />
            </Button>
          </Show>
          <div>
            <h2
              style={{
                'font-size': tempoDesign.typography.sizes.xl,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.foreground,
                margin: 0,
              }}
            >
              Accomplishments
            </h2>
            <p
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
                margin: '4px 0 0 0',
              }}
            >
              Review and export your completed work
            </p>
          </div>
        </div>

        {/* Period Selector */}
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => setShowPeriodDropdown(!showPeriodDropdown())}
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
              padding: '10px 16px',
              background: tempoDesign.colors.card,
              border: `1px solid ${tempoDesign.colors.border}`,
              'border-radius': tempoDesign.radius.md,
              cursor: 'pointer',
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.foreground,
            }}
          >
            <CalendarBlank size={16} />
            {selectedPeriod()?.label || 'Select Period'}
            <CaretDown size={12} />
          </button>

          <Show when={showPeriodDropdown()}>
            <div
              style={{
                position: 'absolute',
                top: '100%',
                right: 0,
                'margin-top': '8px',
                background: tempoDesign.colors.card,
                border: `1px solid ${tempoDesign.colors.border}`,
                'border-radius': tempoDesign.radius.lg,
                'box-shadow': tempoDesign.shadows.lg,
                'min-width': '200px',
                'z-index': 100,
                overflow: 'hidden',
              }}
            >
              <For each={availablePeriods()}>
                {(period) => (
                  <button
                    type="button"
                    onClick={() => handlePeriodSelect(period)}
                    style={{
                      display: 'block',
                      width: '100%',
                      padding: '12px 16px',
                      background:
                        selectedPeriod()?.label === period.label
                          ? tempoDesign.colors.primary + '15'
                          : 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      'text-align': 'left',
                      'font-size': tempoDesign.typography.sizes.sm,
                      color:
                        selectedPeriod()?.label === period.label
                          ? tempoDesign.colors.primary
                          : tempoDesign.colors.foreground,
                    }}
                  >
                    <div style={{ 'font-weight': tempoDesign.typography.weights.medium }}>
                      {period.label}
                    </div>
                    <div
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.mutedForeground,
                        'margin-top': '2px',
                      }}
                    >
                      {period.start} to {period.end}
                    </div>
                  </button>
                )}
              </For>
            </div>
          </Show>
        </div>
      </div>

      {/* Loading State */}
      <Show when={isLoading()}>
        <div
          style={{
            padding: '48px',
            'text-align': 'center',
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          <Spinner size={24} style={{ animation: 'spin 1s linear infinite' }} />
          <p style={{ 'margin-top': '12px' }}>Loading period data...</p>
        </div>
      </Show>

      {/* Summary Stats */}
      <Show when={!isLoading() && summary()}>
        <div
          style={{
            display: 'flex',
            gap: '16px',
            'flex-wrap': 'wrap',
          }}
        >
          <SummaryStat
            label="Tasks Completed"
            value={summary()!.taskCount}
            icon={CheckCircle}
            color={tempoDesign.colors.frog}
          />
          <SummaryStat
            label="Focus Time"
            value={formatDuration(summary()!.focusMinutes)}
            icon={Clock}
            color={tempoDesign.colors.primary}
          />
          <SummaryStat label="Sessions" value={summary()!.sessionCount} icon={CalendarBlank} />
          <SummaryStat label="Debriefs" value={summary()!.debriefCount} icon={FileText} />
          <Show when={summary()!.averageProductivity !== null}>
            <SummaryStat
              label="Avg Productivity"
              value={`${summary()!.averageProductivity}/10`}
              icon={Star}
              color={getRatingColor(summary()!.averageProductivity!)}
            />
          </Show>
        </div>
      </Show>

      {/* Generate / Export Actions */}
      <Show when={!isLoading() && summary()}>
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '12px',
            padding: '16px',
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.border}`,
            'border-radius': tempoDesign.radius.lg,
          }}
        >
          <Trophy size={24} color={tempoDesign.colors.primary} />
          <div style={{ flex: 1 }}>
            <div
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': tempoDesign.typography.weights.medium,
                color: tempoDesign.colors.foreground,
              }}
            >
              {accomplishment()
                ? 'Accomplishment record generated!'
                : 'Generate a full accomplishment record'}
            </div>
            <div
              style={{
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.mutedForeground,
                'margin-top': '2px',
              }}
            >
              {accomplishment()
                ? 'Export to share with your manager or add to your brag document'
                : 'Includes completed tasks, wins, and learnings from debriefs'}
            </div>
          </div>

          <Show
            when={accomplishment()}
            fallback={
              <Button onClick={handleGenerateAccomplishment} disabled={isGenerating()}>
                <Show
                  when={isGenerating()}
                  fallback={
                    <>
                      <Trophy size={14} style={{ 'margin-right': '6px' }} />
                      Generate
                    </>
                  }
                >
                  <>
                    <Spinner size={14} style={{ 'margin-right': '6px' }} />
                    Generating...
                  </>
                </Show>
              </Button>
            }
          >
            <Button onClick={() => setShowExportModal(true)}>
              <Export size={14} style={{ 'margin-right': '6px' }} />
              Export
            </Button>
          </Show>
        </div>
      </Show>

      {/* Top Tags */}
      <Show when={!isLoading() && summary()?.topTags && summary()!.topTags.length > 0}>
        <div>
          <h3
            style={{
              'font-size': tempoDesign.typography.sizes.md,
              'font-weight': tempoDesign.typography.weights.medium,
              color: tempoDesign.colors.foreground,
              margin: '0 0 12px 0',
            }}
          >
            Top Tags
          </h3>
          <div style={{ display: 'flex', gap: '8px', 'flex-wrap': 'wrap' }}>
            <For each={summary()!.topTags}>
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
                  <Tag size={14} color={tempoDesign.colors.primary} />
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

      {/* Completed Tasks (after generation) */}
      <Show when={accomplishment() && accomplishment()!.completedTasks.length > 0}>
        <div>
          <h3
            style={{
              'font-size': tempoDesign.typography.sizes.md,
              'font-weight': tempoDesign.typography.weights.medium,
              color: tempoDesign.colors.foreground,
              margin: '0 0 12px 0',
            }}
          >
            Completed Tasks ({accomplishment()!.completedTasks.length})
          </h3>

          <For each={Array.from(tasksByStory())}>
            {([storyTitle, tasks]) => (
              <div style={{ 'margin-bottom': '16px' }}>
                <div
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.medium,
                    color: tempoDesign.colors.mutedForeground,
                    'margin-bottom': '8px',
                    'padding-left': '4px',
                  }}
                >
                  {storyTitle}
                </div>
                <div style={{ display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
                  <For each={tasks}>{(task) => <TaskItem task={task} />}</For>
                </div>
              </div>
            )}
          </For>
        </div>
      </Show>

      {/* Empty State */}
      <Show when={!isLoading() && summary() && summary()!.taskCount === 0}>
        <div
          style={{
            padding: '48px',
            'text-align': 'center',
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.border}`,
            'border-radius': tempoDesign.radius.lg,
          }}
        >
          <Trophy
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
            No completed tasks this period
          </h3>
          <p
            style={{
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.mutedForeground,
              margin: 0,
            }}
          >
            Complete some focus sessions to build your accomplishments!
          </p>
        </div>
      </Show>

      {/* Export Modal */}
      <Show when={accomplishment()}>
        <ExportModal
          isOpen={showExportModal()}
          accomplishment={accomplishment()!}
          onClose={() => setShowExportModal(false)}
        />
      </Show>

      {/* Inline styles for spinner animation */}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default AccomplishmentsView;
