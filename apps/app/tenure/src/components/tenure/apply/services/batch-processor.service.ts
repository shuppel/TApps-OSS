/**
 * Batch Processor Service - Parallel Processing with Resumability
 *
 * Client-side orchestrator for batch operations with features:
 * - Self-contained workers (no shared state)
 * - Concurrency control
 * - Checkpoint/resume on failure
 * - Progress tracking
 * - 20% batch discount on credits
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type { BatchJob, BatchStatus } from '../../../../schemas/tenure';
import { generateId, CREDIT_COSTS } from '../../../../schemas/tenure';
import { logger } from '@shared/auth'
import { authFetch, getStoredToken } from '@shared/auth'

const log = logger.create('Apply:Batch');

// ============================================================================
// TYPES
// ============================================================================

export interface BatchConfig {
  type: BatchJob['type'];
  items: Record<string, unknown>[];
  concurrency?: number;
  creditsAvailable: number;
}

export interface BatchProgress {
  batchId: string;
  status: BatchStatus;
  progress: number; // 0-100
  itemsCompleted: number;
  itemsTotal: number;
  itemsFailed: number;
  estimatedTimeRemaining?: number;
}

export interface BatchError {
  error: string;
  code: string;
  details?: unknown;
}

// ============================================================================
// ERROR CLASSES
// ============================================================================

export class BatchProcessorError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly batchId?: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'BatchProcessorError';
  }
}

// ============================================================================
// BATCH PROCESSOR SERVICE
// ============================================================================

export class BatchProcessorService {
  private activeBatches: Map<string, AbortController>;
  private readonly apiEndpoint: string;
  private readonly apiKey?: string;

  constructor(apiEndpoint: string = '/api/apply/batch', apiKey?: string) {
    this.activeBatches = new Map();
    this.apiEndpoint = apiEndpoint;
    this.apiKey = apiKey;
  }

  /**
   * Start a new batch job
   */
  async startBatch(config: BatchConfig): Promise<BatchJob> {
    try {
      const headers = this.buildHeaders();

      // Calculate credit requirements
      const baseCost = this.getOperationCost(config.type);
      const totalCost = baseCost * config.items.length;
      const discountedCost = Math.round(totalCost * CREDIT_COSTS.batch_discount);

      if (discountedCost > config.creditsAvailable) {
        throw new BatchProcessorError(
          `Insufficient credits: required ${discountedCost}, available ${config.creditsAvailable}`,
          'INSUFFICIENT_CREDITS'
        );
      }

      const batchId = generateId();
      const abortController = new AbortController();
      this.activeBatches.set(batchId, abortController);

      log.info('Starting batch job', {
        batchId,
        type: config.type,
        itemCount: config.items.length,
        creditsReserved: discountedCost,
      });

      const response = await authFetch(this.apiEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          batchId,
          ...config,
          creditsReserved: discountedCost,
        }),
        signal: abortController.signal,
      });

      if (!response.ok) {
        const errorData: BatchError = await response.json().catch(() => ({
          error: 'Unknown error',
          code: 'UNKNOWN_ERROR',
        }));

        throw new BatchProcessorError(errorData.error, errorData.code, batchId, errorData.details);
      }

      const batch: BatchJob = await response.json();

      log.info('Batch job started', {
        batchId: batch.id,
        status: batch.status,
      });

      return batch;
    } catch (error) {
      if (error instanceof BatchProcessorError) {
        throw error;
      }

      throw new BatchProcessorError(
        error instanceof Error ? error.message : 'Failed to start batch',
        'NETWORK_ERROR'
      );
    }
  }

  /**
   * Resume a paused/failed batch from checkpoint
   */
  async resumeBatch(batchId: string): Promise<BatchJob> {
    try {
      const headers = this.buildHeaders();

      const abortController = new AbortController();
      this.activeBatches.set(batchId, abortController);

      log.info('Resuming batch job', { batchId });

      const response = await authFetch(`${this.apiEndpoint}/${batchId}/resume`, {
        method: 'POST',
        headers,
        signal: abortController.signal,
      });

      if (!response.ok) {
        const errorData: BatchError = await response.json().catch(() => ({
          error: 'Unknown error',
          code: 'UNKNOWN_ERROR',
        }));

        throw new BatchProcessorError(errorData.error, errorData.code, batchId, errorData.details);
      }

      const batch: BatchJob = await response.json();

      log.info('Batch job resumed', {
        batchId: batch.id,
        status: batch.status,
      });

      return batch;
    } catch (error) {
      if (error instanceof BatchProcessorError) {
        throw error;
      }

      throw new BatchProcessorError(
        error instanceof Error ? error.message : 'Failed to resume batch',
        'NETWORK_ERROR',
        batchId
      );
    }
  }

  /**
   * Pause a running batch
   */
  async pauseBatch(batchId: string): Promise<void> {
    try {
      const headers = this.buildHeaders();

      log.info('Pausing batch job', { batchId });

      const response = await authFetch(`${this.apiEndpoint}/${batchId}/pause`, {
        method: 'POST',
        headers,
      });

      if (!response.ok) {
        const errorData: BatchError = await response.json().catch(() => ({
          error: 'Unknown error',
          code: 'UNKNOWN_ERROR',
        }));

        throw new BatchProcessorError(errorData.error, errorData.code, batchId, errorData.details);
      }

      // Abort the request
      const abortController = this.activeBatches.get(batchId);
      if (abortController) {
        abortController.abort();
        this.activeBatches.delete(batchId);
      }

      log.info('Batch job paused', { batchId });
    } catch (error) {
      if (error instanceof BatchProcessorError) {
        throw error;
      }

      throw new BatchProcessorError(
        error instanceof Error ? error.message : 'Failed to pause batch',
        'NETWORK_ERROR',
        batchId
      );
    }
  }

  /**
   * Cancel a batch (cannot be resumed)
   */
  async cancelBatch(batchId: string): Promise<void> {
    try {
      const headers = this.buildHeaders();

      log.info('Cancelling batch job', { batchId });

      const response = await authFetch(`${this.apiEndpoint}/${batchId}/cancel`, {
        method: 'POST',
        headers,
      });

      if (!response.ok) {
        const errorData: BatchError = await response.json().catch(() => ({
          error: 'Unknown error',
          code: 'UNKNOWN_ERROR',
        }));

        throw new BatchProcessorError(errorData.error, errorData.code, batchId, errorData.details);
      }

      // Abort the request
      const abortController = this.activeBatches.get(batchId);
      if (abortController) {
        abortController.abort();
        this.activeBatches.delete(batchId);
      }

      log.info('Batch job cancelled', { batchId });
    } catch (error) {
      if (error instanceof BatchProcessorError) {
        throw error;
      }

      throw new BatchProcessorError(
        error instanceof Error ? error.message : 'Failed to cancel batch',
        'NETWORK_ERROR',
        batchId
      );
    }
  }

  /**
   * Get batch status with progress
   */
  async getBatchStatus(batchId: string): Promise<BatchProgress> {
    try {
      const headers = this.buildHeaders();

      const response = await authFetch(`${this.apiEndpoint}/${batchId}/status`, {
        method: 'GET',
        headers,
      });

      if (!response.ok) {
        const errorData: BatchError = await response.json().catch(() => ({
          error: 'Unknown error',
          code: 'UNKNOWN_ERROR',
        }));

        throw new BatchProcessorError(errorData.error, errorData.code, batchId, errorData.details);
      }

      const progress: BatchProgress = await response.json();

      return progress;
    } catch (error) {
      if (error instanceof BatchProcessorError) {
        throw error;
      }

      throw new BatchProcessorError(
        error instanceof Error ? error.message : 'Failed to get batch status',
        'NETWORK_ERROR',
        batchId
      );
    }
  }

  /**
   * Stream batch progress with Server-Sent Events
   */
  streamBatchProgress(
    batchId: string,
    onProgress: (progress: BatchProgress) => void,
    onComplete: (batch: BatchJob) => void,
    onError: (error: Error) => void
  ): () => void {
    // EventSource doesn't support Authorization headers; pass token as query param
    const token = getStoredToken();
    const streamUrl = token
      ? `${this.apiEndpoint}/${batchId}/stream?token=${encodeURIComponent(token)}`
      : `${this.apiEndpoint}/${batchId}/stream`;
    const eventSource = new EventSource(streamUrl);

    eventSource.addEventListener('progress', (event) => {
      try {
        const progress: BatchProgress = JSON.parse(event.data);
        onProgress(progress);
      } catch (error) {
        log.warn('Failed to parse progress event', { error });
      }
    });

    eventSource.addEventListener('complete', (event) => {
      try {
        const batch: BatchJob = JSON.parse(event.data);
        eventSource.close();
        this.activeBatches.delete(batchId);
        onComplete(batch);
      } catch (error) {
        eventSource.close();
        onError(
          new BatchProcessorError('Failed to parse completion event', 'PARSE_ERROR', batchId, error)
        );
      }
    });

    eventSource.addEventListener('error', (event) => {
      eventSource.close();
      this.activeBatches.delete(batchId);
      onError(new BatchProcessorError('Batch stream error', 'STREAM_ERROR', batchId, event));
    });

    // Return cleanup function
    return () => {
      eventSource.close();
    };
  }

  // ============================================================================
  // HELPER METHODS
  // ============================================================================

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (this.apiKey) {
      headers['X-API-Key'] = this.apiKey;
    }

    return headers;
  }

  private getOperationCost(type: BatchJob['type']): number {
    switch (type) {
      case 'scan':
        return CREDIT_COSTS.portal_scan;
      case 'evaluate':
        return CREDIT_COSTS.job_evaluation;
      case 'generate_resume':
        return CREDIT_COSTS.resume_mutation;
      case 'generate_cover_letter':
        return CREDIT_COSTS.cover_letter;
      default:
        return 1;
    }
  }
}

