/**
 * Paywall Component
 *
 * Modal shown when users try to access premium features.
 * Desktop: bottom-right floating card (non-blocking).
 * Mobile: full-screen with X top-right.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal, onMount, onCleanup } from 'solid-js';
import { useAuth } from '@shared/auth';
import { logger } from '@shared/auth';
import { LoginModal } from './LoginModal';
import { getPriceIdForFeature } from '@shared/auth';

// Inline Doodle icons to avoid @shared/ui dependency
const DoodleRocket: Component<{ size?: number; color?: string }> = (props) => {
  const size = () => props.size || 24;
  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 24 24"
      fill="none"
      stroke={props.color || 'currentColor'}
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M12 2C12 2 8 6 8 14L5 17L7 19L10 16C10 16 11 18 12 22C13 18 14 16 14 16L17 19L19 17L16 14C16 6 12 2 12 2Z" />
      <circle cx="12" cy="10" r="2" />
      <path d="M10 19C10 20 11 21 12 21.5C13 21 14 20 14 19" opacity="0.6" />
    </svg>
  );
};

const DoodleShield: Component<{ size?: number; color?: string }> = (props) => {
  const size = () => props.size || 24;
  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 24 24"
      fill="none"
      stroke={props.color || 'currentColor'}
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M12 3L4 7V12C4 16.5 7.5 20.5 12 21.5C16.5 20.5 20 16.5 20 12V7L12 3Z" />
      <path d="M9 12L11 14L15 10" />
      <path d="M12 3.2C12.1 3.1 12.3 3.2 12.2 3.3" opacity="0.4" />
    </svg>
  );
};

// ============================================================================
// DESIGN TOKENS - TACo Brand Tricolor
// ============================================================================

const tokens = {
  colors: {
    background: '#0F0F1A',
    surface: '#1A1A2E',
    surfaceHover: '#252540',
    border: '#2A2A45',
    text: {
      primary: '#FFFFFF',
      secondary: '#A0A0B8',
      muted: '#6B6B80',
    },
    brand: {
      coral: '#FF6B6B',
      yellow: '#FFE66D',
      teal: '#4ECDC4',
    },
  },
  radius: {
    sm: '6px',
    md: '12px',
    lg: '16px',
    xl: '24px',
  },
};

// ============================================================================
// TYPES
// ============================================================================

interface PaywallProps {
  isOpen: boolean;
  onClose: () => void;
  feature:
    | 'tenure_extras'
    | 'tempo_extras'
    | 'echoprax_extras'
    | 'brain_gate'
    | 'sync'
    | 'backup'
    | 'feedback_request'
    | 'celander_extras';
  featureName?: string;
  showDontRemind?: boolean;
  onDontRemindChange?: (checked: boolean) => void;
}

interface FeatureConfig {
  title: string;
  description: string;
  benefits: string[];
  price: string;
  priceAnnual?: string;
  priceSubtext?: string;
  ctaText: string;
  icon: 'rocket' | 'shield'; // Which Doodle icon to use
}

// ============================================================================
// FEATURE CONFIGS
// ============================================================================

const FEATURE_CONFIGS: Record<string, FeatureConfig> = {
  tenure_extras: {
    title: 'Tenure Extras',
    description:
      'AI-powered resume tools and real-time labor market intelligence from the U.S. Bureau of Labor Statistics.',
    benefits: [
      'Real-Time BLS Market Data — unemployment, job openings, wage trends',
      'Industry Heatmap — see which sectors are hiring vs. cooling',
      'Occupation Wage Benchmarking — national, state, and metro comparisons',
      'AI Resume Upload & Analysis',
      'Job-Based & Role-Based Resume Generation',
      'AI Cover Letter Generation',
      'Job Posting Scraper',
      'Pipeline Flow, Conversion Analytics & Activity Trends',
    ],
    price: '$4/mo',
    priceAnnual: '$40/year',
    priceSubtext: 'or $40/year (save 17%)',
    ctaText: 'Upgrade to Tenure Extras',
    icon: 'rocket',
  },
  tempo_extras: {
    title: 'Tempo Extras',
    description: 'Supercharge your productivity with AI assistance.',
    benefits: [
      'AI task refinement & suggestions',
      'Smart brain dump processing',
      'Automatic task prioritization',
      'Time estimation assistance',
      'Weekly productivity insights',
    ],
    price: '$16/mo',
    priceAnnual: '$120/year',
    priceSubtext: 'or $120/year (save 38%)',
    ctaText: 'Upgrade to Tempo Extras',
    icon: 'rocket',
  },
  // echoprax_extras removed - not launched yet
  /*
  echoprax_extras: {
    title: 'Echoprax Extras',
    description: 'Unlimited AI-powered workout generation.',
    benefits: [
      'Unlimited AI workout generation',
      'Advanced workout scheduling',
      'Workout history sync',
      'Custom exercise library',
      'Priority support',
    ],
    price: '$8/mo',
    priceAnnual: '$80/year',
    priceSubtext: 'or $80/year (save 17%)',
    ctaText: 'Upgrade to Echoprax Extras',
    icon: 'rocket',
  },
  */
  brain_gate: {
    title: 'BrainGate Extras',
    description: 'Advanced content blocking and focus tools for your browser.',
    benefits: [
      'Question bank to earn temporary access',
      'URL-specific allowances within blocked domains',
      'Advanced blocking (subreddits, Twitter accounts, etc.)',
      'Cross-device sync for block rules',
      'Priority support',
    ],
    price: '$5/mo',
    priceAnnual: '$50/year',
    priceSubtext: 'or $50/year (save $10)',
    ctaText: 'Upgrade to BrainGate Extras',
    icon: 'rocket',
  },
  sync: {
    title: 'Sync & Backup',
    description: 'Keep your data safe across all devices.',
    benefits: [
      'Cloud backup for all your data',
      'Restore on any device',
      'Email backup on cancellation',
      '2-year cold storage retention',
      'Priority support',
    ],
    price: '$5/mo',
    priceAnnual: '$50/year',
    priceSubtext: 'or $50/year (save $10)',
    ctaText: 'Enable Sync & Backup',
    icon: 'shield',
  },
  backup: {
    title: 'Sync & Backup',
    description: 'Backup your data to the cloud.',
    benefits: [
      'One-click cloud backup',
      'Restore on new devices',
      'Never lose your data',
      'Email backup on cancellation',
      'Works across all TACo apps',
    ],
    price: '$5/mo',
    priceAnnual: '$50/year',
    priceSubtext: 'or $50/year (save $10)',
    ctaText: 'Enable Backup',
    icon: 'shield',
  },
  feedback_request: {
    title: 'Tenure Extras',
    description: '360 Feedback Collection for your performance reviews.',
    benefits: [
      'Send feedback requests to managers & peers',
      'Share via email invitation or direct link',
      'Secure 6-digit access codes',
      'Track request statuses in real-time',
      'Encrypted feedback responses',
      'Resend & remind capabilities',
    ],
    price: '$4/mo',
    priceAnnual: '$40/year',
    priceSubtext: 'or $40/year (save 17%)',
    ctaText: 'Upgrade to Tenure Extras',
    icon: 'rocket',
  },
  celander_extras: {
    title: 'Celander Extras',
    description: 'Advanced scheduling with SMS, custom branding, and unlimited booking links.',
    benefits: [
      'Connect up to 6 calendars',
      'Unlimited meetings & booking links',
      'Custom booking link branding',
      'SMS & Email meeting invites',
      'Automated meeting reminders',
      'Schedule outreach campaigns',
    ],
    price: '$6/mo',
    priceAnnual: '$60/year',
    priceSubtext: 'or $60/year (save 17%)',
    ctaText: 'Upgrade to Celandar Extras',
    icon: 'rocket',
  },
};

