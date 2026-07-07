/**
 * Ledger Linked Tasks
 *
 * Displays Queue tasks linked to a ledger entry.
 * Supports unlinking tasks from the entry.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show } from 'solid-js';
import { ListBullets, Plus, X } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { LedgerService } from '../services/ledger.service';
import { type LedgerTaskLink } from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('LedgerLinkedTasks');

export interface LedgerLinkedTasksProps {
  entryId: string;
  taskLinks: LedgerTaskLink[];
  onLinkTask?: () => void;
  onUnlinked?: () => void;
}

export const LedgerLinkedTasks: Component<LedgerLinkedTasksProps> = (props) => {
  const handleUnlink = async (taskId: string) => {
    // eslint-disable-next-line no-alert
    if (!confirm('Unlink this task?')) return;
    try {
      await LedgerService.unlinkTask(taskId, props.entryId);
      props.onUnlinked?.();
    } catch (error) {
      log.error('Failed to unlink task', error);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: tempoDesign.spacing.md,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
        }}
      >
        <h3
          style={{
            margin: 0,
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.semibold,
            color: tempoDesign.colors.mutedForeground,
            'text-transform': 'uppercase',
            'letter-spacing': '0.05em',
          }}
        >
          Linked Tasks ({props.taskLinks.length})
        </h3>
        <Button variant="ghost" size="sm" onClick={props.onLinkTask}>
          <Plus size={14} />
          Link
        </Button>
      </div>

      {/* Empty State */}
      <Show when={props.taskLinks.length === 0}>
        <div
          style={{
            padding: tempoDesign.spacing.lg,
            'text-align': 'center',
            background: tempoDesign.colors.secondary,
            'border-radius': tempoDesign.radius.lg,
          }}
        >
          <p
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            No linked tasks yet
          </p>
        </div>
      </Show>

      {/* Linked Tasks List */}
      <Show when={props.taskLinks.length > 0}>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            gap: tempoDesign.spacing.sm,
          }}
        >
          <For each={props.taskLinks}>
            {(link) => (
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.md,
                  padding: tempoDesign.spacing.md,
                  background: tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.md,
                }}
              >
                {/* Task Icon */}
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    background: 'rgba(139, 92, 246, 0.15)',
                    'border-radius': tempoDesign.radius.md,
                    'flex-shrink': 0,
                  }}
                >
                  <ListBullets size={16} color="#8B5CF6" weight="duotone" />
                </div>

                {/* Task Info */}
                <div style={{ flex: 1, 'min-width': 0 }}>
                  <p
                    style={{
                      margin: 0,
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-weight': tempoDesign.typography.weights.medium,
                      color: tempoDesign.colors.foreground,
                      overflow: 'hidden',
                      'text-overflow': 'ellipsis',
                      'white-space': 'nowrap',
                    }}
                  >
                    Task: {link.taskId}
                  </p>
                  <Show when={link.createdFromCheckIn}>
                    <p
                      style={{
                        margin: 0,
                        'margin-top': '2px',
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.mutedForeground,
                      }}
                    >
                      Created from check-in
                    </p>
                  </Show>
                </div>

                {/* Unlink Button */}
                <button
                  onClick={() => handleUnlink(link.taskId)}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    width: '28px',
                    height: '28px',
                    background: 'transparent',
                    border: 'none',
                    'border-radius': tempoDesign.radius.sm,
                    cursor: 'pointer',
                    color: tempoDesign.colors.mutedForeground,
                    'flex-shrink': 0,
                    transition: `color ${tempoDesign.transitions.fast}`,
                  }}
                  title="Unlink task"
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
};