// ============================================================================
// SINGLETON EXPORT
// ============================================================================

export const batchProcessorService = new BatchProcessorService();

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Calculate batch discount for operations
 */
export function calculateBatchDiscount(
  operationType: BatchJob['type'],
  itemCount: number
): { total: number; discounted: number; savings: number } {
  const baseCost = batchProcessorService['getOperationCost'](operationType);
  const total = baseCost * itemCount;
  const discounted = Math.round(total * CREDIT_COSTS.batch_discount);
  const savings = total - discounted;

  return { total, discounted, savings };
}

/**
 * Estimate batch processing time
 */
export function estimateBatchTime(
  operationType: BatchJob['type'],
  itemCount: number,
  concurrency: number = 3
): number {
  let timePerItem = 10; // Default 10 seconds per item

  switch (operationType) {
    case 'scan':
      timePerItem = 30; // 30 seconds for scan
      break;
    case 'evaluate':
      timePerItem = 20; // 20 seconds for full evaluation
      break;
    case 'generate_resume':
      timePerItem = 15; // 15 seconds for resume generation
      break;
    case 'generate_cover_letter':
      timePerItem = 12; // 12 seconds for cover letter
      break;
  }

  // Calculate time with concurrency
  const totalTime = (itemCount * timePerItem) / concurrency;

  return Math.ceil(totalTime);
}

