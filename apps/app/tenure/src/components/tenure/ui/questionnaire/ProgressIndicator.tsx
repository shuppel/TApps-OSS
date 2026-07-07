/**
 * ProgressIndicator - Animated Progress Bar
 *
 * S-tier progress indicator with:
 * - Smooth width transition
 * - Percentage text display
 * - Segmented view option for trait-based assessments
 * - Theme gradient support
 * - Mobile-optimized sizing
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { For, Show } from 'solid-js';
import type { Component } from 'solid-js';

import { useMobile } from '@/components/tenure/lib/use-mobile';
import { questionnaireTokens } from './tokens';
import type { ProgressIndicatorProps } from './types';

const { typography, spacing, colors, animation, dimensions, glass } = questionnaireTokens;

/**
 * Progress Indicator Component
 *
 * Displays progress with:
 * - Animated fill bar
 * - Percentage/Count text
 * - Segmented view for multi-trait assessments
 * - Responsive sizing
 */
export const ProgressIndicator: Component<ProgressIndicatorProps> = (props) => {
  const isMobile = useMobile();

  // Calculate percentage for display
  const percentage = () => Math.round(props.progress);

  // Segmented view for trait-based assessments
  const renderSegmentedProgress = () => {
    if (!props.segments || props.segments.length === 0) return null;

    const segmentWidth = `${100 / props.segments.length}%`;

    return (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: isMobile() ? dimensions.progressHeight.mobile : dimensions.progressHeight.desktop,
          gap: spacing.xs,
          padding: '2px',
          ...glass.progressContainer,
        }}
      >
        <For each={props.segments}>
          {(segment, _index) => {
            const segmentProgress = props.segmentProgress?.[segment] || 0;
            const isComplete = segmentProgress >= 100;
            const isPartial = segmentProgress > 0 && segmentProgress < 100;

            return (
              <div
                style={{
                  position: 'relative',
                  width: `calc(${segmentWidth} - ${spacing.xs})`,
                  height: '100%',
                  'border-radius': '9999px',
                  overflow: 'hidden',
                  background: colors.progress.segment.empty,
                }}
                title={`${segment}: ${Math.round(segmentProgress)}%`}
              >
                {/* Fill */}
                <div
                  style={{
                    position: 'absolute',
                    inset: '0',
                    width: `${segmentProgress}%`,
                    height: '100%',
                    'border-radius': '9999px',
                    background: isComplete
                      ? colors.progress.segment.complete
                      : isPartial
                        ? colors.progress.segment.partial
                        : 'transparent',
                    transition: `width ${animation.progress} ${animation.easing.smooth}`,
                  }}
                />
              </div>
            );
          }}
        </For>
      </div>
    );
  };

  // Standard linear progress bar
  const renderLinearProgress = () => (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: isMobile() ? dimensions.progressHeight.mobile : dimensions.progressHeight.desktop,
        ...glass.progressContainer,
        overflow: 'hidden',
      }}
    >
      {/* Background Track */}
      <div
        style={{
          position: 'absolute',
          inset: '0',
          background: colors.progress.background,
        }}
      />

      {/* Animated Fill */}
      <div
        style={{
          position: 'absolute',
          inset: '0',
          width: `${props.progress}%`,
          height: '100%',
          background: colors.progress.fillGradient,
          transition: `width ${animation.progress} ${animation.easing.smooth}`,
          'border-radius': '9999px',
        }}
      />
    </div>
  );

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: spacing.sm,
        width: '100%',
      }}
      role="progressbar"
      aria-valuenow={props.current}
      aria-valuemin={1}
      aria-valuemax={props.total}
      aria-label={`Question ${props.current} of ${props.total}`}
    >
      {/* Progress Text */}
      <div
        style={{
          display: 'flex',
          'justify-content': 'space-between',
          'align-items': 'center',
          width: '100%',
        }}
      >
        <span
          style={{
            'font-size': isMobile()
              ? typography.progressText.mobile
              : typography.progressText.desktop,
            'font-weight': typography.progressText.weight,
            color: typography.progressText.color,
          }}
        >
          {props.current} of {props.total}
        </span>

        <Show when={props.showPercentage}>
          <span
            style={{
              'font-size': isMobile()
                ? typography.progressText.mobile
                : typography.progressText.desktop,
              'font-weight': typography.progressText.weight,
              color: typography.progressText.color,
            }}
          >
            {percentage()}%
          </span>
        </Show>
      </div>

      {/* Progress Bar */}
      <Show when={props.segmented} fallback={renderLinearProgress()}>
        {renderSegmentedProgress()}
      </Show>
    </div>
  );
};
