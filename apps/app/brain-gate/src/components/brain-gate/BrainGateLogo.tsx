/**
 * Brain Gate Logo Component
 * Follows the TempoLogo pattern for consistency
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, mergeProps, Show } from 'solid-js';

interface LogoProps {
  size?: number;
  withText?: boolean;
  subtitle?: string;
}

export const BrainGateLogo: Component<LogoProps> = (props) => {
  const merged = mergeProps({ size: 48, withText: true, subtitle: 'Browser Extension' }, props);

  return (
    <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
      <img
        src="/brain-gate/brain-gate-logo.svg"
        alt="Brain Gate Logo"
        style={{
          height: `${merged.size}px`,
          width: `${merged.size}px`,
          'object-fit': 'contain',
          'flex-shrink': '0',
          filter: 'drop-shadow(0 0 8px rgba(216, 71, 39, 0.4))',
        }}
      />
      <Show when={merged.withText}>
        <div>
          <h1
            style={{
              margin: '0',
              'font-family': "'Shupp', 'DM Sans', system-ui, sans-serif",
              'font-size': '24px',
              'font-weight': '700',
              'line-height': '1',
              color: '#F0F4EF',
            }}
          >
            Brain Gate
          </h1>
          <p
            style={{
              margin: '4px 0 0 0',
              'font-size': '12px',
              color: '#808580',
              'line-height': '1',
            }}
          >
            {merged.subtitle}
          </p>
        </div>
      </Show>
    </div>
  );
};
