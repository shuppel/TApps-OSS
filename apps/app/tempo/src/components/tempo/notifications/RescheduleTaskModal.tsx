/**
 * RescheduleTaskModal - Modal for rescheduling overdue tasks from NotificationCenter
 *
 * When user clicks "Reschedule" on an overdue task, this modal lets them pick a new due date.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createEffect, createSignal, onCleanup } from 'solid-js';
import { CalendarBlank, ArrowRight } from 'phosphor-solid';
import { tempoDesign } from '../theme/tempo-design';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { getLocalToday } from '../lib/date-utils';

export interface RescheduleTaskModalProps {
  isOpen: boolean;
  taskTitle: string;
  currentDueDate?: string;
  onConfirm: (newDueDate: string) => void;
  onCancel: () => void;
}

export const RescheduleTaskModal: Component<RescheduleTaskModalProps> = (props) => {
  const [newDate, setNewDate] = createSignal(getLocalToday());

  // Reset date when modal opens
  createEffect(() => {
    if (props.isOpen) {
      if (props.currentDueDate) {
        // Default to tomorrow from current due date
        const due = new Date(props.currentDueDate);
        due.setDate(due.getDate() + 1);
        const yyyy = due.getFullYear();
        const mm = String(due.getMonth() + 1).padStart(2, '0');
        const dd = String(due.getDate()).padStart(2, '0');
        setNewDate(`${yyyy}-${mm}-${dd}`);
      } else {
        setNewDate(getLocalToday());
      }
    }
  });

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      props.onCancel();
    }
  };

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
          aria-labelledby="reschedule-title"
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
            {/* Icon container */}
            <div
              style={{
                width: '48px',
                height: '48px',
                'border-radius': tempoDesign.radius.lg,
                background: `${tempoDesign.colors.primary}15`,
                border: `1px solid ${tempoDesign.colors.primary}40`,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
              }}
            >
              <CalendarBlank size={24} color={tempoDesign.colors.primary} weight="fill" />
            </div>

            {/* Title */}
            <h2
              id="reschedule-title"
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.xl,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.foreground,
                'text-align': 'center',
              }}
            >
              Reschedule Task
            </h2>

            {/* Task title */}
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

            {/* Date picker */}
            <div
              style={{
                display: 'flex',
                'flex-direction': 'column',
                gap: tempoDesign.spacing.sm,
                width: '100%',
              }}
            >
              <label
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                New due date
              </label>
              <Input
                type="date"
                value={newDate()}
                onInput={(e) => setNewDate(e.currentTarget.value)}
                style={{
                  width: '100%',
                  'font-size': tempoDesign.typography.sizes.base,
                }}
              />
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
              onClick={() => props.onConfirm(newDate())}
              style={{
                background: tempoDesign.colors.primary,
                color: '#FFFFFF',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#4F46E5';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = tempoDesign.colors.primary;
              }}
            >
              <ArrowRight size={16} weight="bold" />
              Reschedule
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
};
