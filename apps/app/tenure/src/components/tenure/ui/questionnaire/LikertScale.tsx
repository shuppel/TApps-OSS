/**
 * LikertScale - 5-Point Likert Scale Component
 *
 * S-tier Likert scale with:
 * - Horizontal layout on mobile (5 buttons in a row)
 * - Vertical stack option for accessibility
 * - 48px+ touch targets (WCAG AAA)
 * - Color-coded per-option feedback (red→green sentiment)
 * - Icon support for visual anchors
 * - Smooth transitions
 * - Mobile: numbers + short labels below
 * - Desktop: full labels with hover states
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { For, Show, createSignal } from 'solid-js';
import type { Component } from 'solid-js';

import { useMobile } from '@/components/tenure/lib/use-mobile';
import { questionnaireTokens } from './tokens';
import type { LikertScaleProps, QuestionOption } from './types';

const { typography, spacing, colors, touchTargets, animation, glass, defaultLikertOptions } =
  questionnaireTokens;

/**
 * Likert Scale Component
 *
 * Displays a 5-point Likert scale with:
 * - Large touch targets for mobile
 * - Per-option colors (border + selected glow)
 * - Icon support for visual sentiment anchors
 * - Responsive layout (horizontal/vertical)
 * - Keyboard accessible
 */
export const LikertScale: Component<LikertScaleProps> = (props) => {
  const isMobile = useMobile();
  const [hoveredValue, setHoveredValue] = createSignal<number | null>(null);

  // Use provided options or defaults
  const options = () => props.options || defaultLikertOptions;

  // Handle selection
  const handleSelect = (value: number) => {
    if (!props.disabled) {
      props.onChange(value);
    }
  };

  // Handle keyboard selection
  const handleKeyDown = (e: KeyboardEvent, value: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSelect(value);
    }
  };

  // Get option-specific color (falls back to default purple)
  const getOptionColor = (option: QuestionOption) => {
    return option.color || maximalist.colors.primary;
  };

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': props.vertical ? 'column' : 'row',
        'align-items': 'stretch',
        'justify-content': 'center',
        gap: isMobile() ? spacing.likertGap.mobile : spacing.likertGap.desktop,
        width: '100%',
        'max-width': isMobile() ? '100%' : '640px',
      }}
      role="radiogroup"
      aria-label={props['aria-label'] || 'Likert scale options'}
      id={props.id}
    >
      <For each={options()}>
        {(option) => {
          const optionValue =
            typeof option.value === 'number' ? option.value : parseInt(option.value as string, 10);
          const isSelected = () => props.value === optionValue;
          const isHovered = () => hoveredValue() === optionValue;
          const optColor = getOptionColor(option);

          // Build dynamic border color based on option color + selection state
          const borderColor = () => {
            if (isSelected()) return optColor;
            if (isHovered()) return `${optColor}80`; // 50% opacity
            return colors.unselected.border;
          };

          // Build dynamic background
          const background = () => {
            if (isSelected()) return `${optColor}25`; // 15% opacity tint
            if (isHovered()) return colors.unselected.backgroundHover;
            return colors.unselected.background;
          };

          // Build dynamic text color
          const textColor = () => {
            if (isSelected()) return optColor;
            return colors.unselected.text;
          };

          // Build dynamic box shadow
          const boxShadow = () => {
            if (isSelected()) return `0 0 16px ${optColor}40`;
            return 'none';
          };

          return (
            <button
              type="button"
              role="radio"
              aria-checked={isSelected()}
              tabindex={isSelected() ? 0 : -1}
              onClick={() => handleSelect(optionValue)}
              onMouseEnter={() => setHoveredValue(optionValue)}
              onMouseLeave={() => setHoveredValue(null)}
              onFocus={() => setHoveredValue(optionValue)}
              onBlur={() => setHoveredValue(null)}
              onKeyDown={(e) => handleKeyDown(e, optionValue)}
              disabled={props.disabled}
              style={{
                display: 'flex',
                'flex-direction': 'column',
                'align-items': 'center',
                'justify-content': 'center',
                gap: spacing.sm,
                width: isMobile()
                  ? `calc((100% - ${4 * 8}px) / 5)`
                  : touchTargets.likert.desktop.width,
                'min-width': isMobile() ? '52px' : touchTargets.likert.desktop.width,
                'min-height': isMobile() ? '64px' : '72px',
                padding: isMobile() ? `${spacing.md} ${spacing.sm}` : `${spacing.md} ${spacing.sm}`,
                border: isSelected() ? `2px solid ${borderColor()}` : `1px solid ${borderColor()}`,
                'border-radius': glass.optionButton.unselected.borderRadius,
                background: background(),
                color: textColor(),
                cursor: props.disabled ? 'not-allowed' : 'pointer',
                opacity: props.disabled ? 0.5 : 1,
                transition: `all ${animation.fast} ${animation.easing.smooth}`,
                'box-shadow': boxShadow(),
                'flex-shrink': '0',
              }}
            >
              {/* Icon (if provided) - shown on both mobile and desktop */}
              <Show when={option.icon}>
                {(icon) => (
                  <div>
                    {(() => {
                      const IconComponent = icon();
                      return (
                        <IconComponent
                          size={isMobile() ? 18 : 22}
                          weight={isSelected() ? 'fill' : 'regular'}
                        />
                      );
                    })()}
                  </div>
                )}
              </Show>

              {/* Option Number */}
              <span
                style={{
                  'font-size': isMobile() ? '18px' : '20px',
                  'font-weight': '700',
                  'line-height': '1',
                }}
              >
                {optionValue}
              </span>

              {/* Option Label (desktop) */}
              <Show when={!isMobile()}>
                <span
                  style={{
                    'font-size': typography.likertLabel.desktop,
                    'font-weight': typography.likertLabel.weight,
                    'line-height': typography.likertLabel.lineHeight,
                    'text-align': 'center',
                    'max-width': '100%',
                  }}
                >
                  {option.label}
                </span>
              </Show>

              {/* Short Label (mobile) */}
              <Show when={isMobile()}>
                <span
                  style={{
                    'font-size': typography.likertShortLabel.mobile,
                    'font-weight': typography.likertShortLabel.weight,
                    'line-height': typography.likertShortLabel.lineHeight,
                    'text-align': 'center',
                    color: isSelected() ? optColor : typography.likertShortLabel.color,
                  }}
                >
                  {option.shortLabel || option.label.split(' ')[0]}
                </span>
              </Show>
            </button>
          );
        }}
      </For>
    </div>
  );
};

// Need maximalist colors for default fallback
import { maximalist } from '@/theme/maximalist';
