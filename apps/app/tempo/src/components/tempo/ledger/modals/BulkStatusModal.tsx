/**
 * Bulk Status Modal
 *
 * Modal for changing the status of multiple ledger entries.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal, createEffect, createMemo } from 'solid-js';
import { X, Swap, Check } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { LedgerService } from '../services/ledger.service';
import {
  type LedgerEntry,
  type LedgerEntryStatus,
  LEDGER_STATUS_CONFIG,
} from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('BulkStatusModal');

const STATUS_OPTIONS: LedgerEntryStatus[] = ['active', 'on-hold', 'archived', 'completed'];

export interface BulkStatusModalProps {
  isOpen: boolean;
  selectedEntries: LedgerEntry[];
  onClose: () => void;
  onComplete: (modifiedCount: number) => void;
}

export const BulkStatusModal: Component<BulkStatusModalProps> = (props) => {
  const [selectedStatus, setSelectedStatus] = createSignal<LedgerEntryStatus | null>(null);
  const [isSubmitting, setIsSubmitting] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  // Reset state when modal opens
  createEffect(() => {
    if (props.isOpen) {
      setSelectedStatus(null);
      setError(null);
    }
  });

  // Count entries that will be affected (don't already have this status)
  const affectedCount = createMemo(() => {
    const status = selectedStatus();
    if (!status) return 0;
    return props.selectedEntries.filter((e) => e.status !== status).length;
  });

  // Current status distribution
  const statusDistribution = createMemo(() => {
    const counts: Record<LedgerEntryStatus, number> = {
      active: 0,
      'on-hold': 0,
      archived: 0,
      completed: 0,
    };
    for (const entry of props.selectedEntries) {
      counts[entry.status]++;
    }
    return counts;
  });

  const handleSubmit = async () => {
    const status = selectedStatus();
    if (!status) {
      setError('Please select a status');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const entryIds = props.selectedEntries.map((e) => e.id);
      const modifiedCount = await LedgerService.bulkUpdateStatus(entryIds, status);
      log.info(`Bulk status change to "${status}" - ${modifiedCount} entries modified`);
      props.onComplete(modifiedCount);
    } catch (err) {
      log.error('Bulk status change failed', err);
      setError(err instanceof Error ? err.message : 'Operation failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      props.onClose();
    }
  };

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
          if (e.target === e.currentTarget) props.onClose();
        }}
        onKeyDown={handleKeyDown}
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
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-status-title"
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              padding: tempoDesign.spacing.lg,
              'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
            }}
          >
            <div style={{ display: 'flex', 'align-items': 'center', gap: tempoDesign.spacing.sm }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  'border-radius': tempoDesign.radius.md,
                  background: `${tempoDesign.colors.primary}15`,
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                }}
              >
                <Swap size={20} color={tempoDesign.colors.primary} weight="duotone" />
              </div>
              <div>
                <h2
                  id="bulk-status-title"
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.lg,
                    'font-weight': tempoDesign.typography.weights.semibold,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  Change Status
                </h2>
                <p
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  {props.selectedEntries.length} entries selected
                </p>
              </div>
            </div>
            <button
              onClick={() => props.onClose()}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                width: '36px',
                height: '36px',
                background: 'transparent',
                border: 'none',
                'border-radius': tempoDesign.radius.md,
                cursor: 'pointer',
                color: tempoDesign.colors.mutedForeground,
                transition: `all ${tempoDesign.transitions.fast}`,
              }}
              aria-label="Close"
            >
              <X size={20} />
            </button>
          </div>

          {/* Content */}
          <div
            style={{
              padding: tempoDesign.spacing.lg,
              display: 'flex',
              'flex-direction': 'column',
              gap: tempoDesign.spacing.lg,
            }}
          >
            {/* Current Status Distribution */}
            <div>
              <label
                style={{
                  display: 'block',
                  'margin-bottom': tempoDesign.spacing.sm,
                  'font-size': tempoDesign.typography.sizes.xs,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.mutedForeground,
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.05em',
                }}
              >
                Current Status
              </label>
              <div style={{ display: 'flex', gap: tempoDesign.spacing.sm, 'flex-wrap': 'wrap' }}>
                <For each={STATUS_OPTIONS}>
                  {(status) => {
                    const count = statusDistribution()[status];
                    if (count === 0) return null;
                    const config = LEDGER_STATUS_CONFIG[status];
                    return (
                      <span
                        style={{
                          display: 'inline-flex',
                          'align-items': 'center',
                          gap: '4px',
                          padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
                          background: config.bgColor,
                          'border-radius': tempoDesign.radius.full,
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: config.color,
                        }}
                      >
                        <span
                          style={{
                            width: '6px',
                            height: '6px',
                            'border-radius': '50%',
                            background: config.color,
                          }}
                        />
                        {config.label}: {count}
                      </span>
                    );
                  }}
                </For>
              </div>
            </div>

            {/* Status Selection */}
            <div>
              <label
                style={{
                  display: 'block',
                  'margin-bottom': tempoDesign.spacing.sm,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Change to
              </label>
              <div
                style={{ display: 'flex', 'flex-direction': 'column', gap: tempoDesign.spacing.sm }}
              >
                <For each={STATUS_OPTIONS}>
                  {(status) => {
                    const config = LEDGER_STATUS_CONFIG[status];
                    const isSelected = () => selectedStatus() === status;
                    const currentCount = statusDistribution()[status];

                    return (
                      <button
                        onClick={() => setSelectedStatus(status)}
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'space-between',
                          padding: tempoDesign.spacing.md,
                          background: isSelected()
                            ? `${config.color}15`
                            : tempoDesign.colors.background,
                          border: isSelected()
                            ? `1px solid ${config.color}`
                            : `1px solid ${tempoDesign.colors.border}`,
                          'border-radius': tempoDesign.radius.md,
                          cursor: 'pointer',
                          transition: `all ${tempoDesign.transitions.fast}`,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: tempoDesign.spacing.sm,
                          }}
                        >
                          <span
                            style={{
                              width: '10px',
                              height: '10px',
                              'border-radius': '50%',
                              background: config.color,
                            }}
                          />
                          <span
                            style={{
                              'font-size': tempoDesign.typography.sizes.sm,
                              'font-weight': tempoDesign.typography.weights.medium,
                              color: tempoDesign.colors.foreground,
                            }}
                          >
                            {config.label}
                          </span>
                          <Show when={currentCount > 0}>
                            <span
                              style={{
                                'font-size': tempoDesign.typography.sizes.xs,
                                color: tempoDesign.colors.mutedForeground,
                              }}
                            >
                              ({currentCount} already)
                            </span>
                          </Show>
                        </div>
                        <Show when={isSelected()}>
                          <Check size={16} color={config.color} weight="bold" />
                        </Show>
                      </button>
                    );
                  }}
                </For>
              </div>
            </div>

            {/* Preview */}
            <Show when={selectedStatus()}>
              <div
                style={{
                  padding: tempoDesign.spacing.md,
                  background: `${LEDGER_STATUS_CONFIG[selectedStatus()!].color}10`,
                  border: `1px solid ${LEDGER_STATUS_CONFIG[selectedStatus()!].color}30`,
                  'border-radius': tempoDesign.radius.md,
                }}
              >
                <p
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  <Show
                    when={affectedCount() > 0}
                    fallback={
                      <span style={{ color: tempoDesign.colors.mutedForeground }}>
                        All selected entries are already{' '}
                        {LEDGER_STATUS_CONFIG[selectedStatus()!].label.toLowerCase()}
                      </span>
                    }
                  >
                    <strong>{affectedCount()}</strong> {affectedCount() === 1 ? 'entry' : 'entries'}{' '}
                    will be changed to{' '}
                    <strong>{LEDGER_STATUS_CONFIG[selectedStatus()!].label}</strong>
                  </Show>
                </p>
              </div>
            </Show>

            {/* Error */}
            <Show when={error()}>
              <p
                style={{
                  margin: 0,
                  padding: tempoDesign.spacing.md,
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  'border-radius': tempoDesign.radius.md,
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: '#EF4444',
                }}
              >
                {error()}
              </p>
            </Show>
          </div>

          {/* Footer */}
          <div
            style={{
              display: 'flex',
              'justify-content': 'flex-end',
              gap: tempoDesign.spacing.sm,
              padding: tempoDesign.spacing.lg,
              'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
            }}
          >
            <Button variant="ghost" onClick={props.onClose}>
              Cancel
            </Button>
            <Button
              variant="default"
              onClick={handleSubmit}
              disabled={isSubmitting() || !selectedStatus() || affectedCount() === 0}
            >
              <Swap size={16} />
              {isSubmitting()
                ? 'Updating...'
                : `Update Status (${affectedCount()} ${affectedCount() === 1 ? 'entry' : 'entries'})`}
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
};
