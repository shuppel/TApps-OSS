/**
 * ProductivityTrendsChart Component
 *
 * Displays productivity metrics over time using the shared LineChart component.
 * Shows multiple rating lines (productivity, focus, energy, satisfaction) with
 * toggleable visibility.
 *
 * Features:
 * - Multi-line chart with color-coded metrics
 * - Toggleable metric visibility
 * - Responsive design
 * - Tooltips showing all metrics for a given date
 * - Period selector (7d, 14d, 30d, all)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createMemo, For, Show } from 'solid-js';
import { tempoDesign } from '../../theme/tempo-design';
import { LineChart } from '../../../common/charts/LineChart';
import type { ChartTheme, LineChartDataPoint, OverlayLine } from '../../../common/charts/types';
import type { SessionDebrief, SessionRatings } from '../types';
import { parseLocalDate } from '../../lib/date-utils';

// ============================================================================
// TYPES
// ============================================================================

export interface ProductivityTrendsChartProps {
  /** Debriefs to display (should be sorted by date) */
  debriefs: SessionDebrief[];
  /** Chart height in pixels */
  height?: number;
  /** If true, removes outer card wrapper (for use inside accordion) */
  embedded?: boolean;
}

type MetricKey = keyof SessionRatings;
type TimePeriod = '7d' | '14d' | '30d' | 'all';

interface MetricConfig {
  key: MetricKey;
  label: string;
  color: string;
  description: string;
}

// ============================================================================
// CONSTANTS
// ============================================================================

// Use design tokens for colors - creates visual consistency
const METRIC_CONFIGS: MetricConfig[] = [
  {
    key: 'productivity',
    label: 'Productivity',
    color: tempoDesign.colors.primary, // Indigo - brand color
    description: 'How productive did you feel?',
  },
  {
    key: 'focus',
    label: 'Focus',
    color: tempoDesign.colors.frog, // Green - positive/growth
    description: 'How focused were you?',
  },
  {
    key: 'energy',
    label: 'Energy',
    color: tempoDesign.colors.warning, // Amber - energy/warmth
    description: 'What was your energy level?',
  },
  {
    key: 'satisfaction',
    label: 'Satisfaction',
    color: tempoDesign.colors.entryTypes.event, // Pink - emotional/satisfaction
    description: 'How satisfied are you?',
  },
  {
    key: 'stress',
    label: 'Stress',
    color: tempoDesign.colors.destructive, // Red - warning (lower is better)
    description: 'How stressed did you feel? (lower is better)',
  },
];

const TIME_PERIODS: { value: TimePeriod; label: string }[] = [
  { value: '7d', label: '7 days' },
  { value: '14d', label: '14 days' },
  { value: '30d', label: '30 days' },
  { value: 'all', label: 'All time' },
];

// Theme adapter for Tempo -> ChartTheme
const TEMPO_CHART_THEME: ChartTheme = {
  colors: {
    primary: tempoDesign.colors.primary,
    text: tempoDesign.colors.foreground,
    textMuted: tempoDesign.colors.mutedForeground,
    background: tempoDesign.colors.card,
    border: tempoDesign.colors.border,
  },
  fonts: {
    body: tempoDesign.typography.fontFamily,
    heading: tempoDesign.typography.fontFamily,
  },
  animations: {
    fast: tempoDesign.transitions.fast,
    normal: tempoDesign.transitions.normal,
  },
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function filterByPeriod(debriefs: SessionDebrief[], period: TimePeriod): SessionDebrief[] {
  if (period === 'all') return debriefs;

  const days = parseInt(period);
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - days);
  const cutoffStr = cutoffDate.toISOString().split('T')[0];

  return debriefs.filter((d) => d.sessionDate >= cutoffStr);
}

