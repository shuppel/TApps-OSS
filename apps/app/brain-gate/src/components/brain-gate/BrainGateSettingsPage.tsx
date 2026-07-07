/**
 * Brain Gate Settings Page
 *
 * Allows authenticated users with brain_gate or taco_club subscriptions
 * to request a deletion code. The code is rendered on a <canvas> element
 * so it cannot be selected, copied, or read by screen-readers — the user
 * must manually type all 50 characters into the Brain Gate browser extension
 * to unlock its settings page (e.g. to disable blocking or uninstall).
 *
 * Route: /brain-gate/settings
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, onCleanup } from 'solid-js';
import { useNavigate } from '@tanstack/solid-router';
import { useAuth } from '@shared/auth';
import { getAuthHeaders } from '@shared/auth';
import { LoginModal } from '@shared/auth';
import { AppMenuTrigger } from '@shared/auth';
import { BrainGateLogo } from './BrainGateLogo';
import { logger } from '@shared/auth';

// ============================================================================
// DESIGN TOKENS - Brain Gate Brand (Nightfall + Papermorphic)
// ============================================================================

const tokens = {
  colors: {
    background: '#0D0F0D', // Deep Charcoal
    surface: '#151815', // Paper Warm
    surfaceElevated: '#1C1F1C', // Paper Sepia
    border: '#353835', // Ink Faint
    text: {
      primary: '#F0F4EF', // Porcelain
      secondary: '#E0E4DF', // Ink Dark
      muted: '#808580', // Ink Light
    },
    brand: {
      primary: '#D84727', // Burnt Tangerine
      primaryHover: '#E85A3A',
      secondary: '#FFB30F', // Amber Flame
      success: '#1D9E5C', // Turf Green
    },
    status: {
      success: '#1D9E5C',
      warning: '#F59E0B',
      error: '#EF4444',
    },
  },
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '32px',
    xxl: '48px',
  },
  radius: {
    sm: '6px',
    md: '8px',
    lg: '12px',
    xl: '16px',
  },
  font: {
    family: "'Inter', 'Helvetica Neue', Helvetica, Arial, system-ui, sans-serif",
    brandFamily: "'Shupp', 'DM Sans', system-ui, sans-serif",
    monoFamily: "'JetBrains Mono', 'SF Mono', 'Fira Code', 'Consolas', monospace",
    sizes: {
      xs: '12px',
      sm: '14px',
      base: '16px',
      lg: '20px',
      xl: '24px',
      xxl: '32px',
      xxxl: '48px',
    },
    weights: {
      normal: '400',
      medium: '500',
      semibold: '600',
      bold: '700',
    },
  },
};

// ============================================================================
// TYPES
// ============================================================================

interface DeletionCodeResponse {
  codeId: string;
  code: string;
  expiresAt: number;
  expiresInMinutes: number;
}

// ============================================================================
// CANVAS RENDERER
// ============================================================================

/**
 * Renders a deletion code onto a canvas element so the text cannot be
 * selected, copied, or extracted via the DOM. The canvas is styled to
 * look integrated with the page.
 */
function renderCodeOnCanvas(canvas: HTMLCanvasElement, code: string): void {
  const dpr = window.devicePixelRatio || 1;

  // Layout: 5 rows of 10 characters, monospace
  const charWidth = 22;
  const charHeight = 32;
  const charsPerRow = 10;
  const rows = Math.ceil(code.length / charsPerRow);
  const paddingX = 24;
  const paddingY = 20;
  const rowGap = 8;

  const canvasWidth = paddingX * 2 + charsPerRow * charWidth;
  const canvasHeight = paddingY * 2 + rows * charHeight + (rows - 1) * rowGap;

  canvas.width = canvasWidth * dpr;
  canvas.height = canvasHeight * dpr;
  canvas.style.width = `${canvasWidth}px`;
  canvas.style.height = `${canvasHeight}px`;

  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);

  // Background - surfaceElevated
  ctx.fillStyle = tokens.colors.surfaceElevated;
  ctx.beginPath();
  ctx.roundRect(0, 0, canvasWidth, canvasHeight, 10);
  ctx.fill();

  // Subtle border
  ctx.strokeStyle = tokens.colors.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(0.5, 0.5, canvasWidth - 1, canvasHeight - 1, 10);
  ctx.stroke();

  // Character rendering
  ctx.font = `18px ${tokens.font.monoFamily}`;
  ctx.textBaseline = 'middle';

  for (let i = 0; i < code.length; i++) {
    const row = Math.floor(i / charsPerRow);
    const col = i % charsPerRow;
    const x = paddingX + col * charWidth;
    const y = paddingY + row * (charHeight + rowGap) + charHeight / 2;

    // Alternate character colors for readability (primary/secondary text)
    ctx.fillStyle = i % 2 === 0 ? tokens.colors.text.primary : tokens.colors.text.secondary;
    ctx.fillText(code[i], x, y);
  }

  // Row separators (subtle lines between rows)
  ctx.strokeStyle = tokens.colors.border;
  ctx.lineWidth = 1;
  for (let row = 1; row < rows; row++) {
    const y = paddingY + row * (charHeight + rowGap) - rowGap / 2;
    ctx.beginPath();
    ctx.moveTo(paddingX, y);
    ctx.lineTo(canvasWidth - paddingX, y);
    ctx.stroke();
  }
}

