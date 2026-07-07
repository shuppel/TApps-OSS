/**
 * StatDetailModal - Mobile-optimized modal for displaying stat card details
 *
 * Shows the detailed tooltip content in a full-screen modal on mobile devices.
 * Designed as a bottom-sheet style modal that can also work on desktop.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, JSX, createSignal, createEffect, For } from 'solid-js';
import { Portal } from 'solid-js/web';
import { liquidTenure } from '../pipeline/theme/liquid-tenure';
import { useMobile } from '../lib/use-mobile';
import { mobileTokens } from '../../../theme/mobile-tokens';
import { IconX } from '../pipeline/ui/Icons';

export interface StatMetric {
  label: string;
  value: string | number;
  color?: string;
  trend?: 'up' | 'down' | 'neutral';
}

interface StatDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  value: string | number;
  icon: Component<{ size?: number; color?: string }>;
  accentColor: string;
  metrics?: StatMetric[];
  insight?: string | JSX.Element;
  theme?: () => typeof liquidTenure;
}

export const StatDetailModal: Component<StatDetailModalProps> = (props) => {
  const theme = () => props.theme?.() || liquidTenure;
  const isMobile = useMobile();
  const [isVisible, setIsVisible] = createSignal(false);
  const [isClosing, setIsClosing] = createSignal(false);

  // Handle open/close with animation
  createEffect(() => {
    if (props.isOpen) {
      setIsClosing(false);
      // Small delay to allow DOM to render before animating
      globalThis.requestAnimationFrame(() => setIsVisible(true));
    } else {
      setIsVisible(false);
    }
  });

  const handleClose = () => {
    setIsVisible(false);
    setIsClosing(true);
    // Wait for animation before calling onClose
    setTimeout(() => {
      props.onClose();
      setIsClosing(false);
    }, 300);
  };

  // Close on escape key
  createEffect(() => {
    if (!props.isOpen) return;

    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // Prevent body scroll when modal is open
  createEffect(() => {
    if (props.isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  });

  const handleBackdropClick = (e: globalThis.MouseEvent) => {
    if (e.target === e.currentTarget) {
      handleClose();
    }
  };

  return (
    <Show when={props.isOpen || isClosing()}>
      <Portal>
        {/* Backdrop */}
        <div
          style={{
            position: 'fixed',
            inset: '0',
            background: 'rgba(0, 0, 0, 0.7)',
            'backdrop-filter': 'blur(8px)',
            'z-index': String(mobileTokens.zIndex.modal),
            opacity: isVisible() ? 1 : 0,
            transition: 'opacity 0.3s ease',
          }}
          onClick={handleBackdropClick}
        />

        {/* Modal Container */}
        <div
          style={{
            position: 'fixed',
            inset: isMobile() ? 'auto 0 0 0' : '0',
            display: 'flex',
            'align-items': isMobile() ? 'flex-end' : 'center',
            'justify-content': 'center',
            'z-index': String(mobileTokens.zIndex.modal + 1),
            'pointer-events': 'none',
          }}
        >
          {/* Modal Content */}
          <div
            style={{
              background: theme().colors.surface,
              border: `1px solid ${theme().colors.border}`,
              'border-radius': isMobile()
                ? `${mobileTokens.radii.lg} ${mobileTokens.radii.lg} 0 0`
                : mobileTokens.radii.lg,
              width: '100%',
              'max-width': isMobile() ? '100%' : '420px',
              'max-height': isMobile() ? '85vh' : '90vh',
              overflow: 'auto',
              '-webkit-overflow-scrolling': 'touch',
              'pointer-events': 'auto',
              transform: isVisible()
                ? isMobile()
                  ? 'translateY(0)'
                  : 'scale(1)'
                : isMobile()
                  ? 'translateY(100%)'
                  : 'scale(0.95)',
              opacity: isVisible() ? 1 : 0,
              transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease',
              'box-shadow': isMobile()
                ? '0 -10px 40px rgba(0, 0, 0, 0.5)'
                : '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Handle bar for mobile */}
            <Show when={isMobile()}>
              <div
                style={{
                  display: 'flex',
                  'justify-content': 'center',
                  padding: '12px 0 4px',
                  cursor: 'pointer',
                }}
                onClick={handleClose}
              >
                <div
                  style={{
                    width: '36px',
                    height: '4px',
                    'border-radius': '2px',
                    background: 'rgba(255, 255, 255, 0.2)',
                  }}
                />
              </div>
            </Show>

            {/* Header */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'space-between',
                padding: isMobile() ? '16px 20px' : '24px',
                'border-bottom': `1px solid ${theme().colors.border}`,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '12px',
                }}
              >
                {/* Icon */}
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    'border-radius': '12px',
                    background: `linear-gradient(135deg, ${props.accentColor}20, ${props.accentColor}10)`,
                    border: `1px solid ${props.accentColor}40`,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                  }}
                >
                  <props.icon size={22} color={props.accentColor} />
                </div>

                {/* Title and Value */}
                <div>
                  <h2
                    style={{
                      margin: '0',
                      'font-size': '14px',
                      'font-family': mobileTokens.fonts.body,
                      'font-weight': '500',
                      color: theme().colors.textMuted,
                      'text-transform': 'uppercase',
                      'letter-spacing': '0.05em',
                    }}
                  >
                    {props.title}
                  </h2>
                  <div
                    style={{
                      'font-size': '28px',
                      'font-weight': '700',
                      'font-family': mobileTokens.fonts.heading,
                      color: props.accentColor,
                      'line-height': '1.1',
                      'text-shadow': `0 0 20px ${props.accentColor}30`,
                    }}
                  >
                    {props.value}
                  </div>
                </div>
              </div>

              {/* Close button */}
              <button
                onClick={handleClose}
                style={{
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '8px',
                  display: 'flex',
                  color: theme().colors.textMuted,
                  'border-radius': '8px',
                  transition: 'background 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                }}
              >
                <IconX size={20} />
              </button>
            </div>

            {/* Content */}
            <div
              style={{
                padding: isMobile() ? '20px' : '24px',
              }}
            >
              {/* Metrics List */}
              <Show when={props.metrics && props.metrics.length > 0}>
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    gap: isMobile() ? '12px' : '14px',
                    'margin-bottom': props.insight ? '20px' : '0',
                  }}
                >
                  <For each={props.metrics}>
                    {(metric) => (
                      <div
                        style={{
                          display: 'flex',
                          'justify-content': 'space-between',
                          'align-items': 'center',
                          gap: '12px',
                        }}
                      >
                        <span
                          style={{
                            color: theme().colors.textMuted,
                            'font-size': isMobile() ? '13px' : '14px',
                            'font-family': mobileTokens.fonts.body,
                            'flex-shrink': 0,
                          }}
                        >
                          {metric.label}
                        </span>
                        <span
                          style={{
                            'font-weight': '600',
                            'font-size': isMobile() ? '14px' : '15px',
                            color: metric.color || theme().colors.text,
                            'font-family': mobileTokens.fonts.body,
                            display: 'flex',
                            'align-items': 'center',
                            gap: '6px',
                            'text-align': 'right',
                            'word-break': 'break-word',
                          }}
                        >
                          <Show when={metric.trend === 'up'}>
                            <TrendUpIcon />
                          </Show>
                          <Show when={metric.trend === 'down'}>
                            <TrendDownIcon />
                          </Show>
                          {metric.value}
                        </span>
                      </div>
                    )}
                  </For>
                </div>
              </Show>

              {/* Insight */}
              <Show when={props.insight}>
                <div
                  style={{
                    padding: '16px',
                    background: `linear-gradient(135deg, ${props.accentColor}08, transparent)`,
                    'border-radius': mobileTokens.radii.md,
                    border: `1px solid ${props.accentColor}20`,
                    display: 'flex',
                    'align-items': 'flex-start',
                    gap: '10px',
                  }}
                >
                  <InfoIcon color={props.accentColor} />
                  <div
                    style={{
                      'font-size': isMobile() ? '13px' : '14px',
                      color: theme().colors.textMuted,
                      'font-family': mobileTokens.fonts.body,
                      'line-height': '1.5',
                      'font-style': typeof props.insight === 'string' ? 'italic' : 'normal',
                    }}
                  >
                    {props.insight}
                  </div>
                </div>
              </Show>
            </div>
          </div>
        </div>
      </Portal>
    </Show>
  );
};

// Trend Icons
const TrendUpIcon: Component = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2">
    <path d="M18 15l-6-6-6 6" />
  </svg>
);

const TrendDownIcon: Component = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2">
    <path d="M6 9l6 6 6-6" />
  </svg>
);

const InfoIcon: Component<{ color: string }> = (props) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={props.color} stroke-width="2">
    <circle cx="12" cy="12" r="10" />
    <path d="M12 16v-4M12 8h.01" />
  </svg>
);

export default StatDetailModal;
