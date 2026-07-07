import { Component, Show, createSignal, createEffect, onMount, onCleanup } from 'solid-js';
import { Warning, Trash } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';

export interface BatchDiscardConfirmModalProps {
  isOpen: boolean;
  taskCount: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export const BatchDiscardConfirmModal: Component<BatchDiscardConfirmModalProps> = (props) => {
  const [confirmationInput, setConfirmationInput] = createSignal('');
  let inputRef: HTMLInputElement | undefined;

  const confirmButtonEnabled = () => confirmationInput().toLowerCase().trim() === 'discard';

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      props.onCancel();
    }
  };

  createEffect(() => {
    if (props.isOpen) {
      setConfirmationInput('');
      setTimeout(() => {
        inputRef?.focus();
      }, 0);
    }
  });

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
          aria-labelledby="batch-discard-confirm-title"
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
            {/* Warning icon container */}
            <div
              style={{
                width: '48px',
                height: '48px',
                'border-radius': tempoDesign.radius.lg,
                background: 'rgba(220, 38, 38, 0.1)',
                border: `1px solid ${tempoDesign.colors.destructive}`,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
              }}
            >
              <Warning size={24} color={tempoDesign.colors.destructive} weight="fill" />
            </div>

            {/* Title */}
            <h2
              id="batch-discard-confirm-title"
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.xl,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.foreground,
                'text-align': 'center',
              }}
            >
              Discard {props.taskCount} {props.taskCount === 1 ? 'task' : 'tasks'}?
            </h2>

            {/* Warning message */}
            <p
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
                'line-height': tempoDesign.typography.lineHeights.relaxed,
                'text-align': 'center',
              }}
            >
              Are you sure you want to discard these tasks?
            </p>

            {/* Confirmation input */}
            <div
              style={{
                width: '100%',
                display: 'flex',
                'flex-direction': 'column',
                gap: tempoDesign.spacing.sm,
              }}
            >
              <Input
                ref={inputRef}
                type="text"
                value={confirmationInput()}
                onInput={(e) => setConfirmationInput(e.currentTarget.value)}
                placeholder="Type 'discard' to confirm"
                style={{
                  width: '100%',
                  'text-align': 'center',
                }}
              />
              <p
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                  'text-align': 'center',
                }}
              >
                This action cannot be undone.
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
              disabled={!confirmButtonEnabled()}
              onClick={() => {
                if (confirmButtonEnabled()) {
                  props.onConfirm();
                }
              }}
              style={{
                background: tempoDesign.colors.destructive,
                color: tempoDesign.colors.destructiveForeground,
              }}
              onMouseEnter={(e) => {
                if (confirmButtonEnabled()) {
                  e.currentTarget.style.background = '#B91C1C';
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = tempoDesign.colors.destructive;
              }}
            >
              <Trash size={16} weight="bold" />
              Discard Tasks
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
};
