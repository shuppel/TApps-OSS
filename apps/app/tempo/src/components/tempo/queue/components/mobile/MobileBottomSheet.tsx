/**
 * MobileBottomSheet - Reusable bottom sheet component for mobile
 *
 * A slide-up modal that appears from the bottom of the screen,
 * commonly used for action sheets, filters, and option menus on mobile.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, JSX, createSignal, createEffect, onCleanup } from 'solid-js';
import { Portal } from 'solid-js/web';
import { tempoDesign } from '../../../theme/tempo-design';
import { mobileTokens } from '@shared/ui';

interface MobileBottomSheetProps {
  /** Whether the sheet is open */
  isOpen: boolean;
  /** Callback when the sheet should close */
  onClose: () => void;
  /** Optional title displayed at the top of the sheet */
  title?: string;
  /** Content to render inside the sheet */
  children: JSX.Element;
}

export const MobileBottomSheet: Component<MobileBottomSheetProps> = (props) => {
  const [isVisible, setIsVisible] = createSignal(false);
  const [isAnimating, setIsAnimating] = createSignal(false);

  // Handle open/close animations
  createEffect(() => {
    if (props.isOpen) {
      setIsVisible(true);
      // Small delay to trigger CSS transition
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setIsAnimating(true);
        });
      });
    } else {
      setIsAnimating(false);
      // Wait for animation to complete before hiding
      const timer = setTimeout(() => {
        setIsVisible(false);
      }, 300);
      onCleanup(() => clearTimeout(timer));
    }
  });

  // Handle backdrop click
  const handleBackdropClick = (e: MouseEvent) => {
    if (e.target === e.currentTarget) {
      props.onClose();
    }
  };

  // Handle escape key
  createEffect(() => {
    if (props.isOpen) {
      const handleEscape = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          props.onClose();
        }
      };
      document.addEventListener('keydown', handleEscape);
      onCleanup(() => document.removeEventListener('keydown', handleEscape));
    }
  });

  // Prevent body scroll when open
  createEffect(() => {
    if (props.isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      onCleanup(() => {
        document.body.style.overflow = originalOverflow;
      });
    }
  });

  return (
    <Show when={isVisible()}>
      <Portal>
        {/* Backdrop */}
        <div
          onClick={handleBackdropClick}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.6)',
            'z-index': mobileTokens.zIndex.backdrop,
            opacity: isAnimating() ? 1 : 0,
            transition: `opacity ${mobileTokens.duration.normal} ${mobileTokens.easing.flow}`,
            '-webkit-tap-highlight-color': 'transparent',
          }}
        />

        {/* Sheet */}
        <div
          style={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            'max-height': '85vh',
            background: mobileTokens.glass.presets.modal.background,
            'backdrop-filter': mobileTokens.glass.presets.modal.backdropFilter,
            '-webkit-backdrop-filter': mobileTokens.glass.presets.modal.backdropFilter,
            'border-top-left-radius': mobileTokens.radii['2xl'],
            'border-top-right-radius': mobileTokens.radii['2xl'],
            border: mobileTokens.glass.presets.modal.border,
            'border-bottom': 'none',
            'box-shadow': mobileTokens.glass.shadow.elevated,
            'z-index': mobileTokens.zIndex.modal,
            transform: isAnimating() ? 'translateY(0)' : 'translateY(100%)',
            transition: `transform ${mobileTokens.duration.normal} ${mobileTokens.easing.slideIn}`,
            display: 'flex',
            'flex-direction': 'column',
            overflow: 'hidden',
          }}
        >
          {/* Drag handle */}
          <div
            style={{
              display: 'flex',
              'justify-content': 'center',
              padding: `${mobileTokens.spacing.md} 0 ${mobileTokens.spacing.sm}`,
            }}
          >
            <div
              style={{
                width: '40px',
                height: '4px',
                'border-radius': mobileTokens.radii.pill,
                background: 'rgba(255, 255, 255, 0.3)',
              }}
            />
          </div>

          {/* Title (optional) */}
          <Show when={props.title}>
            <div
              style={{
                padding: `0 ${mobileTokens.spacing.lg} ${mobileTokens.spacing.md}`,
                'border-bottom': `1px solid ${mobileTokens.glass.border.subtle}`,
              }}
            >
              <h2
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.lg,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.foreground,
                  'text-align': 'center',
                }}
              >
                {props.title}
              </h2>
            </div>
          </Show>

          {/* Content */}
          <div
            style={{
              flex: 1,
              overflow: 'auto',
              '-webkit-overflow-scrolling': 'touch',
              'padding-bottom': mobileTokens.safeArea.padding.bottom,
            }}
          >
            {props.children}
          </div>
        </div>
      </Portal>
    </Show>
  );
};

export default MobileBottomSheet;
