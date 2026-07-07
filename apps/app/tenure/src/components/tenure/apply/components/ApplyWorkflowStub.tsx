/**
 * ApplyWorkflowStub - UI Component for New Apply Flow
 *
 * This is a stub component showing the new workflow:
 * 1. Search (FREE)
 * 2. Select jobs from results
 * 3. Checkout with pricing preview
 * 4. Processing with live updates
 * 5. Completion report
 *
 * Integrate this into ApplyApp.tsx
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, For, Show } from 'solid-js';
import { logger } from '@shared/auth'
import {
  getPricingPreview,
  submitBulkApply,
  streamBatchProgress,
  formatTokenCost,
  PricingBreakdown,
  BulkApplyResponse,
} from '../services/bulk-apply.service';
import { portalScannerService } from '../services/portal-scanner.service';
import type { DiscoveredJob } from '../../../../schemas/tenure';

const log = logger.create('ApplyWorkflow');

interface ApplyWorkflowStubProps {
  currentTheme: () => {
    colors: {
      primary: string;
      text: string;
      textMuted: string;
      background: string;
      surface: string;
      border: string;
      success: string;
      error: string;
    };
  };
}

export const ApplyWorkflowStub: Component<ApplyWorkflowStubProps> = (props) => {
  const theme = () => props.currentTheme();

  // Search state
  const [searchQuery, setSearchQuery] = createSignal('');
  const [locationFilter, setLocationFilter] = createSignal('');
  const [companyFilter, setCompanyFilter] = createSignal('');
  const [isSearching, setIsSearching] = createSignal(false);

  // Results state
  const [searchResults, setSearchResults] = createSignal<DiscoveredJob[]>([]);
  const [selectedJobIds, setSelectedJobIds] = createSignal<Set<string>>(new Set());

  // Checkout state
  const [showCheckout, setShowCheckout] = createSignal(false);
  const [includeCoverLetter, setIncludeCoverLetter] = createSignal(false);
  const [pricing, setPricing] = createSignal<PricingBreakdown | null>(null);
  const [isCalculating, setIsCalculating] = createSignal(false);

  // Processing state
  const [batchResponse, setBatchResponse] = createSignal<BulkApplyResponse | null>(null);
  const [progress, setProgress] = createSignal(0);
  const [status, setStatus] = createSignal<'idle' | 'processing' | 'completed' | 'failed'>('idle');

  // =============================================================================
  // SEARCH (FREE)
  // =============================================================================

  const handleSearch = async () => {
    setIsSearching(true);
    setSearchResults([]);

    try {
      // If company filter provided, scan that company's portal
      if (companyFilter()) {
        const result = await portalScannerService.scan({
          targetId: crypto.randomUUID(),
          companyName: companyFilter(),
          portalUrl: undefined,
          portalType: 'unknown',
          sources: ['greenhouse_api', 'websearch_broad'],
          dedupeAgainstHistory: true,
          keywords: searchQuery() ? [searchQuery()] : undefined,
        });

        setSearchResults(result.jobs);
      } else {
        // General search via web search API
        // This would call a new endpoint for general job search
        // For now, show a placeholder
        log.warn('General search not yet implemented');
      }
    } catch (err) {
      log.error('Search failed', err);
    } finally {
      setIsSearching(false);
    }
  };

  // =============================================================================
  // SELECTION
  // =============================================================================

  const toggleJobSelection = (jobId: string) => {
    setSelectedJobIds((prev) => {
      const next = new Set(prev);
      if (next.has(jobId)) {
        next.delete(jobId);
      } else {
        next.add(jobId);
      }
      return next;
    });
  };

  const selectAll = () => {
    const ids: string[] = searchResults().map((j: DiscoveredJob) => j.id);
    setSelectedJobIds(new Set<string>(ids));
  };

  const clearSelection = () => {
    setSelectedJobIds(new Set<string>());
  };

  // =============================================================================
  // CHECKOUT
  // =============================================================================

  const openCheckout = async () => {
    if (selectedJobIds().size === 0) return;

    setIsCalculating(true);
    setShowCheckout(true);

    const pricingData = await getPricingPreview(selectedJobIds().size, includeCoverLetter());
    if (pricingData) {
      setPricing(pricingData);
    }

    setIsCalculating(false);
  };

  const handleSubmitApply = async () => {
    if (!pricing()) return;

    setStatus('processing');

    try {
      const response = await submitBulkApply({
        jobIds: Array.from(selectedJobIds()),
        includeCoverLetter: includeCoverLetter(),
      });

      if (response) {
        setBatchResponse(response);
        startProgressTracking(response.batchId);
      } else {
        setStatus('failed');
      }
    } catch (err) {
      log.error('Bulk apply failed', err);
      setStatus('failed');
    }
  };

  // =============================================================================
  // PROGRESS TRACKING
  // =============================================================================

  const startProgressTracking = (batchId: string) => {
    const cleanup = streamBatchProgress(
      batchId,
      (update) => {
        setProgress(update.progress);
      },
      (final) => {
        setProgress(100);
        setStatus(final.status === 'completed' ? 'completed' : 'failed');
        cleanup();
      },
      (err) => {
        log.error('Progress stream error', err);
        setStatus('failed');
      }
    );
  };

  // =============================================================================
  // RENDER
  // =============================================================================

  return (
    <div style={{ padding: '24px', 'max-width': '1200px', margin: '0 auto' }}>
      {/* STEP 1: SEARCH (FREE) */}
      <div
        style={{
          'margin-bottom': '32px',
          padding: '24px',
          background: theme().colors.surface,
          'border-radius': '12px',
          border: `1px solid ${theme().colors.border}`,
        }}
      >
        <h2 style={{ margin: '0 0 16px 0', color: theme().colors.text }}>🔍 Search Jobs (FREE)</h2>

        <div style={{ display: 'flex', gap: '12px', 'margin-bottom': '16px' }}>
          <input
            type="text"
            placeholder="Job title, keywords..."
            value={searchQuery()}
            onInput={(e) => setSearchQuery(e.currentTarget.value)}
            style={{
              flex: 1,
              padding: '12px 16px',
              'border-radius': '8px',
              border: `1px solid ${theme().colors.border}`,
              background: theme().colors.background,
              color: theme().colors.text,
              'font-size': '16px',
            }}
          />
          <input
            type="text"
            placeholder="Location (optional)"
            value={locationFilter()}
            onInput={(e) => setLocationFilter(e.currentTarget.value)}
            style={{
              flex: 1,
              padding: '12px 16px',
              'border-radius': '8px',
              border: `1px solid ${theme().colors.border}`,
              background: theme().colors.background,
              color: theme().colors.text,
              'font-size': '16px',
            }}
          />
          <input
            type="text"
            placeholder="Company (optional)"
            value={companyFilter()}
            onInput={(e) => setCompanyFilter(e.currentTarget.value)}
            style={{
              flex: 1,
              padding: '12px 16px',
              'border-radius': '8px',
              border: `1px solid ${theme().colors.border}`,
              background: theme().colors.background,
              color: theme().colors.text,
              'font-size': '16px',
            }}
          />
          <button
            onClick={handleSearch}
            disabled={isSearching()}
            style={{
              padding: '12px 24px',
              'border-radius': '8px',
              border: 'none',
              background: theme().colors.primary,
              color: 'white',
              'font-size': '16px',
              'font-weight': '600',
              cursor: isSearching() ? 'not-allowed' : 'pointer',
              opacity: isSearching() ? 0.7 : 1,
            }}
          >
            {isSearching() ? 'Searching...' : 'Search'}
          </button>
        </div>

        <div style={{ color: theme().colors.textMuted, 'font-size': '14px' }}>
          💡 Search is completely FREE. Only applications cost tokens.
        </div>
      </div>

      {/* STEP 2: RESULTS */}
      <Show when={searchResults().length > 0}>
        <div
          style={{
            'margin-bottom': '32px',
            padding: '24px',
            background: theme().colors.surface,
            'border-radius': '12px',
            border: `1px solid ${theme().colors.border}`,
          }}
        >
          <div
            style={{
              display: 'flex',
              'justify-content': 'space-between',
              'align-items': 'center',
              'margin-bottom': '16px',
            }}
          >
            <h3 style={{ margin: 0, color: theme().colors.text }}>
              📋 Found {searchResults().length} Jobs
            </h3>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={selectAll}
                style={{
                  padding: '8px 16px',
                  'border-radius': '6px',
                  border: `1px solid ${theme().colors.border}`,
                  background: 'transparent',
                  color: theme().colors.text,
                  cursor: 'pointer',
                }}
              >
                Select All
              </button>
              <button
                onClick={clearSelection}
                style={{
                  padding: '8px 16px',
                  'border-radius': '6px',
                  border: `1px solid ${theme().colors.border}`,
                  background: 'transparent',
                  color: theme().colors.text,
                  cursor: 'pointer',
                }}
              >
                Clear
              </button>
            </div>
          </div>

          {/* Job List */}
          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
            <For each={searchResults()}>
              {(job) => (
                <div
                  onClick={() => toggleJobSelection(job.id)}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '12px',
                    padding: '12px 16px',
                    'border-radius': '8px',
                    border: `1px solid ${
                      selectedJobIds().has(job.id) ? theme().colors.primary : theme().colors.border
                    }`,
                    background: selectedJobIds().has(job.id)
                      ? `${theme().colors.primary}10`
                      : theme().colors.background,
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedJobIds().has(job.id)}
                    onChange={() => {}}
                    style={{ cursor: 'pointer' }}
                  />
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        'font-weight': '600',
                        color: theme().colors.text,
                        'margin-bottom': '4px',
                      }}
                    >
                      {job.title}
                    </div>
                    <div style={{ 'font-size': '14px', color: theme().colors.textMuted }}>
                      {job.company} • {job.location || 'Location not specified'}
                    </div>
                  </div>
                  <a
                    href={job.jobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      padding: '6px 12px',
                      'border-radius': '6px',
                      background: theme().colors.background,
                      color: theme().colors.primary,
                      'text-decoration': 'none',
                      'font-size': '14px',
                    }}
                  >
                    View Job ↗
                  </a>
                </div>
              )}
            </For>
          </div>

          {/* Apply Button */}
          <Show when={selectedJobIds().size > 0}>
            <div
              style={{
                'margin-top': '16px',
                padding: '16px',
                'border-radius': '8px',
                background: `${theme().colors.primary}10`,
                display: 'flex',
                'justify-content': 'space-between',
                'align-items': 'center',
              }}
            >
              <div style={{ color: theme().colors.text }}>
                <strong>{selectedJobIds().size}</strong> jobs selected
              </div>
              <button
                onClick={openCheckout}
                style={{
                  padding: '12px 24px',
                  'border-radius': '8px',
                  border: 'none',
                  background: theme().colors.primary,
                  color: 'white',
                  'font-size': '16px',
                  'font-weight': '600',
                  cursor: 'pointer',
                }}
              >
                Apply to Selected →
              </button>
            </div>
          </Show>
        </div>
      </Show>

      {/* STEP 3: CHECKOUT MODAL */}
      <Show when={showCheckout()}>
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'z-index': 1000,
          }}
          onClick={() => setShowCheckout(false)}
        >
          <div
            style={{
              background: theme().colors.surface,
              'border-radius': '16px',
              padding: '32px',
              'max-width': '500px',
              width: '90%',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ margin: '0 0 24px 0', color: theme().colors.text }}>💳 Checkout</h2>

            <Show when={isCalculating()}>
              <div
                style={{ color: theme().colors.textMuted, 'text-align': 'center', padding: '24px' }}
              >
                Calculating price...
              </div>
            </Show>

            <Show when={pricing() && !isCalculating()}>
              <div
                style={{
                  padding: '16px',
                  'border-radius': '8px',
                  background: theme().colors.background,
                  'margin-bottom': '16px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    'justify-content': 'space-between',
                    'margin-bottom': '8px',
                  }}
                >
                  <span style={{ color: theme().colors.textMuted }}>
                    {pricing()!.jobCount} applications
                  </span>
                  <span style={{ color: theme().colors.text }}>
                    {formatTokenCost(pricing()!.baseCost)}
                  </span>
                </div>

                <Show when={includeCoverLetter()}>
                  <div
                    style={{
                      display: 'flex',
                      'justify-content': 'space-between',
                      'margin-bottom': '8px',
                    }}
                  >
                    <span style={{ color: theme().colors.textMuted }}>Cover letters</span>
                    <span style={{ color: theme().colors.text }}>
                      +{formatTokenCost(pricing()!.coverLetterCost)}
                    </span>
                  </div>
                </Show>

                <Show when={pricing()!.freeApplications > 0}>
                  <div
                    style={{
                      display: 'flex',
                      'justify-content': 'space-between',
                      'margin-bottom': '8px',
                    }}
                  >
                    <span style={{ color: theme().colors.success }}>
                      🎉 {pricing()!.freeApplications} FREE (every 10th)
                    </span>
                    <span style={{ color: theme().colors.success }}>
                      -{formatTokenCost(pricing()!.discountAmount)}
                    </span>
                  </div>
                </Show>

                <div
                  style={{
                    'border-top': `1px solid ${theme().colors.border}`,
                    'margin-top': '12px',
                    'padding-top': '12px',
                    display: 'flex',
                    'justify-content': 'space-between',
                  }}
                >
                  <span style={{ color: theme().colors.text, 'font-weight': '600' }}>Total</span>
                  <span
                    style={{
                      color: theme().colors.primary,
                      'font-weight': '700',
                      'font-size': '20px',
                    }}
                  >
                    {formatTokenCost(pricing()!.totalCost)}
                  </span>
                </div>
              </div>

              <label
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                  'margin-bottom': '24px',
                  cursor: 'pointer',
                  color: theme().colors.text,
                }}
              >
                <input
                  type="checkbox"
                  checked={includeCoverLetter()}
                  onChange={(e) => {
                    setIncludeCoverLetter(e.currentTarget.checked);
                    // Recalculate pricing
                    getPricingPreview(selectedJobIds().size, e.currentTarget.checked).then(
                      setPricing
                    );
                  }}
                />
                Include AI-generated cover letters (+0.5 tokens per job)
              </label>

              <div style={{ display: 'flex', gap: '12px' }}>
                <button
                  onClick={() => setShowCheckout(false)}
                  style={{
                    flex: 1,
                    padding: '12px',
                    'border-radius': '8px',
                    border: `1px solid ${theme().colors.border}`,
                    background: 'transparent',
                    color: theme().colors.text,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmitApply}
                  disabled={status() === 'processing'}
                  style={{
                    flex: 2,
                    padding: '12px',
                    'border-radius': '8px',
                    border: 'none',
                    background: theme().colors.primary,
                    color: 'white',
                    'font-weight': '600',
                    cursor: status() === 'processing' ? 'not-allowed' : 'pointer',
                    opacity: status() === 'processing' ? 0.7 : 1,
                  }}
                >
                  {status() === 'processing' ? 'Processing...' : 'Confirm & Apply'}
                </button>
              </div>
            </Show>
          </div>
        </div>
      </Show>

      {/* STEP 4: PROCESSING */}
      <Show when={status() === 'processing' || status() === 'completed'}>
        <div
          style={{
            padding: '32px',
            background: theme().colors.surface,
            'border-radius': '12px',
            border: `1px solid ${theme().colors.border}`,
            'text-align': 'center',
          }}
        >
          <Show when={status() === 'processing'}>
            <div style={{ 'font-size': '48px', 'margin-bottom': '16px' }}>🤖</div>
            <h3 style={{ color: theme().colors.text, 'margin-bottom': '8px' }}>
              Auto-Applying to {selectedJobIds().size} Jobs...
            </h3>
            <p style={{ color: theme().colors.textMuted, 'margin-bottom': '24px' }}>
              💌 Check your email — confirmations will start arriving!
            </p>

            {/* Progress Bar */}
            <div
              style={{
                height: '8px',
                'border-radius': '4px',
                background: theme().colors.background,
                overflow: 'hidden',
                'margin-bottom': '8px',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${progress()}%`,
                  background: theme().colors.primary,
                  transition: 'width 0.5s ease',
                }}
              />
            </div>
            <div style={{ color: theme().colors.textMuted }}>{progress()}% complete</div>
          </Show>

          <Show when={status() === 'completed'}>
            <div style={{ 'font-size': '48px', 'margin-bottom': '16px' }}>🎉</div>
            <h3 style={{ color: theme().colors.text, 'margin-bottom': '8px' }}>
              Applications Complete!
            </h3>
            <p style={{ color: theme().colors.textMuted }}>
              Successfully applied to {batchResponse()?.totalJobs} jobs.
              <br />
              Check your email for confirmations and Prospect for tracking.
            </p>
            <button
              onClick={() => {
                // Reset and go to Prospect
                window.location.href = '/tenure/prospect';
              }}
              style={{
                'margin-top': '24px',
                padding: '12px 24px',
                'border-radius': '8px',
                border: 'none',
                background: theme().colors.primary,
                color: 'white',
                'font-weight': '600',
                cursor: 'pointer',
              }}
            >
              View in Prospect →
            </button>
          </Show>
        </div>
      </Show>
    </div>
  );
};
