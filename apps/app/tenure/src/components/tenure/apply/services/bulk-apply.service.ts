/**
 * Bulk Apply Service - Frontend API client
 *
 * Handles checkout preview, bulk apply submission, and status tracking.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { authFetch } from '@shared/auth'
import { logger } from '@shared/auth'

const log = logger.create('Apply:BulkService');

// =============================================================================
// TYPES
// =============================================================================

export interface PricingBreakdown {
  jobCount: number;
  baseCost: number;
  coverLetterCost: number;
  subtotal: number;
  freeApplications: number;
  discountAmount: number;
  totalCost: number;
  averageCostPerJob: number;
}

// Job from search results
export interface SearchJob {
  id: string;
  title: string;
  company: string;
  companyLogo?: string;
  location?: string;
  locationType?: 'remote' | 'hybrid' | 'onsite';
  description?: string;
  descriptionSnippet?: string;
  salary?: {
    min?: number;
    max?: number;
    currency?: string;
    period?: 'yearly' | 'monthly' | 'hourly';
  };
  jobUrl: string;
  applyUrl?: string;
  source: string;
  postedAt?: string;
  employmentType?: string;
  // Match scoring fields
  matchScore?: number;
  matchedSkills?: string[];
  missingSkills?: string[];
}

export interface BulkApplyRequest {
  jobIds?: string[]; // For DB jobs (UUIDs)
  jobs?: SearchJob[]; // For search result jobs
  includeCoverLetter: boolean;
}

export interface BulkApplyResponse {
  success: boolean;
  batchId: string;
  status: string;
  totalJobs: number;
  invalidJobIds?: string[];
  pricing: PricingBreakdown;
  tokenBalance?: number;
}

export interface BulkApplyStatus {
  batchId: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;
  totalJobs: number;
  completedJobs: number;
  failedJobs: number;
  refundedTokens: number;
}

// =============================================================================
// PRICING PREVIEW
// =============================================================================

/**
 * Get pricing preview for bulk apply (no charge)
 */
export async function getPricingPreview(
  jobCount: number,
  includeCoverLetter: boolean
): Promise<PricingBreakdown | null> {
  try {
    const res = await authFetch('/api/apply/bulk-apply/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobCount, includeCoverLetter }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Unknown error' }));
      log.warn('Pricing preview failed', { error: err.error, status: res.status });
      return null;
    }

    const data = (await res.json()) as { success: boolean } & PricingBreakdown;
    if (!data.success) return null;

    return data;
  } catch (err) {
    log.error('Pricing preview error', err);
    return null;
  }
}

// =============================================================================
// BULK APPLY
// =============================================================================

/**
 * Submit bulk apply request (charges tokens)
 */
export async function submitBulkApply(
  request: BulkApplyRequest
): Promise<BulkApplyResponse | null> {
  try {
    const jobCount = request.jobIds?.length || request.jobs?.length || 0;
    log.info('Submitting bulk apply', {
      jobCount,
      includeCoverLetter: request.includeCoverLetter,
    });

    const res = await authFetch('/api/apply/bulk-apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });

    if (!res.ok) {
      const err = (await res.json().catch(() => ({ error: 'Unknown error' }))) as {
        error: string;
        details?: unknown;
      };
      log.warn('Bulk apply failed', { error: err.error, status: res.status });
      throw new Error(err.error || `Bulk apply failed: ${res.status}`);
    }

    const data = (await res.json()) as BulkApplyResponse;
    log.info('Bulk apply queued', { batchId: data.batchId, totalJobs: data.totalJobs });
    return data;
  } catch (err) {
    log.error('Bulk apply error', err);
    throw err;
  }
}

// =============================================================================
// STATUS TRACKING
// =============================================================================

/**
 * Get bulk apply batch status
 */
export async function getBatchStatus(batchId: string): Promise<BulkApplyStatus | null> {
  try {
    const res = await authFetch(`/api/apply/batch/${batchId}/status`);

    if (!res.ok) {
      log.warn('Failed to get batch status', { batchId, status: res.status });
      return null;
    }

    const data = (await res.json()) as { success: boolean; batch: BulkApplyStatus };
    if (!data.success) return null;

    return data.batch;
  } catch (err) {
    log.error('Get batch status error', { batchId, err });
    return null;
  }
}

/**
 * Stream batch progress via SSE
 */
export function streamBatchProgress(
  batchId: string,
  onProgress: (status: BulkApplyStatus) => void,
  onComplete: (status: BulkApplyStatus) => void,
  onError: (error: Error) => void
): () => void {
  const abortController = new AbortController();

  const connect = async () => {
    try {
      const res = await authFetch(`/api/apply/batch/${batchId}/stream`, {
        signal: abortController.signal,
      });

      if (!res.ok || !res.body) {
        throw new Error(`Stream failed: ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6)) as BulkApplyStatus;
              onProgress(data);

              if (data.status === 'completed' || data.status === 'failed') {
                onComplete(data);
                abortController.abort();
                return;
              }
            } catch {
              // Skip malformed lines
            }
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        onError(err as Error);
      }
    }
  };

  connect();

  // Return cleanup function
  return () => abortController.abort();
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Format token cost for display
 */
export function formatTokenCost(cost: number): string {
  if (cost === 0) return 'FREE';
  if (cost === Math.floor(cost)) return `${cost} token${cost !== 1 ? 's' : ''}`;
  return `${cost.toFixed(1)} tokens`;
}

/**
 * Calculate savings from free applications
 */
export function calculateSavings(pricing: PricingBreakdown): number {
  return pricing.discountAmount;
}
