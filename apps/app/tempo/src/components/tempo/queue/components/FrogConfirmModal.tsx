/**
 * FrogConfirmModal - Confirmation modal for marking a task as a frog
 *
 * "Eat the Frog" concept explanation: Tackle your most challenging or
 * dreaded task first thing. Named after Mark Twain's advice.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, onMount, onCleanup } from 'solid-js';
import { Info } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';

export interface FrogConfirmModalProps {
  isOpen: boolean;
  taskTitle: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const FrogConfirmModal: Component<FrogConfirmModalProps> = (props) => {
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      props.onCancel();
    }
  };

  onMount(() => {
    document.addEventListener('keydown', handleKeyDown);
  });

  onCleanup(() => {
    document.removeEventListener('keydown', handleKeyDown);
  });

  return (
    <Show when={props.isOpen}>
      {/* Backdrop */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.6)',
          'backdrop-filter': 'blur(4px)',
          'z-index': 1000,
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          padding: tempoDesign.spacing.lg,
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) props.onCancel();
        }}
      >
        {/* Modal */}
        <div
          style={{
            width: '100%',
            'max-width': '400px',
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.xl,
            'box-shadow': tempoDesign.shadows.lg,
            overflow: 'hidden',
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="frog-confirm-title"
        >
          {/* Content */}
          <div
            style={{
              padding: tempoDesign.spacing['2xl'],
              display: 'flex',
              'flex-direction': 'column',
              'align-items': 'center',
              gap: tempoDesign.spacing.lg,
            }}
          >
            {/* Frog emoji container */}
            <div
              style={{
                width: '64px',
                height: '64px',
                'border-radius': tempoDesign.radius.lg,
                background: tempoDesign.colors.frogBg,
                border: `1px solid ${tempoDesign.colors.frog}`,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                'font-size': '32px',
              }}
            >
              <span role="img" aria-label="Frog">
                {'\u{1F438}'}
              </span>
            </div>

            {/* Title */}
            <h2
              id="frog-confirm-title"
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.xl,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.foreground,
                'text-align': 'center',
              }}
            >
              Mark as Frog?
            </h2>

            {/* Educational explanation */}
            <div
              style={{
                display: 'flex',
                gap: tempoDesign.spacing.sm,
                padding: tempoDesign.spacing.md,
                background: tempoDesign.colors.frogBg,
                'border-radius': tempoDesign.radius.md,
                border: `1px solid ${tempoDesign.colors.frog}`,
              }}
            >
              <Info
                size={18}
                color={tempoDesign.colors.frog}
                weight="fill"
                style={{ 'flex-shrink': 0, 'margin-top': '2px' }}
              />
              <p
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.foreground,
                  'line-height': tempoDesign.typography.lineHeights.relaxed,
                }}
              >
                The "Eat the Frog" technique is about tackling your most challenging, important, or
                dreaded task first. Once you've eaten the frog, everything else feels easier by
                comparison.
              </p>
            </div>

            {/* Additional context */}
            <p
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
                'line-height': tempoDesign.typography.lineHeights.relaxed,
                'text-align': 'center',
              }}
            >
              Marking "{props.taskTitle}" as a frog means you're committing to tackle it before
              other tasks. Frogs get priority placement in The Pond and are highlighted during
              session planning.
            </p>
          </div>

          {/* Footer */}
          <div
            style={{
              display: 'flex',
              gap: tempoDesign.spacing.sm,
              padding: tempoDesign.spacing.lg,
              'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
              'justify-content': 'flex-end',
            }}
          >
            <Button variant="ghost" onClick={props.onCancel}>
              Not Now
            </Button>
            <Button
              variant="default"
              onClick={props.onConfirm}
              style={{
                background: tempoDesign.colors.frog,
                color: '#FFFFFF',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#0D9668';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = tempoDesign.colors.frog;
              }}
            >
              Yes, Mark as Frog
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
};
