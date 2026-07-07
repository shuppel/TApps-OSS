/**
 * Brain Gate App - Extension Download & TACo Integration Hub
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createEffect, Show, JSX } from 'solid-js';
import { useNavigate } from '@tanstack/solid-router';
import { useAuth } from '@shared/auth';
import { canUseBrainGate } from '@shared/auth';
import { LoginModal } from '@shared/auth';
import { AppMenuTrigger } from '@shared/auth';
import { BrainGateLogo } from './BrainGateLogo';
import {
  Gear,
  Download,
  Key,
  Sparkle,
  Clock,
  ChartBar,
  ArrowsClockwise,
  Target,
  CheckCircle,
} from 'phosphor-solid';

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
// COMPONENT
// ============================================================================

export const BrainGateApp: Component = () => {
  const auth = useAuth();
  const navigate = useNavigate();
  const [showLogin, setShowLogin] = createSignal(false);
  const [hasPremium, setHasPremium] = createSignal(false);

  // Reactively check subscription status whenever auth state changes.
  // Uses the centralized feature gate which correctly checks for
  // brain_gate OR taco_club (TACo Club includes Brain Gate free).
  createEffect(() => {
    if (auth.isAuthenticated()) {
      // Access user() to create reactive dependency on auth state changes
      auth.user();
      const access = canUseBrainGate();
      setHasPremium(access.allowed);
    } else {
      setHasPremium(false);
    }
  });

  return (
    <div
      style={{
        'min-height': '100vh',
        background: tokens.colors.background,
        color: tokens.colors.text.primary,
        'font-family': tokens.font.family,
      }}
    >
      {/* Header - Consistent with Tempo/Echoprax pattern */}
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
        {/* Left: Logo + Name wrapped in AppMenuTrigger */}
        <AppMenuTrigger>
          <div style={{ cursor: 'pointer' }}>
            <BrainGateLogo size={48} withText={true} />
          </div>
        </AppMenuTrigger>

        {/* Right: Dashboard + Settings Buttons */}
        <div style={{ display: 'flex', 'align-items': 'center', gap: tokens.spacing.sm }}>
          <Show when={auth.isAuthenticated()}>
            <button
              type="button"
              onClick={() => navigate({ to: '/braingate/dashboard' })}
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: tokens.spacing.xs,
                padding: `${tokens.spacing.sm} ${tokens.spacing.md}`,
                background: 'transparent',
                border: `1px solid ${tokens.colors.border}`,
                'border-radius': tokens.radius.md,
                color: tokens.colors.text.secondary,
                cursor: 'pointer',
                'font-size': tokens.font.sizes.sm,
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = tokens.colors.brand.primary;
                e.currentTarget.style.color = tokens.colors.brand.primary;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = tokens.colors.border;
                e.currentTarget.style.color = tokens.colors.text.secondary;
              }}
              title="Dashboard"
            >
              <ChartBar size={18} />
              Dashboard
            </button>
          </Show>
          <button
            type="button"
            onClick={() => navigate({ to: '/brain-gate/settings' })}
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              width: '44px',
              height: '44px',
              background: 'transparent',
              border: `1px solid ${tokens.colors.border}`,
              'border-radius': '50%',
              color: tokens.colors.text.secondary,
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = tokens.colors.brand.primary;
              e.currentTarget.style.color = tokens.colors.brand.primary;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = tokens.colors.border;
              e.currentTarget.style.color = tokens.colors.text.secondary;
            }}
            aria-label="Settings"
            title="Settings"
          >
            <Gear size={24} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main
        style={{
          'max-width': '1000px',
          margin: '0 auto',
          padding: tokens.spacing.xxl,
        }}
      >
        {/* Hero Section */}
        <section
          style={{
            'text-align': 'center',
            'margin-bottom': tokens.spacing.xxl,
          }}
        >
          <h2
            style={{
              'font-size': tokens.font.sizes.xxxl,
              'font-weight': tokens.font.weights.bold,
              'line-height': '1.2',
              color: tokens.colors.brand.primary,
              'text-shadow': `0 0 40px ${tokens.colors.brand.primary}40, 0 0 20px ${tokens.colors.brand.secondary}30`,
              margin: `0 auto ${tokens.spacing.md}`,
            }}
          >
            Block Distractions.
            <br />
            Build Better Habits.
          </h2>
          <p
            style={{
              margin: `0 auto ${tokens.spacing.xl}`,
              'max-width': '600px',
              'font-size': tokens.font.sizes.lg,
              color: tokens.colors.text.secondary,
              'line-height': '1.6',
            }}
          >
            Brain Gate is a browser extension that blocks pornography, social media, and
            entertainment sites with progressive friction. Solve puzzles to access blocked content,
            creating space for mindful choices.
          </p>

          {/* Download Buttons */}
          <div
            style={{
              display: 'flex',
              gap: tokens.spacing.md,
              'justify-content': 'center',
              'flex-wrap': 'wrap',
            }}
          >
            <a
              href="https://chrome.google.com/webstore"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                gap: tokens.spacing.sm,
                padding: `${tokens.spacing.md} ${tokens.spacing.xl}`,
                background: tokens.colors.brand.primary,
                color: 'white',
                'text-decoration': 'none',
                'border-radius': tokens.radius.md,
                'font-size': tokens.font.sizes.base,
                'font-weight': tokens.font.weights.semibold,
                transition: 'all 0.2s',
                'box-shadow': `0 0 20px rgba(216, 71, 39, 0.25)`,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = tokens.colors.brand.primaryHover;
                e.currentTarget.style.boxShadow = `0 0 30px rgba(216, 71, 39, 0.4)`;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = tokens.colors.brand.primary;
                e.currentTarget.style.boxShadow = `0 0 20px rgba(216, 71, 39, 0.25)`;
              }}
            >
              <Download size={20} weight="bold" />
              Download for Chrome
            </a>
            <a
              href="https://addons.mozilla.org"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                gap: tokens.spacing.sm,
                padding: `${tokens.spacing.md} ${tokens.spacing.xl}`,
                background: tokens.colors.surface,
                color: tokens.colors.text.primary,
                border: `1px solid ${tokens.colors.border}`,
                'text-decoration': 'none',
                'border-radius': tokens.radius.md,
                'font-size': tokens.font.sizes.base,
                'font-weight': tokens.font.weights.semibold,
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = tokens.colors.surfaceElevated;
                e.currentTarget.style.borderColor = tokens.colors.brand.primary;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = tokens.colors.surface;
                e.currentTarget.style.borderColor = tokens.colors.border;
              }}
            >
              <Download size={20} weight="bold" />
              Download for Firefox
            </a>
          </div>
        </section>

        {/* Screenshots/Preview Section */}
        <section
          style={{
            'margin-bottom': tokens.spacing.xxl,
          }}
        >
          <h3
            style={{
              margin: `0 0 ${tokens.spacing.md}`,
              'font-size': tokens.font.sizes.xxl,
              'font-weight': tokens.font.weights.bold,
              'text-align': 'center',
            }}
          >
            See It in Action
          </h3>
          <p
            style={{
              margin: `0 auto ${tokens.spacing.xl}`,
              'max-width': '600px',
              'font-size': tokens.font.sizes.base,
              color: tokens.colors.text.secondary,
              'text-align': 'center',
              'line-height': '1.6',
            }}
          >
            Progressive friction meets mindful browsing. Here's how Brain Gate helps you stay
            focused.
          </p>

          {/* Browser Mockup - Hero Screenshot */}
          <div
            style={{
              background: tokens.colors.surface,
              border: `1px solid ${tokens.colors.border}`,
              'border-radius': tokens.radius.lg,
              overflow: 'hidden',
              'box-shadow': `0 20px 60px rgba(0, 0, 0, 0.4), 0 0 0 1px ${tokens.colors.brand.primary}20`,
              'margin-bottom': tokens.spacing.xl,
            }}
          >
            {/* Browser Chrome */}
            <div
              style={{
                background: '#2A2A2E',
                padding: `${tokens.spacing.sm} ${tokens.spacing.md}`,
                'border-bottom': `1px solid ${tokens.colors.border}`,
                display: 'flex',
                'align-items': 'center',
                gap: tokens.spacing.sm,
              }}
            >
              {/* Browser dots */}
              <div style={{ display: 'flex', gap: '6px' }}>
                <div
                  style={{
                    width: '12px',
                    height: '12px',
                    'border-radius': '50%',
                    background: '#FF5F56',
                  }}
                />
                <div
                  style={{
                    width: '12px',
                    height: '12px',
                    'border-radius': '50%',
                    background: '#FFBD2E',
                  }}
                />
                <div
                  style={{
                    width: '12px',
                    height: '12px',
                    'border-radius': '50%',
                    background: '#27C93F',
                  }}
                />
              </div>
              {/* Address bar */}
              <div
                style={{
                  flex: 1,
                  background: tokens.colors.background,
                  padding: `${tokens.spacing.xs} ${tokens.spacing.md}`,
                  'border-radius': tokens.radius.sm,
                  'font-size': tokens.font.sizes.sm,
                  color: tokens.colors.text.muted,
                  'font-family': tokens.font.monoFamily,
                }}
              >
                🔒 chrome-extension://brain-gate
              </div>
            </div>
            {/* Screenshot placeholder */}
            <div
              style={{
                background: `linear-gradient(135deg, ${tokens.colors.background} 0%, ${tokens.colors.surface} 100%)`,
                padding: tokens.spacing.xxl,
                'min-height': '400px',
                display: 'flex',
                'flex-direction': 'column',
                'align-items': 'center',
                'justify-content': 'center',
                gap: tokens.spacing.lg,
                position: 'relative',
              }}
            >
              {/* Placeholder content */}
              <div
                style={{
                  background: `${tokens.colors.brand.primary}15`,
                  border: `2px dashed ${tokens.colors.brand.primary}60`,
                  'border-radius': tokens.radius.lg,
                  padding: tokens.spacing.xl,
                  'text-align': 'center',
                  'max-width': '600px',
                }}
              >
                <h4
                  style={{
                    margin: `0 0 ${tokens.spacing.sm}`,
                    'font-size': tokens.font.sizes.xl,
                    'font-weight': tokens.font.weights.bold,
                    color: tokens.colors.brand.primary,
                  }}
                >
                  Puzzle Challenge
                </h4>
                <p
                  style={{
                    margin: `0 0 ${tokens.spacing.md}`,
                    'font-size': tokens.font.sizes.base,
                    color: tokens.colors.text.secondary,
                    'line-height': '1.6',
                  }}
                >
                  Solve this to continue: What is 17 × 8?
                </p>
                <div
                  style={{
                    background: tokens.colors.surface,
                    border: `1px solid ${tokens.colors.border}`,
                    'border-radius': tokens.radius.md,
                    padding: `${tokens.spacing.sm} ${tokens.spacing.md}`,
                    'font-size': tokens.font.sizes.base,
                    color: tokens.colors.text.muted,
                    'text-align': 'left',
                  }}
                >
                  Type your answer...
                </div>
                <p
                  style={{
                    margin: `${tokens.spacing.md} 0 0`,
                    'font-size': tokens.font.sizes.sm,
                    color: tokens.colors.text.muted,
                  }}
                >
                  Screenshot: Extension blocking distraction with puzzle challenge
                </p>
              </div>
            </div>
          </div>

          {/* Feature Screenshots Grid */}
          <div
            style={{
              display: 'grid',
              'grid-template-columns': 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: tokens.spacing.lg,
            }}
          >
            {/* Screenshot 1: Settings Panel */}
            <div
              style={{
                background: tokens.colors.surface,
                border: `1px solid ${tokens.colors.border}`,
                'border-radius': tokens.radius.lg,
                overflow: 'hidden',
                'box-shadow': `0 8px 24px rgba(0, 0, 0, 0.3)`,
              }}
            >
              <div
                style={{
                  padding: tokens.spacing.lg,
                  background: `linear-gradient(135deg, ${tokens.colors.background} 0%, ${tokens.colors.surface} 100%)`,
                  'min-height': '250px',
                  display: 'flex',
                  'flex-direction': 'column',
                  'justify-content': 'center',
                  'align-items': 'center',
                  gap: tokens.spacing.md,
                }}
              >
                <Key size={48} color={tokens.colors.brand.primary} weight="duotone" />
                <div style={{ 'text-align': 'center' }}>
                  <h5
                    style={{
                      margin: `0 0 ${tokens.spacing.xs}`,
                      'font-size': tokens.font.sizes.lg,
                      'font-weight': tokens.font.weights.semibold,
                      color: tokens.colors.text.primary,
                    }}
                  >
                    Category Settings
                  </h5>
                  <p
                    style={{
                      margin: '0',
                      'font-size': tokens.font.sizes.sm,
                      color: tokens.colors.text.muted,
                    }}
                  >
                    Configure blocking levels
                  </p>
                </div>
              </div>
            </div>

            {/* Screenshot 2: Usage Stats */}
            <div
              style={{
                background: tokens.colors.surface,
                border: `1px solid ${tokens.colors.border}`,
                'border-radius': tokens.radius.lg,
                overflow: 'hidden',
                'box-shadow': `0 8px 24px rgba(0, 0, 0, 0.3)`,
              }}
            >
              <div
                style={{
                  padding: tokens.spacing.lg,
                  background: `linear-gradient(135deg, ${tokens.colors.background} 0%, ${tokens.colors.surface} 100%)`,
                  'min-height': '250px',
                  display: 'flex',
                  'flex-direction': 'column',
                  'justify-content': 'center',
                  'align-items': 'center',
                  gap: tokens.spacing.md,
                }}
              >
                <ChartBar size={48} color={tokens.colors.brand.secondary} weight="duotone" />
                <div style={{ 'text-align': 'center' }}>
                  <h5
                    style={{
                      margin: `0 0 ${tokens.spacing.xs}`,
                      'font-size': tokens.font.sizes.lg,
                      'font-weight': tokens.font.weights.semibold,
                      color: tokens.colors.text.primary,
                    }}
                  >
                    Usage Analytics
                  </h5>
                  <p
                    style={{
                      margin: '0',
                      'font-size': tokens.font.sizes.sm,
                      color: tokens.colors.text.muted,
                    }}
                  >
                    Track your progress
                  </p>
                </div>
              </div>
            </div>

            {/* Screenshot 3: Timed Access */}
            <div
              style={{
                background: tokens.colors.surface,
                border: `1px solid ${tokens.colors.border}`,
                'border-radius': tokens.radius.lg,
                overflow: 'hidden',
                'box-shadow': `0 8px 24px rgba(0, 0, 0, 0.3)`,
              }}
            >
              <div
                style={{
                  padding: tokens.spacing.lg,
                  background: `linear-gradient(135deg, ${tokens.colors.background} 0%, ${tokens.colors.surface} 100%)`,
                  'min-height': '250px',
                  display: 'flex',
                  'flex-direction': 'column',
                  'justify-content': 'center',
                  'align-items': 'center',
                  gap: tokens.spacing.md,
                }}
              >
                <Clock size={48} color={tokens.colors.brand.success} weight="duotone" />
                <div style={{ 'text-align': 'center' }}>
                  <h5
                    style={{
                      margin: `0 0 ${tokens.spacing.xs}`,
                      'font-size': tokens.font.sizes.lg,
                      'font-weight': tokens.font.weights.semibold,
                      color: tokens.colors.text.primary,
                    }}
                  >
                    Timed Sessions
                  </h5>
                  <p
                    style={{
                      margin: '0',
                      'font-size': tokens.font.sizes.sm,
                      color: tokens.colors.text.muted,
                    }}
                  >
                    Limited time windows
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section
          style={{
            'margin-bottom': tokens.spacing.xxl,
          }}
        >
          <h3
            style={{
              margin: `0 0 ${tokens.spacing.lg}`,
              'font-size': tokens.font.sizes.xxl,
              'font-weight': tokens.font.weights.bold,
              'text-align': 'center',
            }}
          >
            Choose Your Plan
          </h3>
          <div
            style={{
              display: 'grid',
              'grid-template-columns': 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: tokens.spacing.lg,
            }}
          >
            {/* Monthly */}
            <div
              style={{
                background: tokens.colors.surface,
                border: `1px solid ${tokens.colors.border}`,
                'border-radius': tokens.radius.lg,
                padding: tokens.spacing.xl,
              }}
            >
              <h4
                style={{
                  margin: `0 0 ${tokens.spacing.sm}`,
                  'font-size': tokens.font.sizes.lg,
                  'font-weight': tokens.font.weights.semibold,
                }}
              >
                Monthly
              </h4>
              <div
                style={{
                  margin: `0 0 ${tokens.spacing.md}`,
                  'font-size': tokens.font.sizes.xxxl,
                  'font-weight': tokens.font.weights.bold,
                  color: tokens.colors.brand.primary,
                }}
              >
                $5
                <span
                  style={{
                    'font-size': tokens.font.sizes.base,
                    color: tokens.colors.text.muted,
                    'font-weight': tokens.font.weights.normal,
                  }}
                >
                  /month
                </span>
              </div>
              <ul
                style={{
                  margin: `0 0 ${tokens.spacing.lg}`,
                  padding: '0 0 0 20px',
                  'font-size': tokens.font.sizes.sm,
                  color: tokens.colors.text.secondary,
                  'line-height': '1.8',
                }}
              >
                <li>All blocking features</li>
                <li>Puzzle-based access</li>
                <li>Cloud sync</li>
                <li>Cancel anytime</li>
              </ul>
              <button
                onClick={() => navigate({ to: '/pricing#brain-gate' })}
                style={{
                  width: '100%',
                  padding: `${tokens.spacing.md} ${tokens.spacing.lg}`,
                  background: 'transparent',
                  color: tokens.colors.brand.primary,
                  border: `1px solid ${tokens.colors.brand.primary}`,
                  'border-radius': tokens.radius.md,
                  'font-size': tokens.font.sizes.base,
                  'font-weight': tokens.font.weights.semibold,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = tokens.colors.brand.primary;
                  e.currentTarget.style.color = 'white';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = tokens.colors.brand.primary;
                }}
              >
                Subscribe
              </button>
            </div>

            {/* Annual */}
            <div
              style={{
                background: tokens.colors.surface,
                border: `2px solid ${tokens.colors.brand.primary}`,
                'border-radius': tokens.radius.lg,
                padding: tokens.spacing.xl,
                position: 'relative',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: '-12px',
                  right: tokens.spacing.lg,
                  padding: `${tokens.spacing.xs} ${tokens.spacing.md}`,
                  background: tokens.colors.brand.primary,
                  color: 'white',
                  'border-radius': tokens.radius.sm,
                  'font-size': tokens.font.sizes.xs,
                  'font-weight': tokens.font.weights.semibold,
                }}
              >
                BEST VALUE
              </div>
              <h4
                style={{
                  margin: `0 0 ${tokens.spacing.sm}`,
                  'font-size': tokens.font.sizes.lg,
                  'font-weight': tokens.font.weights.semibold,
                }}
              >
                Annual
              </h4>
              <div
                style={{
                  margin: `0 0 ${tokens.spacing.md}`,
                  'font-size': tokens.font.sizes.xxxl,
                  'font-weight': tokens.font.weights.bold,
                  color: tokens.colors.brand.primary,
                }}
              >
                $50
                <span
                  style={{
                    'font-size': tokens.font.sizes.base,
                    color: tokens.colors.text.muted,
                    'font-weight': tokens.font.weights.normal,
                  }}
                >
                  /year
                </span>
              </div>
              <p
                style={{
                  margin: `0 0 ${tokens.spacing.md}`,
                  'font-size': tokens.font.sizes.xs,
                  color: tokens.colors.brand.secondary,
                }}
              >
                Save $10/year vs monthly
              </p>
              <ul
                style={{
                  margin: `0 0 ${tokens.spacing.lg}`,
                  padding: '0 0 0 20px',
                  'font-size': tokens.font.sizes.sm,
                  color: tokens.colors.text.secondary,
                  'line-height': '1.8',
                }}
              >
                <li>All blocking features</li>
                <li>Puzzle-based access</li>
                <li>Cloud sync</li>
                <li>Priority support</li>
              </ul>
              <button
                onClick={() => navigate({ to: '/pricing#brain-gate' })}
                style={{
                  width: '100%',
                  padding: `${tokens.spacing.md} ${tokens.spacing.lg}`,
                  background: tokens.colors.brand.primary,
                  color: 'white',
                  border: 'none',
                  'border-radius': tokens.radius.md,
                  'font-size': tokens.font.sizes.base,
                  'font-weight': tokens.font.weights.semibold,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  'box-shadow': `0 0 20px rgba(216, 71, 39, 0.25)`,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = tokens.colors.brand.primaryHover;
                  e.currentTarget.style.boxShadow = `0 0 30px rgba(216, 71, 39, 0.4)`;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = tokens.colors.brand.primary;
                  e.currentTarget.style.boxShadow = `0 0 20px rgba(216, 71, 39, 0.25)`;
                }}
              >
                Subscribe
              </button>
            </div>

            {/* Free with TACo */}
            <div
              style={{
                background: tokens.colors.surface,
                border: `1px solid ${tokens.colors.border}`,
                'border-radius': tokens.radius.lg,
                padding: tokens.spacing.xl,
              }}
            >
              <h4
                style={{
                  margin: `0 0 ${tokens.spacing.sm}`,
                  'font-size': tokens.font.sizes.lg,
                  'font-weight': tokens.font.weights.semibold,
                }}
              >
                Free with TACo Club or Lifetime
              </h4>
              <div
                style={{
                  margin: `0 0 ${tokens.spacing.md}`,
                  'font-size': tokens.font.sizes.xxxl,
                  'font-weight': tokens.font.weights.bold,
                  color: tokens.colors.brand.success,
                }}
              >
                FREE
              </div>
              <p
                style={{
                  margin: `0 0 ${tokens.spacing.md}`,
                  'font-size': tokens.font.sizes.xs,
                  color: tokens.colors.text.muted,
                }}
              >
                Included with TACo Club or Lifetime membership
              </p>
              <ul
                style={{
                  margin: `0 0 ${tokens.spacing.lg}`,
                  padding: '0 0 0 20px',
                  'font-size': tokens.font.sizes.sm,
                  color: tokens.colors.text.secondary,
                  'line-height': '1.8',
                }}
              >
                <li>All Brain Gate features</li>
                <li>Plus access to all TACo apps</li>
                <li>Exclusive community access</li>
                <li>Priority support</li>
              </ul>
              <button
                onClick={() => navigate({ to: '/pricing#taco-club' })}
                style={{
                  width: '100%',
                  padding: `${tokens.spacing.md} ${tokens.spacing.lg}`,
                  background: 'transparent',
                  color: tokens.colors.brand.success,
                  border: `1px solid ${tokens.colors.brand.success}`,
                  'border-radius': tokens.radius.md,
                  'font-size': tokens.font.sizes.base,
                  'font-weight': tokens.font.weights.semibold,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = tokens.colors.brand.success;
                  e.currentTarget.style.color = 'white';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = tokens.colors.brand.success;
                }}
              >
                Join TACo Club
              </button>
            </div>
          </div>
        </section>

        {/* Premium Test Prep Card */}
        <section
          style={{
            'margin-bottom': tokens.spacing.xxl,
          }}
        >
          <div
            style={{
              background: tokens.colors.surface,
              border: `1px solid ${tokens.colors.border}`,
              'border-radius': tokens.radius.lg,
              overflow: 'hidden',
            }}
          >
            {/* Card header with gradient accent */}
            <div
              style={{
                padding: `${tokens.spacing.xl} ${tokens.spacing.xl} ${tokens.spacing.lg}`,
                background: `linear-gradient(135deg, ${tokens.colors.brand.primary}08, ${tokens.colors.brand.secondary}05)`,
                'border-bottom': `1px solid ${tokens.colors.border}`,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tokens.spacing.md,
                  'margin-bottom': tokens.spacing.sm,
                }}
              >
                <Sparkle size={24} color={tokens.colors.brand.secondary} weight="duotone" />
                <h3
                  style={{
                    margin: 0,
                    'font-size': tokens.font.sizes.xl,
                    'font-weight': tokens.font.weights.bold,
                    color: tokens.colors.text.primary,
                  }}
                >
                  Premium Test Prep
                </h3>
                <span
                  style={{
                    padding: `2px ${tokens.spacing.sm}`,
                    background: tokens.colors.brand.primary,
                    color: 'white',
                    'font-size': '10px',
                    'font-weight': tokens.font.weights.bold,
                    'border-radius': tokens.radius.sm,
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.5px',
                  }}
                >
                  Alpha
                </span>
              </div>
              <p
                style={{
                  margin: 0,
                  'font-size': tokens.font.sizes.sm,
                  color: tokens.colors.text.muted,
                  'line-height': '1.6',
                }}
              >
                Adaptive practice powered by real exam patterns. Choose from curated question banks,
                track meaningful progress, and know you're ready on test day. The premium test bank
                is an alpha product and is continually being improved.
              </p>
            </div>

            {/* Bank totals */}
            <div
              style={{
                padding: `${tokens.spacing.md} ${tokens.spacing.xl}`,
                'border-bottom': `1px solid ${tokens.colors.border}`,
                display: 'flex',
                'align-items': 'center',
                gap: tokens.spacing.lg,
                'flex-wrap': 'wrap',
              }}
            >
              <span
                style={{
                  'font-size': tokens.font.sizes.sm,
                  color: tokens.colors.text.muted,
                }}
              >
                21 question banks
              </span>
              <span
                style={{
                  width: '1px',
                  height: '14px',
                  background: tokens.colors.border,
                }}
              />
              <span
                style={{
                  'font-size': tokens.font.sizes.sm,
                  color: tokens.colors.text.muted,
                }}
              >
                1,050 questions
              </span>
              <span
                style={{
                  width: '1px',
                  height: '14px',
                  background: tokens.colors.border,
                }}
              />
              <span
                style={{
                  'font-size': tokens.font.sizes.sm,
                  color: tokens.colors.text.muted,
                }}
              >
                6 exam categories
              </span>
            </div>

            {/* Test coverage grid */}
            <div
              style={{
                padding: tokens.spacing.xl,
                display: 'grid',
                'grid-template-columns': 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: tokens.spacing.md,
              }}
            >
              {/* SAT - 3 banks, 150 questions */}
              <div
                style={{
                  padding: tokens.spacing.md,
                  background: tokens.colors.surfaceElevated,
                  'border-radius': tokens.radius.md,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'space-between',
                    'margin-bottom': tokens.spacing.xs,
                  }}
                >
                  <div
                    style={{
                      'font-size': tokens.font.sizes.lg,
                      'font-weight': tokens.font.weights.bold,
                      color: tokens.colors.brand.primary,
                    }}
                  >
                    SAT
                  </div>
                  <span
                    style={{
                      'font-size': '11px',
                      color: tokens.colors.text.muted,
                      'font-family': tokens.font.monoFamily,
                    }}
                  >
                    150 Qs
                  </span>
                </div>
                <div
                  style={{
                    'font-size': '11px',
                    color: tokens.colors.text.muted,
                    'line-height': '1.5',
                  }}
                >
                  Math, Reading, Writing & Language
                </div>
              </div>

              {/* ACT - 4 banks, 200 questions */}
              <div
                style={{
                  padding: tokens.spacing.md,
                  background: tokens.colors.surfaceElevated,
                  'border-radius': tokens.radius.md,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'space-between',
                    'margin-bottom': tokens.spacing.xs,
                  }}
                >
                  <div
                    style={{
                      'font-size': tokens.font.sizes.lg,
                      'font-weight': tokens.font.weights.bold,
                      color: tokens.colors.brand.primary,
                    }}
                  >
                    ACT
                  </div>
                  <span
                    style={{
                      'font-size': '11px',
                      color: tokens.colors.text.muted,
                      'font-family': tokens.font.monoFamily,
                    }}
                  >
                    200 Qs
                  </span>
                </div>
                <div
                  style={{
                    'font-size': '11px',
                    color: tokens.colors.text.muted,
                    'line-height': '1.5',
                  }}
                >
                  Math, English, Reading, Science
                </div>
              </div>

              {/* LSAT - 3 banks, 150 questions */}
              <div
                style={{
                  padding: tokens.spacing.md,
                  background: tokens.colors.surfaceElevated,
                  'border-radius': tokens.radius.md,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'space-between',
                    'margin-bottom': tokens.spacing.xs,
                  }}
                >
                  <div
                    style={{
                      'font-size': tokens.font.sizes.lg,
                      'font-weight': tokens.font.weights.bold,
                      color: tokens.colors.brand.secondary,
                    }}
                  >
                    LSAT
                  </div>
                  <span
                    style={{
                      'font-size': '11px',
                      color: tokens.colors.text.muted,
                      'font-family': tokens.font.monoFamily,
                    }}
                  >
                    150 Qs
                  </span>
                </div>
                <div
                  style={{
                    'font-size': '11px',
                    color: tokens.colors.text.muted,
                    'line-height': '1.5',
                  }}
                >
                  Logical Reasoning, Analytical Reasoning, Reading Comprehension
                </div>
              </div>

              {/* GMAT - 3 banks, 150 questions */}
              <div
                style={{
                  padding: tokens.spacing.md,
                  background: tokens.colors.surfaceElevated,
                  'border-radius': tokens.radius.md,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'space-between',
                    'margin-bottom': tokens.spacing.xs,
                  }}
                >
                  <div
                    style={{
                      'font-size': tokens.font.sizes.lg,
                      'font-weight': tokens.font.weights.bold,
                      color: tokens.colors.brand.secondary,
                    }}
                  >
                    GMAT
                  </div>
                  <span
                    style={{
                      'font-size': '11px',
                      color: tokens.colors.text.muted,
                      'font-family': tokens.font.monoFamily,
                    }}
                  >
                    150 Qs
                  </span>
                </div>
                <div
                  style={{
                    'font-size': '11px',
                    color: tokens.colors.text.muted,
                    'line-height': '1.5',
                  }}
                >
                  Quantitative, Verbal, Integrated Reasoning
                </div>
              </div>

              {/* MCAT - 5 banks, 250 questions */}
              <div
                style={{
                  padding: tokens.spacing.md,
                  background: tokens.colors.surfaceElevated,
                  'border-radius': tokens.radius.md,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'space-between',
                    'margin-bottom': tokens.spacing.xs,
                  }}
                >
                  <div
                    style={{
                      'font-size': tokens.font.sizes.lg,
                      'font-weight': tokens.font.weights.bold,
                      color: tokens.colors.brand.success,
                    }}
                  >
                    MCAT
                  </div>
                  <span
                    style={{
                      'font-size': '11px',
                      color: tokens.colors.text.muted,
                      'font-family': tokens.font.monoFamily,
                    }}
                  >
                    250 Qs
                  </span>
                </div>
                <div
                  style={{
                    'font-size': '11px',
                    color: tokens.colors.text.muted,
                    'line-height': '1.5',
                  }}
                >
                  Biology, Chemistry, Physics, Psych & Sociology, CARS
                </div>
              </div>

              {/* Advanced Math - 3 banks, 150 questions */}
              <div
                style={{
                  padding: tokens.spacing.md,
                  background: tokens.colors.surfaceElevated,
                  'border-radius': tokens.radius.md,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'space-between',
                    'margin-bottom': tokens.spacing.xs,
                  }}
                >
                  <div
                    style={{
                      'font-size': tokens.font.sizes.lg,
                      'font-weight': tokens.font.weights.bold,
                      color: tokens.colors.brand.success,
                    }}
                  >
                    Math
                  </div>
                  <span
                    style={{
                      'font-size': '11px',
                      color: tokens.colors.text.muted,
                      'font-family': tokens.font.monoFamily,
                    }}
                  >
                    150 Qs
                  </span>
                </div>
                <div
                  style={{
                    'font-size': '11px',
                    color: tokens.colors.text.muted,
                    'line-height': '1.5',
                  }}
                >
                  Calculus, Linear Algebra, Graph Theory
                </div>
              </div>
            </div>

            {/* Feature highlights */}
            <div
              style={{
                padding: `0 ${tokens.spacing.xl} ${tokens.spacing.xl}`,
                display: 'flex',
                'flex-direction': 'column',
                gap: tokens.spacing.sm,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tokens.spacing.sm,
                }}
              >
                <Target size={16} color={tokens.colors.brand.primary} weight="bold" />
                <span
                  style={{
                    'font-size': tokens.font.sizes.sm,
                    color: tokens.colors.text.secondary,
                  }}
                >
                  Adaptive engine serves the right questions based on your performance
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tokens.spacing.sm,
                }}
              >
                <ChartBar size={16} color={tokens.colors.brand.primary} weight="bold" />
                <span
                  style={{
                    'font-size': tokens.font.sizes.sm,
                    color: tokens.colors.text.secondary,
                  }}
                >
                  Progress tracking by topic, difficulty, and predicted test-day readiness
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tokens.spacing.sm,
                }}
              >
                <CheckCircle size={16} color={tokens.colors.brand.success} weight="bold" />
                <span
                  style={{
                    'font-size': tokens.font.sizes.sm,
                    color: tokens.colors.text.secondary,
                  }}
                >
                  Every question sourced from official materials and verified contributions -- zero
                  hallucinations
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* TACo Connection Section */}
        <section
          style={{
            background: tokens.colors.surface,
            border: `1px solid ${tokens.colors.border}`,
            'border-radius': tokens.radius.lg,
            padding: tokens.spacing.xxl,
            'text-align': 'center',
            'margin-bottom': tokens.spacing.xxl,
          }}
        >
          <h3
            style={{
              margin: `0 0 ${tokens.spacing.md}`,
              'font-size': tokens.font.sizes.xxl,
              'font-weight': tokens.font.weights.bold,
            }}
          >
            Connect to Your TACo Account
          </h3>
          <p
            style={{
              margin: `0 auto ${tokens.spacing.xl}`,
              'max-width': '600px',
              'font-size': tokens.font.sizes.base,
              color: tokens.colors.text.secondary,
              'line-height': '1.6',
            }}
          >
            After installing the extension, sign in with your TACo account to sync your settings,
            access premium features, and manage your subscription.
          </p>

          <Show
            when={auth.isAuthenticated()}
            fallback={
              <button
                onClick={() => setShowLogin(true)}
                style={{
                  padding: `${tokens.spacing.md} ${tokens.spacing.xl}`,
                  background: tokens.colors.brand.primary,
                  color: 'white',
                  border: 'none',
                  'border-radius': tokens.radius.md,
                  'font-size': tokens.font.sizes.base,
                  'font-weight': tokens.font.weights.semibold,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  'box-shadow': `0 0 20px rgba(216, 71, 39, 0.25)`,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = tokens.colors.brand.primaryHover;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = tokens.colors.brand.primary;
                }}
              >
                Sign In to TACo
              </button>
            }
          >
            <div
              style={{
                display: 'inline-flex',
                'align-items': 'center',
                gap: tokens.spacing.md,
                padding: tokens.spacing.lg,
                background: tokens.colors.surfaceElevated,
                'border-radius': tokens.radius.md,
                border: `1px solid ${tokens.colors.brand.success}`,
              }}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke={tokens.colors.brand.success}
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              <div style={{ 'text-align': 'left' }}>
                <div
                  style={{
                    'font-size': tokens.font.sizes.base,
                    'font-weight': tokens.font.weights.semibold,
                    color: tokens.colors.text.primary,
                  }}
                >
                  Connected as {auth.user()?.email}
                </div>
                <Show when={hasPremium()}>
                  <div
                    style={{
                      'font-size': tokens.font.sizes.sm,
                      color: tokens.colors.brand.success,
                    }}
                  >
                    Premium Active
                  </div>
                </Show>
                <Show when={!hasPremium()}>
                  <div
                    style={{
                      'font-size': tokens.font.sizes.sm,
                      color: tokens.colors.text.muted,
                    }}
                  >
                    No active subscription
                  </div>
                </Show>
              </div>
            </div>
            <div
              style={{
                'margin-top': tokens.spacing.lg,
                display: 'flex',
                gap: tokens.spacing.md,
                'justify-content': 'center',
                'flex-wrap': 'wrap',
              }}
            >
              <button
                onClick={() => navigate({ to: '/braingate/dashboard' })}
                style={{
                  padding: `${tokens.spacing.sm} ${tokens.spacing.lg}`,
                  background: tokens.colors.brand.primary,
                  color: 'white',
                  border: 'none',
                  'border-radius': tokens.radius.md,
                  'font-size': tokens.font.sizes.sm,
                  'font-weight': tokens.font.weights.semibold,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  'box-shadow': `0 0 15px rgba(216, 71, 39, 0.2)`,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = tokens.colors.brand.primaryHover;
                  e.currentTarget.style.boxShadow = `0 0 25px rgba(216, 71, 39, 0.35)`;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = tokens.colors.brand.primary;
                  e.currentTarget.style.boxShadow = `0 0 15px rgba(216, 71, 39, 0.2)`;
                }}
              >
                Go to Dashboard
              </button>
              <button
                onClick={() => navigate({ to: '/brain-gate/settings' })}
                style={{
                  padding: `${tokens.spacing.sm} ${tokens.spacing.lg}`,
                  background: 'transparent',
                  color: tokens.colors.brand.primary,
                  border: `1px solid ${tokens.colors.border}`,
                  'border-radius': tokens.radius.md,
                  'font-size': tokens.font.sizes.sm,
                  'font-weight': tokens.font.weights.medium,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = tokens.colors.brand.primary;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = tokens.colors.border;
                }}
              >
                Manage Extension Settings
              </button>
            </div>
          </Show>
        </section>

        {/* Features Section */}
        <section>
          <h3
            style={{
              margin: `0 0 ${tokens.spacing.xl}`,
              'font-size': tokens.font.sizes.xxl,
              'font-weight': tokens.font.weights.bold,
              'text-align': 'center',
            }}
          >
            How It Works
          </h3>
          <div
            style={{
              display: 'grid',
              'grid-template-columns': 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: tokens.spacing.lg,
            }}
          >
            <FeatureCard
              icon={<Key size={32} color={tokens.colors.brand.primary} weight="duotone" />}
              title="Progressive Blocking"
              description="Three categories: Pornography (maximum friction), Social Media (short bursts), and Entertainment (episode-based)."
            />
            <FeatureCard
              icon={<Sparkle size={32} color={tokens.colors.brand.primary} weight="duotone" />}
              title="Puzzle Challenges"
              description="Solve arithmetic and trivia puzzles to access blocked sites. Difficulty increases with each unlock."
            />
            <FeatureCard
              icon={<Clock size={32} color={tokens.colors.brand.primary} weight="duotone" />}
              title="Timed Access"
              description="Unlock sites for limited time windows. Break timers prevent impulsive repeated access."
            />
            <FeatureCard
              icon={<ChartBar size={32} color={tokens.colors.brand.primary} weight="duotone" />}
              title="Usage Tracking"
              description="See how many times you've unlocked sites, time spent, and patterns in your browsing."
            />
            <FeatureCard
              icon={
                <ArrowsClockwise size={32} color={tokens.colors.brand.primary} weight="duotone" />
              }
              title="Cloud Sync"
              description="Sync your settings and usage data across devices with your TACo account."
            />
            <FeatureCard
              icon={<Target size={32} color={tokens.colors.brand.primary} weight="duotone" />}
              title="Custom Exceptions"
              description="Add domain exceptions for work or educational purposes (premium feature)."
            />
          </div>
        </section>
      </main>

      {/* Login Modal */}
      <Show when={showLogin()}>
        <LoginModal isOpen={showLogin()} onClose={() => setShowLogin(false)} />
      </Show>
    </div>
  );
};

// ============================================================================
// FEATURE CARD COMPONENT
// ============================================================================

const FeatureCard: Component<{
  icon: JSX.Element;
  title: string;
  description: string;
}> = (props) => {
  return (
    <div
      style={{
        background: tokens.colors.surface,
        border: `1px solid ${tokens.colors.border}`,
        'border-radius': tokens.radius.lg,
        padding: tokens.spacing.xl,
      }}
    >
      <div
        style={{
          'margin-bottom': tokens.spacing.md,
          color: tokens.colors.brand.primary,
        }}
      >
        {props.icon}
      </div>
      <h4
        style={{
          margin: `0 0 ${tokens.spacing.sm}`,
          'font-size': tokens.font.sizes.lg,
          'font-weight': tokens.font.weights.semibold,
        }}
      >
        {props.title}
      </h4>
      <p
        style={{
          margin: '0',
          'font-size': tokens.font.sizes.sm,
          color: tokens.colors.text.secondary,
          'line-height': '1.6',
        }}
      >
        {props.description}
      </p>
    </div>
  );
};
