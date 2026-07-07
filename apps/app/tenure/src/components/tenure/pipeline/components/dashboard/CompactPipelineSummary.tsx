/**
 * CompactPipelineSummary - Compact 2x2 pipeline stat widget for Prospect Dashboard
 *
 * Replaces the full-width 5-card stat grid with a compact top-left widget
 * showing 4 key pipeline stats plus an active count badge.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createMemo, For, Show } from 'solid-js';
import { pipelineStore } from '../../store';
import { FluidCard } from '../../ui';
import { useMobile } from '../../../lib/use-mobile';
import { getStatusDuotone } from '../../theme/riasec-colors';
import { liquidTenure } from '../../theme/liquid-tenure';
import { calmTokens } from '@/theme/calm-tokens';
import { ACTIVE_STATUSES } from '../../../../../schemas/tenure';
import {
  IconSendDuotone,
  IconMessageDuotone,
  IconStarDuotone,
  IconClockDuotone,
  IconBriefcase,
} from '../../ui/Icons';

interface CompactPipelineSummaryProps {
  currentTheme: () => Partial<typeof liquidTenure> & typeof liquidTenure;
  onOpenDetail: (statId: 'applied' | 'interviewing' | 'offers' | 'followups') => void;
}

export const CompactPipelineSummary: Component<CompactPipelineSummaryProps> = (props) => {
  const isMobile = useMobile();
  const applications = () => pipelineStore.state.applications;

  const applied = createMemo(() => applications().filter((a) => a.status === 'applied').length);
  const interviewing = createMemo(
    () => applications().filter((a) => a.status === 'interviewing').length
  );
  const offers = createMemo(() => applications().filter((a) => a.status === 'offered').length);
  const followups = createMemo(() => pipelineStore.getFollowUpsDue().length);
  const active = createMemo(
    () => applications().filter((a) => ACTIVE_STATUSES.includes(a.status)).length
  );

  const stats = [
    {
      id: 'applied' as const,
      label: 'Applied',
      value: applied,
      icon: IconSendDuotone,
      status: 'applied',
    },
    {
      id: 'interviewing' as const,
      label: 'Interviewing',
      value: interviewing,
      icon: IconMessageDuotone,
      status: 'interviewing',
    },
    {
      id: 'offers' as const,
      label: 'Offers',
      value: offers,
      icon: IconStarDuotone,
      status: 'offered',
    },
    {
      id: 'followups' as const,
      label: 'Follow-ups',
      value: followups,
      icon: IconClockDuotone,
      status: null,
    },
  ];

  return (
    <div
      style={{
        width: isMobile() ? '100%' : '320px',
        'box-sizing': 'border-box',
      }}
    >
      {/* Active badge */}
      <div
        style={{
          display: 'inline-flex',
          'align-items': 'center',
          gap: '6px',
          'margin-bottom': '12px',
          padding: '4px 10px',
          'border-radius': '999px',
          'font-size': '13px',
          'font-weight': 600,
          color: calmTokens.colors.textMuted,
          background: calmTokens.colors.surfaceElevated,
          border: `1px solid ${calmTokens.colors.border}`,
        }}
      >
        <IconBriefcase size={14} color={calmTokens.colors.textMuted} />
        <span>{active()} Active</span>
      </div>

      <Show
        when={!isMobile()}
        fallback={
          <div
            style={{
              display: 'flex',
              'overflow-x': 'auto',
              'scroll-snap-type': 'x mandatory',
              gap: '8px',
              '-webkit-overflow-scrolling': 'touch',
            }}
          >
            <For each={stats}>
              {(stat) => {
                const colors = stat.status ? getStatusDuotone(stat.status) : null;
                return (
                  <div
                    style={{
                      'flex-shrink': '0',
                      width: '88px',
                      'scroll-snap-align': 'start',
                    }}
                  >
                    <FluidCard
                      variant="stat"
                      accentColor={colors?.primary}
                      hoverable
                      onClick={() => props.onOpenDetail(stat.id)}
                      style={{
                        padding: '12px 8px',
                        display: 'flex',
                        'flex-direction': 'column',
                        'align-items': 'center',
                        gap: '6px',
                        'text-align': 'center',
                      }}
                    >
                      <stat.icon
                        size={24}
                        primaryColor={colors?.primary}
                        secondaryColor={colors?.secondary}
                        color={!colors ? calmTokens.colors.accent : undefined}
                      />
                      <div
                        style={{
                          'font-size': '24px',
                          'font-weight': 700,
                          color: calmTokens.colors.text,
                          'line-height': '1.2',
                        }}
                      >
                        {stat.value()}
                      </div>
                      <div
                        style={{
                          'font-size': '13px',
                          'font-weight': 600,
                          'text-transform': 'uppercase',
                          'letter-spacing': '0.05em',
                          color: calmTokens.colors.textMuted,
                        }}
                      >
                        {stat.label}
                      </div>
                    </FluidCard>
                  </div>
                );
              }}
            </For>
          </div>
        }
      >
        <div
          style={{
            display: 'grid',
            'grid-template-columns': 'repeat(2, 1fr)',
            gap: '8px',
          }}
        >
          <For each={stats}>
            {(stat) => {
              const colors = stat.status ? getStatusDuotone(stat.status) : null;
              return (
                <FluidCard
                  variant="stat"
                  accentColor={colors?.primary}
                  hoverable
                  onClick={() => props.onOpenDetail(stat.id)}
                  style={{
                    padding: '12px 8px',
                    display: 'flex',
                    'flex-direction': 'column',
                    'align-items': 'center',
                    gap: '6px',
                    'text-align': 'center',
                  }}
                >
                  <stat.icon
                    size={24}
                    primaryColor={colors?.primary}
                    secondaryColor={colors?.secondary}
                    color={!colors ? calmTokens.colors.accent : undefined}
                  />
                  <div
                    style={{
                      'font-size': '24px',
                      'font-weight': 700,
                      color: calmTokens.colors.text,
                      'line-height': '1.2',
                    }}
                  >
                    {stat.value()}
                  </div>
                  <div
                    style={{
                      'font-size': '13px',
                      'font-weight': 600,
                      'text-transform': 'uppercase',
                      'letter-spacing': '0.05em',
                      color: calmTokens.colors.textMuted,
                    }}
                  >
                    {stat.label}
                  </div>
                </FluidCard>
              );
            }}
          </For>
        </div>
      </Show>
    </div>
  );
};

export default CompactPipelineSummary;
