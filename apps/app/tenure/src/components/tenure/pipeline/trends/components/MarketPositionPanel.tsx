/**
 * MarketPositionPanel — Personalized market intelligence for user's target occupations
 *
 * Automatically maps the user's target occupations to their relevant JOLTS industries,
 * fetches live Bureau of Labor Statistics data, and surfaces actionable insights.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createResource, Show, For } from 'solid-js';
import { FluidCard } from '../../ui';
import { liquidTenure, pipelineAnimations } from '../../theme/liquid-tenure';
import { calmTokens } from '@/theme/calm-tokens';
import { pipelineStore } from '../../store';
import { getUserMarketPosition } from '../../../../../services/bls';
import type { UserMarketPosition, OccupationMarketPosition } from '../../../../../types/bls.types';
import { logger } from '@shared/auth'

interface MarketPositionPanelProps {
  currentTheme: () => typeof liquidTenure;
}

const CONDITION_COLORS: Record<
  UserMarketPosition['overallCondition'],
  { bg: string; border: string; text: string; dot: string }
> = {
  hot: {
    bg: 'rgba(239, 68, 68, 0.08)',
    border: 'rgba(239, 68, 68, 0.3)',
    text: '#EF4444',
    dot: '#EF4444',
  },
  warm: {
    bg: 'rgba(245, 158, 11, 0.08)',
    border: 'rgba(245, 158, 11, 0.3)',
    text: '#F59E0B',
    dot: '#F59E0B',
  },
  cool: {
    bg: 'rgba(59, 130, 246, 0.08)',
    border: 'rgba(59, 130, 246, 0.3)',
    text: '#3B82F6',
    dot: '#3B82F6',
  },
  cold: {
    bg: 'rgba(107, 114, 128, 0.08)',
    border: 'rgba(107, 114, 128, 0.3)',
    text: '#6B7280',
    dot: '#6B7280',
  },
  mixed: {
    bg: 'rgba(139, 92, 246, 0.08)',
    border: 'rgba(139, 92, 246, 0.3)',
    text: '#8B5CF6',
    dot: '#8B5CF6',
  },
};

const OCCUPATION_CONDITION_COLORS: Record<
  OccupationMarketPosition['marketCondition'],
  { badgeBg: string; badgeText: string; badgeLabel: string }
> = {
  hot: { badgeBg: 'rgba(239, 68, 68, 0.15)', badgeText: '#EF4444', badgeLabel: 'Hot' },
  warm: { badgeBg: 'rgba(245, 158, 11, 0.15)', badgeText: '#F59E0B', badgeLabel: 'Warm' },
  cool: { badgeBg: 'rgba(59, 130, 246, 0.15)', badgeText: '#3B82F6', badgeLabel: 'Cool' },
  cold: { badgeBg: 'rgba(107, 114, 128, 0.15)', badgeText: '#6B7280', badgeLabel: 'Cold' },
};

export const MarketPositionPanel: Component<MarketPositionPanelProps> = (props) => {
  const theme = () => props.currentTheme();
  const profile = () => pipelineStore.state.profile;

  const [marketPosition] = createResource(
    () => profile()?.targetOccupations,
    async (targets): Promise<UserMarketPosition | null> => {
      if (!targets || targets.length === 0) return null;
      try {
        const result = await getUserMarketPosition(
          targets.map((t) => ({ socCode: t.socCode, title: t.title }))
        );
        return result.success ? result.data : null;
      } catch (e) {
        logger.laborMarket.error('MarketPositionPanel fetch failed:', e);
        return null;
      }
    }
  );

  const formatRate = (val: number | null): string => {
    if (val === null || val === undefined) return '—';
    return `${val.toFixed(1)}%`;
  };

  return (
    <Show when={profile()?.targetOccupations && (profile()?.targetOccupations?.length ?? 0) > 0}>
      <Show
        when={!marketPosition.loading && marketPosition()}
        fallback={
          <Show when={marketPosition.loading}>
            <FluidCard
              variant="elevated"
              style={{
                padding: '20px',
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                height: '120px',
                color: calmTokens.colors.textMuted,
                'font-size': '14px',
              }}
            >
              Analyzing market conditions for your targets...
            </FluidCard>
          </Show>
        }
      >
        {(() => {
          const data = marketPosition()!;
          const overall = CONDITION_COLORS[data.overallCondition];

          return (
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}>
              {/* Overall Assessment */}
              <FluidCard
                variant="elevated"
                style={{
                  padding: '20px',
                  background: overall.bg,
                  border: `1px solid ${overall.border}`,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'flex-start',
                    gap: '16px',
                  }}
                >
                  <div
                    style={{
                      width: '48px',
                      height: '48px',
                      'border-radius': '12px',
                      background: overall.border,
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      'flex-shrink': 0,
                    }}
                  >
                    <svg
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke={overall.dot}
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    >
                      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
                      <polyline points="17 6 23 6 23 12" />
                    </svg>
                  </div>
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '8px',
                        'margin-bottom': '6px',
                      }}
                    >
                      <span
                        style={{
                          'font-size': '11px',
                          'font-weight': '600',
                          color: overall.text,
                          'text-transform': 'uppercase',
                          'letter-spacing': '0.05em',
                        }}
                      >
                        {data.overallCondition} market
                      </span>
                      <span
                        style={{
                          'font-size': '11px',
                          color: calmTokens.colors.textMuted,
                        }}
                      >
                        · BLS {data.dataAsOf}
                      </span>
                    </div>
                    <p
                      style={{
                        margin: '0 0 10px',
                        'font-size': '14px',
                        color: theme().colors.text,
                        'line-height': '1.5',
                      }}
                    >
                      {data.summary}
                    </p>
                    <p
                      style={{
                        margin: 0,
                        'font-size': '13px',
                        color: calmTokens.colors.textMuted,
                        'line-height': '1.5',
                        'font-style': 'italic',
                      }}
                    >
                      {data.recommendation}
                    </p>
                  </div>
                </div>
              </FluidCard>

              {/* Per-Occupation Cards */}
              <div
                style={{
                  display: 'grid',
                  'grid-template-columns': 'repeat(auto-fill, minmax(260px, 1fr))',
                  gap: '12px',
                }}
              >
                <For each={data.occupations}>
                  {(occ) => {
                    const colors = OCCUPATION_CONDITION_COLORS[occ.marketCondition];
                    return (
                      <FluidCard
                        variant="elevated"
                        style={{
                          padding: '16px',
                          transition: `all ${pipelineAnimations.fast}`,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'space-between',
                            'margin-bottom': '10px',
                          }}
                        >
                          <span
                            style={{
                              'font-size': '14px',
                              'font-weight': '600',
                              color: theme().colors.text,
                              'font-family': theme().fonts.heading,
                            }}
                          >
                            {occ.occupationTitle}
                          </span>
                          <span
                            style={{
                              'font-size': '11px',
                              'font-weight': '600',
                              color: colors.badgeText,
                              padding: '3px 10px',
                              background: colors.badgeBg,
                              'border-radius': '20px',
                              'text-transform': 'uppercase',
                              'letter-spacing': '0.03em',
                            }}
                          >
                            {colors.badgeLabel}
                          </span>
                        </div>

                        <p
                          style={{
                            margin: '0 0 12px',
                            'font-size': '12px',
                            color: calmTokens.colors.textMuted,
                            'line-height': '1.4',
                          }}
                        >
                          {occ.marketInsight}
                        </p>

                        <div
                          style={{
                            display: 'flex',
                            gap: '16px',
                            'font-size': '11px',
                            color: calmTokens.colors.textMuted,
                          }}
                        >
                          <span>Openings: {formatRate(occ.jobOpeningsRate)}</span>
                          <span>Quits: {formatRate(occ.quitsRate)}</span>
                          <span>Layoffs: {formatRate(occ.layoffsRate)}</span>
                        </div>

                        <Show when={occ.wageTrend}>
                          <div
                            style={{
                              'margin-top': '10px',
                              'padding-top': '10px',
                              'border-top': `1px solid ${calmTokens.colors.borderSubtle}`,
                              'font-size': '11px',
                              color:
                                occ.wageTrend === 'up'
                                  ? '#10B981'
                                  : occ.wageTrend === 'down'
                                    ? '#EF4444'
                                    : calmTokens.colors.textMuted,
                            }}
                          >
                            Wage trend: {occ.wageTrend}
                          </div>
                        </Show>
                      </FluidCard>
                    );
                  }}
                </For>
              </div>
            </div>
          );
        })()}
      </Show>
    </Show>
  );
};

export default MarketPositionPanel;
