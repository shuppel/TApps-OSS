/**
 * MatchBadge Component - Shows job match score with visual indicator
 *
 * Displays match percentage with color-coded badge:
 * - 80-100%: Green (Excellent match)
 * - 60-79%: Blue (Good match)
 * - 40-59%: Yellow (Fair match)
 * - Below 40%: Gray (Low match)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, Switch, Match } from 'solid-js';
import { Check, Warning, X } from 'phosphor-solid';

interface MatchBadgeProps {
  score?: number;
  matchedSkills?: string[];
  missingSkills?: string[];
  size?: 'sm' | 'md' | 'lg';
  showTooltip?: boolean;
  theme?: {
    colors: {
      background: string;
      surface: string;
      surfaceHover: string;
      border: string;
      text: string;
      textMuted: string;
      primary: string;
    };
  };
}

export const MatchBadge: Component<MatchBadgeProps> = (props) => {
  const score = () => props.score ?? 0;
  const size = () => props.size ?? 'md';

  // Get color based on score
  const getScoreColor = () => {
    const s = score();
    if (s >= 80) return '#10B981'; // Green
    if (s >= 60) return '#3B82F6'; // Blue
    if (s >= 40) return '#F59E0B'; // Yellow
    return '#6B7280'; // Gray
  };

  // Get background color with opacity
  const getBgColor = () => {
    const color = getScoreColor();
    return color + '20'; // 20 hex = ~12% opacity
  };

  // Get label based on score
  const getScoreLabel = () => {
    const s = score();
    if (s >= 80) return 'Excellent';
    if (s >= 60) return 'Good';
    if (s >= 40) return 'Fair';
    return 'Low';
  };

  const sizeConfig = () => {
    switch (size()) {
      case 'sm':
        return { height: 20, font: 11, icon: 10, padding: '2px 6px', radius: '4px' };
      case 'lg':
        return { height: 32, font: 15, icon: 16, padding: '6px 12px', radius: '8px' };
      default:
        return { height: 24, font: 12, icon: 12, padding: '4px 8px', radius: '6px' };
    }
  };

  return (
    <Show when={props.score}>
      <div
        style={{
          display: 'inline-flex',
          'align-items': 'center',
          gap: '4px',
          padding: sizeConfig().padding,
          background: getBgColor(),
          'border-radius': sizeConfig().radius,
          border: `1px solid ${getScoreColor()}40`,
          cursor: props.showTooltip ? 'help' : 'default',
          transition: 'all 0.2s ease',
        }}
        title={
          props.showTooltip
            ? `${Math.round(score())}% match\nMatched: ${props.matchedSkills?.slice(0, 5).join(', ') || 'N/A'}\nMissing: ${props.missingSkills?.slice(0, 5).join(', ') || 'N/A'}`
            : undefined
        }
      >
        <Switch fallback={<X size={sizeConfig().icon} color={getScoreColor()} />}>
          <Match when={score() >= 80}>
            <Check size={sizeConfig().icon} weight="bold" color={getScoreColor()} />
          </Match>
          <Match when={score() >= 60}>
            <Check size={sizeConfig().icon} weight="bold" color={getScoreColor()} />
          </Match>
          <Match when={score() >= 40}>
            <Warning size={sizeConfig().icon} color={getScoreColor()} />
          </Match>
        </Switch>
        <span
          style={{
            'font-size': `${sizeConfig().font}px`,
            'font-weight': 600,
            color: getScoreColor(),
          }}
        >
          {Math.round(score())}%
        </span>
        <Show when={size() !== 'sm'}>
          <span
            style={{
              'font-size': `${sizeConfig().font}px`,
              color: props.theme?.colors.textMuted || 'rgba(255,255,255,0.6)',
            }}
          >
            {getScoreLabel()}
          </span>
        </Show>
      </div>
    </Show>
  );
};

/**
 * MatchScoreBar - Horizontal progress bar for match score
 */
export const MatchScoreBar: Component<{
  score?: number;
  height?: number;
  showLabel?: boolean;
  theme?: MatchBadgeProps['theme'];
}> = (props) => {
  const score = () => props.score ?? 0;
  const height = () => props.height ?? 6;

  const getScoreColor = () => {
    const s = score();
    if (s >= 80) return '#10B981';
    if (s >= 60) return '#3B82F6';
    if (s >= 40) return '#F59E0B';
    return '#6B7280';
  };

  return (
    <Show when={props.score}>
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: '8px',
          width: '100%',
        }}
      >
        <div
          style={{
            flex: 1,
            height: `${height()}px`,
            background: props.theme?.colors.surface || 'rgba(255,255,255,0.1)',
            'border-radius': `${height() / 2}px`,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${Math.min(100, Math.max(0, score()))}%`,
              height: '100%',
              background: getScoreColor(),
              'border-radius': `${height() / 2}px`,
              transition: 'width 0.3s ease',
            }}
          />
        </div>
        <Show when={props.showLabel !== false}>
          <span
            style={{
              'font-size': '12px',
              'font-weight': 600,
              color: getScoreColor(),
              'min-width': '36px',
              'text-align': 'right',
            }}
          >
            {Math.round(score())}%
          </span>
        </Show>
      </div>
    </Show>
  );
};

export default MatchBadge;
