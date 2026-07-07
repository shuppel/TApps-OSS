/**
 * JobUrlScraper - Three-way job description input for the Arsenal
 *
 * Supports URL scraping, picking from Pipeline, and manual paste.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, For } from 'solid-js';
import { pipelineStore } from '@/components/tenure/pipeline/store';
import { JobApplication } from '@/schemas/tenure';
import { logger } from '@shared/auth'
import {
  validateScrapedJob,
  type ScrapeValidationResult,
} from '../services/job-scrape-validation.service';

interface JobUrlScraperProps {
  onJobDescriptionReady: (data: {
    source: 'url' | 'manual' | 'pipeline';
    url?: string;
    title?: string;
    company?: string;
    description: string;
  }) => void;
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
      error: string;
    };
    fonts: { body: string; heading: string };
    gradients: { primary: string };
  };
}

export const JobUrlScraper: Component<JobUrlScraperProps> = (props) => {
  const theme = () => props.currentTheme();

  // Mode
  const [activeMode, setActiveMode] = createSignal<'url' | 'pipeline' | 'manual'>('url');

  // URL mode state
  const [url, setUrl] = createSignal('');
  const [isFetching, setIsFetching] = createSignal(false);
  const [fetchError, setFetchError] = createSignal<string | null>(null);
  const [scrapedData, setScrapedData] = createSignal<{
    url: string;
    title?: string;
    company?: string;
    location?: string;
    description: string;
  } | null>(null);
  const [isValidating, setIsValidating] = createSignal(false);
  const [validationResult, setValidationResult] = createSignal<ScrapeValidationResult | null>(null);
  const [showFullText, setShowFullText] = createSignal(false);

  // Pipeline mode state
  const [selectedPipelineApp, setSelectedPipelineApp] = createSignal<JobApplication | null>(null);

  // Manual mode state
  const [manualText, setManualText] = createSignal('');
  const [manualTargetName, setManualTargetName] = createSignal('');
  const [manualTargetRole, setManualTargetRole] = createSignal('');
  const [manualTargetCompany, setManualTargetCompany] = createSignal('');

  // Derived
  const pipelineAppsWithJd = () =>
    (pipelineStore.state.applications || []).filter(
      (app: JobApplication) => !!app.jobPostingText && app.jobPostingText.trim().length > 0
    );

  const wordCount = (text: string) =>
    text
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 0).length;

  // URL fetch
  const handleFetch = async () => {
    const targetUrl = url().trim();
    if (!targetUrl) {
      setFetchError('Please enter a URL');
      return;
    }

    setIsFetching(true);
    setFetchError(null);
    setScrapedData(null);
    setValidationResult(null);
    setShowFullText(false);

    try {
      const response = await fetch('/api/jobs/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
      });

      const result = await response.json();

      if (!response.ok || result.error) {
        throw new Error(result.error || 'Failed to fetch job description');
      }

      setScrapedData({
        url: targetUrl,
        title: result.title,
        company: result.company,
        location: result.location,
        description: result.description || '',
      });

      // Validate with taco-text WASM
      if (result.description) {
        setIsValidating(true);
        try {
          const validation = await validateScrapedJob(result.description);
          setValidationResult(validation);
          // Update scraped data with cleaned description
          setScrapedData((prev) =>
            prev
              ? {
                  ...prev,
                  description: validation.cleanedDescription,
                }
              : null
          );
        } catch (valErr) {
          logger.resume.warn('Validation failed, using raw description', valErr);
          // Keep raw description, no validation result
        } finally {
          setIsValidating(false);
        }
      }
    } catch (err) {
      logger.resume.error('Job URL scrape failed', err);
      setFetchError(err instanceof Error ? err.message : 'Failed to fetch job description');
    } finally {
      setIsFetching(false);
    }
  };

  const handleUseScraped = () => {
    const data = scrapedData();
    if (!data) return;
    props.onJobDescriptionReady({
      source: 'url',
      url: data.url,
      title: data.title,
      company: data.company,
      description: data.description,
    });
  };

  const handleUsePipeline = () => {
    const app = selectedPipelineApp();
    if (!app || !app.jobPostingText) return;
    props.onJobDescriptionReady({
      source: 'pipeline',
      url: app.jobUrl,
      title: app.roleName,
      company: app.companyName,
      description: app.jobPostingText,
    });
  };

  const handleUseManual = () => {
    const text = manualText().trim();
    if (text.length < 50) {
      // Minimal validation — caller may enforce stricter rules
      return;
    }
    props.onJobDescriptionReady({
      source: 'manual',
      title: manualTargetRole() || undefined,
      company: manualTargetCompany() || undefined,
      description: text,
    });
  };

  const tabButtonStyle = (mode: 'url' | 'pipeline' | 'manual') => ({
    flex: 1,
    padding: '10px 12px',
    background: activeMode() === mode ? theme().gradients.primary : 'rgba(255, 255, 255, 0.03)',
    border: `1px solid ${activeMode() === mode ? 'transparent' : theme().colors.border}`,
    'border-radius': '8px',
    color: activeMode() === mode ? theme().colors.textOnPrimary : theme().colors.textMuted,
    'font-family': theme().fonts.body,
    'font-size': '13px',
    'font-weight': '600',
    cursor: 'pointer',
    transition: 'all 0.2s',
  });

  const inputStyle = () => ({
    width: '100%',
    padding: '12px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: `1px solid ${theme().colors.border}`,
    'border-radius': '8px',
    color: theme().colors.text,
    'font-family': theme().fonts.body,
    'font-size': '14px',
    outline: 'none',
  });

  const labelStyle = () => ({
    display: 'block',
    'margin-bottom': '8px',
    'font-size': '14px',
    'font-weight': '600',
    color: theme().colors.text,
    'font-family': theme().fonts.body,
  });

  return (
    <div
      style={{
        padding: '24px',
        background: 'rgba(255, 255, 255, 0.02)',
        border: `1px solid ${theme().colors.border}`,
        'border-radius': '16px',
      }}
    >
      {/* Header */}
      <div style={{ 'margin-bottom': '20px' }}>
        <h3
          style={{
            margin: '0 0 6px',
            'font-size': '20px',
            color: theme().colors.text,
            'font-family': theme().fonts.heading,
          }}
        >
          Get Job Description
        </h3>
        <p
          style={{
            margin: 0,
            'font-size': '13px',
            color: theme().colors.textMuted,
          }}
        >
          Fetch from a URL, pick a saved application, or paste manually
        </p>
      </div>

      {/* Mode Tabs */}
      <div
        style={{
          display: 'flex',
          gap: '8px',
          'margin-bottom': '24px',
        }}
      >
        <button onClick={() => setActiveMode('url')} style={tabButtonStyle('url')}>
          Paste URL
        </button>
        <button onClick={() => setActiveMode('pipeline')} style={tabButtonStyle('pipeline')}>
          From Pipeline
        </button>
        <button onClick={() => setActiveMode('manual')} style={tabButtonStyle('manual')}>
          Paste Text
        </button>
      </div>

      {/* ── URL Mode ── */}
      <Show when={activeMode() === 'url'}>
        <div>
          <label style={labelStyle()}>Job Posting URL</label>
          <div style={{ display: 'flex', gap: '10px', 'margin-bottom': '16px' }}>
            <input
              type="url"
              value={url()}
              onInput={(e) => setUrl(e.currentTarget.value)}
              placeholder="https://careers.example.com/job/123"
              disabled={isFetching()}
              style={{
                ...inputStyle(),
                flex: 1,
              }}
            />
            <button
              onClick={handleFetch}
              disabled={isFetching() || !url().trim()}
              style={{
                padding: '12px 20px',
                background: theme().gradients.primary,
                border: 'none',
                'border-radius': '8px',
                color: theme().colors.textOnPrimary,
                'font-family': theme().fonts.body,
                'font-size': '14px',
                'font-weight': '600',
                cursor: isFetching() || !url().trim() ? 'not-allowed' : 'pointer',
                opacity: isFetching() || !url().trim() ? 0.6 : 1,
                'white-space': 'nowrap',
                transition: 'all 0.2s',
              }}
            >
              <Show when={isFetching()} fallback={'Fetch Job Description'}>
                <span style={{ display: 'inline-flex', 'align-items': 'center', gap: '6px' }}>
                  <span
                    style={{
                      display: 'inline-block',
                      width: '14px',
                      height: '14px',
                      border: `2px solid ${theme().colors.textOnPrimary}40`,
                      'border-top-color': theme().colors.textOnPrimary,
                      'border-radius': '50%',
                      animation: 'spin 0.8s linear infinite',
                    }}
                  />
                  Fetching...
                </span>
              </Show>
            </button>
          </div>

          {/* Fetch Error */}
          <Show when={fetchError()}>
            <div
              style={{
                'margin-bottom': '16px',
                padding: '12px 16px',
                background: `${theme().colors.error}15`,
                border: `1px solid ${theme().colors.error}`,
                'border-radius': '8px',
                color: theme().colors.error,
                'font-size': '14px',
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'space-between',
                gap: '12px',
              }}
            >
              <span>{fetchError()}</span>
              <button
                onClick={() => {
                  setFetchError(null);
                  setValidationResult(null);
                  setShowFullText(false);
                  setActiveMode('manual');
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: theme().colors.error,
                  'font-size': '13px',
                  'font-weight': '600',
                  cursor: 'pointer',
                  'text-decoration': 'underline',
                  'white-space': 'nowrap',
                }}
              >
                Paste Manually
              </button>
            </div>
          </Show>

          {/* Scraped Preview */}
          <Show when={scrapedData()}>
            {(data) => (
              <div
                style={{
                  padding: '16px',
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: `1px solid ${theme().colors.border}`,
                  'border-radius': '12px',
                }}
              >
                {/* Header row: title + quality badge */}
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'flex-start',
                    'justify-content': 'space-between',
                    'margin-bottom': '10px',
                    gap: '12px',
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        'font-size': '16px',
                        'font-weight': '700',
                        color: theme().colors.text,
                        'font-family': theme().fonts.heading,
                        'margin-bottom': '4px',
                      }}
                    >
                      {data().title || 'Untitled Job'}
                    </div>
                    <div
                      style={{
                        'font-size': '13px',
                        color: theme().colors.textMuted,
                      }}
                    >
                      {[data().company, data().location].filter(Boolean).join(' · ')}
                    </div>
                  </div>

                  {/* Validation state */}
                  <Show when={isValidating()}>
                    <span
                      style={{
                        'font-size': '11px',
                        padding: '4px 10px',
                        background: 'rgba(255, 255, 255, 0.06)',
                        color: theme().colors.textMuted,
                        'border-radius': '20px',
                        'font-weight': '600',
                        'white-space': 'nowrap',
                      }}
                    >
                      Analyzing...
                    </span>
                  </Show>

                  <Show when={!isValidating() && validationResult()}>
                    {(v) => {
                      const colors =
                        v().quality === 'excellent'
                          ? { bg: `${theme().colors.success}20`, text: theme().colors.success }
                          : v().quality === 'good'
                            ? { bg: `${theme().colors.primary}20`, text: theme().colors.primary }
                            : { bg: `${theme().colors.error}20`, text: theme().colors.error };
                      return (
                        <span
                          style={{
                            'font-size': '11px',
                            padding: '4px 10px',
                            background: colors.bg,
                            color: colors.text,
                            'border-radius': '20px',
                            'font-weight': '600',
                            'white-space': 'nowrap',
                          }}
                        >
                          {v().qualityLabel} · {v().entityCount} entities
                        </span>
                      );
                    }}
                  </Show>
                </div>

                {/* Warnings */}
                <Show
                  when={
                    !isValidating() && (validationResult()?.warnings.length || 0) > 0
                      ? validationResult()!.warnings
                      : false
                  }
                >
                  {(warnings) => (
                    <div
                      style={{
                        'margin-bottom': '12px',
                        display: 'flex',
                        'flex-direction': 'column',
                        gap: '6px',
                      }}
                    >
                      <For each={warnings()}>
                        {(warning) => (
                          <div
                            style={{
                              padding: '8px 12px',
                              background: `${theme().colors.error}10`,
                              border: `1px solid ${theme().colors.error}30`,
                              'border-radius': '6px',
                              color: theme().colors.error,
                              'font-size': '12px',
                              'line-height': '1.4',
                            }}
                          >
                            {warning}
                          </div>
                        )}
                      </For>
                    </div>
                  )}
                </Show>

                {/* Top keywords */}
                <Show when={!isValidating() && (validationResult()?.topKeywords.length || 0) > 0}>
                  <div
                    style={{
                      display: 'flex',
                      'flex-wrap': 'wrap',
                      gap: '6px',
                      'margin-bottom': '12px',
                    }}
                  >
                    <For each={validationResult()?.topKeywords || []}>
                      {(kw) => (
                        <span
                          style={{
                            'font-size': '11px',
                            padding: '3px 8px',
                            background: `${theme().colors.primary}12`,
                            color: theme().colors.primary,
                            'border-radius': '4px',
                          }}
                        >
                          {kw.term}
                        </span>
                      )}
                    </For>
                  </div>
                </Show>

                {/* Description preview */}
                <div
                  style={{
                    'font-size': '13px',
                    color: theme().colors.textMuted,
                    'line-height': '1.5',
                    'margin-bottom': '12px',
                  }}
                >
                  <Show when={!showFullText()}>
                    {data().description.slice(0, 300)}
                    {data().description.length > 300 ? '…' : ''}
                  </Show>
                  <Show when={showFullText()}>
                    <pre
                      style={{
                        'white-space': 'pre-wrap',
                        'word-break': 'break-word',
                        margin: 0,
                        'font-family': theme().fonts.body,
                        'font-size': '13px',
                        'line-height': '1.6',
                        color: theme().colors.text,
                        'max-height': '300px',
                        overflow: 'auto',
                        padding: '12px',
                        background: 'rgba(0, 0, 0, 0.2)',
                        'border-radius': '8px',
                      }}
                    >
                      {data().description}
                    </pre>
                  </Show>
                </div>

                {/* View Full Text toggle */}
                <Show when={data().description.length > 300}>
                  <button
                    onClick={() => setShowFullText(!showFullText())}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: theme().colors.primary,
                      'font-size': '13px',
                      cursor: 'pointer',
                      'margin-bottom': '12px',
                      'text-decoration': 'underline',
                    }}
                  >
                    {showFullText() ? 'Hide Full Text' : 'View Full Text'}
                  </button>
                </Show>

                {/* Footer: word count + actions */}
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'space-between',
                    'flex-wrap': 'wrap',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', gap: '8px', 'align-items': 'center' }}>
                    <span
                      style={{
                        'font-size': '12px',
                        padding: '4px 10px',
                        background: `${theme().colors.primary}15`,
                        color: theme().colors.primary,
                        'border-radius': '20px',
                        'font-weight': '600',
                      }}
                    >
                      {wordCount(data().description)} words
                    </span>
                    <Show when={!isValidating() && validationResult()?.htmlArtifactsDetected}>
                      <span
                        style={{
                          'font-size': '11px',
                          padding: '3px 8px',
                          background: `${theme().colors.error}15`,
                          color: theme().colors.error,
                          'border-radius': '20px',
                        }}
                      >
                        Artifacts cleaned
                      </span>
                    </Show>
                  </div>

                  <div style={{ display: 'flex', gap: '10px', 'align-items': 'center' }}>
                    <button
                      onClick={() => {
                        setScrapedData(null);
                        setValidationResult(null);
                        setShowFullText(false);
                        setActiveMode('manual');
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: theme().colors.textMuted,
                        'font-size': '13px',
                        cursor: 'pointer',
                        'text-decoration': 'underline',
                      }}
                    >
                      Paste Manually Instead
                    </button>
                    <button
                      onClick={handleUseScraped}
                      disabled={isValidating()}
                      style={{
                        padding: '10px 18px',
                        background: theme().gradients.primary,
                        border: 'none',
                        'border-radius': '8px',
                        color: theme().colors.textOnPrimary,
                        'font-family': theme().fonts.body,
                        'font-size': '14px',
                        'font-weight': '600',
                        cursor: isValidating() ? 'not-allowed' : 'pointer',
                        opacity: isValidating() ? 0.6 : 1,
                        transition: 'all 0.2s',
                      }}
                    >
                      Use This Job Description
                    </button>
                  </div>
                </div>
              </div>
            )}
          </Show>
        </div>
      </Show>

      {/* ── Pipeline Mode ── */}
      <Show when={activeMode() === 'pipeline'}>
        <div>
          <label style={labelStyle()}>Or pick from your saved applications</label>

          <Show
            when={pipelineAppsWithJd().length > 0}
            fallback={
              <div
                style={{
                  padding: '16px',
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: `1px solid ${theme().colors.border}`,
                  'border-radius': '8px',
                  color: theme().colors.textMuted,
                  'font-size': '14px',
                  'text-align': 'center',
                }}
              >
                No saved applications with job descriptions. Save jobs in the Pipeline first.
              </div>
            }
          >
            <div
              style={{
                display: 'flex',
                'flex-direction': 'column',
                gap: '8px',
                'margin-bottom': '16px',
              }}
            >
              <For each={pipelineAppsWithJd()}>
                {(app) => {
                  const isSelected = () => selectedPipelineApp()?.id === app.id;
                  return (
                    <button
                      onClick={() => setSelectedPipelineApp(isSelected() ? null : app)}
                      style={{
                        'text-align': 'left',
                        padding: '12px 14px',
                        background: isSelected()
                          ? `${theme().colors.primary}12`
                          : 'rgba(255, 255, 255, 0.03)',
                        border: `1px solid ${isSelected() ? theme().colors.primary : theme().colors.border}`,
                        'border-radius': '8px',
                        color: theme().colors.text,
                        'font-family': theme().fonts.body,
                        'font-size': '14px',
                        cursor: 'pointer',
                        transition: 'all 0.15s',
                        width: '100%',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'space-between',
                          'margin-bottom': '4px',
                        }}
                      >
                        <span style={{ 'font-weight': '600' }}>
                          {app.companyName} — {app.roleName}
                        </span>
                        <span
                          style={{
                            'font-size': '11px',
                            padding: '2px 8px',
                            background: 'rgba(255, 255, 255, 0.06)',
                            color: theme().colors.textMuted,
                            'border-radius': '4px',
                            'text-transform': 'capitalize',
                          }}
                        >
                          {app.status}
                        </span>
                      </div>
                      <div
                        style={{
                          'font-size': '12px',
                          color: theme().colors.textMuted,
                          'line-height': '1.4',
                        }}
                      >
                        {(app.jobPostingText || '').slice(0, 80)}
                        {(app.jobPostingText || '').length > 80 ? '…' : ''}
                      </div>
                    </button>
                  );
                }}
              </For>
            </div>

            <Show when={selectedPipelineApp()}>
              <div style={{ display: 'flex', 'justify-content': 'flex-end' }}>
                <button
                  onClick={handleUsePipeline}
                  style={{
                    padding: '10px 18px',
                    background: theme().gradients.primary,
                    border: 'none',
                    'border-radius': '8px',
                    color: theme().colors.textOnPrimary,
                    'font-family': theme().fonts.body,
                    'font-size': '14px',
                    'font-weight': '600',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  Use This Application
                </button>
              </div>
            </Show>
          </Show>
        </div>
      </Show>

      {/* ── Manual Mode ── */}
      <Show when={activeMode() === 'manual'}>
        <div>
          <label style={labelStyle()}>Job Description</label>
          <textarea
            value={manualText()}
            onInput={(e) => setManualText(e.currentTarget.value)}
            placeholder="Paste the full job description here..."
            rows={10}
            style={{
              ...inputStyle(),
              'min-height': '180px',
              'line-height': '1.6',
              resize: 'vertical',
              'margin-bottom': '16px',
            }}
          />

          <div
            style={{
              display: 'grid',
              'grid-template-columns': '1fr',
              gap: '12px',
              'margin-bottom': '16px',
            }}
          >
            <div>
              <label
                style={{
                  ...labelStyle(),
                  'font-size': '13px',
                  'margin-bottom': '6px',
                }}
              >
                Target Name (Optional)
              </label>
              <input
                type="text"
                value={manualTargetName()}
                onInput={(e) => setManualTargetName(e.currentTarget.value)}
                placeholder="e.g., Hiring Manager"
                style={inputStyle()}
              />
            </div>
            <div>
              <label
                style={{
                  ...labelStyle(),
                  'font-size': '13px',
                  'margin-bottom': '6px',
                }}
              >
                Target Role (Optional)
              </label>
              <input
                type="text"
                value={manualTargetRole()}
                onInput={(e) => setManualTargetRole(e.currentTarget.value)}
                placeholder="e.g., Senior Software Engineer"
                style={inputStyle()}
              />
            </div>
            <div>
              <label
                style={{
                  ...labelStyle(),
                  'font-size': '13px',
                  'margin-bottom': '6px',
                }}
              >
                Target Company (Optional)
              </label>
              <input
                type="text"
                value={manualTargetCompany()}
                onInput={(e) => setManualTargetCompany(e.currentTarget.value)}
                placeholder="e.g., Acme Corp"
                style={inputStyle()}
              />
            </div>
          </div>

          <div
            style={{ display: 'flex', 'align-items': 'center', 'justify-content': 'space-between' }}
          >
            <span
              style={{
                'font-size': '12px',
                color: theme().colors.textMuted,
              }}
            >
              {manualText().length} characters
            </span>
            <button
              onClick={handleUseManual}
              disabled={manualText().trim().length < 50}
              style={{
                padding: '10px 18px',
                background: theme().gradients.primary,
                border: 'none',
                'border-radius': '8px',
                color: theme().colors.textOnPrimary,
                'font-family': theme().fonts.body,
                'font-size': '14px',
                'font-weight': '600',
                cursor: manualText().trim().length < 50 ? 'not-allowed' : 'pointer',
                opacity: manualText().trim().length < 50 ? 0.5 : 1,
                transition: 'all 0.2s',
              }}
            >
              Use This Text
            </button>
          </div>
        </div>
      </Show>
    </div>
  );
};