// ============================================================================
// COMPONENT
// ============================================================================

export const BrainGateSettingsPage: Component = () => {
  const auth = useAuth();
  const navigate = useNavigate();

  const [showLogin, setShowLogin] = createSignal(false);
  const [loading, setLoading] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [codeData, setCodeData] = createSignal<DeletionCodeResponse | null>(null);
  const [countdown, setCountdown] = createSignal<string>('');

  let canvasRef: HTMLCanvasElement | undefined;
  let countdownTimer: ReturnType<typeof setInterval> | undefined;

  onCleanup(() => {
    if (countdownTimer) clearInterval(countdownTimer);
  });

  // Start countdown timer when code is generated
  function startCountdown(expiresAt: number): void {
    if (countdownTimer) clearInterval(countdownTimer);

    const update = () => {
      const remaining = expiresAt - Date.now();
      if (remaining <= 0) {
        setCountdown('Expired');
        setCodeData(null);
        if (countdownTimer) clearInterval(countdownTimer);
        return;
      }
      const minutes = Math.floor(remaining / 60_000);
      const seconds = Math.floor((remaining % 60_000) / 1000);
      setCountdown(`${minutes}:${seconds.toString().padStart(2, '0')}`);
    };

    update();
    countdownTimer = setInterval(update, 1000);
  }

  async function requestCode(): Promise<void> {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/brain-gate/request-deletion-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.code === 'SUBSCRIPTION_REQUIRED') {
          setError('You need a Brain Gate subscription or TACo Club membership.');
        } else if (data.code === 'RATE_LIMITED') {
          setError(data.error || 'Too many requests. Try again later.');
        } else {
          setError(data.error || 'Failed to generate code.');
        }
        return;
      }

      setCodeData(data as DeletionCodeResponse);
      startCountdown(data.expiresAt);

      // Render the code on canvas after DOM update
      requestAnimationFrame(() => {
        if (canvasRef && data.code) {
          renderCodeOnCanvas(canvasRef, data.code);
        }
      });
    } catch (err) {
      setError('Network error. Please try again.');
      logger.create('BrainGate').error('Deletion code request failed', err);
    } finally {
      setLoading(false);
    }
  }

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <div
      style={{
        'min-height': '100vh',
        background: tokens.colors.background,
        color: tokens.colors.text.primary,
        'font-family': tokens.font.family,
      }}
    >
      {/* Header - Consistent with BrainGateApp pattern (logo wrapped in AppMenuTrigger) */}
      <header
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          padding: tokens.spacing.lg,
          'border-bottom': `1px solid ${tokens.colors.border}`,
          background: tokens.colors.surface,
        }}
      >
        {/* Left: Logo wrapped in AppMenuTrigger (click logo to open app menu) */}
        <AppMenuTrigger>
          <div style={{ cursor: 'pointer' }}>
            <BrainGateLogo size={48} withText={true} subtitle="Extension Settings" />
          </div>
        </AppMenuTrigger>

        {/* Right: Back button */}
        <button
          onClick={() => navigate({ to: '/braingate' })}
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: tokens.spacing.sm,
            background: 'transparent',
            border: `1px solid ${tokens.colors.border}`,
            'border-radius': tokens.radius.md,
            color: tokens.colors.text.secondary,
            cursor: 'pointer',
            padding: `${tokens.spacing.sm} ${tokens.spacing.md}`,
            'font-size': tokens.font.sizes.sm,
            'font-family': tokens.font.family,
            transition: 'all 0.2s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = tokens.colors.brand.primary;
            e.currentTarget.style.color = tokens.colors.text.primary;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = tokens.colors.border;
            e.currentTarget.style.color = tokens.colors.text.secondary;
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Back
        </button>
      </header>

      {/* Main Content */}
      <main
        style={{
          'max-width': '640px',
          margin: '0 auto',
          padding: tokens.spacing.xl,
        }}
      >
        {/* Auth gate */}
        <Show
          when={auth.isAuthenticated()}
          fallback={
            <div
              style={{
                background: tokens.colors.surface,
                border: `1px solid ${tokens.colors.border}`,
                'border-radius': tokens.radius.lg,
                padding: tokens.spacing.xl,
                'text-align': 'center',
              }}
            >
              <svg
                width="48"
                height="48"
                viewBox="0 0 24 24"
                fill="none"
                stroke={tokens.colors.text.muted}
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                style={{ 'margin-bottom': tokens.spacing.md }}
              >
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              <h2
                style={{
                  margin: `0 0 ${tokens.spacing.sm}`,
                  'font-size': tokens.font.sizes.lg,
                  'font-weight': tokens.font.weights.semibold,
                }}
              >
                Sign in required
              </h2>
              <p
                style={{
                  margin: `0 0 ${tokens.spacing.lg}`,
                  color: tokens.colors.text.secondary,
                  'font-size': tokens.font.sizes.sm,
                }}
              >
                You must be signed in with an active Brain Gate or TACo Club subscription to
                generate a settings unlock code.
              </p>
              <button
                onClick={() => setShowLogin(true)}
                style={{
                  background: tokens.colors.brand.primary,
                  color: 'white',
                  border: 'none',
                  'border-radius': tokens.radius.sm,
                  padding: `${tokens.spacing.sm} ${tokens.spacing.lg}`,
                  'font-size': tokens.font.sizes.base,
                  'font-family': tokens.font.family,
                  'font-weight': tokens.font.weights.medium,
                  cursor: 'pointer',
                  transition: 'background 0.2s',
                  'box-shadow': `0 0 20px rgba(216, 71, 39, 0.25)`,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = tokens.colors.brand.primaryHover;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = tokens.colors.brand.primary;
                }}
              >
                Sign In
              </button>
            </div>
          }
        >
          {/* Main content - authenticated */}
          <div
            style={{
              display: 'flex',
              'flex-direction': 'column',
              gap: tokens.spacing.lg,
            }}
          >
            {/* Explanation card */}
            <div
              style={{
                background: tokens.colors.surface,
                border: `1px solid ${tokens.colors.border}`,
                'border-radius': tokens.radius.lg,
                padding: tokens.spacing.xl,
              }}
            >
              <h2
                style={{
                  margin: `0 0 ${tokens.spacing.md}`,
                  'font-size': tokens.font.sizes.lg,
                  'font-weight': tokens.font.weights.semibold,
                }}
              >
                Unlock Code
              </h2>
              <p
                style={{
                  margin: `0 0 ${tokens.spacing.md}`,
                  color: tokens.colors.text.secondary,
                  'font-size': tokens.font.sizes.sm,
                  'line-height': '1.6',
                }}
              >
                To change Brain Gate settings or uninstall the extension, you need a one-time unlock
                code. This code is intentionally difficult to transfer digitally — you must{' '}
                <strong style={{ color: tokens.colors.text.primary }}>
                  manually type all 50 characters
                </strong>{' '}
                into the extension's settings page.
              </p>

              <div
                style={{
                  background: 'rgba(216, 71, 39, 0.08)',
                  border: `1px solid rgba(216, 71, 39, 0.2)`,
                  'border-radius': tokens.radius.md,
                  padding: tokens.spacing.md,
                  'margin-bottom': tokens.spacing.lg,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    gap: tokens.spacing.sm,
                    'font-size': tokens.font.sizes.xs,
                    color: tokens.colors.text.secondary,
                  }}
                >
                  <div style={{ display: 'flex', 'align-items': 'center', gap: tokens.spacing.sm }}>
                    <span
                      style={{
                        color: tokens.colors.brand.primary,
                        'font-weight': tokens.font.weights.semibold,
                      }}
                    >
                      1.
                    </span>
                    Click "Generate Code" below
                  </div>
                  <div style={{ display: 'flex', 'align-items': 'center', gap: tokens.spacing.sm }}>
                    <span
                      style={{
                        color: tokens.colors.brand.primary,
                        'font-weight': tokens.font.weights.semibold,
                      }}
                    >
                      2.
                    </span>
                    Carefully read each character from the display
                  </div>
                  <div style={{ display: 'flex', 'align-items': 'center', gap: tokens.spacing.sm }}>
                    <span
                      style={{
                        color: tokens.colors.brand.primary,
                        'font-weight': tokens.font.weights.semibold,
                      }}
                    >
                      3.
                    </span>
                    Type the code into Brain Gate's extension settings page
                  </div>
                  <div style={{ display: 'flex', 'align-items': 'center', gap: tokens.spacing.sm }}>
                    <span
                      style={{
                        color: tokens.colors.brand.primary,
                        'font-weight': tokens.font.weights.semibold,
                      }}
                    >
                      4.
                    </span>
                    Settings unlock for 5 minutes — make your changes
                  </div>
                </div>
              </div>

              {/* Generate button */}
              <Show when={!codeData()}>
                <button
                  onClick={requestCode}
                  disabled={loading()}
                  style={{
                    width: '100%',
                    background: loading()
                      ? tokens.colors.surfaceElevated
                      : tokens.colors.brand.primary,
                    color: 'white',
                    border: 'none',
                    'border-radius': tokens.radius.sm,
                    padding: `${tokens.spacing.md} ${tokens.spacing.lg}`,
                    'font-size': tokens.font.sizes.base,
                    'font-family': tokens.font.family,
                    'font-weight': tokens.font.weights.semibold,
                    cursor: loading() ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s',
                    opacity: loading() ? '0.6' : '1',
                    'box-shadow': loading() ? 'none' : `0 0 20px rgba(216, 71, 39, 0.25)`,
                  }}
                  onMouseEnter={(e) => {
                    if (!loading()) {
                      e.currentTarget.style.background = tokens.colors.brand.primaryHover;
                      e.currentTarget.style.boxShadow = `0 0 30px rgba(216, 71, 39, 0.4)`;
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!loading()) {
                      e.currentTarget.style.background = tokens.colors.brand.primary;
                      e.currentTarget.style.boxShadow = `0 0 20px rgba(216, 71, 39, 0.25)`;
                    }
                  }}
                >
                  {loading() ? 'Generating...' : 'Generate Unlock Code'}
                </button>
              </Show>

              {/* Error message */}
              <Show when={error()}>
                <div
                  style={{
                    'margin-top': tokens.spacing.md,
                    padding: tokens.spacing.md,
                    background: 'rgba(239, 68, 68, 0.1)',
                    border: `1px solid rgba(239, 68, 68, 0.3)`,
                    'border-radius': tokens.radius.sm,
                    color: tokens.colors.status.error,
                    'font-size': tokens.font.sizes.sm,
                  }}
                >
                  {error()}
                </div>
              </Show>
            </div>

            {/* Code display card */}
            <Show when={codeData()}>
              <div
                style={{
                  background: tokens.colors.surface,
                  border: `1px solid ${tokens.colors.border}`,
                  'border-radius': tokens.radius.lg,
                  padding: tokens.spacing.xl,
                }}
              >
                {/* Timer badge */}
                <div
                  style={{
                    display: 'flex',
                    'justify-content': 'space-between',
                    'align-items': 'center',
                    'margin-bottom': tokens.spacing.lg,
                  }}
                >
                  <h3
                    style={{
                      margin: '0',
                      'font-size': tokens.font.sizes.base,
                      'font-weight': tokens.font.weights.semibold,
                    }}
                  >
                    Your Unlock Code
                  </h3>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tokens.spacing.sm,
                      background: 'rgba(245, 158, 11, 0.1)',
                      border: '1px solid rgba(245, 158, 11, 0.3)',
                      'border-radius': tokens.radius.sm,
                      padding: `${tokens.spacing.xs} ${tokens.spacing.md}`,
                    }}
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke={tokens.colors.status.warning}
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                    <span
                      style={{
                        'font-size': tokens.font.sizes.xs,
                        'font-family': tokens.font.monoFamily,
                        'font-weight': tokens.font.weights.semibold,
                        color: tokens.colors.status.warning,
                      }}
                    >
                      {countdown()}
                    </span>
                  </div>
                </div>

                {/* Canvas - non-selectable, non-copyable code display */}
                <div
                  style={{
                    display: 'flex',
                    'justify-content': 'center',
                    'margin-bottom': tokens.spacing.lg,
                    'user-select': 'none',
                    '-webkit-user-select': 'none',
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  onCopy={(e) => e.preventDefault()}
                >
                  <canvas
                    ref={canvasRef!}
                    style={{
                      'image-rendering': 'crisp-edges',
                      'user-select': 'none',
                      '-webkit-user-select': 'none',
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                  />
                </div>

                {/* Warning */}
                <div
                  style={{
                    display: 'flex',
                    gap: tokens.spacing.sm,
                    padding: tokens.spacing.md,
                    background: 'rgba(239, 68, 68, 0.06)',
                    border: `1px solid rgba(239, 68, 68, 0.15)`,
                    'border-radius': tokens.radius.sm,
                    'margin-bottom': tokens.spacing.lg,
                  }}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={tokens.colors.status.error}
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    style={{ 'flex-shrink': '0', 'margin-top': '2px' }}
                  >
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                  <div
                    style={{
                      'font-size': tokens.font.sizes.xs,
                      color: tokens.colors.text.secondary,
                      'line-height': '1.5',
                    }}
                  >
                    <strong style={{ color: tokens.colors.text.primary }}>
                      Do not screenshot or share this code.
                    </strong>{' '}
                    It is single-use and expires in 15 minutes. You cannot copy or select the text —
                    type it manually into the extension.
                  </div>
                </div>

                {/* Request new code */}
                <button
                  onClick={requestCode}
                  disabled={loading()}
                  style={{
                    width: '100%',
                    background: 'transparent',
                    color: tokens.colors.text.secondary,
                    border: `1px solid ${tokens.colors.border}`,
                    'border-radius': tokens.radius.sm,
                    padding: `${tokens.spacing.sm} ${tokens.spacing.lg}`,
                    'font-size': tokens.font.sizes.sm,
                    'font-family': tokens.font.family,
                    'font-weight': tokens.font.weights.medium,
                    cursor: loading() ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = tokens.colors.brand.primary;
                    e.currentTarget.style.color = tokens.colors.text.primary;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = tokens.colors.border;
                    e.currentTarget.style.color = tokens.colors.text.secondary;
                  }}
                >
                  {loading() ? 'Generating...' : 'Generate New Code'}
                </button>
              </div>
            </Show>

            {/* FAQ / Help */}
            <div
              style={{
                background: tokens.colors.surface,
                border: `1px solid ${tokens.colors.border}`,
                'border-radius': tokens.radius.lg,
                padding: tokens.spacing.xl,
              }}
            >
              <h3
                style={{
                  margin: `0 0 ${tokens.spacing.md}`,
                  'font-size': tokens.font.sizes.base,
                  'font-weight': tokens.font.weights.semibold,
                }}
              >
                Frequently Asked Questions
              </h3>

              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: tokens.spacing.lg,
                }}
              >
                <FaqItem
                  question="Why is the code so long and hard to enter?"
                  answer="Brain Gate is designed to create friction between you and harmful content. The 50-character code ensures you can't impulsively disable the extension — you have to deliberately commit to it, giving you time to reconsider."
                />
                <FaqItem
                  question="Can I copy and paste the code?"
                  answer="No. The code is rendered as an image specifically to prevent copying. Paste is also blocked in the extension's input field. You must type every character manually."
                />
                <FaqItem
                  question="What happens after I enter the code?"
                  answer="The extension settings unlock for 5 minutes. During that window you can change blocked categories, adjust difficulty, or remove the extension entirely. After 5 minutes, settings lock again."
                />
                <FaqItem
                  question="The code expired. What do I do?"
                  answer="Just generate a new one. You can request up to 3 codes per hour. Each code is valid for 15 minutes."
                />
                <FaqItem
                  question="I don't have a subscription. How do I get one?"
                  answer="BrainGate is free with a TaCo Club membership ($25/mo, $225/year, or $500 lifetime). You can also subscribe to BrainGate Extras standalone for $5/month or $50/year."
                />
              </div>
            </div>
          </div>
        </Show>
      </main>

      {/* Login modal */}
      <Show when={showLogin()}>
        <LoginModal isOpen={showLogin()} onClose={() => setShowLogin(false)} />
      </Show>
    </div>
  );
};

// ============================================================================
// FAQ ITEM SUB-COMPONENT
// ============================================================================

const FaqItem: Component<{ question: string; answer: string }> = (props) => {
  return (
    <div>
      <p
        style={{
          margin: `0 0 ${tokens.spacing.xs}`,
          'font-size': tokens.font.sizes.sm,
          'font-weight': tokens.font.weights.medium,
          color: tokens.colors.text.primary,
        }}
      >
        {props.question}
      </p>
      <p
        style={{
          margin: '0',
          'font-size': tokens.font.sizes.xs,
          color: tokens.colors.text.muted,
          'line-height': '1.6',
        }}
      >
        {props.answer}
      </p>
    </div>
  );
};
