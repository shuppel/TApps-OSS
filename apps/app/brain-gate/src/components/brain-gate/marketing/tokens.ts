/**
 * Braingate Premium Marketing - Design Tokens
 *
 * Extends the Brain Gate brand palette (Nightfall + Papermorphic)
 * with marketing-specific tokens for parallax, paper, and hero components.
 *
 * Brand colors:
 *   Primary: #D84727 (Burnt Tangerine)
 *   Secondary: #FFB30F (Amber Flame)
 *   Success: #1D9E5C (Turf Green)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

export const mktTokens = {
  colors: {
    // Core nightfall palette (inherited from BrainGateApp)
    background: '#0D0F0D',
    backgroundLight: '#151815',
    surface: 'rgba(255, 255, 255, 0.02)',
    surfaceHover: 'rgba(255, 255, 255, 0.05)',
    surfaceElevated: '#1C1F1C',

    // Borders
    border: 'rgba(53, 56, 53, 0.8)',
    borderLight: 'rgba(255, 255, 255, 0.12)',

    // Text
    text: '#F0F4EF',
    textSecondary: '#E0E4DF',
    textMuted: '#808580',
    textDim: 'rgba(255, 255, 255, 0.35)',

    // Brand accents
    brand: {
      primary: '#D84727',
      primaryHover: '#E85A3A',
      primaryGlow: 'rgba(216, 71, 39, 0.25)',
      secondary: '#FFB30F',
      secondaryGlow: 'rgba(255, 179, 15, 0.2)',
      success: '#1D9E5C',
      successGlow: 'rgba(29, 158, 92, 0.2)',
    },

    // Extended accent palette for cards
    accent: {
      indigo: '#6366F1',
      violet: '#8B5CF6',
      cyan: '#06B6D4',
      emerald: '#10B981',
      amber: '#F59E0B',
      rose: '#F43F5E',
    },

    // Gradients
    gradients: {
      hero: 'linear-gradient(135deg, #D84727 0%, #FFB30F 50%, #1D9E5C 100%)',
      heroSubtle: 'linear-gradient(135deg, #D84727 0%, #E85A3A 100%)',
      card: 'linear-gradient(145deg, rgba(216, 71, 39, 0.06), rgba(255, 179, 15, 0.03))',
      glow: 'radial-gradient(ellipse at 50% 0%, rgba(216, 71, 39, 0.12), transparent 60%)',
      paper: 'linear-gradient(145deg, #FAFAFA, #F5F2E8)',
    },

    // Papermorphic palette
    paper: {
      white: '#FAFAFA',
      cream: '#F5F2E8',
      warm: '#FAF8F0',
      shadow: 'rgba(0, 0, 0, 0.08)',
      fold: 'rgba(0, 0, 0, 0.04)',
      ink: '#1A1A2E',
      pencil: '#6B7280',
      highlight: 'rgba(216, 71, 39, 0.08)',
    },
  },

  fonts: {
    brand: "'Shupp', 'DM Sans', system-ui, sans-serif",
    heading: "'Inter', 'Helvetica Neue', Helvetica, Arial, system-ui, sans-serif",
    body: "'Inter', 'Helvetica Neue', Helvetica, Arial, system-ui, sans-serif",
    mono: "'JetBrains Mono', 'SF Mono', 'Fira Code', monospace",
  },

  spacing: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '32px',
    '2xl': '48px',
    '3xl': '64px',
    '4xl': '96px',
    '5xl': '128px',
  },

  radius: {
    sm: '6px',
    md: '8px',
    lg: '12px',
    xl: '16px',
    '2xl': '24px',
    pill: '9999px',
  },

  shadows: {
    sm: '0 1px 2px rgba(0, 0, 0, 0.15)',
    md: '0 4px 12px rgba(0, 0, 0, 0.2)',
    lg: '0 12px 32px rgba(0, 0, 0, 0.25)',
    xl: '0 20px 48px rgba(0, 0, 0, 0.3)',
    glow: '0 0 40px rgba(216, 71, 39, 0.2)',
    glowStrong: '0 0 60px rgba(216, 71, 39, 0.35)',
    paper: {
      flat: '0 1px 3px rgba(0, 0, 0, 0.06)',
      raised: '0 4px 8px rgba(0, 0, 0, 0.08), 0 2px 4px rgba(0, 0, 0, 0.04)',
      lifted: '0 12px 24px rgba(0, 0, 0, 0.1), 0 4px 8px rgba(0, 0, 0, 0.06)',
      floating: '0 20px 40px rgba(0, 0, 0, 0.12), 0 8px 16px rgba(0, 0, 0, 0.08)',
    },
  },

  // Responsive breakpoints (px values for programmatic media query injection)
  breakpoints: {
    sm: 480,
    md: 768,
    lg: 1024,
    xl: 1280,
  },
} as const;

/** Type helper for consuming tokens */
export type MktTokens = typeof mktTokens;
