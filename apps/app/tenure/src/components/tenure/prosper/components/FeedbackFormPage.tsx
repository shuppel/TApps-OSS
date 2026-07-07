/**
 * FeedbackFormPage - Public feedback submission form
 *
 * Accessible at /feedback/:code without authentication.
 * External reviewers use a 6-digit access code to submit
 * performance feedback. Styled with Tenure's maximalist design.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createEffect, Show, For } from 'solid-js';
import { useParams } from '@tanstack/solid-router';
import { logger } from '@shared/auth'
import { Grid, Col } from '@shared/ui'

const log = logger.create('FeedbackForm');

// ============================================================================
// TYPES
// ============================================================================

interface FeedbackContext {
  cycleName: string;
  periodStart: string;
  periodEnd: string;
  questions: Array<{
    id: string;
    text: string;
    category: string;
    isRequired: boolean;
  }>;
  requestorName?: string;
  source: string;
}

interface FormData {
  submitterName: string;
  submitterEmail: string;
  relationship: string;
  isAnonymous: boolean;
  ratings: Record<string, number>;
  responses: Record<string, string>;
  strengths: string;
  areasForImprovement: string;
  additionalComments: string;
}

type PageState =
  | 'loading'
  | 'code_entry'
  | 'unlocking'
  | 'form'
  | 'submitted'
  | 'error'
  | 'expired';

// ============================================================================
// THEME TOKENS (Tenure purple, maximalist)
// ============================================================================

const theme = {
  colors: {
    primary: '#9333EA',
    primaryLight: '#A855F7',
    primaryDark: '#7C3AED',
    background: '#FAFAF9',
    surface: '#FFFFFF',
    text: '#1F2937',
    textMuted: '#6B7280',
    textLight: '#9CA3AF',
    border: '#E5E7EB',
    success: '#10B981',
    successBg: '#ECFDF5',
    error: '#EF4444',
    errorBg: '#FEF2F2',
    warningBg: '#FFFBEB',
    warning: '#F59E0B',
  },
  fonts: {
    heading: "'Playfair Display', Georgia, serif",
    body: "'Space Grotesk', system-ui, sans-serif",
  },
};

// ============================================================================
// RATING COMPONENT
// ============================================================================

const RatingInput: Component<{
  label: string;
  value: number;
  onChange: (value: number) => void;
}> = (props) => {
  return (
    <div style={{ 'margin-bottom': '16px' }}>
      <label
        style={{
          display: 'block',
          'font-size': '14px',
          'font-weight': '500',
          color: theme.colors.text,
          'margin-bottom': '8px',
          'font-family': theme.fonts.body,
        }}
      >
        {props.label}
      </label>
      <div style={{ display: 'flex', gap: '8px' }}>
        <For each={[1, 2, 3, 4, 5]}>
          {(rating) => (
            <button
              type="button"
              onClick={() => props.onChange(rating)}
              style={{
                width: '44px',
                height: '44px',
                'border-radius': '10px',
                border:
                  props.value === rating
                    ? `2px solid ${theme.colors.primary}`
                    : `1px solid ${theme.colors.border}`,
                background:
                  props.value === rating ? `${theme.colors.primary}15` : theme.colors.surface,
                color: props.value === rating ? theme.colors.primary : theme.colors.textMuted,
                'font-weight': props.value === rating ? '700' : '500',
                'font-size': '16px',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                'font-family': theme.fonts.body,
              }}
            >
              {rating}
            </button>
          )}
        </For>
        <span
          style={{
            'font-size': '12px',
            color: theme.colors.textLight,
            'align-self': 'center',
            'margin-left': '4px',
          }}
        >
          {props.value === 0
            ? ''
            : props.value <= 2
              ? 'Needs work'
              : props.value <= 3
                ? 'Adequate'
                : props.value === 4
                  ? 'Strong'
                  : 'Exceptional'}
        </span>
      </div>
    </div>
  );
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const FeedbackFormPage: Component = () => {
  const params = useParams<{ token: string }>();

  const [pageState, setPageState] = createSignal<PageState>('loading');
  const [feedbackContext, setFeedbackContext] = createSignal<FeedbackContext | null>(null);
  const [errorMessage, setErrorMessage] = createSignal('');
  const [isSubmitting, setIsSubmitting] = createSignal(false);
  const [accessCode, setAccessCode] = createSignal('');
  const [codeError, setCodeError] = createSignal('');

  // Form state
  const [formData, setFormData] = createSignal<FormData>({
    submitterName: '',
    submitterEmail: '',
    relationship: '',
    isAnonymous: false,
    ratings: {},
    responses: {},
    strengths: '',
    areasForImprovement: '',
    additionalComments: '',
  });

  // Step 1: Check if the feedback request exists and is valid
  createEffect(() => {
    const token = params.token;
    if (!token) {
      setErrorMessage('No feedback link provided');
      setPageState('error');
      return;
    }

    (async () => {
      try {
        const response = await fetch(`/api/feedback/${token}`);
        const data = await response.json();

        if (!response.ok) {
          if (response.status === 410) {
            setPageState('expired');
            return;
          }
          if (response.status === 409) {
            setPageState('submitted');
            return;
          }
          setErrorMessage(data.error || 'Failed to load feedback form');
          setPageState('error');
          return;
        }

        // Request exists and is valid — show code entry screen
        setPageState('code_entry');
      } catch (error) {
        log.error('Failed to check feedback request', error);
        setErrorMessage('Unable to connect to the server. Please try again later.');
        setPageState('error');
      }
    })();
  });

  // Step 2: Unlock the form with access code
  const handleUnlock = async () => {
    const token = params.token;
    const code = accessCode().toUpperCase().trim();

    if (!code || code.length !== 6) {
      setCodeError('Please enter a 6-character access code');
      return;
    }

    setCodeError('');
    setPageState('unlocking');

    try {
      const response = await fetch(`/api/feedback/${token}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessCode: code }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 403) {
          setCodeError('Invalid access code. Please check the code from your email.');
          setPageState('code_entry');
          return;
        }
        if (response.status === 410) {
          setPageState('expired');
          return;
        }
        if (response.status === 409) {
          setPageState('submitted');
          return;
        }
        setCodeError(data.error || 'Failed to unlock form');
        setPageState('code_entry');
        return;
      }

      setFeedbackContext(data.context);
      setAccessCode(code); // Store for submission
      setPageState('form');
    } catch (error) {
      log.error('Failed to unlock feedback form', error);
      setCodeError('Unable to connect to the server. Please try again.');
      setPageState('code_entry');
    }
  };

  const updateFormField = <K extends keyof FormData>(field: K, value: FormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const updateRating = (key: string, value: number) => {
    setFormData((prev) => ({
      ...prev,
      ratings: { ...prev.ratings, [key]: value },
    }));
  };

  const updateResponse = (questionId: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      responses: { ...prev.responses, [questionId]: value },
    }));
  };

  const handleSubmit = async (e: globalThis.Event) => {
    e.preventDefault();
    const data = formData();
    const ctx = feedbackContext();

    if (!ctx) return;

    // Validate required questions
    for (const q of ctx.questions) {
      if (q.isRequired && !data.responses[q.id]?.trim()) {
        setErrorMessage(`Please answer the required question: "${q.text}"`);
        return;
      }
    }

    if (!data.strengths.trim() && !data.areasForImprovement.trim()) {
      setErrorMessage('Please provide at least strengths or areas for improvement');
      return;
    }

    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/feedback/${params.token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, accessCode: accessCode() }),
      });

      const result = await response.json();

      if (!response.ok) {
        setErrorMessage(result.error || 'Failed to submit feedback');
        setIsSubmitting(false);
        return;
      }

      setPageState('submitted');
    } catch (error) {
      log.error('Failed to submit feedback', error);
      setErrorMessage('Network error. Please try again.');
      setIsSubmitting(false);
    }
  };

  const getSourceLabel = (source: string): string => {
    switch (source) {
      case 'manager':
        return 'Manager';
      case 'peer':
        return 'Peer';
      case 'direct-report':
        return 'Direct Report';
      case 'other':
        return 'Other';
      default:
        return source;
    }
  };

  // Shared styles
  const inputStyle = () => ({
    width: '100%',
    padding: '12px 14px',
    background: theme.colors.surface,
    border: `1px solid ${theme.colors.border}`,
    'border-radius': '10px',
    color: theme.colors.text,
    'font-family': theme.fonts.body,
    'font-size': '14px',
    'box-sizing': 'border-box' as const,
    transition: 'border-color 0.15s ease',
  });

  const textareaStyle = () => ({
    ...inputStyle(),
    'min-height': '100px',
    resize: 'vertical' as const,
    'line-height': '1.5',
  });

  const labelStyle = () => ({
    display: 'block',
    'font-size': '14px',
    'font-weight': '600',
    color: theme.colors.text,
    'margin-bottom': '6px',
    'font-family': theme.fonts.body,
  });

  return (
    <div
      style={{
        'min-height': '100vh',
        background: theme.colors.background,
        'font-family': theme.fonts.body,
      }}
    >
      {/* Header */}
      <header
        style={{
          background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.primaryDark})`,
          padding: '32px 24px',
          'text-align': 'center',
          color: 'white',
        }}
      >
        <h1
          style={{
            margin: '0 0 4px',
            'font-family': theme.fonts.heading,
            'font-size': '28px',
            'font-weight': '700',
          }}
        >
          Performance Feedback
        </h1>
        <p style={{ margin: 0, 'font-size': '14px', opacity: 0.8 }}>
          via Tenure by Thoughtful App Co.
        </p>
      </header>

      <main
        style={{
          'max-width': '640px',
          margin: '0 auto',
          padding: '32px 20px 80px',
        }}
      >
        {/* LOADING */}
        <Show when={pageState() === 'loading'}>
          <div style={{ 'text-align': 'center', padding: '60px 0' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                border: `3px solid ${theme.colors.border}`,
                'border-top-color': theme.colors.primary,
                'border-radius': '50%',
                animation: 'spin 0.8s linear infinite',
                margin: '0 auto 16px',
              }}
            />
            <p style={{ color: theme.colors.textMuted, 'font-size': '15px' }}>
              Loading feedback form...
            </p>
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        </Show>

        {/* CODE ENTRY / UNLOCKING */}
        <Show when={pageState() === 'code_entry' || pageState() === 'unlocking'}>
          <div
            style={{
              'max-width': '420px',
              margin: '0 auto',
            }}
          >
            <div
              style={{
                background: theme.colors.surface,
                border: `1px solid ${theme.colors.border}`,
                'border-radius': '16px',
                padding: '40px 32px',
                'text-align': 'center',
                'box-shadow': '0 4px 24px rgba(0, 0, 0, 0.06)',
              }}
            >
              {/* Lock Icon */}
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  'border-radius': '50%',
                  background: `${theme.colors.primary}15`,
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  margin: '0 auto 20px',
                }}
              >
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={theme.colors.primary}
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </div>

              <h2
                style={{
                  margin: '0 0 8px',
                  'font-family': theme.fonts.heading,
                  'font-size': '22px',
                  color: theme.colors.text,
                }}
              >
                Enter Access Code
              </h2>
              <p
                style={{
                  margin: '0 0 28px',
                  'font-size': '14px',
                  color: theme.colors.textMuted,
                  'line-height': '1.5',
                }}
              >
                Enter the 6-digit code from your email invitation to access this feedback form.
              </p>

              {/* Code Input */}
              <input
                type="text"
                value={accessCode()}
                onInput={(e) => {
                  const val = e.currentTarget.value
                    .toUpperCase()
                    .replace(/[^A-Z2-9]/g, '')
                    .slice(0, 6);
                  setAccessCode(val);
                  setCodeError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && accessCode().length === 6) {
                    handleUnlock();
                  }
                }}
                placeholder="ABC123"
                maxLength={6}
                autocomplete="off"
                style={{
                  width: '100%',
                  padding: '16px',
                  'text-align': 'center',
                  'font-size': '28px',
                  'font-weight': '700',
                  'font-family': "'Courier New', monospace",
                  'letter-spacing': '8px',
                  background: theme.colors.background,
                  border: `2px solid ${codeError() ? theme.colors.error : theme.colors.border}`,
                  'border-radius': '12px',
                  color: theme.colors.text,
                  'box-sizing': 'border-box',
                  outline: 'none',
                  transition: 'border-color 0.15s ease',
                }}
                onFocus={(e) => {
                  if (!codeError()) {
                    e.currentTarget.style.borderColor = theme.colors.primary;
                  }
                }}
                onBlur={(e) => {
                  if (!codeError()) {
                    e.currentTarget.style.borderColor = theme.colors.border;
                  }
                }}
              />

              {/* Code Error */}
              <Show when={codeError()}>
                <p
                  style={{
                    'margin-top': '10px',
                    'margin-bottom': '0',
                    'font-size': '13px',
                    color: theme.colors.error,
                  }}
                >
                  {codeError()}
                </p>
              </Show>

              {/* Unlock Button */}
              <button
                onClick={handleUnlock}
                disabled={accessCode().length !== 6 || pageState() === 'unlocking'}
                style={{
                  'margin-top': '20px',
                  width: '100%',
                  padding: '14px',
                  background:
                    accessCode().length === 6 && pageState() !== 'unlocking'
                      ? theme.colors.primary
                      : theme.colors.border,
                  color:
                    accessCode().length === 6 && pageState() !== 'unlocking'
                      ? '#FFFFFF'
                      : theme.colors.textMuted,
                  border: 'none',
                  'border-radius': '10px',
                  'font-size': '16px',
                  'font-weight': '600',
                  'font-family': theme.fonts.body,
                  cursor:
                    accessCode().length === 6 && pageState() !== 'unlocking'
                      ? 'pointer'
                      : 'not-allowed',
                  transition: 'all 0.15s ease',
                }}
              >
                {pageState() === 'unlocking' ? 'Verifying...' : 'Unlock Form'}
              </button>

              <p
                style={{
                  'margin-top': '20px',
                  'margin-bottom': '0',
                  'font-size': '12px',
                  color: theme.colors.textLight,
                  'line-height': '1.5',
                }}
              >
                The access code was sent to your email. If you don't have it, please contact the
                person who requested your feedback.
              </p>
            </div>
          </div>
        </Show>

        {/* EXPIRED */}
        <Show when={pageState() === 'expired'}>
          <div
            style={{
              background: theme.colors.warningBg,
              border: `1px solid ${theme.colors.warning}40`,
              'border-radius': '12px',
              padding: '32px',
              'text-align': 'center',
            }}
          >
            <h2
              style={{
                margin: '0 0 12px',
                color: theme.colors.warning,
                'font-family': theme.fonts.heading,
                'font-size': '22px',
              }}
            >
              Link Expired
            </h2>
            <p style={{ margin: 0, color: theme.colors.text, 'line-height': '1.6' }}>
              This feedback request has expired. Please ask the person who sent it to resend a new
              link.
            </p>
          </div>
        </Show>

        {/* ALREADY SUBMITTED */}
        <Show when={pageState() === 'submitted'}>
          <div
            style={{
              background: theme.colors.successBg,
              border: `1px solid ${theme.colors.success}40`,
              'border-radius': '12px',
              padding: '32px',
              'text-align': 'center',
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                'border-radius': '50%',
                background: `${theme.colors.success}20`,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                margin: '0 auto 16px',
              }}
            >
              <svg
                width="32"
                height="32"
                viewBox="0 0 24 24"
                fill="none"
                stroke={theme.colors.success}
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <h2
              style={{
                margin: '0 0 12px',
                color: theme.colors.success,
                'font-family': theme.fonts.heading,
                'font-size': '22px',
              }}
            >
              Thank You!
            </h2>
            <p style={{ margin: 0, color: theme.colors.text, 'line-height': '1.6' }}>
              Your feedback has been submitted successfully. You can close this page.
            </p>
          </div>
        </Show>

        {/* ERROR */}
        <Show when={pageState() === 'error'}>
          <div
            style={{
              background: theme.colors.errorBg,
              border: `1px solid ${theme.colors.error}40`,
              'border-radius': '12px',
              padding: '32px',
              'text-align': 'center',
            }}
          >
            <h2
              style={{
                margin: '0 0 12px',
                color: theme.colors.error,
                'font-family': theme.fonts.heading,
                'font-size': '22px',
              }}
            >
              Unable to Load
            </h2>
            <p style={{ margin: 0, color: theme.colors.text, 'line-height': '1.6' }}>
              {errorMessage() || 'Something went wrong. Please check your link and try again.'}
            </p>
          </div>
        </Show>

        {/* FORM */}
        <Show when={pageState() === 'form' && feedbackContext()}>
          {(() => {
            const ctx = feedbackContext()!;
            return (
              <form onSubmit={handleSubmit}>
                {/* Context Card */}
                <div
                  style={{
                    background: theme.colors.surface,
                    'border-radius': '12px',
                    border: `1px solid ${theme.colors.border}`,
                    padding: '24px',
                    'margin-bottom': '24px',
                  }}
                >
                  <Show when={ctx.requestorName}>
                    <p
                      style={{
                        margin: '0 0 8px',
                        'font-size': '15px',
                        color: theme.colors.textMuted,
                      }}
                    >
                      Providing <strong>{getSourceLabel(ctx.source)}</strong> feedback for:
                    </p>
                    <h2
                      style={{
                        margin: '0 0 12px',
                        'font-family': theme.fonts.heading,
                        'font-size': '24px',
                        color: theme.colors.text,
                      }}
                    >
                      {ctx.requestorName}
                    </h2>
                  </Show>
                  <p style={{ margin: 0, 'font-size': '14px', color: theme.colors.textMuted }}>
                    <strong>{ctx.cycleName}</strong> &mdash; {ctx.periodStart} to {ctx.periodEnd}
                  </p>
                </div>

                {/* Anonymous Toggle */}
                <div
                  style={{
                    background: theme.colors.surface,
                    'border-radius': '12px',
                    border: `1px solid ${theme.colors.border}`,
                    padding: '24px',
                    'margin-bottom': '24px',
                  }}
                >
                  <h3
                    style={{
                      margin: '0 0 16px',
                      'font-family': theme.fonts.heading,
                      'font-size': '18px',
                      color: theme.colors.text,
                    }}
                  >
                    Your Information
                  </h3>

                  <label
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '10px',
                      cursor: 'pointer',
                      'margin-bottom': '16px',
                      'font-size': '14px',
                      color: theme.colors.text,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={formData().isAnonymous}
                      onChange={(e) => updateFormField('isAnonymous', e.currentTarget.checked)}
                      style={{
                        'accent-color': theme.colors.primary,
                        width: '18px',
                        height: '18px',
                      }}
                    />
                    Submit anonymously
                  </label>

                  <Show when={!formData().isAnonymous}>
                    <Grid columns={1} columnsMd={2} gap="md" style={{ 'margin-bottom': '16px' }}>
                      <Col>
                        <label style={labelStyle()}>Your Name</label>
                        <input
                          type="text"
                          value={formData().submitterName}
                          onInput={(e) => updateFormField('submitterName', e.currentTarget.value)}
                          placeholder="Jane Smith"
                          style={inputStyle()}
                        />
                      </Col>
                      <Col>
                        <label style={labelStyle()}>Your Email (optional)</label>
                        <input
                          type="email"
                          value={formData().submitterEmail}
                          onInput={(e) => updateFormField('submitterEmail', e.currentTarget.value)}
                          placeholder="jane@example.com"
                          style={inputStyle()}
                        />
                      </Col>
                    </Grid>
                  </Show>

                  <div>
                    <label style={labelStyle()}>Your Relationship</label>
                    <input
                      type="text"
                      value={formData().relationship}
                      onInput={(e) => updateFormField('relationship', e.currentTarget.value)}
                      placeholder="e.g., Worked together on Project X for 2 years"
                      style={inputStyle()}
                    />
                  </div>
                </div>

                {/* Skill Ratings */}
                <div
                  style={{
                    background: theme.colors.surface,
                    'border-radius': '12px',
                    border: `1px solid ${theme.colors.border}`,
                    padding: '24px',
                    'margin-bottom': '24px',
                  }}
                >
                  <h3
                    style={{
                      margin: '0 0 4px',
                      'font-family': theme.fonts.heading,
                      'font-size': '18px',
                      color: theme.colors.text,
                    }}
                  >
                    Skill Ratings
                  </h3>
                  <p
                    style={{
                      margin: '0 0 20px',
                      'font-size': '13px',
                      color: theme.colors.textMuted,
                    }}
                  >
                    Rate from 1 (needs improvement) to 5 (exceptional). Skip any you cannot assess.
                  </p>

                  <RatingInput
                    label="Technical Skills"
                    value={formData().ratings.technicalSkills || 0}
                    onChange={(v) => updateRating('technicalSkills', v)}
                  />
                  <RatingInput
                    label="Communication"
                    value={formData().ratings.communication || 0}
                    onChange={(v) => updateRating('communication', v)}
                  />
                  <RatingInput
                    label="Leadership"
                    value={formData().ratings.leadership || 0}
                    onChange={(v) => updateRating('leadership', v)}
                  />
                  <RatingInput
                    label="Problem Solving"
                    value={formData().ratings.problemSolving || 0}
                    onChange={(v) => updateRating('problemSolving', v)}
                  />
                  <RatingInput
                    label="Collaboration"
                    value={formData().ratings.collaboration || 0}
                    onChange={(v) => updateRating('collaboration', v)}
                  />
                  <RatingInput
                    label="Initiative"
                    value={formData().ratings.initiative || 0}
                    onChange={(v) => updateRating('initiative', v)}
                  />
                </div>

                {/* Custom Questions */}
                <Show when={ctx.questions.length > 0}>
                  <div
                    style={{
                      background: theme.colors.surface,
                      'border-radius': '12px',
                      border: `1px solid ${theme.colors.border}`,
                      padding: '24px',
                      'margin-bottom': '24px',
                    }}
                  >
                    <h3
                      style={{
                        margin: '0 0 20px',
                        'font-family': theme.fonts.heading,
                        'font-size': '18px',
                        color: theme.colors.text,
                      }}
                    >
                      Questions
                    </h3>

                    <For each={ctx.questions}>
                      {(question) => (
                        <div style={{ 'margin-bottom': '20px' }}>
                          <label style={labelStyle()}>
                            {question.text}
                            <Show when={question.isRequired}>
                              <span style={{ color: theme.colors.error }}> *</span>
                            </Show>
                          </label>
                          <textarea
                            value={formData().responses[question.id] || ''}
                            onInput={(e) => updateResponse(question.id, e.currentTarget.value)}
                            placeholder="Your response..."
                            style={textareaStyle()}
                          />
                        </div>
                      )}
                    </For>
                  </div>
                </Show>

                {/* Free-form Feedback */}
                <div
                  style={{
                    background: theme.colors.surface,
                    'border-radius': '12px',
                    border: `1px solid ${theme.colors.border}`,
                    padding: '24px',
                    'margin-bottom': '24px',
                  }}
                >
                  <h3
                    style={{
                      margin: '0 0 20px',
                      'font-family': theme.fonts.heading,
                      'font-size': '18px',
                      color: theme.colors.text,
                    }}
                  >
                    Overall Feedback
                  </h3>

                  <div style={{ 'margin-bottom': '20px' }}>
                    <label style={labelStyle()}>
                      Strengths <span style={{ color: theme.colors.error }}>*</span>
                    </label>
                    <textarea
                      value={formData().strengths}
                      onInput={(e) => updateFormField('strengths', e.currentTarget.value)}
                      placeholder="What does this person do well? What are their key strengths?"
                      style={textareaStyle()}
                    />
                  </div>

                  <div style={{ 'margin-bottom': '20px' }}>
                    <label style={labelStyle()}>
                      Areas for Improvement <span style={{ color: theme.colors.error }}>*</span>
                    </label>
                    <textarea
                      value={formData().areasForImprovement}
                      onInput={(e) => updateFormField('areasForImprovement', e.currentTarget.value)}
                      placeholder="What areas could this person develop or improve?"
                      style={textareaStyle()}
                    />
                  </div>

                  <div>
                    <label style={labelStyle()}>Additional Comments (optional)</label>
                    <textarea
                      value={formData().additionalComments}
                      onInput={(e) => updateFormField('additionalComments', e.currentTarget.value)}
                      placeholder="Any other feedback, context, or suggestions..."
                      style={textareaStyle()}
                    />
                  </div>
                </div>

                {/* Error Message */}
                <Show when={errorMessage()}>
                  <div
                    style={{
                      background: theme.colors.errorBg,
                      border: `1px solid ${theme.colors.error}40`,
                      'border-radius': '10px',
                      padding: '12px 16px',
                      'margin-bottom': '20px',
                      color: theme.colors.error,
                      'font-size': '14px',
                    }}
                  >
                    {errorMessage()}
                  </div>
                </Show>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isSubmitting()}
                  style={{
                    width: '100%',
                    padding: '16px',
                    background: isSubmitting() ? theme.colors.textMuted : theme.colors.primary,
                    color: '#FFFFFF',
                    border: 'none',
                    'border-radius': '12px',
                    'font-size': '16px',
                    'font-weight': '700',
                    'font-family': theme.fonts.body,
                    cursor: isSubmitting() ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s ease',
                  }}
                >
                  {isSubmitting() ? 'Submitting...' : 'Submit Feedback'}
                </button>

                <p
                  style={{
                    'text-align': 'center',
                    'margin-top': '16px',
                    'font-size': '13px',
                    color: theme.colors.textLight,
                    'line-height': '1.5',
                  }}
                >
                  Your feedback is encrypted and will only be shared with the person who requested
                  it.
                  <Show when={formData().isAnonymous}> Your identity will not be revealed.</Show>
                </p>
              </form>
            );
          })()}
        </Show>
      </main>

      {/* Footer */}
      <footer
        style={{
          'text-align': 'center',
          padding: '20px',
          'border-top': `1px solid ${theme.colors.border}`,
          'font-size': '12px',
          color: theme.colors.textLight,
        }}
      >
        Tenure by{' '}
        <a
          href="https://thoughtfulapp.co"
          style={{ color: theme.colors.primary, 'text-decoration': 'none' }}
          target="_blank"
          rel="noopener noreferrer"
        >
          Thoughtful App Co.
        </a>{' '}
        &mdash; Career tools that care.
      </footer>
    </div>
  );
};

export default FeedbackFormPage;
