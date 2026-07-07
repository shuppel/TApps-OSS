/**
 * BatchDashboard - Batch Operation Management
 *
 * Displays and manages batch processing jobs:
 * - Active batches with progress
 * - Batch history
 * - Pause/resume/cancel controls
 * - Batch statistics
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, For, createEffect, onCleanup } from 'solid-js';
import { applyStore } from '../store';
import {
  batchProcessorService,
  getBatchStatistics,
  formatBatchDuration,
  calculateBatchDiscount,
} from '../services/batch-processor.service';
import { FluidCard } from '../../ui/FluidCard';
import type { BatchJob } from '../../../../schemas/tenure';
import { logger } from '@shared/auth'
import { Grid, Column } from '@shared/ui'

const log = logger.create('Apply:Batch');

interface BatchDashboardProps {
  currentTheme: () => {
    colors: {
      primary: string;
      secondary: string;
      text: string;
      textMuted: string;
      textOnPrimary: string;
      background: string;
      surface: string;
      border: string;
      success: string;
      warning: string;
      error: string;
    };
    fonts: {
      body: string;
      heading: string;
    };
    gradients: {
      primary: string;
    };
  };
}

export const BatchDashboard: Component<BatchDashboardProps> = (props) => {
  const theme = () => props.currentTheme();

  // Active batch tracking
  const [_watchedBatchId, setWatchedBatchId] = createSignal<string | null>(null);

  // Watch active batch for progress updates
  createEffect(() => {
    const activeBatch = applyStore.state.activeBatch;
    if (!activeBatch) return;

    setWatchedBatchId(activeBatch.id);

    // Stream progress
    const cleanup = batchProcessorService.streamBatchProgress(
      activeBatch.id,
      (progress) => {
        // Update batch in store
        applyStore.updateBatch(activeBatch.id, {
          progress: progress.progress,
          status: progress.status,
        });
      },
      (completedBatch) => {
        // Batch completed
        applyStore.updateBatch(completedBatch.id, completedBatch);
        applyStore.setActiveBatch(null);
        setWatchedBatchId(null);
      },
      (error) => {
        log.error('Batch progress error', error);
        setWatchedBatchId(null);
      }
    );

    onCleanup(cleanup);
  });

  // Handle pause batch
  const handlePauseBatch = async (batch: BatchJob) => {
    try {
      await batchProcessorService.pauseBatch(batch.id);
      applyStore.updateBatch(batch.id, { status: 'paused' });
      applyStore.setActiveBatch(null);
    } catch (err) {
      log.error('Failed to pause batch', err);
    }
  };

  // Handle resume batch
  const handleResumeBatch = async (batch: BatchJob) => {
    try {
      const resumedBatch = await batchProcessorService.resumeBatch(batch.id);
      applyStore.updateBatch(batch.id, resumedBatch);
      applyStore.setActiveBatch(resumedBatch);
    } catch (err) {
      log.error('Failed to resume batch', err);
    }
  };

  // Handle cancel batch
  const handleCancelBatch = async (batch: BatchJob) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('Are you sure you want to cancel this batch? This cannot be undone.')) {
      return;
    }

    try {
      await batchProcessorService.cancelBatch(batch.id);
      applyStore.deleteBatch(batch.id);
      if (applyStore.state.activeBatch?.id === batch.id) {
        applyStore.setActiveBatch(null);
      }
    } catch (err) {
      log.error('Failed to cancel batch', err);
    }
  };

  // Render batch card
  const renderBatchCard = (batch: BatchJob) => {
    const stats = getBatchStatistics(batch);
    const discount = calculateBatchDiscount(batch.type, batch.items.length);

    return (
      <FluidCard variant="default">
        <div style={{ 'margin-bottom': '16px' }}>
          {/* Header */}
          <div
            style={{
              display: 'flex',
              'justify-content': 'space-between',
              'align-items': 'flex-start',
              'margin-bottom': '12px',
            }}
          >
            <div>
              <div
                style={{
                  'font-weight': '600',
                  'font-size': '16px',
                  'margin-bottom': '4px',
                  color: theme().colors.text,
                }}
              >
                {batch.type.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
              </div>
              <div style={{ 'font-size': '13px', color: theme().colors.textMuted }}>
                {stats.total} items • Started {new Date(batch.createdAt).toLocaleString()}
              </div>
            </div>

            {/* Status Badge */}
            <span
              style={{
                padding: '4px 12px',
                'border-radius': '12px',
                'font-size': '12px',
                'font-weight': '600',
                background:
                  batch.status === 'completed'
                    ? `${theme().colors.success}20`
                    : batch.status === 'failed'
                      ? `${theme().colors.error}20`
                      : batch.status === 'processing'
                        ? `${theme().colors.primary}20`
                        : `${theme().colors.warning}20`,
                color:
                  batch.status === 'completed'
                    ? theme().colors.success
                    : batch.status === 'failed'
                      ? theme().colors.error
                      : batch.status === 'processing'
                        ? theme().colors.primary
                        : theme().colors.warning,
              }}
            >
              {batch.status.toUpperCase()}
            </span>
          </div>

          {/* Progress Bar */}
          <Show when={batch.status === 'processing' || batch.status === 'queued'}>
            <div
              style={{
                background: `${theme().colors.border}`,
                'border-radius': '4px',
                height: '8px',
                overflow: 'hidden',
                'margin-bottom': '12px',
              }}
            >
              <div
                style={{
                  background: theme().gradients.primary,
                  height: '100%',
                  width: `${batch.progress}%`,
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
            <div
              style={{
                'font-size': '13px',
                color: theme().colors.textMuted,
                'margin-bottom': '12px',
              }}
            >
              {batch.progress}% complete • {stats.completed} / {stats.total} items processed
              <Show when={batch.estimatedTimeRemaining}>
                {' '}
                • ~{Math.ceil((batch.estimatedTimeRemaining || 0) / 60)}m remaining
              </Show>
            </div>
          </Show>

          {/* Statistics Grid */}
          <Grid
            templateColumns="repeat(auto-fit, minmax(120px, 1fr))"
            gap="sm"
            style={{ 'margin-bottom': '12px' }}
          >
            <div>
              <div
                style={{
                  'font-size': '11px',
                  color: theme().colors.textMuted,
                  'margin-bottom': '2px',
                }}
              >
                Completed
              </div>
              <div
                style={{ 'font-size': '18px', 'font-weight': '700', color: theme().colors.success }}
              >
                {stats.completed}
              </div>
            </div>
            <div>
              <div
                style={{
                  'font-size': '11px',
                  color: theme().colors.textMuted,
                  'margin-bottom': '2px',
                }}
              >
                Failed
              </div>
              <div
                style={{ 'font-size': '18px', 'font-weight': '700', color: theme().colors.error }}
              >
                {stats.failed}
              </div>
            </div>
            <div>
              <div
                style={{
                  'font-size': '11px',
                  color: theme().colors.textMuted,
                  'margin-bottom': '2px',
                }}
              >
                Success Rate
              </div>
              <div
                style={{ 'font-size': '18px', 'font-weight': '700', color: theme().colors.text }}
              >
                {stats.successRate}%
              </div>
            </div>
            <div>
              <div
                style={{
                  'font-size': '11px',
                  color: theme().colors.textMuted,
                  'margin-bottom': '2px',
                }}
              >
                Duration
              </div>
              <div
                style={{ 'font-size': '18px', 'font-weight': '700', color: theme().colors.text }}
              >
                {formatBatchDuration(batch)}
              </div>
            </div>
          </Grid>

          {/* Credits Info */}
          <div
            style={{
              padding: '8px 12px',
              background: `${theme().colors.primary}10`,
              'border-radius': '6px',
              'margin-bottom': '12px',
            }}
          >
            <div style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
              Credits: {batch.creditsUsed} / {batch.creditsReserved} used
              <Show when={discount.savings > 0}>
                {' '}
                • Saved {discount.savings} credits (20% batch discount)
              </Show>
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <Show when={batch.status === 'processing'}>
              <button
                onClick={() => handlePauseBatch(batch)}
                style={{
                  padding: '8px 16px',
                  'border-radius': '6px',
                  border: `1px solid ${theme().colors.warning}`,
                  background: 'transparent',
                  color: theme().colors.warning,
                  'font-size': '13px',
                  'font-weight': '600',
                  cursor: 'pointer',
                  'font-family': theme().fonts.body,
                }}
              >
                Pause
              </button>
            </Show>

            <Show when={batch.status === 'paused'}>
              <button
                onClick={() => handleResumeBatch(batch)}
                style={{
                  padding: '8px 16px',
                  'border-radius': '6px',
                  border: 'none',
                  background: theme().gradients.primary,
                  color: theme().colors.textOnPrimary,
                  'font-size': '13px',
                  'font-weight': '600',
                  cursor: 'pointer',
                  'font-family': theme().fonts.body,
                }}
              >
                Resume
              </button>
            </Show>

            <Show when={batch.status === 'processing' || batch.status === 'paused'}>
              <button
                onClick={() => handleCancelBatch(batch)}
                style={{
                  padding: '8px 16px',
                  'border-radius': '6px',
                  border: `1px solid ${theme().colors.error}`,
                  background: 'transparent',
                  color: theme().colors.error,
                  'font-size': '13px',
                  'font-weight': '600',
                  cursor: 'pointer',
                  'font-family': theme().fonts.body,
                }}
              >
                Cancel
              </button>
            </Show>

            <Show when={batch.status === 'completed' || batch.status === 'failed'}>
              <button
                onClick={() => applyStore.deleteBatch(batch.id)}
                style={{
                  padding: '8px 16px',
                  'border-radius': '6px',
                  border: `1px solid ${theme().colors.border}`,
                  background: 'transparent',
                  color: theme().colors.textMuted,
                  'font-size': '13px',
                  'font-weight': '600',
                  cursor: 'pointer',
                  'font-family': theme().fonts.body,
                }}
              >
                Remove
              </button>
            </Show>
          </div>
        </div>
      </FluidCard>
    );
  };

  const activeBatches = applyStore.getActiveBatches();
  const completedBatches = applyStore.getCompletedBatches();

  return (
    <div>
      {/* Active Batches */}
      <Show when={activeBatches.length > 0}>
        <div style={{ 'margin-bottom': '32px' }}>
          <h3
            style={{
              margin: '0 0 16px 0',
              'font-size': '18px',
              'font-weight': '600',
              color: theme().colors.text,
            }}
          >
            Active Batches ({activeBatches.length})
          </h3>
          <Column gap="md">
            <For each={activeBatches}>{(batch) => renderBatchCard(batch)}</For>
          </Column>
        </div>
      </Show>

      {/* Completed Batches */}
      <div>
        <h3
          style={{
            margin: '0 0 16px 0',
            'font-size': '18px',
            'font-weight': '600',
            color: theme().colors.text,
          }}
        >
          Batch History ({completedBatches.length})
        </h3>
        <Show
          when={completedBatches.length > 0}
          fallback={
            <FluidCard variant="default">
              <div
                style={{
                  padding: '24px',
                  'text-align': 'center',
                  color: theme().colors.textMuted,
                  'font-size': '14px',
                }}
              >
                No completed batches yet
              </div>
            </FluidCard>
          }
        >
          <Column gap="md">
            <For each={completedBatches}>{(batch) => renderBatchCard(batch)}</For>
          </Column>
        </Show>
      </div>
    </div>
  );
};