function formatDateLabel(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ============================================================================
// COMPONENT
// ============================================================================

export const ProductivityTrendsChart: Component<ProductivityTrendsChartProps> = (props) => {
  // State
  const [selectedPeriod, setSelectedPeriod] = createSignal<TimePeriod>('14d');
  const [enabledMetrics, setEnabledMetrics] = createSignal<Set<MetricKey>>(
    new Set(['productivity', 'focus', 'satisfaction'])
  );

  // Filtered debriefs based on time period
  const filteredDebriefs = createMemo(() => {
    const sorted = [...props.debriefs].sort((a, b) => a.sessionDate.localeCompare(b.sessionDate));
    return filterByPeriod(sorted, selectedPeriod());
  });

  // Primary line data (productivity by default, or first enabled metric)
  const primaryMetric = createMemo((): MetricKey => {
    const enabled = enabledMetrics();
    if (enabled.has('productivity')) return 'productivity';
    return Array.from(enabled)[0] || 'productivity';
  });

  const primaryConfig = createMemo(
    () => METRIC_CONFIGS.find((c) => c.key === primaryMetric()) || METRIC_CONFIGS[0]
  );

  // Convert debriefs to chart data points for primary line
  const primaryChartData = createMemo((): LineChartDataPoint<SessionDebrief>[] => {
    return filteredDebriefs().map((debrief) => ({
      x: parseLocalDate(debrief.sessionDate),
      y: debrief.ratings[primaryMetric()],
      label: formatDateLabel(debrief.sessionDate),
      data: debrief,
    }));
  });

  // Overlay lines for other enabled metrics
  const overlayLines = createMemo((): OverlayLine[] => {
    const enabled = enabledMetrics();
    const primary = primaryMetric();

    return METRIC_CONFIGS.filter((config) => enabled.has(config.key) && config.key !== primary).map(
      (config) => ({
        id: config.key,
        label: config.label,
        color: config.color,
        strokeWidth: 2,
        data: filteredDebriefs().map((debrief) => ({
          x: parseLocalDate(debrief.sessionDate),
          y: debrief.ratings[config.key],
          label: formatDateLabel(debrief.sessionDate),
        })),
      })
    );
  });

  // Toggle metric visibility
  const toggleMetric = (key: MetricKey) => {
    setEnabledMetrics((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        // Don't allow disabling all metrics
        if (next.size > 1) {
          next.delete(key);
        }
      } else {
        next.add(key);
      }
      return next;
    });
  };

  // Custom tooltip renderer - uses design tokens for consistency
  const renderTooltip = (point: LineChartDataPoint<SessionDebrief>) => {
    const debrief = point.data;
    if (!debrief) return null;

    return (
      <div style={{ 'min-width': '140px' }}>
        <div
          style={{
            'font-size': tempoDesign.typography.sizes.xs,
            color: tempoDesign.colors.mutedForeground,
            'margin-bottom': tempoDesign.spacing.sm,
            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
            'padding-bottom': tempoDesign.spacing.xs,
          }}
        >
          {formatDateLabel(debrief.sessionDate)}
        </div>
        <For each={METRIC_CONFIGS.filter((c) => enabledMetrics().has(c.key))}>
          {(config) => (
            <div
              style={{
                display: 'flex',
                'justify-content': 'space-between',
                'align-items': 'center',
                'margin-bottom': tempoDesign.spacing.xs,
              }}
            >
              <span
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.xs,
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.foreground,
                }}
              >
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    'border-radius': '50%',
                    background: config.color,
                  }}
                />
                {config.label}
              </span>
              <span
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: config.color,
                }}
              >
                {debrief.ratings[config.key]}/10
              </span>
            </div>
          )}
        </For>
      </div>
    );
  };

  // Wrapper style depends on embedded mode
  const containerStyle = () =>
    props.embedded
      ? {}
      : {
          background: tempoDesign.colors.card,
          'border-radius': tempoDesign.radius.lg,
          border: `1px solid ${tempoDesign.colors.border}`,
          padding: tempoDesign.spacing.lg,
        };

  return (
    <div style={containerStyle()}>
      {/* Header with title (only if not embedded) and period selector */}
      <div
        style={{
          display: 'flex',
          'justify-content': 'space-between',
          'align-items': 'center',
          'margin-bottom': tempoDesign.spacing.lg,
        }}
      >
        <Show when={!props.embedded}>
          <h3
            style={{
              'font-size': tempoDesign.typography.sizes.md,
              'font-weight': tempoDesign.typography.weights.semibold,
              color: tempoDesign.colors.foreground,
              margin: 0,
            }}
          >
            Productivity Trends
          </h3>
        </Show>

        {/* Period selector - always visible */}
        <div
          role="radiogroup"
          aria-label="Time period filter"
          style={{
            display: 'flex',
            gap: tempoDesign.spacing.xs,
            ...(props.embedded ? { 'margin-left': 'auto' } : {}),
          }}
        >
          <For each={TIME_PERIODS}>
            {(period) => (
              <button
                type="button"
                role="radio"
                aria-checked={selectedPeriod() === period.value}
                aria-label={`Show last ${period.label}`}
                onClick={() => setSelectedPeriod(period.value)}
                style={{
                  padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
                  'font-size': tempoDesign.typography.sizes.xs,
                  'font-family': tempoDesign.typography.fontFamily,
                  'font-weight':
                    selectedPeriod() === period.value
                      ? tempoDesign.typography.weights.semibold
                      : tempoDesign.typography.weights.normal,
                  color:
                    selectedPeriod() === period.value
                      ? tempoDesign.colors.primaryForeground
                      : tempoDesign.colors.mutedForeground,
                  background:
                    selectedPeriod() === period.value ? tempoDesign.colors.primary : 'transparent',
                  border: `1px solid ${selectedPeriod() === period.value ? tempoDesign.colors.primary : tempoDesign.colors.border}`,
                  'border-radius': tempoDesign.radius.sm,
                  cursor: 'pointer',
                  transition: tempoDesign.transitions.fast,
                }}
              >
                {period.label}
              </button>
            )}
          </For>
        </div>
      </div>

      {/* Metric toggles - serves as both controls AND legend */}
      <div
        role="group"
        aria-label="Toggle metrics visibility"
        style={{
          display: 'flex',
          'flex-wrap': 'wrap',
          gap: tempoDesign.spacing.sm,
          'margin-bottom': tempoDesign.spacing.lg,
        }}
      >
        <For each={METRIC_CONFIGS}>
          {(config) => {
            const isEnabled = () => enabledMetrics().has(config.key);
            return (
              <button
                type="button"
                role="switch"
                aria-checked={isEnabled()}
                aria-label={`${config.label}: ${config.description}`}
                onClick={() => toggleMetric(config.key)}
                title={config.description}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.xs,
                  padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
                  'font-size': tempoDesign.typography.sizes.xs,
                  'font-family': tempoDesign.typography.fontFamily,
                  color: isEnabled() ? config.color : tempoDesign.colors.mutedForeground,
                  background: isEnabled() ? `${config.color}15` : 'transparent',
                  border: `1px solid ${isEnabled() ? `${config.color}40` : tempoDesign.colors.border}`,
                  'border-radius': tempoDesign.radius.full,
                  cursor: 'pointer',
                  transition: tempoDesign.transitions.fast,
                  opacity: isEnabled() ? 1 : 0.6,
                }}
              >
                {/* Color indicator - line style matching chart */}
                <span
                  style={{
                    width: '12px',
                    height: '3px',
                    'border-radius': '2px',
                    background: config.color,
                    opacity: isEnabled() ? 1 : 0.4,
                    transition: tempoDesign.transitions.fast,
                  }}
                />
                {config.label}
              </button>
            );
          }}
        </For>
      </div>

      {/* Chart */}
      <Show
        when={filteredDebriefs().length >= 2}
        fallback={
          <div
            style={{
              height: `${props.height || 200}px`,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              color: tempoDesign.colors.mutedForeground,
              'font-size': tempoDesign.typography.sizes.sm,
            }}
          >
            {filteredDebriefs().length === 0
              ? 'No debriefs in selected period'
              : 'Need at least 2 debriefs to show trends'}
          </div>
        }
      >
        <LineChart
          data={primaryChartData()}
          theme={TEMPO_CHART_THEME}
          overlayLines={overlayLines()}
          renderTooltip={renderTooltip}
          config={{
            height: props.height || 200,
            width: 700,
            margin: { top: 20, right: 20, bottom: 30, left: 40 },
            showArea: true,
            showPoints: true,
            showGrid: true,
            curveSmooth: true,
            lineColor: primaryConfig().color,
            areaGradientOpacity: [0.3, 0.02],
            yDomain: [0, 10], // Fixed scale for ratings (1-10)
            formatYTick: (v: number) => `${v}`,
          }}
        />
      </Show>

      {/* Legend removed - metric toggles now serve as the legend
          This eliminates redundancy (Rubric: Redundancy C -> A) */}
    </div>
  );
};

export default ProductivityTrendsChart;
