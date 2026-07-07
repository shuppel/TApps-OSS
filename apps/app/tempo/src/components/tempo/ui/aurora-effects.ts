/**
 * Aurora Effects Utility
 *
 * Shared aurora background animations for Tempo views.
 * Provides consistent atmospheric styling across Sessions, Ledger, and Queue.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// Track if styles have been injected to avoid duplicates
let stylesInjected = false;

/**
 * Injects aurora animation keyframes into the document head.
 * Safe to call multiple times - will only inject once.
 */
export function injectAuroraStyles(): void {
  if (stylesInjected) return;

  const auroraStyles = document.createElement('style');
  auroraStyles.id = 'tempo-aurora-styles';
  auroraStyles.textContent = `
    @keyframes aurora-shift {
      0%, 100% {
        transform: translate(0, 0) scale(1);
        opacity: 0.6;
      }
      33% {
        transform: translate(30px, -20px) scale(1.1);
        opacity: 0.7;
      }
      66% {
        transform: translate(-20px, 30px) scale(0.95);
        opacity: 0.5;
      }
    }
    
    @keyframes aurora-pulse {
      0%, 100% {
        opacity: 0.3;
      }
      50% {
        opacity: 0.6;
      }
    }

    @keyframes shimmer {
      0% {
        opacity: 0.1;
        transform: translateX(-100%);
      }
      50% {
        opacity: 0.15;
      }
      100% {
        opacity: 0.1;
        transform: translateX(100%);
      }
    }
  `;
  document.head.appendChild(auroraStyles);
  stylesInjected = true;
}

/**
 * Aurora background style configuration.
 * Returns inline styles for the main aurora gradient background.
 */
export const auroraBackgroundStyle = {
  position: 'absolute' as const,
  top: '-100px',
  left: '-20%',
  width: '140%',
  height: '100vh',
  background: `
    radial-gradient(ellipse at 30% 20%, rgba(94, 106, 210, 0.15) 0%, transparent 50%),
    radial-gradient(ellipse at 70% 60%, rgba(16, 185, 129, 0.12) 0%, transparent 50%),
    radial-gradient(ellipse at 50% 80%, rgba(217, 119, 6, 0.08) 0%, transparent 50%)
  `,
  filter: 'blur(60px)',
  opacity: 0.6,
  'pointer-events': 'none' as const,
  'z-index': 0,
  animation: 'aurora-shift 20s ease-in-out infinite',
};

/**
 * Mobile aurora background - extends further to ensure full coverage
 */
export const auroraBackgroundStyleMobile = {
  position: 'absolute' as const,
  top: '-100px',
  left: '-20%',
  width: '140%',
  height: '150vh', // Extra height to ensure coverage
  background: `
    radial-gradient(ellipse at 30% 10%, rgba(94, 106, 210, 0.12) 0%, transparent 40%),
    radial-gradient(ellipse at 70% 40%, rgba(16, 185, 129, 0.1) 0%, transparent 40%),
    radial-gradient(ellipse at 50% 70%, rgba(217, 119, 6, 0.06) 0%, transparent 40%)
  `,
  filter: 'blur(60px)',
  opacity: 0.5,
  'pointer-events': 'none' as const,
  'z-index': 0,
  animation: 'aurora-shift 20s ease-in-out infinite',
};

/**
 * Floating orb style configuration.
 * Returns inline styles for the atmospheric floating orb.
 */
export const floatingOrbStyle = {
  position: 'absolute' as const,
  top: '20%',
  right: '10%',
  width: '300px',
  height: '300px',
  background: 'radial-gradient(circle, rgba(94, 106, 210, 0.1) 0%, transparent 70%)',
  'border-radius': '50%',
  filter: 'blur(40px)',
  'pointer-events': 'none' as const,
  'z-index': 0,
  animation: 'aurora-pulse 8s ease-in-out infinite',
};

/**
 * Content wrapper style for proper z-index layering above aurora effects.
 */
export const contentWrapperStyle = {
  position: 'relative' as const,
  'z-index': 1,
  display: 'flex',
  'flex-direction': 'column' as const,
  gap: '20px',
};
