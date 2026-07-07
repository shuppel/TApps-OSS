/**
 * MobileStatsCarousel - Horizontal scrolling carousel for mobile stat cards
 *
 * Provides a swipeable, mobile-optimized way to display dashboard stats.
 * Shows compact cards that open detail modals when tapped.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, createSignal, Show, JSX } from 'solid-js';
import { liquidTenure } from '../pipeline/theme/liquid-tenure';
import { mobileTokens } from '../../../theme/mobile-tokens';

export interface MobileStatCardData {
  id: string;
  label: string;
  value: number | string;
  icon: Component<{ size?: number; color?: string }>;
  color: string;
  detailContent?: JSX.Element;
}

interface MobileStatsCarouselProps {
  stats: MobileStatCardData[];
  theme?: () => typeof liquidTenure;
  onCardClick?: (stat: MobileStatCardData) => void;
}

export const MobileStatsCarousel: Component<MobileStatsCarouselProps> = (props) => {
  const theme = () => props.theme?.() || liquidTenure;
  const [activeIndex, setActiveIndex] = createSignal(0);
  let scrollRef: globalThis.HTMLDivElement | undefined;

  const handleScroll = () => {
    if (!scrollRef) return;
    const scrollLeft = scrollRef.scrollLeft;
    const cardWidth = 140; // Card width (128px) + gap (12px)
    const spacerOffset = 4; // Left spacer width
    // Adjust scroll position to account for initial spacer
    const adjustedScroll = Math.max(0, scrollLeft - spacerOffset);
    const newIndex = Math.round(adjustedScroll / cardWidth);
    setActiveIndex(Math.min(newIndex, props.stats.length - 1));
  };

  const scrollToIndex = (index: number) => {
    if (!scrollRef) return;
    const cardWidth = 140;
    const spacerOffset = 4; // Left spacer width
    scrollRef.scrollTo({
      left: spacerOffset + index * cardWidth,
      behavior: 'smooth',
    });
  };

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: '12px',
      }}
    >
      {/* Carousel Container */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        style={{
          display: 'flex',
          gap: '12px',
          overflow: 'auto',
          'scroll-snap-type': 'x mandatory',
          '-webkit-overflow-scrolling': 'touch',
          'scrollbar-width': 'none',
          '-ms-overflow-style': 'none',
          // Add breathing room: 16px on sides + 8px extra for peek effect
          padding: '8px 16px',
        }}
      >
        <style>{`
          [data-carousel]::-webkit-scrollbar {
            display: none;
          }
        `}</style>

        {/* Left spacer for breathing room */}
        <div style={{ 'flex-shrink': 0, width: '4px' }} />

        <For each={props.stats}>
          {(stat, index) => (
            <MobileStatCard
              stat={stat}
              theme={theme}
              isActive={index() === activeIndex()}
              onClick={() => props.onCardClick?.(stat)}
            />
          )}
        </For>

        {/* Right spacer for breathing room */}
        <div style={{ 'flex-shrink': 0, width: '4px' }} />
      </div>

      {/* Pagination Dots */}
      <Show when={props.stats.length > 1}>
        <div
          style={{
            display: 'flex',
            'justify-content': 'center',
            gap: '6px',
          }}
        >
          <For each={props.stats}>
            {(_, index) => (
              <button
                onClick={() => scrollToIndex(index())}
                style={{
                  width: index() === activeIndex() ? '20px' : '6px',
                  height: '6px',
                  'border-radius': '3px',
                  background:
                    index() === activeIndex() ? theme().colors.primary : 'rgba(255, 255, 255, 0.2)',
                  border: 'none',
                  padding: '0',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
                aria-label={`Go to stat ${index() + 1}`}
              />
            )}
          </For>
        </div>
      </Show>
    </div>
  );
};

// Individual Mobile Stat Card
interface MobileStatCardProps {
  stat: MobileStatCardData;
  theme: () => typeof liquidTenure;
  isActive: boolean;
  onClick: () => void;
}

const MobileStatCard: Component<MobileStatCardProps> = (props) => {
  const [isPressed, setIsPressed] = createSignal(false);

  return (
    <div
      onClick={() => props.onClick?.()}
      onTouchStart={() => setIsPressed(true)}
      onTouchEnd={() => setIsPressed(false)}
      onMouseDown={() => setIsPressed(true)}
      onMouseUp={() => setIsPressed(false)}
      onMouseLeave={() => setIsPressed(false)}
      style={{
        'flex-shrink': 0,
        width: '128px',
        'scroll-snap-align': 'start',
        background: `linear-gradient(135deg, ${props.stat.color}15, ${props.stat.color}08)`,
        border: `1px solid ${props.stat.color}30`,
        'border-radius': mobileTokens.radii.md,
        padding: '14px 12px',
        display: 'flex',
        'flex-direction': 'column',
        'align-items': 'center',
        gap: '8px',
        cursor: 'pointer',
        transition: 'all 0.15s ease',
        transform: isPressed() ? 'scale(0.96)' : 'scale(1)',
        'box-shadow': props.isActive
          ? `0 0 16px ${props.stat.color}30`
          : '0 2px 8px rgba(0, 0, 0, 0.2)',
        '-webkit-tap-highlight-color': 'transparent',
      }}
    >
      {/* Icon */}
      <div
        style={{
          width: '36px',
          height: '36px',
          'border-radius': '10px',
          background: `linear-gradient(135deg, ${props.stat.color}25, ${props.stat.color}15)`,
          border: `1px solid ${props.stat.color}40`,
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
        }}
      >
        <props.stat.icon size={18} color={props.stat.color} />
      </div>

      {/* Value */}
      <div
        style={{
          'font-size': '26px',
          'font-weight': '700',
          'font-family': mobileTokens.fonts.heading,
          color: props.stat.color,
          'line-height': '1',
          'text-shadow': `0 0 16px ${props.stat.color}40`,
        }}
      >
        {props.stat.value}
      </div>

      {/* Label */}
      <div
        style={{
          'font-size': '9px',
          'font-family': mobileTokens.fonts.body,
          color: 'rgba(255, 255, 255, 0.55)',
          'text-transform': 'uppercase',
          'letter-spacing': '0.08em',
          'font-weight': '500',
          'text-align': 'center',
        }}
      >
        {props.stat.label}
      </div>

      {/* Tap indicator */}
      <div
        style={{
          'margin-top': '4px',
          'font-size': '10px',
          color: 'rgba(255, 255, 255, 0.3)',
          display: 'flex',
          'align-items': 'center',
          gap: '3px',
        }}
      >
        <svg
          width="10"
          height="10"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4M12 8h.01" />
        </svg>
        <span>Tap for details</span>
      </div>
    </div>
  );
};

export default MobileStatsCarousel;
