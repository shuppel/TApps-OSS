/**
 * Brain Gate Connect Page
 *
 * Handles the OAuth-style connection flow for the Brain Gate extension.
 * Users land here from the extension's "Sign In" button.
 *
 * Flow:
 * 1. User arrives with ?state=xxx&callback=moz-extension://.../callback.html
 * 2. If not authenticated, show login/signup
 * 3. If authenticated, generate connection payload with token
 * 4. Redirect to callback URL with token in fragment (#token=xxx&state=xxx)
 *
 * Route: /brain-gate/connect
 *
 * Copyright (c) 2026 Thoughtful App Co. All rights reserved.
 */

import { Component, createSignal, Show, onMount } from 'solid-js';
import { useSearchParams, useNavigate } from '@tanstack/solid-router';
import { useAuth } from '@shared/auth';
import { getAuthHeaders } from '@shared/auth';
import { logger } from '@shared/auth';

const log = logger.create('BrainGate:Connect');
import { AppMenuTrigger } from '@shared/auth';
import { BrainGateLogo } from './BrainGateLogo';
import { LoginModal } from '@shared/auth';

// ============================================================================
// DESIGN TOKENS - Brain Gate Brand (Nightfall + Papermorphic)
// ============================================================================

const tokens = {
  colors: {
    background: '#0D0F0D',
    surface: '#151815',
    surfaceElevated: '#1C1F1C',
    border: '#353835',
    text: {
      primary: '#F0F4EF',
      secondary: '#E0E4DF',
      muted: '#808580',
    },
    brand: {
      primary: '#D84727',
      primaryHover: '#E85A3A',
      secondary: '#FFB30F',
      success: '#1D9E5C',
    },
  },
  spacing: {
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '32px',
  },
  radius: {
    md: '8px',
    lg: '12px',
  },
  font: {
    family: "'Inter', 'Helvetica Neue', Helvetica, Arial, system-ui, sans-serif",
  },
};

// ============================================================================
// COMPONENT
// ============================================================================

