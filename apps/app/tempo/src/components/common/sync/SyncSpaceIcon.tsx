/**
 * SyncSpaceIcon — Handdrawn white-outline orbital planet icon
 *
 * A minimalist line-art solar system: a faint orbit ring, a center hub,
 * and small dots tracing paths. Used for ALL sync states.
 *
 * Design:
 *   - 20x20 viewBox, ~16px rendered
 *   - Stroke-only: no fills on orbit rings
 *   - 0.5px stroke for orbit rings (faint, structural)
 *   - 1.0px center hub (slightly more present)
 *   - Orbit 1: 5.0s, radius 5px, 1 body
 *   - Orbit 2: 7.5s, radius 8px, 2 bodies (staggered 180°)
 *   - All motion via CSS rotate transforms on <g> elements
 *   - prefers-reduced-motion: freeze at a random-looking static frame
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createMemo } from 'solid-js';

interface SyncSpaceIconProps {
  /** Sync state drives animation only; all states show the same orbital SVG */
  status: 'syncing' | 'idle' | 'error' | 'offline' | 'conflict';
  /** Base color for strokes and fills. Defaults to currentColor. */
  color?: string;
  /** Rendered size in px. Default 16. */
  size?: number;
}

const SyncSpaceIcon: Component<SyncSpaceIconProps> = (props) => {
  const size = createMemo(() => props.size ?? 16);
  const color = createMemo(() => props.color ?? 'currentColor');
  const isSyncing = createMemo(() => props.status === 'syncing');

  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 20 20"
      fill="none"
      stroke={color()}
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-label={isSyncing() ? 'Syncing' : `Sync ${props.status}`}
      style={{ 'flex-shrink': 0 }}
    >
      {/* Center hub — the "sun" / server */}
      <circle cx="10" cy="10" r="1.0" fill={color()} fill-opacity="0.7" stroke="none" />

      {/* Orbit ring 1 — inner, faint */}
      <g class={isSyncing() ? 'sync-orbit-r1' : 'sync-orbit-r1-static'}>
        <circle cx="10" cy="10" r="5" stroke-width="0.5" stroke-opacity="0.25" />
        {/* Planet on orbit 1 */}
        <circle cx="10" cy="5" r="0.9" fill={color()} fill-opacity="0.85" stroke="none" />
      </g>

      {/* Orbit ring 2 — outer, fainter, counter-rotate */}
      <g class={isSyncing() ? 'sync-orbit-r2' : 'sync-orbit-r2-static'}>
        <circle cx="10" cy="10" r="8" stroke-width="0.4" stroke-opacity="0.18" />
        {/* Two planets, staggered 180° apart */}
        <circle cx="10" cy="2" r="0.7" fill={color()} fill-opacity="0.75" stroke="none" />
        <circle cx="10" cy="18" r="0.7" fill={color()} fill-opacity="0.75" stroke="none" />
      </g>

      <style>{`
        @keyframes orbitR1 {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        @keyframes orbitR2 {
          from { transform: rotate(0deg); }
          to   { transform: rotate(-360deg); }
        }

        .sync-orbit-r1 {
          transform-origin: 10px 10px;
          animation: orbitR1 5s linear infinite;
        }
        .sync-orbit-r2 {
          transform-origin: 10px 10px;
          animation: orbitR2 7.5s linear infinite;
        }
        .sync-orbit-r1-static {
          transform-origin: 10px 10px;
          transform: rotate(45deg);
        }
        .sync-orbit-r2-static {
          transform-origin: 10px 10px;
          transform: rotate(-120deg);
        }

        @media (prefers-reduced-motion: reduce) {
          .sync-orbit-r1,
          .sync-orbit-r2 {
            animation: none !important;
          }
          .sync-orbit-r1-static {
            transform: rotate(45deg);
          }
          .sync-orbit-r2-static {
            transform: rotate(-120deg);
          }
        }
      `}</style>
    </svg>
  );
};

export default SyncSpaceIcon;
