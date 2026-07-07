/**
 * DeleteStoryBlockModal - Confirmation modal for permanently deleting a story block
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createSignal } from 'solid-js';
import { Warning, Trash, Check } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';

interface DeleteStoryBlockModalProps {
  isOpen: boolean;
  storyTitle: string;
  isLastBlock: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const DeleteStoryBlockModal: Component<DeleteStoryBlockModalProps> = (props) => {
  const [confirmChecked, setConfirmChecked] = createSignal(false);

  // Reset checkbox when modal opens/closes
  const handleCancel = () => {
    setConfirmChecked(false);
    props.onCancel();
  };

  const handleConfirm = () => {
    setConfirmChecked(false);
    props.onConfirm();
  };

  return (
    <Show when={props.isOpen}>
      <div
        style={{
          position: 'fixed',
          inset: '0',
          'z-index': '1000',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          'background-color': 'rgba(0, 0, 0, 0.5)',
          'backdrop-filter': 'blur(4px)',
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) handleCancel();
        }}
      >
        <div
          style={{
            background: tempoDesign.colors.card,
            'border-radius': tempoDesign.radius.xl,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            padding: '24px',
            'max-width': '440px',
            width: '90%',
            'box-shadow': tempoDesign.shadows.lg,
          }}
        >
          {/* Header with warning icon */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '12px',
              'margin-bottom': '16px',
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                'border-radius': tempoDesign.radius.full,
                background: `${tempoDesign.colors.destructive}15`,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                'flex-shrink': '0',
              }}
            >
              <Warning size={24} weight="fill" color={tempoDesign.colors.destructive} />
            </div>
            <div>
              <h3
                style={{
                  margin: '0',
                  'font-size': tempoDesign.typography.sizes.lg,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Delete Permanently?
              </h3>
            </div>
          </div>

          {/* Content */}
          <div style={{ 'margin-bottom': '20px' }}>
            <p
              style={{
                margin: '0 0 16px 0',
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
                'line-height': '1.6',
              }}
            >
              Are you sure you want to permanently delete "{props.storyTitle}"? This action cannot
              be undone.
            </p>

            <Show when={props.isLastBlock}>
              <p
                style={{
                  margin: '0 0 16px 0',
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.amber[600],
                  'line-height': '1.6',
                }}
              >
                Note: This is the last focus block. Deleting it will also delete this session.
              </p>
            </Show>

            {/* Confirmation checkbox */}
            <div
              style={{
                'background-color': `${tempoDesign.colors.destructive}10`,
                border: `1px solid ${tempoDesign.colors.destructive}30`,
                'border-radius': tempoDesign.radius.lg,
                padding: '12px',
              }}
            >
              <label
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '10px',
                  cursor: 'pointer',
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.foreground,
                }}
              >
                <div
                  style={{
                    width: '20px',
                    height: '20px',
                    'border-radius': tempoDesign.radius.sm,
                    border: `2px solid ${confirmChecked() ? tempoDesign.colors.destructive : tempoDesign.colors.border}`,
                    background: confirmChecked() ? tempoDesign.colors.destructive : 'transparent',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    transition: 'all 0.2s ease-out',
                    cursor: 'pointer',
                    'flex-shrink': '0',
                  }}
                  onClick={() => setConfirmChecked(!confirmChecked())}
                >
                  <Show when={confirmChecked()}>
                    <Check size={14} weight="bold" color="white" />
                  </Show>
                </div>
                <span onClick={() => setConfirmChecked(!confirmChecked())}>
                  I understand this cannot be undone
                </span>
              </label>
            </div>
          </div>

          {/* Actions */}
          <div
            style={{
              display: 'flex',
              'justify-content': 'flex-end',
              gap: '12px',
            }}
          >
            <Button variant="outline" onClick={handleCancel}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirm}
              disabled={!confirmChecked()}
              style={{
                opacity: confirmChecked() ? 1 : 0.5,
                cursor: confirmChecked() ? 'pointer' : 'not-allowed',
              }}
            >
              <Trash size={16} style={{ 'margin-right': '6px' }} />
              Delete Permanently
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
};