export const BrainGateConnectPage: Component = () => {
  const auth = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [showLogin, setShowLogin] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [connecting, setConnecting] = createSignal(false);

  // Get callback params
  const state = () => searchParams.state;
  const callbackUrl = () => searchParams.callback;

  onMount(() => {
    // If we have a valid auth token and both state and callback, try to connect
    if (auth.isAuthenticated() && state() && callbackUrl()) {
      handleConnect();
    }
  });

  async function handleConnect(): Promise<void> {
    const stateParam = state();
    const callback = callbackUrl();

    if (!stateParam || !callback) {
      setError('Missing required parameters. Please try again from the extension.');
      return;
    }

    if (!auth.isAuthenticated()) {
      setShowLogin(true);
      return;
    }

    setConnecting(true);
    setError(null);

    try {
      // Validate session and get subscription info
      const response = await fetch('/api/auth/validate', {
        method: 'POST',
        headers: getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error('Failed to validate session');
      }

      const user = await response.json();

      // Check if user has required subscription
      const hasBrainGate = user.subscriptions?.includes('brain_gate');
      const hasTacoClub = user.subscriptions?.includes('taco_club');

      if (!hasBrainGate && !hasTacoClub) {
        // Redirect to pricing if no subscription
        navigate({ to: '/pricing?reason=braingate_required' });
        return;
      }

      // Get token from localStorage
      const sessionToken = localStorage.getItem('taco_session_token');

      if (!sessionToken) {
        setError('Session expired. Please sign in again.');
        setConnecting(false);
        return;
      }

      // Build callback URL with token and state in fragment
      // The token is sent directly (not base64 encoded) for the extension to use
      const callbackStr = callbackUrl() as string;
      const redirectUrl = new URL(callbackStr);
      redirectUrl.hash = `token=${encodeURIComponent(sessionToken)}&state=${stateParam}`;

      log.info('Redirecting to callback', { url: redirectUrl.toString() });

      // Redirect back to extension
      window.location.href = redirectUrl.toString();
    } catch (err) {
      log.error('Connection failed', err);
      setError('Failed to connect. Please try again.');
      setConnecting(false);
    }
  }

  function handleLoginSuccess(): void {
    setShowLogin(false);
    handleConnect();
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
      {/* Header */}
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
        <AppMenuTrigger>
          <div style={{ cursor: 'pointer' }}>
            <BrainGateLogo size={48} withText={true} subtitle="Connect Extension" />
          </div>
        </AppMenuTrigger>
      </header>

      {/* Main Content */}
      <main
        style={{
          display: 'flex',
          'flex-direction': 'column',
          'align-items': 'center',
          'justify-content': 'center',
          padding: tokens.spacing.xl,
          'min-height': 'calc(100vh - 80px)',
        }}
      >
        <Show when={error()}>
          <div
            style={{
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid #EF4444',
              'border-radius': tokens.radius.lg,
              padding: tokens.spacing.lg,
              'margin-bottom': tokens.spacing.lg,
              color: '#EF4444',
              'text-align': 'center',
            }}
          >
            {error()}
          </div>
        </Show>

        <Show when={connecting()}>
          <div
            style={{
              'text-align': 'center',
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                border: '3px solid ' + tokens.colors.border,
                'border-top-color': tokens.colors.brand.primary,
                'border-radius': '50%',
                animation: 'spin 1s linear infinite',
                margin: '0 auto ' + tokens.spacing.lg,
              }}
            />
            <p style={{ color: tokens.colors.text.secondary }}>Connecting your extension...</p>
          </div>
        </Show>

        <Show when={!connecting() && !error()}>
          <Show
            when={auth.isAuthenticated()}
            fallback={
              /* Not authenticated - show sign in prompt */
              <div
                style={{
                  background: tokens.colors.surface,
                  border: `1px solid ${tokens.colors.border}`,
                  'border-radius': tokens.radius.lg,
                  padding: tokens.spacing.xl,
                  'text-align': 'center',
                  'max-width': '400px',
                }}
              >
                <svg
                  width="64"
                  height="64"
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
                    'font-size': '24px',
                    'font-weight': '600',
                    'margin-bottom': tokens.spacing.sm,
                    color: tokens.colors.text.primary,
                  }}
                >
                  Connect Brain Gate
                </h2>

                <p
                  style={{
                    color: tokens.colors.text.secondary,
                    'margin-bottom': tokens.spacing.lg,
                    'line-height': '1.6',
                  }}
                >
                  Sign in to your TACo account to connect the Brain Gate extension and enable sync
                  features.
                </p>

                <button
                  onClick={() => setShowLogin(true)}
                  style={{
                    background: tokens.colors.brand.primary,
                    color: 'white',
                    border: 'none',
                    'border-radius': tokens.radius.md,
                    padding: `${tokens.spacing.sm} ${tokens.spacing.xl}`,
                    'font-size': '16px',
                    'font-weight': '600',
                    cursor: 'pointer',
                    transition: 'background 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = tokens.colors.brand.primaryHover;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = tokens.colors.brand.primary;
                  }}
                >
                  Sign In to Connect
                </button>
              </div>
            }
          >
            {/* Authenticated - show connect button */}
            <div
              style={{
                background: tokens.colors.surface,
                border: `1px solid ${tokens.colors.border}`,
                'border-radius': tokens.radius.lg,
                padding: tokens.spacing.xl,
                'text-align': 'center',
                'max-width': '400px',
              }}
            >
              <svg
                width="64"
                height="64"
                viewBox="0 0 24 24"
                fill="none"
                stroke={tokens.colors.brand.success}
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                style={{ 'margin-bottom': tokens.spacing.md }}
              >
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>

              <h2
                style={{
                  'font-size': '24px',
                  'font-weight': '600',
                  'margin-bottom': tokens.spacing.sm,
                  color: tokens.colors.text.primary,
                }}
              >
                You're signed in!
              </h2>

              <p
                style={{
                  color: tokens.colors.text.secondary,
                  'margin-bottom': tokens.spacing.lg,
                  'line-height': '1.6',
                }}
              >
                Connected as <strong>{auth.user()?.email}</strong>
                <br />
                Click below to link your extension.
              </p>

              <button
                onClick={handleConnect}
                style={{
                  background: tokens.colors.brand.primary,
                  color: 'white',
                  border: 'none',
                  'border-radius': tokens.radius.md,
                  padding: `${tokens.spacing.sm} ${tokens.spacing.xl}`,
                  'font-size': '16px',
                  'font-weight': '600',
                  cursor: 'pointer',
                  transition: 'background 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = tokens.colors.brand.primaryHover;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = tokens.colors.brand.primary;
                }}
              >
                Connect Extension
              </button>
            </div>
          </Show>
        </Show>
      </main>

      {/* Login Modal */}
      <Show when={showLogin()}>
        <LoginModal
          isOpen={showLogin()}
          onClose={() => setShowLogin(false)}
          onSuccess={handleLoginSuccess}
        />
      </Show>

      {/* CSS for spinner animation */}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};
