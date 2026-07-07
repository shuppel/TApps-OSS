/**
 * Liquid Design System Theme
 *
 * CELANDER - Fluid, adaptive interfaces with organic animations
 * Inspired by: water ripples, natural movement, morphing shapes
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Theme } from './types';

export const liquid: Theme = {
  name: 'celander',
  colors: {
    primary: '#3B82F6', // Ocean blue
    secondary: '#06B6D4', // Cyan stream
    accent: '#8B5CF6', // Violet ripple
    background: '#F0F9FF', // Light sky
    surface: '#FFFFFF',
    text: '#0F172A', // Deep water
    textMuted: '#64748B', // Misty gray
    border: '#E2E8F0', // Foam white
  },
  fonts: {
    heading: "'Dosis', system-ui, sans-serif",
    subheading: "'Gafata', Georgia, serif",
    body: "'Gafata', Georgia, serif",
  },
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '40px',
    xxl: '64px',
  },
  radii: {
    sm: '12px',
    md: '20px',
    lg: '28px',
    organic: '50% 50% 40% 60% / 60% 40% 60% 40%', // fluid blob
  },
  shadows: {
    sm: '0 4px 12px rgba(59, 130, 246, 0.08)',
    md: '0 8px 24px rgba(59, 130, 246, 0.12)',
    lg: '0 16px 48px rgba(59, 130, 246, 0.16)',
  },
};

// Animation timing functions for fluid motion
export const liquidAnimations = {
  flow: 'cubic-bezier(0.4, 0, 0.2, 1)',
  bounce: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  ripple: 'cubic-bezier(0.4, 0, 0, 1)',
  morph: 'cubic-bezier(0.65, 0, 0.35, 1)',
};

// Gradient definitions
export const liquidGradients = {
  primary: `linear-gradient(135deg, ${liquid.colors.primary}, ${liquid.colors.secondary})`,
  accent: `linear-gradient(135deg, ${liquid.colors.secondary}, ${liquid.colors.accent})`,
  surface: `linear-gradient(180deg, ${liquid.colors.surface}, ${liquid.colors.background})`,
};

// CSS custom properties generator
export const liquidCSS = `
  :root {
    --celander-primary: ${liquid.colors.primary};
    --celander-secondary: ${liquid.colors.secondary};
    --celander-accent: ${liquid.colors.accent};
    --celander-bg: ${liquid.colors.background};
    --celander-surface: ${liquid.colors.surface};
    --celander-text: ${liquid.colors.text};
    --celander-text-muted: ${liquid.colors.textMuted};
    --celander-border: ${liquid.colors.border};
  }
`;
