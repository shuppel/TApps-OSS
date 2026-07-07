/**
 * BlsQueryPanel — User-facing BLS data query interface
 *
 * Allows premium users to explore Bureau of Labor Statistics data
 * by industry, occupation, and metric. Part of the Market Intelligence
 * section in the Trends tab.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createResource, Show, For, Switch, Match } from 'solid-js';
import { FluidCard } from '../../ui';
import { liquidTenure, pipelineAnimations } from '../../theme/liquid-tenure';
import { calmTokens } from '@/theme/calm-tokens';
import {
  getIndustryHeatmap,
  getIndustryJoltsData,
  getWageTrendTimeseries,
} from '../../../../../services/bls';
import { JOLTS_INDUSTRY_CODES } from '../../../../../types/bls.types';
import type {
  IndustryHeatmapEntry,
  IndustryJoltsEntry,
  WageTrendResult,
} from '../../../../../types/bls.types';
import { logger } from '@shared/auth'

type QueryTab = 'heatmap' | 'industry' | 'wage';

interface BlsQueryPanelProps {
  currentTheme: () => typeof liquidTenure;
}

const TAB_CONFIG: Array<{ id: QueryTab; label: string }> = [
  { id: 'heatmap', label: 'Industry Heatmap' },
  { id: 'industry', label: 'Industry Detail' },
  { id: 'wage', label: 'Wage Trends' },
];

const HEATMAP_COLORS: Record<
  IndustryHeatmapEntry['marketCondition'],
  { bg: string; border: string; text: string; badge: string }
> = {
  hot: {
    bg: 'rgba(239, 68, 68, 0.08)',
    border: 'rgba(239, 68, 68, 0.3)',
    text: '#EF4444',
    badge: 'Hot Market',
  },
  warm: {
    bg: 'rgba(245, 158, 11, 0.08)',
    border: 'rgba(245, 158, 11, 0.3)',
    text: '#F59E0B',
    badge: 'Warm Market',
  },
  cool: {
    bg: 'rgba(59, 130, 246, 0.08)',
    border: 'rgba(59, 130, 246, 0.3)',
    text: '#3B82F6',
    badge: 'Cool Market',
  },
  cold: {
    bg: 'rgba(107, 114, 128, 0.08)',
    border: 'rgba(107, 114, 128, 0.3)',
    text: '#6B7280',
    badge: 'Cold Market',
  },
};

export const BlsQueryPanel: Component<BlsQueryPanelProps> = (props) => {
  const theme = () => props.currentTheme();
  const [activeTab, setActiveTab] = createSignal<QueryTab>('heatmap');

  // Industry detail state
  const [selectedIndustry, setSelectedIndustry] = createSignal(JOLTS_INDUSTRY_CODES[0].code);
  const [industryResult, { refetch: refetchIndustry }] = createResource(
    selectedIndustry,
    async (code): Promise<IndustryJoltsEntry | null> => {
      try {
        const result = await getIndustryJoltsData(code);
        return result.success ? result.data : null;
      } catch (e) {
        logger.laborMarket.error('Industry query failed:', e);
        return null;
      }
    }
  );

  // Wage trend state
  const [socCodeInput, setSocCodeInput] = createSignal('15-1252');
  const [wageResult, { refetch: refetchWage }] = createResource(
    socCodeInput,
    async (code): Promise<WageTrendResult | null> => {
      try {
        const result = await getWageTrendTimeseries(code);
        return result.success ? result.data : null;
      } catch (e) {
        logger.laborMarket.error('Wage trend query failed:', e);
        return null;
      }
    }
  );

  // Heatmap state
  const [heatmapResult] = createResource(async (): Promise<IndustryHeatmapEntry[] | null> => {
    try {
      const result = await getIndustryHeatmap();
      return result.success ? result.data : null;
    } catch (e) {
      logger.laborMarket.error('Heatmap query failed:', e);
      return null;
    }
  });

  const formatRate = (val: number | null): string => {
    if (val === null || val === undefined) return '—';
    return `${val.toFixed(1)}%`;
  };

  const formatCount = (val: number | null): string => {
    if (val === null || val === undefined) return '—';
    if (val >= 1000) return `${(val / 1000).toFixed(1)}M`;
    return `${val.toFixed(0)}K`;
  };

  return (
    <FluidCard
      variant="elevated"
      style={{
        padding: '24px',
        display: 'flex',
        'flex-direction': 'column',
        gap: '20px',
      }}
    >
      {/* Header */}
      <div>
        <h3
          style={{
            margin: '0 0 4px',
            'font-size': '18px',
            'font-weight': '700',
            'font-family': theme().fonts.heading,
            color: theme().colors.text,
          }}
        >
          BLS Data Explorer
        </h3>
        <p
          style={{
            margin: 0,
            'font-size': '13px',
            color: calmTokens.colors.textMuted,
            'font-family': theme().fonts.body,
          }}
        >
          Query live Bureau of Labor Statistics data by industry or occupation
        </p>
      </div>

      {/* Tab Bar */}
      <div
        role="tablist"
        aria-label="BLS query mode"
        style={{
          display: 'flex',
          gap: '4px',
          padding: '4px',
          background: calmTokens.colors.surfaceElevated,
          'border-radius': '10px',
          border: `1px solid ${calmTokens.colors.borderSubtle}`,
        }}
      >
        <For each={TAB_CONFIG}>
          {(tab) => (
            <button
              role="tab"
              aria-selected={activeTab() === tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                flex: 1,
                padding: '8px 12px',
                background: activeTab() === tab.id ? `${theme().colors.primary}25` : 'transparent',
                border:
                  activeTab() === tab.id
                    ? `1px solid ${theme().colors.primary}50`
                    : '1px solid transparent',
                'border-radius': '8px',
                'font-size': '13px',
                'font-family': theme().fonts.body,
                'font-weight': activeTab() === tab.id ? '600' : '500',
                color: activeTab() === tab.id ? theme().colors.primary : theme().colors.textMuted,
                cursor: 'pointer',
                transition: `all ${pipelineAnimations.fast}`,
              }}
            >
              {tab.label}
            </button>
          )}
        </For>
      </div>

      {/* Tab Content */}
      <div style={{ 'min-height': '200px' }}>
        <Switch>
          {/* === HEATMAP TAB === */}
          <Match when={activeTab() === 'heatmap'}>
            <Show
              when={!heatmapResult.loading && heatmapResult()}
              fallback={
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    height: '160px',
                    color: calmTokens.colors.textMuted,
                    'font-size': '14px',
                  }}
                >
                  {heatmapResult.loading
                    ? 'Loading industry data from BLS...'
                    : 'No data available'}
                </div>
              }
            >
              <div
                style={{
                  display: 'grid',
                  'grid-template-columns': 'repeat(auto-fill, minmax(220px, 1fr))',
                  gap: '12px',
                }}
              >
                <For each={heatmapResult()}>
                  {(entry) => {
                    const colors = HEATMAP_COLORS[entry.marketCondition];
                    return (
                      <div
                        style={{
                          padding: '16px',
                          background: colors.bg,
                          border: `1px solid ${colors.border}`,
                          'border-radius': '12px',
                          transition: `all ${pipelineAnimations.fast}`,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'space-between',
                            'margin-bottom': '8px',
                          }}
                        >
                          <span
                            style={{
                              'font-size': '13px',
                              'font-weight': '600',
                              color: theme().colors.text,
                              'font-family': theme().fonts.heading,
                            }}
                          >
                            {entry.industryName}
                          </span>
                          <span
                            style={{
                              'font-size': '11px',
                              'font-weight': '600',
                              color: colors.text,
                              padding: '2px 8px',
                              background: `${colors.text}15`,
                              'border-radius': '20px',
                            }}
                          >
                            {colors.badge}
                          </span>
                        </div>
                        <p
                          style={{
                            margin: '0 0 8px',
                            'font-size': '12px',
                            color: calmTokens.colors.textMuted,
                            'line-height': '1.4',
                          }}
                        >
                          {entry.insight}
                        </p>
                        <div
                          style={{
                            display: 'flex',
                            gap: '12px',
                            'font-size': '11px',
                            color: calmTokens.colors.textMuted,
                          }}
                        >
                          <span>Openings: {formatRate(entry.jobOpeningsRate)}</span>
                          <span>Quits: {formatRate(entry.quitsRate)}</span>
                          <span>Layoffs: {formatRate(entry.layoffsRate)}</span>
                        </div>
                      </div>
                    );
                  }}
                </For>
              </div>
            </Show>
          </Match>

          {/* === INDUSTRY DETAIL TAB === */}
          <Match when={activeTab() === 'industry'}>
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}>
              {/* Selector */}
              <div style={{ display: 'flex', gap: '12px', 'align-items': 'center' }}>
                <select
                  value={selectedIndustry()}
                  onChange={(e) => setSelectedIndustry(e.currentTarget.value)}
                  style={{
                    padding: '10px 14px',
                    'font-size': '14px',
                    'font-family': theme().fonts.body,
                    background: calmTokens.colors.surfaceElevated,
                    border: `1px solid ${calmTokens.colors.border}`,
                    'border-radius': '8px',
                    color: theme().colors.text,
                    cursor: 'pointer',
                    flex: 1,
                  }}
                >
                  <For each={JOLTS_INDUSTRY_CODES}>
                    {(ind) => <option value={ind.code}>{ind.name}</option>}
                  </For>
                </select>
                <button
                  onClick={() => refetchIndustry()}
                  disabled={industryResult.loading}
                  style={{
                    padding: '10px 18px',
                    'font-size': '13px',
                    'font-weight': '600',
                    background: theme().colors.primary,
                    color: calmTokens.colors.background,
                    border: 'none',
                    'border-radius': '8px',
                    cursor: industryResult.loading ? 'not-allowed' : 'pointer',
                    opacity: industryResult.loading ? 0.6 : 1,
                  }}
                >
                  {industryResult.loading ? 'Querying...' : 'Query BLS'}
                </button>
              </div>

              {/* Results */}
              <Show
                when={industryResult() && !industryResult.loading}
                fallback={
                  <Show when={industryResult.loading}>
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                        height: '120px',
                        color: calmTokens.colors.textMuted,
                        'font-size': '14px',
                      }}
                    >
                      Fetching JOLTS data...
                    </div>
                  </Show>
                }
              >
                {(() => {
                  const data = industryResult()!;
                  const metrics = [
                    {
                      label: 'Job Openings',
                      value: formatCount(data.jobOpenings),
                      sub: formatRate(data.jobOpeningsRate),
                    },
                    {
                      label: 'Hires',
                      value: formatCount(data.hires),
                      sub: formatRate(data.hiresRate),
                    },
                    {
                      label: 'Quits',
                      value: formatCount(data.quits),
                      sub: formatRate(data.quitsRate),
                    },
                    {
                      label: 'Layoffs',
                      value: formatCount(data.layoffsDischarges),
                      sub: formatRate(data.layoffsDischargesRate),
                    },
                    {
                      label: 'Total Separations',
                      value: formatCount(data.totalSeparations),
                      sub: formatRate(data.totalSeparationsRate),
                    },
                  ];
                  return (
                    <div
                      style={{
                        display: 'grid',
                        'grid-template-columns': 'repeat(auto-fill, minmax(140px, 1fr))',
                        gap: '12px',
                      }}
                    >
                      <For each={metrics}>
                        {(m) => (
                          <div
                            style={{
                              padding: '14px',
                              background: calmTokens.colors.surfaceLight,
                              border: `1px solid ${calmTokens.colors.borderSubtle}`,
                              'border-radius': '10px',
                              'text-align': 'center',
                            }}
                          >
                            <div
                              style={{
                                'font-size': '11px',
                                color: calmTokens.colors.textMuted,
                                'text-transform': 'uppercase',
                                'letter-spacing': '0.05em',
                                'margin-bottom': '6px',
                              }}
                            >
                              {m.label}
                            </div>
                            <div
                              style={{
                                'font-size': '20px',
                                'font-weight': '700',
                                color: theme().colors.text,
                                'font-family': theme().fonts.heading,
                              }}
                            >
                              {m.value}
                            </div>
                            <div
                              style={{
                                'font-size': '11px',
                                color: calmTokens.colors.textMuted,
                                'margin-top': '2px',
                              }}
                            >
                              Rate: {m.sub}
                            </div>
                          </div>
                        )}
                      </For>
                    </div>
                  );
                })()}
              </Show>
            </div>
          </Match>

          {/* === WAGE TRENDS TAB === */}
          <Match when={activeTab() === 'wage'}>
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}>
              {/* Input */}
              <div style={{ display: 'flex', gap: '12px', 'align-items': 'center' }}>
                <input
                  type="text"
                  value={socCodeInput()}
                  onInput={(e) => setSocCodeInput(e.currentTarget.value)}
                  placeholder="Enter SOC code (e.g., 15-1252)"
                  style={{
                    padding: '10px 14px',
                    'font-size': '14px',
                    'font-family': theme().fonts.body,
                    background: calmTokens.colors.surfaceElevated,
                    border: `1px solid ${calmTokens.colors.border}`,
                    'border-radius': '8px',
                    color: theme().colors.text,
                    flex: 1,
                  }}
                />
                <button
                  onClick={() => refetchWage()}
                  disabled={wageResult.loading}
                  style={{
                    padding: '10px 18px',
                    'font-size': '13px',
                    'font-weight': '600',
                    background: theme().colors.primary,
                    color: calmTokens.colors.background,
                    border: 'none',
                    'border-radius': '8px',
                    cursor: wageResult.loading ? 'not-allowed' : 'pointer',
                    opacity: wageResult.loading ? 0.6 : 1,
                  }}
                >
                  {wageResult.loading ? 'Querying...' : 'Query BLS'}
                </button>
              </div>

              {/* Chart */}
              <Show
                when={wageResult() && !wageResult.loading}
                fallback={
                  <Show when={wageResult.loading}>
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                        height: '160px',
                        color: calmTokens.colors.textMuted,
                        'font-size': '14px',
                      }}
                    >
                      Fetching wage trend data...
                    </div>
                  </Show>
                }
              >
                {(() => {
                  const data = wageResult()!;
                  const points = data.timeseries.filter(
                    (p: (typeof data.timeseries)[0]) => p.value !== null
                  );
                  const values = points.map((p: (typeof points)[0]) => p.value!);
                  const minVal = Math.min(...values);
                  const maxVal = Math.max(...values);
                  const range = maxVal - minVal || 1;

                  const width = 600;
                  const height = 180;
                  const padding = { top: 20, right: 20, bottom: 40, left: 60 };
                  const chartW = width - padding.left - padding.right;
                  const chartH = height - padding.top - padding.bottom;

                  const xScale = (i: number) => padding.left + (i / (points.length - 1)) * chartW;
                  const yScale = (v: number) =>
                    padding.top + chartH - ((v - minVal) / range) * chartH;

                  const pathD = points
                    .map(
                      (p: (typeof points)[0], i: number) =>
                        `${i === 0 ? 'M' : 'L'} ${xScale(i)} ${yScale(p.value!)}`
                    )
                    .join(' ');

                  return (
                    <Show
                      when={points.length >= 2}
                      fallback={
                        <div
                          style={{
                            padding: '24px',
                            'text-align': 'center',
                            color: calmTokens.colors.textMuted,
                            'font-size': '14px',
                          }}
                        >
                          Not enough data points to render chart for this occupation.
                        </div>
                      }
                    >
                      <div>
                        <div
                          style={{
                            'margin-bottom': '12px',
                            display: 'flex',
                            'justify-content': 'space-between',
                            'align-items': 'baseline',
                          }}
                        >
                          <span
                            style={{
                              'font-size': '15px',
                              'font-weight': '600',
                              color: theme().colors.text,
                              'font-family': theme().fonts.heading,
                            }}
                          >
                            {data.occupationTitle}
                          </span>
                          <span style={{ 'font-size': '12px', color: calmTokens.colors.textMuted }}>
                            {data.dataTypeLabel} — {data.areaName} — {data.dataAsOf}
                          </span>
                        </div>

                        <svg
                          width="100%"
                          viewBox={`0 0 ${width} ${height}`}
                          style={{ overflow: 'visible' }}
                        >
                          {/* Grid lines */}
                          <For each={[0, 0.25, 0.5, 0.75, 1]}>
                            {(t) => {
                              const y = padding.top + chartH * t;
                              const val = minVal + range * (1 - t);
                              return (
                                <g>
                                  <line
                                    x1={padding.left}
                                    y1={y}
                                    x2={width - padding.right}
                                    y2={y}
                                    stroke={calmTokens.colors.border}
                                    stroke-width="1"
                                    stroke-dasharray="4 4"
                                  />
                                  <text
                                    x={padding.left - 8}
                                    y={y + 4}
                                    text-anchor="end"
                                    fill={calmTokens.colors.textMuted}
                                    font-size="11"
                                    font-family={theme().fonts.body}
                                  >
                                    ${(val / 1000).toFixed(0)}K
                                  </text>
                                </g>
                              );
                            }}
                          </For>

                          {/* Trend line */}
                          <path
                            d={pathD}
                            fill="none"
                            stroke={theme().colors.primary}
                            stroke-width="2.5"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                          />

                          {/* Data points */}
                          <For each={points}>
                            {(p, i) => (
                              <circle
                                cx={xScale(i())}
                                cy={yScale(p.value!)}
                                r="4"
                                fill={theme().colors.primary}
                                stroke={calmTokens.colors.background}
                                stroke-width="2"
                              />
                            )}
                          </For>

                          {/* X-axis labels */}
                          <For each={points}>
                            {(p, i) => (
                              <Show when={i() % Math.max(1, Math.floor(points.length / 6)) === 0}>
                                <text
                                  x={xScale(i())}
                                  y={height - 8}
                                  text-anchor="middle"
                                  fill={calmTokens.colors.textMuted}
                                  font-size="10"
                                  font-family={theme().fonts.body}
                                >
                                  {p.period}
                                </text>
                              </Show>
                            )}
                          </For>
                        </svg>
                      </div>
                    </Show>
                  );
                })()}
              </Show>
            </div>
          </Match>
        </Switch>
      </div>
    </FluidCard>
  );
};

export default BlsQueryPanel;
