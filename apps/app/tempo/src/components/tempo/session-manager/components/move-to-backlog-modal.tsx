/**
 * MoveToBacklogModal - Confirmation modal for moving a story block back to the queue backlog
 * Shows special warning when this is the last story block (will delete session)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show } from 'solid-js';
import { Tray, Warning } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';

interface MoveToBacklogModalProps {
  isOpen: boolean;
  storyTitle: string;
  isLastBlock: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const MoveToBacklogModal: Component<MoveToBacklogModalProps> = (props) => {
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
          if (e.target === e.currentTarget) props.onCancel();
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
          {/* Header with icon */}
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
                background: props.isLastBlock
                  ? `${tempoDesign.colors.amber[600]}15`
                  : `${tempoDesign.colors.primary}15`,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                'flex-shrink': '0',
              }}
            >
              <Show
                when={props.isLastBlock}
                fallback={<Tray size={24} weight="duotone" color={tempoDesign.colors.primary} />}
              >
                <Warning size={24} weight="fill" color={tempoDesign.colors.amber[600]} />
              </Show>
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
                {props.isLastBlock ? 'Move to Backlog & Delete Session?' : 'Move to Backlog?'}
              </h3>
            </div>
          </div>

          {/* Content */}
          <div style={{ 'margin-bottom': '24px' }}>
            <Show
              when={props.isLastBlock}
              fallback={
                <p
                  style={{
                    margin: '0',
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.mutedForeground,
                    'line-height': '1.6',
                  }}
                >
                  Move "{props.storyTitle}" back to your Queue backlog? You can reschedule it later.
                </p>
              }
            >
              <p
                style={{
                  margin: '0 0 12px 0',
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.foreground,
                  'line-height': '1.6',
                }}
              >
                This is the last focus block in this session. Moving "{props.storyTitle}" to your
                backlog will delete this empty session.
              </p>
              <p
                style={{
                  margin: '0',
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                  'line-height': '1.6',
                }}
              >
                Are you okay with that?
              </p>
            </Show>
          </div>

          {/* Actions */}
          <div
            style={{
              display: 'flex',
              'justify-content': 'flex-end',
              gap: '12px',
            }}
          >
            <Button variant="outline" onClick={props.onCancel}>
              Cancel
            </Button>
            <Button variant={props.isLastBlock ? 'default' : 'default'} onClick={props.onConfirm}>
              <Tray size={16} style={{ 'margin-right': '6px' }} />
              {props.isLastBlock ? 'Move & Delete Session' : 'Move to Backlog'}
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
};