// ============================================================================
// COMPONENT
// ============================================================================

export const Paywall: Component<PaywallProps> = (props) => {
  const auth = useAuth();
  const [showLogin, setShowLogin] = createSignal(false);
  const [isLoading, setIsLoading] = createSignal(false);
  const [dontRemindChecked, setDontRemindChecked] = createSignal(false);
  const [isMobile, setIsMobile] = createSignal(window.innerWidth <= 768);

  // Track viewport for responsive layout
  onMount(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    onCleanup(() => window.removeEventListener('resize', handleResize));
  });

  const config = () => FEATURE_CONFIGS[props.feature] || FEATURE_CONFIGS.sync;

  const handleUpgrade = async () => {
    // If not logged in, show login first
    if (!auth.isAuthenticated()) {
      setShowLogin(true);
      return;
    }

    setIsLoading(true);

    try {
      // Build return URLs to bring user back to current page after checkout
      const currentUrl = window.location.origin + window.location.pathname;
      const successUrl = `${currentUrl}?purchase_success=true`;
      const cancelUrl = `${currentUrl}?purchase_canceled=true`;

      const response = await fetch('/api/billing/create-checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('taco_session_token')}`,
        },
        body: JSON.stringify({
          items: [{ priceId: await getPriceIdForFeature(props.feature), quantity: 1 }],
          successUrl,
          cancelUrl,
        }),
      });

      const data = await response.json();

      if (data.url) {
        window.location.href = data.url;
      } else {
        logger.billing.error('No checkout URL returned', { error: data.error, code: data.code });
      }
    } catch (error) {
      logger.billing.error('Checkout error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoginSuccess = () => {
    setShowLogin(false);
  };

  const handleDontRemindToggle = (checked: boolean) => {
    setDontRemindChecked(checked);
    if (props.onDontRemindChange) {
      props.onDontRemindChange(checked);
    }
  };

  // Desktop: bottom-right floating card, non-blocking
  // Mobile: full-screen overlay
  const isDesktop = () => !isMobile();

  return (
    <Show when={props.isOpen}>
      <>
        {/* Login Modal */}
        <LoginModal
          isOpen={showLogin()}
          onClose={() => setShowLogin(false)}
          onSuccess={handleLoginSuccess}
        />

        {/* Paywall Modal */}
        <Show when={!showLogin()}>
          <div
            style={{
              position: 'fixed',
              ...(isDesktop()
                ? {
                    bottom: '20px',
                    right: '20px',
                    'z-index': 9998,
                  }
                : {
                    inset: 0,
                    'z-index': 9998,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    padding: '16px',
                  }),
            }}
          >
            {/* Mobile backdrop only */}
            <Show when={!isDesktop()}>
              <div
                onClick={() => props.onClose()}
                style={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    'radial-gradient(ellipse at center, rgba(0, 0, 0, 0.8) 0%, rgba(15, 15, 26, 0.95) 100%)',
                  'backdrop-filter': 'blur(8px)',
                  '-webkit-backdrop-filter': 'blur(8px)',
                }}
              />
            </Show>

            {/* Animated gradient border wrapper */}
            <div
              style={{
                position: 'relative',
                padding: '3px',
                'border-radius': tokens.radius.xl,
                background: `linear-gradient(90deg, 
                  ${tokens.colors.brand.coral} 0%, 
                  ${tokens.colors.brand.yellow} 33%, 
                  ${tokens.colors.brand.teal} 66%,
                  ${tokens.colors.brand.coral} 100%
                )`,
                'background-size': '300% 100%',
                animation:
                  'paywallBorderFlow 4s linear infinite, paywallFadeIn 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                'box-shadow': `
                  0 0 40px rgba(255, 107, 107, 0.3),
                  0 24px 48px rgba(0, 0, 0, 0.6)
                `,
                ...(isDesktop()
                  ? {
                      width: '100%',
                      'max-width': '380px',
                    }
                  : {
                      width: '100%',
                      'max-width': '440px',
                    }),
              }}
            >
              {/* Inner card content */}
              <div
                style={{
                  position: 'relative',
                  background: tokens.colors.surface,
                  'border-radius': `calc(${tokens.radius.xl} - 3px)`,
                  width: '100%',
                  'box-sizing': 'border-box',
                  overflow: 'hidden',
                  ...(isDesktop()
                    ? {
                        'max-height': 'calc(100vh - 80px)',
                        'overflow-y': 'auto',
                      }
                    : {}),
                }}
              >
                {/* Header */}
                <div
                  style={{
                    padding: '24px 24px 16px',
                    'text-align': 'center',
                    position: 'relative',
                    background: tokens.colors.surface,
                  }}
                >
                  {/* Close button */}
                  <button
                    onClick={() => props.onClose()}
                    style={{
                      position: 'absolute',
                      top: '12px',
                      right: '12px',
                      background: 'transparent',
                      border: 'none',
                      color: tokens.colors.text.muted,
                      cursor: 'pointer',
                      padding: '6px',
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      'border-radius': tokens.radius.sm,
                      transition: 'color 0.2s, background 0.2s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = tokens.colors.text.primary;
                      e.currentTarget.style.background = tokens.colors.surfaceHover;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = tokens.colors.text.muted;
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                    >
                      <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                  </button>

                  {/* Feature Icon */}
                  <div
                    style={{
                      width: '56px',
                      height: '56px',
                      background: `linear-gradient(135deg, ${tokens.colors.brand.coral}, ${tokens.colors.brand.yellow}, ${tokens.colors.brand.teal})`,
                      'border-radius': '14px',
                      margin: '0 auto 12px',
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      'box-shadow': `0 4px 16px ${tokens.colors.brand.coral}40`,
                    }}
                  >
                    <Show when={config().icon === 'rocket'}>
                      <DoodleRocket size={32} color="white" />
                    </Show>
                    <Show when={config().icon === 'shield'}>
                      <DoodleShield size={32} color="white" />
                    </Show>
                  </div>

                  <h2
                    style={{
                      margin: '0 0 6px',
                      'font-size': '20px',
                      'font-weight': '700',
                      color: tokens.colors.text.primary,
                    }}
                  >
                    {config().title}
                  </h2>

                  <p
                    style={{
                      margin: 0,
                      'font-size': '14px',
                      color: tokens.colors.text.secondary,
                    }}
                  >
                    {config().description}
                  </p>
                </div>

                {/* Content */}
                <div style={{ padding: '0 24px 24px' }}>
                  {/* Benefits list */}
                  <ul
                    style={{
                      margin: '0 0 20px',
                      padding: 0,
                      'list-style': 'none',
                    }}
                  >
                    <For each={config().benefits}>
                      {(benefit) => (
                        <li
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '10px',
                            padding: '8px 0',
                            'border-bottom': `1px solid ${tokens.colors.border}`,
                          }}
                        >
                          <div
                            style={{
                              width: '18px',
                              height: '18px',
                              background: `${tokens.colors.brand.coral}20`,
                              'border-radius': '50%',
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'center',
                              'flex-shrink': 0,
                            }}
                          >
                            <svg
                              width="10"
                              height="10"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke={tokens.colors.brand.coral}
                              stroke-width="3"
                            >
                              <path d="M20 6L9 17l-5-5" />
                            </svg>
                          </div>
                          <span
                            style={{ 'font-size': '13px', color: tokens.colors.text.secondary }}
                          >
                            {benefit}
                          </span>
                        </li>
                      )}
                    </For>
                  </ul>

                  {/* Price */}
                  <div
                    style={{
                      'text-align': 'center',
                      'margin-bottom': '16px',
                    }}
                  >
                    <span
                      style={{
                        'font-size': '28px',
                        'font-weight': '700',
                        color: tokens.colors.text.primary,
                      }}
                    >
                      {config().price}
                    </span>
                    <span
                      style={{
                        'font-size': '13px',
                        color: tokens.colors.text.muted,
                        'margin-left': '4px',
                      }}
                    >
                      /month
                    </span>
                    <Show when={config().priceSubtext}>
                      <div
                        style={{
                          'font-size': '12px',
                          color: tokens.colors.text.secondary,
                          'margin-top': '4px',
                        }}
                      >
                        {config().priceSubtext}
                      </div>
                    </Show>
                  </div>

                  {/* CTA Button */}
                  <button
                    onClick={handleUpgrade}
                    disabled={isLoading()}
                    style={{
                      width: '100%',
                      padding: '12px 20px',
                      'font-size': '15px',
                      'font-weight': '600',
                      color: isLoading() ? tokens.colors.text.muted : tokens.colors.background,
                      background: isLoading()
                        ? 'rgba(255, 255, 255, 0.1)'
                        : `linear-gradient(135deg, ${tokens.colors.brand.coral} 0%, ${tokens.colors.brand.yellow} 50%, ${tokens.colors.brand.teal} 100%)`,
                      border: 'none',
                      'border-radius': '10px',
                      cursor: isLoading() ? 'not-allowed' : 'pointer',
                      transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      gap: '8px',
                      'box-shadow': isLoading() ? 'none' : '0 4px 16px rgba(255, 107, 107, 0.35)',
                    }}
                    onMouseEnter={(e) => {
                      if (!isLoading()) {
                        e.currentTarget.style.transform = 'translateY(-1px)';
                        e.currentTarget.style.boxShadow = '0 6px 20px rgba(255, 107, 107, 0.45)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isLoading()) {
                        e.currentTarget.style.transform = 'translateY(0)';
                        e.currentTarget.style.boxShadow = '0 4px 16px rgba(255, 107, 107, 0.35)';
                      }
                    }}
                    onMouseDown={(e) => {
                      if (!isLoading()) {
                        e.currentTarget.style.transform = 'translateY(0) scale(0.98)';
                      }
                    }}
                    onMouseUp={(e) => {
                      if (!isLoading()) {
                        e.currentTarget.style.transform = 'translateY(-1px) scale(1)';
                      }
                    }}
                  >
                    {isLoading()
                      ? 'Loading...'
                      : auth.isAuthenticated()
                        ? config().ctaText
                        : 'Sign in to upgrade'}
                  </button>

                  {/* Don't remind me checkbox */}
                  <Show when={props.showDontRemind}>
                    <label
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                        gap: '8px',
                        'margin-top': '14px',
                        cursor: 'pointer',
                        'user-select': 'none',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={dontRemindChecked()}
                        onChange={(e) => handleDontRemindToggle(e.currentTarget.checked)}
                        style={{
                          width: '16px',
                          height: '16px',
                          cursor: 'pointer',
                          'accent-color': tokens.colors.brand.coral,
                        }}
                      />
                      <span
                        style={{
                          'font-size': '13px',
                          color: tokens.colors.text.muted,
                        }}
                      >
                        Don't remind me again
                      </span>
                    </label>
                  </Show>

                  {/* Secondary action */}
                  <button
                    onClick={() => props.onClose()}
                    style={{
                      width: '100%',
                      padding: '10px',
                      'margin-top': '10px',
                      'font-size': '13px',
                      color: tokens.colors.text.muted,
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      transition: 'color 0.2s',
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.color = tokens.colors.text.secondary)
                    }
                    onMouseLeave={(e) => (e.currentTarget.style.color = tokens.colors.text.muted)}
                  >
                    Maybe later
                  </button>
                </div>
              </div>
              {/* End inner card */}
            </div>
            {/* End gradient border wrapper */}

            {/* Keyframes for animations */}
            <style>
              {`
                @keyframes paywallBorderFlow {
                  0% {
                    background-position: 0% 50%;
                  }
                  100% {
                    background-position: 300% 50%;
                  }
                }

                @keyframes paywallFadeIn {
                  from {
                    opacity: 0;
                    transform: scale(0.95) translateY(-10px);
                  }
                  to {
                    opacity: 1;
                    transform: scale(1) translateY(0);
                  }
                }
              `}
            </style>
          </div>
        </Show>
      </>
    </Show>
  );
};

export default Paywall;
