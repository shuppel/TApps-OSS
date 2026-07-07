/**
 * ActiveSessionBanner - Global timer indicator for Tempo
 *
 * Displays a persistent banner across all Tempo pages when a session timer
 * is actively running. Shows the story title, live countdown, and a button
 * to navigate back to the session page.
 *
 * Also handles the case where the timer completed while the user was away:
 * shows a "Timer completed" state with a prompt to return and finish up.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createMemo } from 'solid-js';
import { useNavigate, useLocation } from '@tanstack/solid-router';
import { Timer, ArrowRight, CheckCircle } from 'phosphor-solid';
import { useActiveSession } from '../session-manager/hooks/useActiveSession';
import { tempoDesign } from '../theme/tempo-design';

export const ActiveSessionBanner: Component = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { activeTimer, hasActiveTimer, formattedTimeRemaining } = useActiveSession();

  // Don't show banner when already on the active session's page
  const isOnActiveSessionPage = createMemo(() => {
    const timer = activeTimer();
    if (!timer) return false;
    return location.pathname === `/tempo/sessions/${timer.sessionDate}`;
  });

  // Timer completed while away - special UI state
  const isTimerCompleted = createMemo(() => {
    const timer = activeTimer();
    return timer !== null && !timer.isRunning && timer.timeRemaining === 0;
  });

  // Should we show the banner at all?
  const shouldShow = createMemo(() => {
    const timer = activeTimer();
    if (!timer) return false;
    if (isOnActiveSessionPage()) return false;
    // Show if running OR if just completed (timeRemaining === 0 with active timebox)
    return timer.isRunning || isTimerCompleted();
  });

  const handleReturn = () => {
    const timer = activeTimer();
    if (timer) {
      navigate({ to: `/tempo/sessions/${timer.sessionDate}` });
    }
  };

  return (
    <Show when={shouldShow()}>
      <div
        role="status"
        aria-live="polite"
        style={{
          background: isTimerCompleted()
            ? `linear-gradient(135deg, ${tempoDesign.colors.warning}15, ${tempoDesign.colors.warning}08)`
            : `linear-gradient(135deg, ${tempoDesign.colors.primary}15, ${tempoDesign.colors.primary}08)`,
          border: `1px solid ${isTimerCompleted() ? tempoDesign.colors.warning + '40' : tempoDesign.colors.primary + '40'}`,
          'border-radius': tempoDesign.radius.lg,
          padding: '12px 16px',
          'margin-bottom': '16px',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          gap: '12px',
          'font-family': tempoDesign.typography.fontFamily,
          'flex-wrap': 'wrap',
        }}
      >
        {/* Left: Icon + Info */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '12px',
            'min-width': '0',
            flex: '1',
          }}
        >
          {/* Pulsing indicator */}
          <div
            style={{
              width: '36px',
              height: '36px',
              'min-width': '36px',
              'border-radius': tempoDesign.radius.full,
              background: isTimerCompleted()
                ? tempoDesign.colors.warning
                : tempoDesign.colors.primary,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              animation: hasActiveTimer() ? 'activeSessionPulse 2s ease-in-out infinite' : 'none',
            }}
          >
            <Show
              when={!isTimerCompleted()}
              fallback={<CheckCircle size={18} color="white" weight="bold" />}
            >
              <Timer size={18} color="white" weight="bold" />
            </Show>
          </div>

          {/* Text info */}
          <div style={{ 'min-width': '0', overflow: 'hidden' }}>
            <div
              style={{
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.mutedForeground,
                'line-height': '1.3',
              }}
            >
              <Show when={!isTimerCompleted()} fallback="Timer completed">
                Timer running
              </Show>
            </div>
            <div
              style={{
                'font-size': tempoDesign.typography.sizes.base,
                'font-weight': tempoDesign.typography.weights.medium,
                color: tempoDesign.colors.foreground,
                'line-height': '1.4',
                'white-space': 'nowrap',
                overflow: 'hidden',
                'text-overflow': 'ellipsis',
              }}
            >
              <Show
                when={!isTimerCompleted()}
                fallback={
                  <span>
                    {activeTimer()?.storyTitle}{' '}
                    <span style={{ color: tempoDesign.colors.warning }}>-- time is up</span>
                  </span>
                }
              >
                {activeTimer()?.storyTitle}{' '}
                <span
                  style={{
                    'font-family': tempoDesign.typography.monoFamily,
                    color: tempoDesign.colors.primary,
                  }}
                >
                  {formattedTimeRemaining()}
                </span>
              </Show>
            </div>
          </div>
        </div>

        {/* Right: Return button */}
        <button
          onClick={handleReturn}
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '6px',
            padding: '8px 16px',
            background: isTimerCompleted()
              ? tempoDesign.colors.warning
              : tempoDesign.colors.primary,
            color: 'white',
            border: 'none',
            'border-radius': tempoDesign.radius.md,
            cursor: 'pointer',
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.medium,
            'font-family': tempoDesign.typography.fontFamily,
            'white-space': 'nowrap',
            transition: `opacity ${tempoDesign.transitions.fast}`,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.opacity = '0.9';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.opacity = '1';
          }}
        >
          Return to Session
          <ArrowRight size={16} weight="bold" />
        </button>
      </div>

      <style>{`
        @keyframes activeSessionPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(1.05); }
        }
      `}</style>
    </Show>
  );
};
