/**
 * FirefoxVoiceNotice Component
 *
 * Small info icon that appears in Firefox to explain why voice input is unavailable.
 * Hover reveals a popout with explanation and suggestion to use Chrome/Edge/Safari.
 *
 * Design Philosophy:
 * - Unobtrusive - just a small info icon
 * - Educational - explains the limitation clearly
 * - Helpful - suggests alternative browsers
 * - Dismissible via click (remembers via localStorage)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, onMount, Show } from 'solid-js';
import { Portal } from 'solid-js/web';
import { Info, X } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';

const DISMISSED_KEY = 'tempo_firefox_voice_notice_dismissed';

/**
 * Detect if running in Firefox
 */
function isFirefox(): boolean {
  return typeof navigator !== 'undefined' && /firefox/i.test(navigator.userAgent);
}

export const FirefoxVoiceNotice: Component = () => {
  const [isDismissed, setIsDismissed] = createSignal(false);
  const [isHovered, setIsHovered] = createSignal(false);
  const [iconRef, setIconRef] = createSignal<HTMLDivElement | null>(null);
  const [popoutPosition, setPopoutPosition] = createSignal({ top: 0, left: 0 });

  onMount(() => {
    // Check if user previously dismissed this notice
    try {
      const dismissed = localStorage.getItem(DISMISSED_KEY);
      if (dismissed === 'true') {
        setIsDismissed(true);
      }
    } catch {
      // localStorage access failed - ignore
    }
  });

  // Calculate popout position when hovering
  const handleMouseEnter = () => {
    const icon = iconRef();
    if (icon) {
      const rect = icon.getBoundingClientRect();
      setPopoutPosition({
        top: rect.top - 8, // Position above icon with 8px gap
        left: rect.left + rect.width, // Align left edge of popout with right edge of icon
      });
    }
    setIsHovered(true);
  };

  const handleDismiss = (e: MouseEvent) => {
    e.stopPropagation();
    setIsDismissed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, 'true');
    } catch {
      // localStorage write failed - ignore
    }
  };

  // Only show on Firefox and if not dismissed
  const shouldShow = () => isFirefox() && !isDismissed();

  return (
    <Show when={shouldShow()}>
      <div
        ref={setIconRef}
        style={{
          display: 'flex',
          'align-items': 'center',
        }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Info icon */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            width: '20px',
            height: '20px',
            color: tempoDesign.colors.mutedForeground,
            cursor: 'help',
            transition: 'color 0.2s ease',
          }}
          title="Why no voice input?"
        >
          <Info size={16} weight="fill" />
        </div>
      </div>

      {/* Hover popout - rendered in portal to avoid clipping */}
      <Show when={isHovered()}>
        <Portal>
          <div
            style={{
              position: 'fixed',
              top: `${popoutPosition().top}px`,
              left: `${popoutPosition().left}px`,
              transform: 'translateY(-100%)',
              width: '280px',
              padding: '12px 14px',
              background: tempoDesign.colors.card,
              border: `1px solid ${tempoDesign.colors.border}`,
              'border-radius': tempoDesign.radius.md,
              'box-shadow': tempoDesign.shadows.lg,
              'z-index': 10000,
              animation: 'fadeIn 0.15s ease-out',
              'pointer-events': 'auto',
            }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Dismiss button */}
            <button
              type="button"
              onClick={handleDismiss}
              style={{
                position: 'absolute',
                top: '8px',
                right: '8px',
                width: '18px',
                height: '18px',
                padding: 0,
                background: 'transparent',
                border: 'none',
                color: tempoDesign.colors.mutedForeground,
                cursor: 'pointer',
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                'border-radius': '4px',
                transition: 'all 0.15s ease',
              }}
              aria-label="Dismiss"
              title="Don't show again"
            >
              <X size={12} weight="bold" />
            </button>

            {/* Content */}
            <div style={{ 'padding-right': '20px' }}>
              <p
                style={{
                  margin: '0 0 8px 0',
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Voice input unavailable
              </p>
              <p
                style={{
                  margin: '0 0 8px 0',
                  'font-size': tempoDesign.typography.sizes.xs,
                  'line-height': '1.5',
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                Firefox doesn't support the Web Speech API needed for voice transcription.
              </p>
              <p
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.xs,
                  'line-height': '1.5',
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                Try <strong style={{ color: tempoDesign.colors.foreground }}>Chrome</strong>,{' '}
                <strong style={{ color: tempoDesign.colors.foreground }}>Edge</strong>, or{' '}
                <strong style={{ color: tempoDesign.colors.foreground }}>Safari</strong> to use
                voice features.
              </p>
            </div>

            {/* Arrow pointer - positioned to point at icon */}
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: '8px',
                width: 0,
                height: 0,
                'border-left': '6px solid transparent',
                'border-right': '6px solid transparent',
                'border-top': `6px solid ${tempoDesign.colors.border}`,
              }}
            />
          </div>
        </Portal>
      </Show>

      {/* Fade-in animation */}
      <style>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(calc(-100% - 4px));
          }
          to {
            opacity: 1;
            transform: translateY(-100%);
          }
        }
      `}</style>
    </Show>
  );
};
