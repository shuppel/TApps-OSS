/**
 * AggregationAccordion - Expandable/collapsible group container for aggregated views
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, JSX, Show } from 'solid-js';
import { liquidTenure, pipelineAnimations } from '../theme/liquid-tenure';
import { calmTokens } from '@/theme/calm-tokens';

interface AggregationAccordionProps {
  title: string;
  count: number;
  children: JSX.Element;
  defaultExpanded?: boolean;
  accentColor?: string;
  currentTheme?: () => Partial<typeof liquidTenure> & typeof liquidTenure;
}

export const AggregationAccordion: Component<AggregationAccordionProps> = (props) => {
  const [isExpanded, setIsExpanded] = createSignal(props.defaultExpanded ?? false);
  const theme = () => props.currentTheme?.() || liquidTenure;
  const accentColor = () => props.accentColor || theme().colors.primary;

  const toggleExpanded = () => setIsExpanded(!isExpanded());

  return (
    <div
      style={{
        background: `linear-gradient(135deg, ${calmTokens.colors.surfaceElevated}, ${calmTokens.colors.surface})`,
        border: `1px solid ${theme().colors.border}`,
        'border-radius': '12px',
        overflow: 'hidden',
        transition: `all ${pipelineAnimations.normal}`,
        'box-shadow': isExpanded()
          ? `var(--calm-shadow-md, 0 4px 16px rgba(45, 42, 38, 0.08)), 0 0 0 1px ${accentColor()}20`
          : 'var(--calm-shadow-sm, 0 2px 8px rgba(45, 42, 38, 0.06))',
      }}
    >
      {/* Accordion Header */}
      <button
        onClick={toggleExpanded}
        style={{
          width: '100%',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          padding: '16px 20px',
          background: isExpanded()
            ? `linear-gradient(135deg, ${accentColor()}15, ${accentColor()}08)`
            : 'transparent',
          border: 'none',
          'border-bottom': isExpanded() ? `1px solid ${theme().colors.border}` : 'none',
          cursor: 'pointer',
          transition: `all ${pipelineAnimations.fast}`,
        }}
        onMouseEnter={(e) => {
          if (!isExpanded()) {
            e.currentTarget.style.background = calmTokens.colors.surfaceLight;
          }
        }}
        onMouseLeave={(e) => {
          if (!isExpanded()) {
            e.currentTarget.style.background = 'transparent';
          }
        }}
      >
        {/* Left: Chevron + Title */}
        <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
          {/* Chevron Icon */}
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke={accentColor()}
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            style={{
              transform: isExpanded() ? 'rotate(90deg)' : 'rotate(0deg)',
              transition: `transform ${pipelineAnimations.fast}`,
              'flex-shrink': '0',
            }}
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>

          {/* Title */}
          <span
            style={{
              'font-size': '16px',
              'font-family': "'Space Grotesk', system-ui, sans-serif",
              'font-weight': '600',
              color: theme().colors.text,
              'text-align': 'left',
            }}
          >
            {props.title}
          </span>
        </div>

        {/* Right: Count Badge */}
        <div
          style={{
            padding: '6px 14px',
            background: `${accentColor()}25`,
            border: `1px solid ${accentColor()}40`,
            'border-radius': '12px',
            'font-size': '14px',
            'font-family': "'Space Grotesk', system-ui, sans-serif",
            'font-weight': '700',
            color: accentColor(),
            'min-width': '36px',
            'text-align': 'center',
          }}
        >
          {props.count}
        </div>
      </button>

      {/* Accordion Content */}
      <Show when={isExpanded()}>
        <div
          style={{
            padding: '16px',
            animation: 'accordion-slide-down 0.3s ease-out',
          }}
        >
          {props.children}
        </div>
      </Show>
    </div>
  );
};

export default AggregationAccordion;
