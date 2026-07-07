/**
 * VoiceRecordingOrb Component
 *
 * An audio-reactive orb that pulses with voice input.
 * The spiritual cousin of BreathingCircle in zen breaks,
 * but driven by microphone audio levels instead of a fixed breathing cycle.
 *
 * Design Philosophy:
 * - Passive focal point - users watch, the orb responds
 * - Smooth, organic animations with fast attack, gentle release
 * - Subtle glow that intensifies with audio amplitude
 * - Idle state: gentle breathing animation (continuity with zen break language)
 * - Active state: scale, opacity, and glow respond to voice energy
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { onMount } from 'solid-js';
import { tempoDesign } from '../../theme/tempo-design';

/** Inject the orb animation styles once */
function injectOrbStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('voice-orb-styles')) return;

  const style = document.createElement('style');
  style.id = 'voice-orb-styles';
  style.textContent = `
    @keyframes voice-orb-idle {
      0%, 100% {
        transform: scale(1);
        opacity: 0.4;
      }
      50% {
        transform: scale(1.02);
        opacity: 0.45;
      }
    }
  `;
  document.head.appendChild(style);
}

interface VoiceRecordingOrbProps {
  /** Audio level from 0-1 */
  audioLevel: number;
  /** Size of the orb in pixels */
  size?: number;
  /** Base color for the orb */
  color?: string;
}

export const VoiceRecordingOrb = (props: VoiceRecordingOrbProps) => {
  const size = () => props.size ?? 160;
  const color = () => props.color ?? tempoDesign.colors.primary;

  // Scale: base 0.85, max 1.25 based on audio amplitude
  const scale = () => 0.85 + props.audioLevel * 0.4;

  // Opacity: base 0.3, max 0.8 based on audio amplitude
  const opacity = () => 0.3 + props.audioLevel * 0.5;

  // Glow intensity driven by voice energy
  const glowIntensity = () => 20 + props.audioLevel * 60;
  const glowSpread = () => 40 + props.audioLevel * 80;

  onMount(() => {
    injectOrbStyles();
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
      {/* Outer ring - expands outward when speaking */}
      <div
        style={{
          position: 'absolute',
          width: `${size()}px`,
          height: `${size()}px`,
          'border-radius': '50%',
          border: `1px solid ${color()}`,
          opacity: props.audioLevel > 0.1 ? 0.3 : 0.15,
          transform: `scale(${1 + props.audioLevel * 0.3})`,
          transition: 'transform 0.15s ease-out, opacity 0.15s ease-out',
        }}
      />

      {/* Secondary ring - slightly tighter, slightly delayed feel */}
      <div
        style={{
          position: 'absolute',
          width: `${size() * 0.9}px`,
          height: `${size() * 0.9}px`,
          'border-radius': '50%',
          border: `1px solid ${color()}`,
          opacity: props.audioLevel > 0.2 ? 0.2 : 0.1,
          transform: `scale(${1 + props.audioLevel * 0.2})`,
          transition: 'transform 0.1s ease-out, opacity 0.1s ease-out',
        }}
      />

      {/* Main orb body - the focal point */}
      <div
        style={{
          width: `${size() * 0.6}px`,
          height: `${size() * 0.6}px`,
          'border-radius': '50%',
          background: `radial-gradient(circle at 40% 40%, ${color()}40, ${color()}15)`,
          transform: `scale(${scale()})`,
          opacity: opacity(),
          'box-shadow': `0 0 ${glowIntensity()}px ${color()}30, 0 0 ${glowSpread()}px ${color()}15`,
          transition: 'transform 0.08s ease-out, opacity 0.08s ease-out, box-shadow 0.08s ease-out',
          'will-change': 'transform, opacity, box-shadow',
          animation: props.audioLevel < 0.05 ? 'voice-orb-idle 4s ease-in-out infinite' : 'none',
        }}
      />

      {/* Inner glow core - brightest point */}
      <div
        style={{
          position: 'absolute',
          width: `${size() * 0.25}px`,
          height: `${size() * 0.25}px`,
          'border-radius': '50%',
          background: `radial-gradient(circle, ${color()}60, transparent)`,
          opacity: 0.3 + props.audioLevel * 0.4,
          transform: `scale(${0.9 + props.audioLevel * 0.2})`,
          transition: 'transform 0.06s ease-out, opacity 0.06s ease-out',
        }}
      />
    </div>
  );
};
