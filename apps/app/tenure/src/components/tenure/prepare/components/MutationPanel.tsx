/**
 * MutationPanel - Resume Mutation Input Form
 *
 * Allows users to paste job descriptions and configure mutation preferences.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, For, createEffect } from 'solid-js';
import { MagnifyingGlass, Sparkle } from 'phosphor-solid';
// TODO: Extract usage-tracker to @shared/* workspace package
import { getMutationsRemaining } from '../../../../lib/usage-tracker';
import { canUseMutation } from '@shared/auth'
import { Paywall } from '@shared/auth'
import { Grid, Col } from '@shared/ui'
import { calmTokens } from '@/theme/calm-tokens';
import {
  extractKeywords,
  type ExtractedKeywords,
  type StructuredRequirement,
} from '../services/keyword-extraction.service';
import { logger } from '@shared/auth'
import { useMobile } from '../../lib/use-mobile';
import { mobileTokens } from '@/theme/mobile-tokens';

interface MutationPanelProps {
  onAnalyzeGap: (params: {
    jobDescription: string;
    targetRole?: string;
    targetCompany?: string;
    url?: string;
  }) => void;
  onSessionUpdate?: (data: {
    jobDescription?: string;
    targetRole?: string;
    targetCompany?: string;
    jobUrl?: string;
    extractedKeywords?: ExtractedKeywords;
  }) => void;
  isLoading?: boolean;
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
      warning?: string;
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

export const MutationPanel: Component<MutationPanelProps> = (props) => {
  const theme = () => props.currentTheme();
  const isMobile = useMobile();

  const [jobDescription, setJobDescription] = createSignal('');
  const [targetRole, setTargetRole] = createSignal('');
  const [targetCompany, setTargetCompany] = createSignal('');
  const [jobUrl, setJobUrl] = createSignal('');
  const [error, setError] = createSignal<string | null>(null);
  const [showPaywall, setShowPaywall] = createSignal(false);

  // URL scraping state
  const [isFetchingUrl, setIsFetchingUrl] = createSignal(false);
  const [urlError, setUrlError] = createSignal<string | null>(null);
  const [scrapedJobData, setScrapedJobData] = createSignal<{
    title: string;
    company: string;
    description: string;
  } | null>(null);

  // Keyword extraction preview state
  const [extractedKeywords, setExtractedKeywords] = createSignal<ExtractedKeywords | null>(null);
  const [isExtracting, setIsExtracting] = createSignal(false);
  const [extractionError, setExtractionError] = createSignal<string | null>(null);

  let jdTextareaRef: HTMLTextAreaElement | undefined;

  const canMutate = () => {
    const access = canUseMutation();
    const hasQuota = getMutationsRemaining() > 0;
    return access.allowed && hasQuota;
  };

  // Debounced keyword extraction when job description changes
  let extractionTimeout: ReturnType<typeof setTimeout> | null = null;
  createEffect(() => {
    const text = jobDescription();
    // Clear previous timeout
    if (extractionTimeout) {
      clearTimeout(extractionTimeout);
    }
    // Reset if text is too short
    if (text.trim().length < 150) {
      setExtractedKeywords(null);
      setExtractionError(null);
      return;
    }
    // Debounce extraction by 800ms
    extractionTimeout = setTimeout(async () => {
      setIsExtracting(true);
      setExtractionError(null);
      try {
        const result = await extractKeywords(text, { minLength: 3 });
        setExtractedKeywords(result);
      } catch (err) {
        logger.resume.warn('Keyword extraction preview failed:', err);
        setExtractionError('Could not preview keywords');
        setExtractedKeywords(null);
      } finally {
        setIsExtracting(false);
      }
    }, 800);
  });

  // Debounced session persistence
  let sessionSaveTimeout: ReturnType<typeof setTimeout> | null = null;
  createEffect(() => {
    const jd = jobDescription();
    const role = targetRole();
    const company = targetCompany();
    const url = jobUrl();
    const keywords = extractedKeywords();

    // Clear previous timeout
    if (sessionSaveTimeout) {
      clearTimeout(sessionSaveTimeout);
    }

    // Only save if there's meaningful content
    if (jd.length < 10 && !role && !company) {
      return;
    }

    // Debounce session save by 500ms
    sessionSaveTimeout = setTimeout(() => {
      props.onSessionUpdate?.({
        jobDescription: jd,
        targetRole: role || undefined,
        targetCompany: company || undefined,
        jobUrl: url || undefined,
        extractedKeywords: keywords || undefined,
      });
    }, 500);
  });

  const handleFetchUrl = async () => {
    const url = jobUrl().trim();
    if (!url) {
      setUrlError('Please enter a URL first');
      return;
    }

    setIsFetchingUrl(true);
    setUrlError(null);
    setScrapedJobData(null);

    try {
      const response = await fetch('/api/jobs/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to fetch job description');
      }

      const data = await response.json();
      if (!data.description || data.description.trim().length < 50) {
        throw new Error('Could not extract a valid job description from this URL');
      }

      setScrapedJobData({
        title: data.title || 'Unknown Position',
        company: data.company || 'Unknown Company',
        description: data.description,
      });
    } catch (err) {
      logger.resume.warn('Job URL scrape failed:', err);
      setUrlError(err instanceof Error ? err.message : 'Failed to fetch job description');
      setScrapedJobData(null);
    } finally {
      setIsFetchingUrl(false);
    }
  };

  const handleUseScrapedData = () => {
    const data = scrapedJobData();
    if (!data) return;
    setJobDescription(data.description);
    if (data.title && !targetRole()) {
      setTargetRole(data.title);
    }
    if (data.company && !targetCompany()) {
      setTargetCompany(data.company);
    }
    setScrapedJobData(null);
    setUrlError(null);
  };

  const handleAnalyzeGap = () => {
    setError(null);

    // Save current input state to session before analysis
    props.onSessionUpdate?.({
      jobDescription: jobDescription(),
      targetRole: targetRole() || undefined,
      targetCompany: targetCompany() || undefined,
      jobUrl: jobUrl() || undefined,
      extractedKeywords: extractedKeywords() || undefined,
    });

    // Check access first
    const access = canUseMutation();
    if (!access.allowed) {
      // Show paywall for subscription issues, error for quota issues
      if (access.requiresAuth || access.requiresSubscription) {
        setShowPaywall(true);
        return;
      }
    }

    // Check quota separately
    if (getMutationsRemaining() <= 0) {
      setError('You have reached your mutation limit for this month. Limit resets on the 1st.');
      return;
    }

    // Validation
    if (jobDescription().trim().length < 100) {
      setError('Job description must be at least 100 characters');
      return;
    }

    props.onAnalyzeGap({
      jobDescription: jobDescription(),
      targetRole: targetRole() || undefined,
      targetCompany: targetCompany() || undefined,
      url: jobUrl().trim() || undefined,
    });
  };

  const formatRequirement = (req: StructuredRequirement) => {
    if (req.type === 'years' && req.yearsMin != null) {
      return req.yearsMax != null
        ? `${req.yearsMin}–${req.yearsMax} years`
        : `${req.yearsMin}+ years`;
    }
    if (req.type === 'degree' && req.degreeType) {
      return `${req.degreeType} degree`;
    }
    return req.text;
  };

  return (
    <div
      style={{
        padding: isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
        background: calmTokens.colors.surfaceLight,
        border: `1px solid ${theme().colors.border}`,
        'border-radius': '16px',
      }}
    >
      {/* Header */}
      <div style={{ 'margin-bottom': mobileTokens.spacing.lg }}>
        <h3
          style={{
            margin: '0 0 8px',
            'font-size': '24px',
            color: theme().colors.text,
            'font-family': theme().fonts.heading,
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
          }}
        >
          <MagnifyingGlass width={20} height={20} />
          Analyze Job Fit
        </h3>
        <p
          style={{
            margin: 0,
            'font-size': '14px',
            color: theme().colors.textMuted,
          }}
        >
          Paste a job description or URL to analyze how well your resume matches and identify gaps
        </p>
      </div>

      {/* Job Posting URL */}
      <div style={{ 'margin-bottom': mobileTokens.spacing.lg }}>
        <label
          style={{
            display: 'block',
            'margin-bottom': '8px',
            'font-size': '14px',
            'font-weight': '600',
            color: theme().colors.text,
            'font-family': theme().fonts.body,
          }}
        >
          Job Posting URL (Optional)
        </label>
        <div
          style={{
            display: 'flex',
            'flex-direction': isMobile() ? 'column' : 'row',
            gap: mobileTokens.spacing.md,
          }}
        >
          <input
            type="url"
            value={jobUrl()}
            onInput={(e) => setJobUrl(e.currentTarget.value)}
            placeholder="https://..."
            disabled={props.isLoading || isFetchingUrl()}
            style={{
              flex: 1,
              width: isMobile() ? '100%' : 'auto',
              padding: isMobile() ? mobileTokens.spacing.md : mobileTokens.spacing.lg,
              background: calmTokens.colors.surface,
              border: `1px solid ${theme().colors.border}`,
              'border-radius': '8px',
              color: theme().colors.text,
              'font-family': theme().fonts.body,
              'font-size': '14px',
            }}
          />
          <button
            onClick={handleFetchUrl}
            disabled={props.isLoading || isFetchingUrl() || !jobUrl().trim()}
            onMouseDown={(e) => {
              e.currentTarget.style.opacity = '0.8';
            }}
            onMouseUp={(e) => {
              e.currentTarget.style.opacity = '1';
            }}
            onTouchStart={(e) => {
              e.currentTarget.style.opacity = '0.8';
            }}
            onTouchEnd={(e) => {
              e.currentTarget.style.opacity = '1';
            }}
            style={{
              padding: `${mobileTokens.spacing.md} ${mobileTokens.spacing.lg}`,
              background: theme().gradients.primary,
              border: 'none',
              'border-radius': '8px',
              color: theme().colors.textOnPrimary,
              'font-family': theme().fonts.body,
              'font-size': '14px',
              'font-weight': '600',
              cursor:
                props.isLoading || isFetchingUrl() || !jobUrl().trim() ? 'not-allowed' : 'pointer',
              opacity: isFetchingUrl() ? 0.6 : 1,
              'white-space': 'nowrap',
              'min-height': mobileTokens.touchTargets.minimum,
              width: isMobile() ? '100%' : 'auto',
            }}
          >
            {isFetchingUrl() ? 'Fetching...' : 'Fetch Job Description'}
          </button>
        </div>

        {/* URL Error */}
        <Show when={urlError()}>
          <div
            style={{
              'margin-top': '12px',
              padding: `${mobileTokens.spacing.md} ${mobileTokens.spacing.lg}`,
              background: `${theme().colors.error}20`,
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
            <span>{urlError()}</span>
            <button
              onClick={() => {
                setUrlError(null);
                jdTextareaRef?.focus();
              }}
              onMouseDown={(e) => {
                e.currentTarget.style.opacity = '0.8';
              }}
              onMouseUp={(e) => {
                e.currentTarget.style.opacity = '1';
              }}
              onTouchStart={(e) => {
                e.currentTarget.style.opacity = '0.8';
              }}
              onTouchEnd={(e) => {
                e.currentTarget.style.opacity = '1';
              }}
              style={{
                padding: `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`,
                background: 'transparent',
                border: `1px solid ${theme().colors.error}`,
                'border-radius': '6px',
                color: theme().colors.error,
                'font-family': theme().fonts.body,
                'font-size': '13px',
                'font-weight': '600',
                cursor: 'pointer',
                'white-space': 'nowrap',
                'min-height': mobileTokens.touchTargets.minimum,
              }}
            >
              Paste manually instead
            </button>
          </div>
        </Show>

        {/* Scraped Job Preview */}
        <Show when={scrapedJobData()}>
          {(data) => (
            <div
              style={{
                'margin-top': '12px',
                padding: '16px',
                background: calmTokens.colors.surfaceLight,
                border: `1px solid ${theme().colors.border}`,
                'border-radius': '8px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  'align-items': 'flex-start',
                  'justify-content': 'space-between',
                  gap: '12px',
                }}
              >
                <div style={{ flex: 1, 'min-width': 0 }}>
                  <div
                    style={{
                      'font-size': '14px',
                      'font-weight': '600',
                      color: theme().colors.text,
                      'margin-bottom': '4px',
                    }}
                  >
                    {data().title}
                  </div>
                  <div
                    style={{
                      'font-size': '13px',
                      color: theme().colors.textMuted,
                      'margin-bottom': '8px',
                    }}
                  >
                    {data().company}
                  </div>
                  <div style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
                    {data().description.split(/\s+/).length} words extracted
                  </div>
                </div>
                <button
                  onClick={handleUseScrapedData}
                  onMouseDown={(e) => {
                    e.currentTarget.style.opacity = '0.8';
                  }}
                  onMouseUp={(e) => {
                    e.currentTarget.style.opacity = '1';
                  }}
                  onTouchStart={(e) => {
                    e.currentTarget.style.opacity = '0.8';
                  }}
                  onTouchEnd={(e) => {
                    e.currentTarget.style.opacity = '1';
                  }}
                  style={{
                    padding: `${mobileTokens.spacing.sm} ${mobileTokens.spacing.lg}`,
                    background: theme().gradients.primary,
                    border: 'none',
                    'border-radius': '6px',
                    color: theme().colors.textOnPrimary,
                    'font-family': theme().fonts.body,
                    'font-size': '13px',
                    'font-weight': '600',
                    cursor: 'pointer',
                    'white-space': 'nowrap',
                    'min-height': mobileTokens.touchTargets.minimum,
                  }}
                >
                  Use This
                </button>
              </div>
            </div>
          )}
        </Show>
      </div>

      {/* Job Description Input */}
      <div style={{ 'margin-bottom': mobileTokens.spacing.lg }}>
        <label
          style={{
            display: 'block',
            'margin-bottom': '8px',
            'font-size': '14px',
            'font-weight': '600',
            color: theme().colors.text,
            'font-family': theme().fonts.body,
          }}
        >
          Job Description *
        </label>
        <textarea
          ref={jdTextareaRef}
          value={jobDescription()}
          onInput={(e) => setJobDescription(e.currentTarget.value)}
          placeholder="Paste the full job description here..."
          disabled={props.isLoading}
          style={{
            width: '100%',
            'min-height': '200px',
            padding: isMobile() ? mobileTokens.spacing.md : mobileTokens.spacing.lg,
            background: calmTokens.colors.surface,
            border: `1px solid ${theme().colors.border}`,
            'border-radius': '8px',
            color: theme().colors.text,
            'font-family': theme().fonts.body,
            'font-size': '14px',
            'line-height': '1.6',
            resize: 'vertical',
          }}
        />
        <div
          style={{
            'margin-top': '4px',
            'font-size': '12px',
            color: theme().colors.textMuted,
          }}
        >
          {jobDescription().length} / 100 characters minimum
        </div>

        {/* Keyword Extraction Preview */}
        <Show when={jobDescription().trim().length >= 150}>
          <div
            style={{
              'margin-top': '12px',
              padding: '12px',
              background: calmTokens.colors.surfaceLight,
              border: `1px solid ${theme().colors.border}`,
              'border-radius': '8px',
            }}
          >
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '6px',
                'margin-bottom': '8px',
              }}
            >
              <Sparkle size={16} color={theme().colors.primary} weight="duotone" />
              <span
                style={{
                  'font-size': '13px',
                  'font-weight': '600',
                  color: theme().colors.text,
                }}
              >
                Detected Keywords
              </span>
              <Show when={isExtracting()}>
                <span style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
                  (analyzing...)
                </span>
              </Show>
            </div>

            <Show when={extractionError()}>
              <div style={{ 'font-size': '12px', color: theme().colors.error }}>
                {extractionError()}
              </div>
            </Show>

            <Show when={extractedKeywords()}>
              {(keywords) => (
                <div style={{ display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
                  {/* Skills */}
                  <Show when={keywords().skills.length > 0}>
                    <div>
                      <span
                        style={{
                          'font-size': mobileTokens.fontSize.sm,
                          'font-weight': '600',
                          color: theme().colors.textMuted,
                          'text-transform': 'uppercase',
                          'letter-spacing': '0.5px',
                        }}
                      >
                        Skills
                      </span>
                      <div
                        style={{
                          display: 'flex',
                          'flex-wrap': 'wrap',
                          gap: '6px',
                          'margin-top': '4px',
                        }}
                      >
                        <For each={keywords().skills.slice(0, 8)}>
                          {(skill) => (
                            <span
                              style={{
                                'font-size': '13px',
                                padding: '4px 10px',
                                background: `${theme().colors.primary}15`,
                                color: theme().colors.primary,
                                'border-radius': '4px',
                              }}
                            >
                              {skill}
                            </span>
                          )}
                        </For>
                      </div>
                    </div>
                  </Show>

                  {/* Tools */}
                  <div>
                    <span
                      style={{
                        'font-size': mobileTokens.fontSize.sm,
                        'font-weight': '600',
                        color: theme().colors.textMuted,
                        'text-transform': 'uppercase',
                        'letter-spacing': '0.5px',
                      }}
                    >
                      Tools
                    </span>
                    <div
                      style={{
                        display: 'flex',
                        'flex-wrap': 'wrap',
                        gap: '6px',
                        'margin-top': '4px',
                      }}
                    >
                      <Show
                        when={keywords().tools.length > 0}
                        fallback={
                          <span
                            style={{
                              'font-size': '13px',
                              color: theme().colors.textMuted,
                              'font-style': 'italic',
                            }}
                          >
                            No tools detected
                          </span>
                        }
                      >
                        <For each={keywords().tools.slice(0, 6)}>
                          {(tool) => (
                            <span
                              style={{
                                'font-size': '13px',
                                padding: '4px 10px',
                                background: `${theme().colors.secondary}15`,
                                color: theme().colors.secondary,
                                'border-radius': '4px',
                              }}
                            >
                              {tool}
                            </span>
                          )}
                        </For>
                      </Show>
                    </div>
                  </div>

                  {/* Must Haves */}
                  <Show when={keywords().mustHaves.length > 0}>
                    <div>
                      <span
                        style={{
                          'font-size': mobileTokens.fontSize.sm,
                          'font-weight': '600',
                          color: theme().colors.textMuted,
                          'text-transform': 'uppercase',
                          'letter-spacing': '0.5px',
                        }}
                      >
                        Must Haves
                      </span>
                      <div
                        style={{
                          display: 'flex',
                          'flex-wrap': 'wrap',
                          gap: '6px',
                          'margin-top': '4px',
                        }}
                      >
                        <For each={keywords().mustHaves.slice(0, 5)}>
                          {(req) => {
                            const display = formatRequirement(req);
                            return (
                              <span
                                style={{
                                  'font-size': '13px',
                                  padding: '4px 10px',
                                  background: `${theme().colors.error}15`,
                                  color: theme().colors.error,
                                  'border-radius': '4px',
                                  display: 'flex',
                                  'align-items': 'center',
                                  gap: '6px',
                                }}
                              >
                                <span
                                  style={{
                                    'font-size': mobileTokens.fontSize.xs,
                                    'font-weight': '700',
                                    'text-transform': 'uppercase',
                                    padding: '1px 4px',
                                    background: `${theme().colors.error}30`,
                                    'border-radius': '3px',
                                  }}
                                >
                                  {req.type}
                                </span>
                                {display}
                              </span>
                            );
                          }}
                        </For>
                      </div>
                    </div>
                  </Show>

                  {/* Should Haves */}
                  <Show when={keywords().shouldHaves.length > 0}>
                    <div>
                      <span
                        style={{
                          'font-size': mobileTokens.fontSize.sm,
                          'font-weight': '600',
                          color: theme().colors.textMuted,
                          'text-transform': 'uppercase',
                          'letter-spacing': '0.5px',
                        }}
                      >
                        Should Haves
                      </span>
                      <div
                        style={{
                          display: 'flex',
                          'flex-wrap': 'wrap',
                          gap: '6px',
                          'margin-top': '4px',
                        }}
                      >
                        <For each={keywords().shouldHaves.slice(0, 5)}>
                          {(req) => {
                            const display = formatRequirement(req);
                            return (
                              <span
                                style={{
                                  'font-size': '13px',
                                  padding: '4px 10px',
                                  background: `${theme().colors.warning || '#F59E0B'}15`,
                                  color: theme().colors.warning || '#F59E0B',
                                  'border-radius': '4px',
                                  display: 'flex',
                                  'align-items': 'center',
                                  gap: '6px',
                                }}
                              >
                                <span
                                  style={{
                                    'font-size': mobileTokens.fontSize.xs,
                                    'font-weight': '700',
                                    'text-transform': 'uppercase',
                                    padding: '1px 4px',
                                    background: `${theme().colors.warning || '#F59E0B'}30`,
                                    'border-radius': '3px',
                                  }}
                                >
                                  {req.type}
                                </span>
                                {display}
                              </span>
                            );
                          }}
                        </For>
                      </div>
                    </div>
                  </Show>
                </div>
              )}
            </Show>
          </div>
        </Show>
      </div>

      {/* Optional Context */}
      <Grid columns={1} columnsMd={2} gap="md" style={{ 'margin-bottom': mobileTokens.spacing.lg }}>
        <Col>
          <label
            style={{
              display: 'block',
              'margin-bottom': '8px',
              'font-size': '14px',
              'font-weight': '600',
              color: theme().colors.text,
              'font-family': theme().fonts.body,
            }}
          >
            Target Role (Optional)
          </label>
          <input
            type="text"
            value={targetRole()}
            onInput={(e) => setTargetRole(e.currentTarget.value)}
            placeholder="e.g., Registered Nurse"
            disabled={props.isLoading}
            style={{
              width: '100%',
              padding: isMobile() ? mobileTokens.spacing.md : mobileTokens.spacing.lg,
              background: calmTokens.colors.surface,
              border: `1px solid ${theme().colors.border}`,
              'border-radius': '8px',
              color: theme().colors.text,
              'font-family': theme().fonts.body,
              'font-size': '14px',
            }}
          />
        </Col>
        <Col>
          <label
            style={{
              display: 'block',
              'margin-bottom': '8px',
              'font-size': '14px',
              'font-weight': '600',
              color: theme().colors.text,
              'font-family': theme().fonts.body,
            }}
          >
            Target Company (Optional)
          </label>
          <input
            type="text"
            value={targetCompany()}
            onInput={(e) => setTargetCompany(e.currentTarget.value)}
            placeholder="e.g., City Hospital"
            disabled={props.isLoading}
            style={{
              width: '100%',
              padding: isMobile() ? mobileTokens.spacing.md : mobileTokens.spacing.lg,
              background: calmTokens.colors.surface,
              border: `1px solid ${theme().colors.border}`,
              'border-radius': '8px',
              color: theme().colors.text,
              'font-family': theme().fonts.body,
              'font-size': '14px',
            }}
          />
        </Col>
      </Grid>

      {/* Error Message */}
      <Show when={error()}>
        <div
          style={{
            'margin-bottom': '16px',
            padding: `${mobileTokens.spacing.md} ${mobileTokens.spacing.lg}`,
            background: `${theme().colors.error}20`,
            border: `1px solid ${theme().colors.error}`,
            'border-radius': '8px',
            color: theme().colors.error,
            'font-size': '14px',
          }}
        >
          {error()}
        </div>
      </Show>

      {/* Action Button */}
      <div style={{ display: 'flex', 'align-items': 'center', 'justify-content': 'space-between' }}>
        <button
          onClick={handleAnalyzeGap}
          disabled={props.isLoading || !canMutate()}
          onMouseDown={(e) => {
            e.currentTarget.style.opacity = '0.8';
          }}
          onMouseUp={(e) => {
            e.currentTarget.style.opacity = '1';
          }}
          onTouchStart={(e) => {
            e.currentTarget.style.opacity = '0.8';
          }}
          onTouchEnd={(e) => {
            e.currentTarget.style.opacity = '1';
          }}
          style={{
            padding: `${mobileTokens.spacing.lg} ${mobileTokens.spacing['2xl']}`,
            background: canMutate() ? theme().gradients.primary : theme().colors.border,
            border: 'none',
            'border-radius': '10px',
            color: canMutate() ? theme().colors.textOnPrimary : theme().colors.textMuted,
            'font-family': theme().fonts.body,
            'font-size': '16px',
            'font-weight': '600',
            cursor: props.isLoading || !canMutate() ? 'not-allowed' : 'pointer',
            opacity: props.isLoading ? 0.6 : 1,
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
            'min-height': mobileTokens.touchTargets.minimum,
          }}
        >
          <MagnifyingGlass width={18} height={18} />
          {props.isLoading ? 'Analyzing...' : 'Analyze Gap'}
        </button>
      </div>

      {/* Paywall Modal */}
      <Paywall
        isOpen={showPaywall()}
        onClose={() => setShowPaywall(false)}
        feature="tenure_extras"
        featureName="Gap Analysis"
      />
    </div>
  );
};
