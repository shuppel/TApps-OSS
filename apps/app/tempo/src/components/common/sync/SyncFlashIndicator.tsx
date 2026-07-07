/**
 * SyncFlashIndicator — Linear-style discrete sync flash
 *
 * A brief, minimal indicator that appears only during active syncing.
 * No persistent capsule, no orbital animations, no visual noise.
 *
 * Design philosophy:
 *   - Only visible when status === 'syncing' (actual network activity)
 *   - Desktop only — completely hidden on mobile
 *   - Auto-dismisses when sync completes (no idle/queued/pending states shown)
 *   - Brief fade in/out transitions (no jarring snaps)
 *
 * Position: Bottom-left on desktop (same general area as status bar was,
 * but much smaller and more discrete).
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createMemo } from 'solid-js';
import { useTacoSync } from '@shared/sync';
import { useMobile } from '../../tenure/lib/use-mobile';

const SyncFlashIndicator: Component = () => {
  const { state } = useTacoSync();
  const isMobile = useMobile();

  // Only show during actual syncing state
  const isSyncing = createMemo(() => state()?.status === 'syncing');

  return (
    <Show when={!isMobile() && isSyncing()}>
      <div
        style={{
          position: 'fixed',
          bottom: '20px',
          left: '20px',
          'z-index': '9998',
          display: 'flex',
          'align-items': 'center',
          gap: '8px',
          padding: '6px 12px',
          'border-radius': '6px',
          background: 'rgba(26, 26, 46, 0.9)',
          'backdrop-filter': 'blur(8px)',
          border: '1px solid rgba(96, 165, 250, 0.3)',
          color: '#E2E8F0',
          'font-size': '12px',
          'font-weight': '500',
          'font-family': 'system-ui, -apple-system, sans-serif',
          'box-shadow': '0 2px 8px rgba(0, 0, 0, 0.2)',
          animation: 'syncFlashIn 0.2s ease-out',
        }}
      >
        {/* Simple spinner — no orbital animation */}
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          style={{
            color: '#60A5FA',
            animation: 'syncFlashSpin 1s linear infinite',
          }}
        >
          <path d="M12 2v4m0 12v4m-7.07-3.93l2.83-2.83m8.48-8.48l2.83-2.83M2 12h4m12 0h4m-3.93 7.07l-2.83-2.83M6.76 6.76L3.93 3.93" />
        </svg>

        <span>Syncing</span>
      </div>

      {/* Keyframes for entrance animation and spinner */}
      <style>{`
        @keyframes syncFlashIn {
          from {
            opacity: 0;
            transform: translateY(4px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes syncFlashSpin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </Show>
  );
};

export default SyncFlashIndicator;
export { SyncFlashIndicator };
