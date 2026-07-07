/**
 * ScannerConfig - Job Discovery Search
 *
 * Intent-driven UX: user says what they want, we find the jobs.
 * No portal URLs, no technical source config — just:
 *   - What role are you looking for?
 *   - Where?
 *   - Any specific companies? (optional)
 *   - Remote / hybrid / onsite preference
 *
 * Under the hood the backend runs:
 *   1. ATS API (Greenhouse/Lever/Ashby) for specific companies
 *   2. SerpAPI web search for broad discovery
 *   3. Browser Rendering for any custom career pages
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, For } from 'solid-js';
import { applyStore } from '../store';
import { creditsStore } from '../stores/credits.store';
import { portalScannerService, prepareScanConfig } from '../services/portal-scanner.service';
import { useCreditGate } from '../utils/use-credit-gate';
// Tenure uses native inputs (no wrapper component — inline styled below)
import type { ScanSource } from '../../../../schemas/tenure';
import { logger } from '@shared/auth'

const log = logger.create('Apply:Scanner');

// ============================================================================
// TYPES
// ============================================================================

type LocationType = 'remote' | 'hybrid' | 'onsite' | 'any';

// ============================================================================
// PROPS
// ============================================================================

interface ScannerConfigProps {
  onScanComplete?: (jobsFound: number) => void;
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
    fonts: { body: string; heading: string };
    gradients: { primary: string };
  };
}

// ============================================================================
// COMPONENT
// ============================================================================

export const ScannerConfig: Component<ScannerConfigProps> = (props) => {
  const t = () => props.currentTheme();
  const creditGate = useCreditGate();

  // ── Search intent form ──────────────────────────────────────────────────
  const [jobTitle, setJobTitle] = createSignal('');
  const [location, setLocation] = createSignal('');
  const [locationType, setLocationType] = createSignal<LocationType>('any');
  const [companyInput, setCompanyInput] = createSignal('');
  const [companies, setCompanies] = createSignal<string[]>([]);
  const [isScanning, setIsScanning] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [lastScanCount, setLastScanCount] = createSignal<number | null>(null);

  // ── Computed ────────────────────────────────────────────────────────────
  const canSearch = () => jobTitle().trim().length > 0;

  const addCompany = () => {
    const c = companyInput().trim();
    if (c && !companies().includes(c)) {
      setCompanies([...companies(), c]);
    }
    setCompanyInput('');
  };

  const removeCompany = (name: string) => {
    setCompanies(companies().filter((c) => c !== name));
  };

  const handleCompanyKeyDown = (e: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addCompany();
    }
  };

  // ── Run search ──────────────────────────────────────────────────────────
  const handleSearch = async () => {
    if (!canSearch()) return;

    if (!creditGate.canAfford('portal_scan')) {
      creditGate.promptUpgrade('portal_scan');
      return;
    }

    setIsScanning(true);
    setError(null);
    setLastScanCount(null);

    // Build keywords from intent
    const keywords = [
      jobTitle().trim(),
      location().trim(),
      locationType() !== 'any' ? locationType() : '',
    ].filter(Boolean);

    // Determine sources — always websearch for broad discovery,
    // add ATS API if user specified companies
    const sources: ScanSource[] = ['websearch_broad'];
    const targetCompanies = companies();
    if (targetCompanies.length > 0) {
      sources.unshift('greenhouse_api'); // ATS API first for speed + accuracy
    }

    const onScanComplete = props.onScanComplete;
    const currentJobTitle = jobTitle();
    const currentLocation = location();

    try {
      await creditGate.gatePortalScan(async () => {
        if (targetCompanies.length > 0) {
          // Scan each specified company individually for maximum coverage
          let totalFound = 0;

          for (const company of targetCompanies) {
            const target = applyStore.addScanTarget({
              companyName: company,
              portalType: 'unknown', // auto-detected server-side
              isActive: true,
            });

            const config = prepareScanConfig(target, {
              sources,
              dedupeAgainstHistory: true,
              keywords,
            });

            try {
              const result = await portalScannerService.scan(config);
              applyStore.completeScan(result.session, result.jobs);
              totalFound += result.jobs.length;
            } catch (companyErr) {
              log.warn('Company scan failed', { company, companyErr });
            }
          }

          setLastScanCount(totalFound);
          onScanComplete?.(totalFound);
        } else {
          // No specific companies — broad search using job title + location
          const broadTarget = applyStore.addScanTarget({
            companyName: `${currentJobTitle} — ${currentLocation || 'Anywhere'}`,
            portalType: 'unknown',
            isActive: true,
          });

          const config = prepareScanConfig(broadTarget, {
            sources: ['websearch_broad'],
            dedupeAgainstHistory: true,
            keywords,
          });

          const result = await portalScannerService.scan(config);
          applyStore.completeScan(result.session, result.jobs);
          setLastScanCount(result.jobs.length);
          onScanComplete?.(result.jobs.length);
        }
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Search failed';
      setError(msg);
      log.error('Scan failed', err);
    } finally {
      setIsScanning(false);
    }
  };

  // ── Styles helpers ──────────────────────────────────────────────────────
  const chipStyle = (active: boolean) => ({
    padding: '8px 16px',
    'border-radius': '20px',
    border: `1.5px solid ${active ? t().colors.primary : t().colors.border}`,
    background: active ? `${t().colors.primary}18` : 'transparent',
    color: active ? t().colors.primary : t().colors.textMuted,
    'font-size': '13px',
    'font-weight': active ? '600' : '400',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    'font-family': t().fonts.body,
    'white-space': 'nowrap' as const,
  });

  // ============================================================================
  return (
    <div style={{ 'max-width': '640px' }}>
      {/* ── Hero prompt ────────────────────────────────────────────────── */}
      <div style={{ 'margin-bottom': '28px' }}>
        <h2
          style={{
            margin: '0 0 6px 0',
            'font-size': '22px',
            'font-weight': '700',
            color: t().colors.text,
            'font-family': t().fonts.heading,
          }}
        >
          What are you looking for?
        </h2>
        <p style={{ margin: 0, 'font-size': '14px', color: t().colors.textMuted }}>
          Tell us the role and location — we'll find the open positions.
        </p>
      </div>

      {/* ── Job title ──────────────────────────────────────────────────── */}
      <div style={{ 'margin-bottom': '16px' }}>
        <input
          type="text"
          value={jobTitle()}
          onInput={(e: InputEvent & { currentTarget: HTMLInputElement }) =>
            setJobTitle(e.currentTarget.value)
          }
          onKeyDown={(e: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
            if (e.key === 'Enter') handleSearch();
          }}
          placeholder="e.g., Product Manager, Senior Engineer, Data Scientist"
          style={{
            width: '100%',
            'font-size': '16px',
            padding: '14px 16px',
            'border-radius': '10px',
          }}
        />
      </div>

      {/* ── Location ───────────────────────────────────────────────────── */}
      <div style={{ 'margin-bottom': '16px' }}>
        <input
          type="text"
          value={location()}
          onInput={(e: InputEvent & { currentTarget: HTMLInputElement }) =>
            setLocation(e.currentTarget.value)
          }
          onKeyDown={(e: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
            if (e.key === 'Enter') handleSearch();
          }}
          placeholder="e.g., Austin TX, New York, San Francisco Bay Area"
          style={{ width: '100%', 'border-radius': '10px' }}
        />
      </div>

      {/* ── Work type chips ────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: '8px', 'flex-wrap': 'wrap', 'margin-bottom': '20px' }}>
        <For each={['any', 'remote', 'hybrid', 'onsite'] as const}>
          {(lt) => (
            <button onClick={() => setLocationType(lt)} style={chipStyle(locationType() === lt)}>
              {lt === 'any' ? 'Any type' : lt.charAt(0).toUpperCase() + lt.slice(1)}
            </button>
          )}
        </For>
      </div>

      {/* ── Optional: target companies ─────────────────────────────────── */}
      <details style={{ 'margin-bottom': '24px' }}>
        <summary
          style={{
            'font-size': '14px',
            color: t().colors.textMuted,
            cursor: 'pointer',
            'list-style': 'none',
            display: 'flex',
            'align-items': 'center',
            gap: '6px',
            'margin-bottom': companies().length > 0 ? '12px' : '0',
          }}
        >
          <span style={{ 'font-size': '16px' }}>+</span>
          Target specific companies (optional)
          <Show when={companies().length > 0}>
            <span
              style={{
                background: t().colors.primary,
                color: t().colors.textOnPrimary,
                'border-radius': '10px',
                padding: '1px 7px',
                'font-size': '11px',
                'font-weight': '700',
              }}
            >
              {companies().length}
            </span>
          </Show>
        </summary>

        <div style={{ 'margin-top': '12px' }}>
          <p style={{ margin: '0 0 10px 0', 'font-size': '13px', color: t().colors.textMuted }}>
            When you specify companies we scan their job boards directly — faster and more accurate.
          </p>

          {/* Company pills */}
          <Show when={companies().length > 0}>
            <div
              style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '6px', 'margin-bottom': '10px' }}
            >
              <For each={companies()}>
                {(c) => (
                  <span
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '4px',
                      padding: '4px 10px',
                      background: `${t().colors.secondary}18`,
                      border: `1px solid ${t().colors.secondary}40`,
                      'border-radius': '14px',
                      'font-size': '13px',
                      color: t().colors.text,
                    }}
                  >
                    {c}
                    <button
                      onClick={() => removeCompany(c)}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: t().colors.textMuted,
                        'font-size': '14px',
                        padding: '0 0 0 2px',
                        'line-height': '1',
                      }}
                      aria-label={`Remove ${c}`}
                    >
                      ×
                    </button>
                  </span>
                )}
              </For>
            </div>
          </Show>

          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              type="text"
              value={companyInput()}
              onInput={(e: InputEvent & { currentTarget: HTMLInputElement }) =>
                setCompanyInput(e.currentTarget.value)
              }
              onKeyDown={handleCompanyKeyDown}
              placeholder="e.g., Anthropic, OpenAI, Google — press Enter to add"
              style={{ flex: 1, 'border-radius': '8px' }}
            />
            <button
              onClick={addCompany}
              disabled={!companyInput().trim()}
              style={{
                padding: '0 16px',
                'border-radius': '8px',
                border: `1.5px solid ${t().colors.border}`,
                background: 'transparent',
                color: companyInput().trim() ? t().colors.text : t().colors.textMuted,
                cursor: companyInput().trim() ? 'pointer' : 'not-allowed',
                'font-size': '14px',
                'font-weight': '600',
                'font-family': t().fonts.body,
                'white-space': 'nowrap',
              }}
            >
              Add
            </button>
          </div>
        </div>
      </details>

      {/* ── Error ──────────────────────────────────────────────────────── */}
      <Show when={error()}>
        <div
          style={{
            padding: '12px 16px',
            'margin-bottom': '16px',
            background: `${t().colors.error}12`,
            border: `1px solid ${t().colors.error}40`,
            'border-radius': '8px',
            color: t().colors.error,
            'font-size': '14px',
          }}
        >
          {error()}
        </div>
      </Show>

      {/* ── Success banner ─────────────────────────────────────────────── */}
      <Show when={lastScanCount() !== null}>
        <div
          style={{
            padding: '12px 16px',
            'margin-bottom': '16px',
            background: `${t().colors.success}12`,
            border: `1px solid ${t().colors.success}40`,
            'border-radius': '8px',
            color: t().colors.success,
            'font-size': '14px',
            'font-weight': '500',
          }}
        >
          Found {lastScanCount()} new {jobTitle()} positions — scroll down to review them.
        </div>
      </Show>

      {/* ── Search button ──────────────────────────────────────────────── */}
      <button
        onClick={handleSearch}
        disabled={!canSearch() || isScanning()}
        style={{
          width: '100%',
          padding: '14px 24px',
          'border-radius': '10px',
          border: 'none',
          background: canSearch() && !isScanning() ? t().gradients.primary : t().colors.border,
          color: t().colors.textOnPrimary,
          'font-size': '15px',
          'font-weight': '700',
          cursor: canSearch() && !isScanning() ? 'pointer' : 'not-allowed',
          'font-family': t().fonts.body,
          transition: 'opacity 0.15s ease',
          opacity: canSearch() && !isScanning() ? 1 : 0.6,
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          gap: '8px',
        }}
      >
        <Show
          when={!isScanning()}
          fallback={
            <span style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
              <span style={{ animation: 'spin 1s linear infinite', display: 'inline-block' }}>
                ◌
              </span>
              Searching...
            </span>
          }
        >
          Find {jobTitle() || 'Jobs'}
          <Show when={companies().length > 0}>
            {' '}
            at {companies().length === 1 ? companies()[0] : `${companies().length} companies`}
          </Show>
          <Show when={location()}> in {location()}</Show>
          <span style={{ 'font-size': '12px', 'font-weight': '400', opacity: 0.8 }}>· 1 token</span>
        </Show>
      </button>

      {/* ── Credit note ────────────────────────────────────────────────── */}
      <div
        style={{
          'margin-top': '10px',
          'text-align': 'center',
          'font-size': '12px',
          color: t().colors.textMuted,
        }}
      >
        {creditsStore.getAvailableCredits()} token
        {creditsStore.getAvailableCredits() !== 1 ? 's' : ''} available
        <Show when={companies().length > 1}>
          {' '}
          · scanning {companies().length} companies uses {companies().length} token
          {companies().length !== 1 ? 's' : ''}
        </Show>
      </div>
    </div>
  );
};
