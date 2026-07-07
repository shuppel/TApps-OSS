/**
 * PredictiveMiniCards - Free dashboard widgets with predictive insights
 * extracted from the paywalled Trends tab.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createSignal, createMemo } from 'solid-js';
import { FluidCard } from '../../ui';
import { JobApplication } from '../../../../../schemas/pipeline.schema';
import { liquidTenure } from '../../theme/liquid-tenure';
import {
  calculateSuccessProbability,
  APPLICATION_BENCHMARKS,
  estimateWeeksToOffer,
  getSeasonalRecommendation,
} from '../../trends/trends-benchmarks';
import { SeasonalInsightsModal } from '../../trends/components/SeasonalInsightsModal';
import { calmTokens } from '@/theme/calm-tokens';
import { useMobile } from '../../../lib/use-mobile';

interface PredictiveMiniCardsProps {
  currentTheme: () => Partial<typeof liquidTenure> & typeof liquidTenure;
  applications: JobApplication[];
  applicationsPerWeek: number;
}

export const PredictiveMiniCards: Component<PredictiveMiniCardsProps> = (props) => {
  const isMobile = useMobile();
  const [showSeasonalModal, setShowSeasonalModal] = createSignal(false);

  // Calculate current metrics exactly as PredictiveInsights does
  const metrics = createMemo(() => {
    const apps = props.applications;
    const total = apps.length;

    const interviewedApps = apps.filter(
      (a) => a.status === 'interviewing' || a.status === 'offered' || a.status === 'accepted'
    ).length;
    const interviewRate = total > 0 ? interviewedApps / total : 0;

    const respondedApps = apps.filter((a) => a.status !== 'saved' && a.status !== 'applied').length;
    const responseRate = total > 0 ? respondedApps / total : 0;

    const hasReferrals = false;

    const now = new Date();
    const earliestApp = apps.reduce((earliest, app) => {
      const appDate = new Date(app.createdAt);
      return appDate < earliest ? appDate : earliest;
    }, now);
    const weeksActive = Math.max(
      1,
      Math.floor((now.getTime() - earliestApp.getTime()) / (7 * 24 * 60 * 60 * 1000))
    );

    return { total, interviewRate, responseRate, hasReferrals, weeksActive };
  });

  const successProbability = createMemo(() =>
    calculateSuccessProbability({
      applicationVolume: metrics().total,
      applicationRate: props.applicationsPerWeek,
      interviewRate: metrics().interviewRate,
      responseRate: metrics().responseRate,
      hasReferrals: metrics().hasReferrals,
      weeksActive: metrics().weeksActive,
    })
  );

  const weeksToOffer = createMemo(() =>
    estimateWeeksToOffer(metrics().total, props.applicationsPerWeek, metrics().interviewRate)
  );

  const seasonal = createMemo(() => {
    const month = new Date().getMonth();
    return getSeasonalRecommendation(month);
  });

  const progressToTarget = createMemo(() => {
    const target = APPLICATION_BENCHMARKS.APPLICATIONS_FOR_OFFER.min;
    return Math.min(100, (metrics().total / target) * 100);
  });

  const theme = () => props.currentTheme();
  const cardPadding = () => (isMobile() ? '12px' : '16px');

  const getProbabilityColor = (prob: number) => {
    if (prob >= 0.7) return calmTokens.semantic.success;
    if (prob >= 0.4) return calmTokens.semantic.warning;
    return calmTokens.semantic.error;
  };

  const getSeasonalBorderColor = (score: number) => {
    if (score >= 8) return calmTokens.semantic.success;
    if (score >= 5) return calmTokens.semantic.warning;
    return calmTokens.semantic.info;
  };

  const gaugeRadius = 26;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;

  return (
    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
      {/* Card 1: Success Probability Gauge */}
      <FluidCard variant="elevated" style={{ padding: '0px' }}>
        <div
          style={{
            padding: cardPadding(),
            display: 'flex',
            'align-items': 'center',
            gap: '12px',
          }}
        >
          {/* SVG Circular Gauge (~56px) */}
          <div style={{ position: 'relative', width: '56px', height: '56px', 'flex-shrink': 0 }}>
            <svg width="56" height="56" viewBox="0 0 56 56">
              <circle
                cx="28"
                cy="28"
                r={gaugeRadius}
                fill="none"
                stroke={calmTokens.colors.border}
                stroke-width="4"
              />
              <circle
                cx="28"
                cy="28"
                r={gaugeRadius}
                fill="none"
                stroke={getProbabilityColor(successProbability())}
                stroke-width="4"
                stroke-dasharray={`${successProbability() * gaugeCircumference} ${gaugeCircumference}`}
                stroke-linecap="round"
                transform="rotate(-90 28 28)"
                style={{
                  transition: `stroke-dasharray ${theme().animations.slow}`,
                }}
              />
              <text
                x="28"
                y="28"
                text-anchor="middle"
                dominant-baseline="middle"
                fill={theme().colors.text}
                font-size="18"
                font-family={theme().fonts.heading}
                font-weight="700"
              >
                {Math.round(successProbability() * 100)}%
              </text>
            </svg>
          </div>

          {/* Label + subtext */}
          <div style={{ display: 'flex', 'flex-direction': 'column' }}>
            <span
              style={{
                'font-size': '14px',
                'font-family': theme().fonts.heading,
                'font-weight': '600',
                color: theme().colors.text,
              }}
            >
              Success Probability
            </span>
            <span
              style={{
                'font-size': '12px',
                'font-family': theme().fonts.body,
                color: theme().colors.textMuted,
              }}
            >
              Based on your velocity
            </span>
          </div>
        </div>
      </FluidCard>

      {/* Card 2: Weeks to Offer Tracker */}
      <FluidCard variant="elevated" style={{ padding: '0px' }}>
        <div style={{ padding: cardPadding() }}>
          <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
            {/* Clock icon */}
            <div
              style={{
                width: '40px',
                height: '40px',
                'border-radius': '10px',
                background: calmTokens.semantic.infoBg,
                border: `1px solid ${calmTokens.semantic.infoBorder}`,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                'flex-shrink': 0,
              }}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke={calmTokens.semantic.info}
                stroke-width="2"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>

            <div>
              <div
                style={{
                  'font-size': '14px',
                  'font-family': theme().fonts.body,
                  color: theme().colors.textMuted,
                  'margin-bottom': '2px',
                }}
              >
                Estimated Time to Offer
              </div>
              <div
                style={{
                  'font-size': '22px',
                  'font-family': theme().fonts.heading,
                  'font-weight': '700',
                  color: calmTokens.semantic.info,
                }}
              >
                <Show
                  when={weeksToOffer() !== null && weeksToOffer()! < 100}
                  fallback={
                    <span style={{ 'font-size': '16px' }}>Increase velocity to estimate</span>
                  }
                >
                  ~{weeksToOffer()} week{weeksToOffer() !== 1 ? 's' : ''}
                </Show>
              </div>
            </div>
          </div>

          {/* Thin progress bar toward 100-application target */}
          <div style={{ 'margin-top': '12px' }}>
            <div
              style={{
                display: 'flex',
                'justify-content': 'space-between',
                'margin-bottom': '4px',
              }}
            >
              <span
                style={{
                  'font-size': '12px',
                  'font-family': theme().fonts.body,
                  color: theme().colors.textMuted,
                }}
              >
                {metrics().total} of {APPLICATION_BENCHMARKS.APPLICATIONS_FOR_OFFER.min} apps
              </span>
            </div>
            <div
              style={{
                height: '4px',
                background: calmTokens.colors.border,
                'border-radius': '2px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${progressToTarget()}%`,
                  background: calmTokens.colors.primary,
                  'border-radius': '2px',
                  transition: `width ${theme().animations.slow}`,
                }}
              />
            </div>
          </div>
        </div>
      </FluidCard>

      {/* Card 3: Seasonal Insight Pill */}
      <div onClick={() => setShowSeasonalModal(true)} style={{ cursor: 'pointer' }}>
        <FluidCard
          variant="elevated"
          style={{
            padding: '0px',
            border: `1px solid ${getSeasonalBorderColor(seasonal().score)}`,
          }}
        >
          <div
            style={{
              padding: cardPadding(),
              display: 'flex',
              'align-items': 'center',
              gap: '12px',
            }}
          >
            {/* Sun icon */}
            <div
              style={{
                width: '40px',
                height: '40px',
                'border-radius': '10px',
                background:
                  seasonal().score >= 8
                    ? calmTokens.semantic.successBg
                    : seasonal().score >= 5
                      ? calmTokens.semantic.warningBg
                      : calmTokens.semantic.infoBg,
                border: `1px solid ${
                  seasonal().score >= 8
                    ? calmTokens.semantic.successBorder
                    : seasonal().score >= 5
                      ? calmTokens.semantic.warningBorder
                      : calmTokens.semantic.infoBorder
                }`,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                'flex-shrink': 0,
              }}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke={
                  seasonal().score >= 8
                    ? calmTokens.semantic.success
                    : seasonal().score >= 5
                      ? calmTokens.semantic.warning
                      : calmTokens.semantic.info
                }
                stroke-width="2"
              >
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
              </svg>
            </div>

            {/* Message + action */}
            <div style={{ flex: 1, 'min-width': 0 }}>
              <div
                style={{
                  'font-size': '14px',
                  'font-family': theme().fonts.heading,
                  'font-weight': '600',
                  color: theme().colors.text,
                  'margin-bottom': '2px',
                }}
              >
                {seasonal().message}
              </div>
              <div
                style={{
                  'font-size': '13px',
                  'font-family': theme().fonts.body,
                  color: theme().colors.textMuted,
                }}
              >
                {seasonal().action}
              </div>
            </div>
          </div>
        </FluidCard>
      </div>

      {/* Seasonal Insights Modal */}
      <SeasonalInsightsModal
        isOpen={showSeasonalModal()}
        onClose={() => setShowSeasonalModal(false)}
      />
    </div>
  );
};

export default PredictiveMiniCards;
