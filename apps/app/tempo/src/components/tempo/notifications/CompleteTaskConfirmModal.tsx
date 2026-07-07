/**
 * CompleteTaskConfirmModal - Confirmation modal for completing overdue tasks from NotificationCenter
 *
 * When user clicks "Complete" on an overdue task, this modal confirms the action
 * and explains that the task will be added to today's session.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createEffect, onCleanup } from 'solid-js';
import { CheckCircle, CalendarCheck } from 'phosphor-solid';
import { tempoDesign } from '../theme/tempo-design';
import { Button } from '../ui/button';

export interface CompleteTaskConfirmModalProps {
  isOpen: boolean;
  taskTitle: string;
  hasExistingSession: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const CompleteTaskConfirmModal: Component<CompleteTaskConfirmModalProps> = (props) => {
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      props.onCancel();
    }
  };

  // Track props.isOpen to add/remove listener only when modal is visible
  createEffect(() => {
    if (props.isOpen) {
      document.addEventListener('keydown', handleKeyDown);

      onCleanup(() => {
        document.removeEventListener('keydown', handleKeyDown);
      });
    }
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
            'max-width': '420px',
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.xl,
            'box-shadow': tempoDesign.shadows.lg,
            overflow: 'hidden',
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="complete-confirm-title"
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
            {/* Success icon container */}
            <div
              style={{
                width: '48px',
                height: '48px',
                'border-radius': tempoDesign.radius.lg,
                background: `${tempoDesign.colors.frog}15`,
                border: `1px solid ${tempoDesign.colors.frog}40`,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
              }}
            >
              <CheckCircle size={24} color={tempoDesign.colors.frog} weight="fill" />
            </div>

            {/* Title */}
            <h2
              id="complete-confirm-title"
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.xl,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.foreground,
                'text-align': 'center',
              }}
            >
              Complete Task?
            </h2>

            {/* Task title with emphasis */}
            <p
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.base,
                color: tempoDesign.colors.foreground,
                'font-weight': tempoDesign.typography.weights.medium,
                'text-align': 'center',
                'font-style': 'italic',
              }}
            >
              "{props.taskTitle}"
            </p>

            {/* Explanation */}
            <div
              style={{
                display: 'flex',
                'align-items': 'flex-start',
                gap: tempoDesign.spacing.sm,
                padding: tempoDesign.spacing.md,
                background: tempoDesign.colors.muted,
                'border-radius': tempoDesign.radius.md,
                width: '100%',
              }}
            >
              <CalendarCheck
                size={18}
                color={tempoDesign.colors.primary}
                weight="duotone"
                style={{ 'flex-shrink': 0, 'margin-top': '2px' }}
              />
              <p
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                  'line-height': tempoDesign.typography.lineHeights.relaxed,
                }}
              >
                <Show
                  when={props.hasExistingSession}
                  fallback="This will create a new session for today and add this task as completed."
                >
                  This task will be added to today's session as completed.
                </Show>
              </p>
            </div>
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
              Cancel
            </Button>
            <Button
              variant="default"
              onClick={props.onConfirm}
              style={{
                background: tempoDesign.colors.frog,
                color: '#FFFFFF',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#16A34A';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = tempoDesign.colors.frog;
              }}
            >
              <CheckCircle size={16} weight="bold" />
              Complete Task
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
};
