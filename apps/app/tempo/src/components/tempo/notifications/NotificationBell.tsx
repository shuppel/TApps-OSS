/**
 * Notification Bell
 *
 * Header component showing notification badge.
 * Clicking opens the NotificationCenter.
 */

import { Component, Show, createSignal, onMount, onCleanup } from 'solid-js';
import { Bell } from 'phosphor-solid';
import { tempoDesign } from '../theme/tempo-design';
import { threatAggregationService } from './services/threat-aggregation.service';

interface NotificationBellProps {
  onClick: () => void;
}

export const NotificationBell: Component<NotificationBellProps> = (props) => {
  const [threatCount, setThreatCount] = createSignal(0);
  const [_hasCritical, setHasCritical] = createSignal(false);

  onMount(() => {
    updateCounts();
    // Listen for real-time threat state changes (reactive push, no polling)
    const handleThreatsChanged = () => {
      void updateCounts();
    };
    window.addEventListener('taco-threats-changed', handleThreatsChanged);
    onCleanup(() => {
      window.removeEventListener('taco-threats-changed', handleThreatsChanged);
    });
  });

  const updateCounts = async () => {
    const threats = await threatAggregationService.getThreats();
    const criticalAndWarning = threats.filter(
      (t) => t.level === 'critical' || t.level === 'warning'
    );
    setThreatCount(criticalAndWarning.length);
    setHasCritical(threats.some((t) => t.level === 'critical'));
  };

  return (
    <button
      onClick={() => props.onClick?.()}
      style={{
        position: 'relative',
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'center',
        width: '36px',
        height: '36px',
        'border-radius': tempoDesign.radius.md,
        border: 'none',
        background: 'transparent',
        cursor: 'pointer',
        color: tempoDesign.colors.foreground,
        transition: `all ${tempoDesign.transitions.fast}`,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = tempoDesign.colors.muted;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent';
      }}
    >
      <Bell size={20} weight={threatCount() > 0 ? 'fill' : 'regular'} />

      {/* Badge */}
      <Show when={threatCount() > 0}>
        <div
          style={{
            position: 'absolute',
            top: '4px',
            right: '4px',
            'min-width': '16px',
            height: '16px',
            'border-radius': '8px',
            background: '#EF4444',
            color: '#FFFFFF',
            'font-size': '10px',
            'font-weight': '600',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            padding: '0 4px',
          }}
        >
          {threatCount() > 9 ? '9+' : threatCount()}
        </div>
      </Show>
    </button>
  );
};
