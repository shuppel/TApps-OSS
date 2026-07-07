/**
 * StrategyCard - Reusable strategy selection card for mutation options.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show, JSX } from 'solid-js';
import { mobileTokens } from '@/theme/mobile-tokens';

export interface StrategyCardProps {
  icon: (
    props: { size?: number; color?: string; weight?: string; style?: JSX.CSSProperties },
    ref?: unknown
  ) => JSX.Element;
  iconColor?: string;
  title: string;
  badge?: string;
  description: string;
  pros: string[];
  cons: string[];
  warning?: string;
  ctaLabel: string;
  ctaVariant: 'primary' | 'secondary' | 'danger';
  onClick: () => void;
  isLoading: boolean;
  currentTheme: () => {
    colors: {
      primary: string;
      text: string;
      textMuted: string;
      textOnPrimary: string;
      success: string;
      error: string;
      border: string;
      secondary: string;
      warning?: string;
      surface?: string;
    };
    fonts: { body: string; heading: string };
    gradients: { primary: string };
  };
}

export const StrategyCard: Component<StrategyCardProps> = (props) => {
  const theme = () => props.currentTheme();

  const ctaStyles = () => {
    switch (props.ctaVariant) {
      case 'primary':
        return {
          background: theme().gradients.primary,
          border: 'none',
          color: theme().colors.textOnPrimary,
        };
      case 'secondary':
        return {
          background: `${theme().colors.secondary}15`,
          border: `1px solid ${theme().colors.secondary}30`,
          color: theme().colors.secondary,
        };
      case 'danger':
        return {
          background: `${theme().colors.error}15`,
          border: `1px solid ${theme().colors.error}30`,
          color: theme().colors.error,
        };
    }
  };

  return (
    <div
      style={{
        padding: '20px',
        background: theme().colors.surface,
        border: `1px solid ${theme().colors.border}`,
        'border-radius': '12px',
        display: 'flex',
        'flex-direction': 'column',
        height: '100%',
      }}
    >
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: '10px',
          'margin-bottom': '12px',
        }}
      >
        <props.icon size={24} color={props.iconColor || theme().colors.primary} />
        <span
          style={{
            'font-size': '16px',
            'font-weight': 700,
            color: theme().colors.text,
            'font-family': theme().fonts.heading,
          }}
        >
          {props.title}
        </span>
        <Show when={props.badge}>
          <span
            style={{
              'font-size': mobileTokens.fontSize.sm,
              'font-weight': 700,
              'text-transform': 'uppercase',
              'letter-spacing': '0.5px',
              padding: '2px 8px',
              'border-radius': '4px',
              background: `${theme().colors.primary}20`,
              color: theme().colors.primary,
            }}
          >
            {props.badge}
          </span>
        </Show>
      </div>

      <ul
        style={{
          margin: '0 0 12px',
          padding: '0 0 0 16px',
          'font-size': '13px',
          color: theme().colors.textMuted,
          'font-family': theme().fonts.body,
          'line-height': '1.6',
        }}
      >
        <For each={props.pros}>{(pro) => <li>{pro}</li>}</For>
      </ul>

      <div style={{ 'margin-bottom': '16px' }}>
        <p
          style={{
            margin: '0 0 6px',
            'font-size': mobileTokens.fontSize.sm,
            'font-weight': 700,
            'text-transform': 'uppercase',
            'letter-spacing': '0.5px',
            color: theme().colors.error,
          }}
        >
          Cons
        </p>
        <ul
          style={{
            margin: 0,
            padding: '0 0 0 16px',
            'font-size': '12px',
            color: theme().colors.textMuted,
            'font-family': theme().fonts.body,
            'line-height': '1.6',
          }}
        >
          <For each={props.cons}>{(con) => <li>{con}</li>}</For>
        </ul>
      </div>

      <div style={{ 'margin-top': 'auto' }}>
        <button
          onClick={props.onClick}
          disabled={props.isLoading}
          onMouseDown={(e) => {
            if (!props.isLoading) e.currentTarget.style.opacity = '0.8';
          }}
          onMouseUp={(e) => {
            if (!props.isLoading) e.currentTarget.style.opacity = '1';
          }}
          onTouchStart={(e) => {
            if (!props.isLoading) e.currentTarget.style.opacity = '0.8';
          }}
          onTouchEnd={(e) => {
            if (!props.isLoading) e.currentTarget.style.opacity = '1';
          }}
          style={{
            width: '100%',
            padding: '12px 16px',
            ...ctaStyles(),
            'border-radius': '10px',
            'font-family': theme().fonts.body,
            'font-size': '14px',
            'font-weight': 700,
            cursor: props.isLoading ? 'not-allowed' : 'pointer',
            opacity: props.isLoading ? 0.6 : 1,
            transition: 'opacity 0.2s',
            'min-height': mobileTokens.touchTargets.minimum,
          }}
        >
          {props.isLoading ? 'Tailoring...' : props.ctaLabel}
        </button>
      </div>
    </div>
  );
};

export default StrategyCard;
