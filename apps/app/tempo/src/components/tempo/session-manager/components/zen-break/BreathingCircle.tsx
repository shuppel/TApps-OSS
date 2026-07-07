/**
 * BreathingCircle Component
 *
 * A slow, pulsing circle that serves as a passive meditation focus point.
 * Expands on inhale (4s), holds (1s), contracts on exhale (6s), holds (1s).
 * Total cycle: ~12 seconds - aligned with relaxation breathing patterns.
 *
 * Zero interaction. Pure CSS animation. Just watch and breathe.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { onMount } from 'solid-js';

/** Inject the breathing keyframes animation once */
function injectBreathingStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('zen-breathing-styles')) return;

  const style = document.createElement('style');
  style.id = 'zen-breathing-styles';
  style.textContent = `
    @keyframes zen-breathe {
      0% {
        transform: scale(0.85);
        opacity: 0.3;
      }
      33% {
        transform: scale(1.15);
        opacity: 0.6;
      }
      41% {
        transform: scale(1.15);
        opacity: 0.6;
      }
      83% {
        transform: scale(0.85);
        opacity: 0.3;
      }
      92% {
        transform: scale(0.85);
        opacity: 0.3;
      }
      100% {
        transform: scale(0.85);
        opacity: 0.3;
      }
    }

    @keyframes zen-glow {
      0% {
        box-shadow: 0 0 20px rgba(94, 106, 210, 0.05), 0 0 60px rgba(94, 106, 210, 0.02);
      }
      33% {
        box-shadow: 0 0 30px rgba(94, 106, 210, 0.12), 0 0 80px rgba(94, 106, 210, 0.05);
      }
      83% {
        box-shadow: 0 0 20px rgba(94, 106, 210, 0.05), 0 0 60px rgba(94, 106, 210, 0.02);
      }
      100% {
        box-shadow: 0 0 20px rgba(94, 106, 210, 0.05), 0 0 60px rgba(94, 106, 210, 0.02);
      }
    }

    @keyframes zen-ring-pulse {
      0% {
        transform: scale(0.85);
        opacity: 0.15;
      }
      33% {
        transform: scale(1.3);
        opacity: 0;
      }
      100% {
        transform: scale(0.85);
        opacity: 0;
      }
    }
  `;
  document.head.appendChild(style);
}

interface BreathingCircleProps {
  /** Size of the circle in pixels */
  size?: number;
  /** Color tint for the circle (CSS color) */
  color?: string;
}

export const BreathingCircle = (props: BreathingCircleProps) => {
  const size = () => props.size ?? 120;
  const color = () => props.color ?? 'rgba(94, 106, 210, 0.15)';

  onMount(() => {
    injectBreathingStyles();
  });

  return (
    <div
      style={{
        position: 'relative',
        width: `${size()}px`,
        height: `${size()}px`,
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'center',
      }}
    >
      {/* Outer ring - expands and fades */}
      <div
        style={{
          position: 'absolute',
          width: `${size()}px`,
          height: `${size()}px`,
          'border-radius': '50%',
          border: `1px solid ${color()}`,
          animation: 'zen-ring-pulse 12s cubic-bezier(0.4, 0, 0.2, 1) infinite',
        }}
      />

      {/* Main breathing circle */}
      <div
        style={{
          width: `${size() * 0.75}px`,
          height: `${size() * 0.75}px`,
          'border-radius': '50%',
          background: `radial-gradient(circle at 40% 40%, ${color()}, rgba(94, 106, 210, 0.05))`,
          animation:
            'zen-breathe 12s cubic-bezier(0.4, 0, 0.2, 1) infinite, zen-glow 12s cubic-bezier(0.4, 0, 0.2, 1) infinite',
          'will-change': 'transform, opacity',
        }}
      />
    </div>
  );
};
