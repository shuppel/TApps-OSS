/**
 * ProgressBeacon - Pulsing indicator on undiscovered features
 *
 * A subtle, animated dot/ring placed near UI elements that have
 * associated onboarding content the user hasn't seen yet.
 * Clicking the beacon triggers the associated walkthrough or hint.
 *
 * Auto-removes when the associated step is completed.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { onMount, onCleanup } from 'solid-js';
import { tempoDesign } from '../theme/tempo-design';

// =============================================================================
// CONSTANTS
// =============================================================================

const BEACON_CSS = `
@keyframes tempo-beacon-pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(94, 106, 210, 0.4);
  }
  70% {
    box-shadow: 0 0 0 8px rgba(94, 106, 210, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(94, 106, 210, 0);
  }
}
@media (prefers-reduced-motion: reduce) {
  .tempo-beacon {
    animation: none !important;
  }
}
`;

// =============================================================================
// TYPES
// =============================================================================

interface ProgressBeaconProps {
  /** Called when the beacon is clicked */
  onClick: () => void;
  /** Optional size variant */
  size?: 'small' | 'default';
}

// =============================================================================
// COMPONENT
// =============================================================================

export function ProgressBeacon(props: ProgressBeaconProps) {
  let styleElement: HTMLStyleElement | null = null;

  onMount(() => {
    // Only inject CSS once (check if it already exists)
    if (!document.querySelector('[data-tempo-beacon-css]')) {
      styleElement = document.createElement('style');
      styleElement.setAttribute('data-tempo-beacon-css', 'true');
      styleElement.textContent = BEACON_CSS;
      document.head.appendChild(styleElement);
    }
  });

  onCleanup(() => {
    if (styleElement && styleElement.parentNode) {
      styleElement.parentNode.removeChild(styleElement);
    }
  });

  const isSmall = () => props.size === 'small';

  return (
    <button
      class="tempo-beacon"
      onClick={() => props.onClick()}
      aria-label="View tips for this feature"
      style={{
        display: 'inline-flex',
        'align-items': 'center',
        'justify-content': 'center',
        width: isSmall() ? '8px' : '10px',
        height: isSmall() ? '8px' : '10px',
        'border-radius': '50%',
        background: tempoDesign.colors.primary,
        border: 'none',
        padding: '0',
        cursor: 'pointer',
        animation: 'tempo-beacon-pulse 2s infinite',
        'flex-shrink': '0',
        position: 'relative',
      }}
    />
  );
}