/**
 * Prepare batch config from items
 */
export function prepareBatchConfig(
  type: BatchJob['type'],
  items: Record<string, unknown>[],
  options?: {
    concurrency?: number;
    creditsAvailable?: number;
  }
): BatchConfig {
  return {
    type,
    items,
    concurrency: options?.concurrency || 3,
    creditsAvailable: options?.creditsAvailable || 0,
  };
}

/**
 * Check if batch can be resumed
 */
export function canResumeBatch(batch: BatchJob): boolean {
  return (
    batch.status === 'paused' ||
    batch.status === 'failed' ||
    (batch.checkpoint !== undefined && batch.checkpoint.lastProcessedIndex < batch.items.length - 1)
  );
}

/**
 * Get batch completion percentage
 */
export function getBatchCompletionPercentage(batch: BatchJob): number {
  if (batch.items.length === 0) return 0;

  const completedCount = batch.items.filter(
    (item) => item.status === 'completed' || item.status === 'failed' || item.status === 'skipped'
  ).length;

  return Math.round((completedCount / batch.items.length) * 100);
}

/**
 * Get batch statistics
 */
export function getBatchStatistics(batch: BatchJob): {
  total: number;
  completed: number;
  failed: number;
  pending: number;
  processing: number;
  skipped: number;
  successRate: number;
} {
  const total = batch.items.length;
  const completed = batch.items.filter((i) => i.status === 'completed').length;
  const failed = batch.items.filter((i) => i.status === 'failed').length;
  const pending = batch.items.filter((i) => i.status === 'pending').length;
  const processing = batch.items.filter((i) => i.status === 'processing').length;
  const skipped = batch.items.filter((i) => i.status === 'skipped').length;

  const successRate =
    completed + failed > 0 ? Math.round((completed / (completed + failed)) * 100) : 0;

  return {
    total,
    completed,
    failed,
    pending,
    processing,
    skipped,
    successRate,
  };
}

/**
 * Format batch duration
 */
export function formatBatchDuration(batch: BatchJob): string {
  if (!batch.startedAt) return 'Not started';

  const endTime = batch.completedAt || new Date();
  const startTime = new Date(batch.startedAt);
  const durationMs = endTime.getTime() - startTime.getTime();
  const durationSeconds = Math.floor(durationMs / 1000);

  if (durationSeconds < 60) {
    return `${durationSeconds}s`;
  } else if (durationSeconds < 3600) {
    const minutes = Math.floor(durationSeconds / 60);
    const seconds = durationSeconds % 60;
    return `${minutes}m ${seconds}s`;
  } else {
    const hours = Math.floor(durationSeconds / 3600);
    const minutes = Math.floor((durationSeconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
  }
}
