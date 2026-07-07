/**
 * Mobile and tablet detection hooks for Tenure app
 * Provides reactive viewport-based device detection
 *
 * CRITICAL FIX v1.2.3: Converted from per-component listeners to singleton
 * shared signals. Previously useMobile() was called 71+ times, each creating
 * its own window resize listener that never cleaned up on unmount.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, onCleanup, Accessor, createRoot } from 'solid-js';

export const MOBILE_BREAKPOINT = 768;
export const TABLET_BREAKPOINT = 1024;

/**
 * Detect if device has touch capability (mobile/tablet)
 */
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    // @ts-expect-error - msMaxTouchPoints is IE-specific
    navigator.msMaxTouchPoints > 0
  );
}

/**
 * Detect if this appears to be a mobile device (phone)
 * Uses combination of touch capability and screen dimensions
 */
export function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;

  const hasTouch = isTouchDevice();
  const screenWidth = window.screen.width;
  const screenHeight = window.screen.height;
  const smallerDimension = Math.min(screenWidth, screenHeight);

  // Mobile device: has touch AND smaller screen dimension is <= 768px (typical phone)
  return hasTouch && smallerDimension <= MOBILE_BREAKPOINT;
}

/**
 * Check if current viewport should be treated as mobile
 * Considers both viewport size AND device type for landscape handling
 */
function checkIsMobile(): boolean {
  if (typeof window === 'undefined') return false;

  const width = window.innerWidth;
  const height = window.innerHeight;

  // Portrait mobile: width <= 768
  if (width <= MOBILE_BREAKPOINT) return true;

  // Landscape mobile: touch device, width <= 1024, height <= 768
  // This catches phones in landscape mode
  if (isTouchDevice() && width <= TABLET_BREAKPOINT && height <= MOBILE_BREAKPOINT) {
    return true;
  }

  return false;
}

function checkIsTablet(): boolean {
  if (typeof window === 'undefined') return false;
  return !checkIsMobile() && window.innerWidth <= TABLET_BREAKPOINT;
}

// ============================================================================
// SINGLETON SHARED SIGNALS (v1.2.3 fix)
// ============================================================================
// Instead of 71+ per-component resize listeners, we create ONE shared signal
// at module scope with exactly ONE window resize listener.

let _sharedIsMobile: Accessor<boolean> | undefined;
let _sharedIsTablet: Accessor<boolean> | undefined;

function getSharedIsMobile(): Accessor<boolean> {
  if (_sharedIsMobile) return _sharedIsMobile;

  // Use createRoot so the effect lives outside any component tree
  createRoot((dispose) => {
    const [isMobile, setIsMobile] = createSignal(checkIsMobile());
    _sharedIsMobile = isMobile;

    const handleResize = () => setIsMobile(checkIsMobile());
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('orientationchange', handleResize);

    // Store dispose for potential cleanup if needed (though we never dispose
    // the singleton in practice)
    (getSharedIsMobile as { _dispose?: () => void })._dispose = dispose;

    onCleanup(() => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    });
  });

  return _sharedIsMobile!;
}

function getSharedIsTablet(): Accessor<boolean> {
  if (_sharedIsTablet) return _sharedIsTablet;

  createRoot((dispose) => {
    const [isTablet, setIsTablet] = createSignal(checkIsTablet());
    _sharedIsTablet = isTablet;

    const handleResize = () => setIsTablet(checkIsTablet());
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('orientationchange', handleResize);

    (getSharedIsTablet as { _dispose?: () => void })._dispose = dispose;

    onCleanup(() => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    });
  });

  return _sharedIsTablet!;
}

/**
 * Hook to detect if viewport is mobile-sized
 * Handles both portrait and landscape mobile devices
 * @returns Accessor<boolean> - Reactive signal that updates on resize
 *
 * NOTE: v1.2.3 - This now returns a singleton shared signal. The resize listener
 * is created once at module scope, not per-component. Safe to call from any
 * number of components without listener accumulation.
 */
export function useMobile(): Accessor<boolean> {
  return getSharedIsMobile();
}

/**
 * Hook to detect if viewport is tablet-sized (between mobile and tablet breakpoints)
 * @returns Accessor<boolean> - Reactive signal that updates on resize
 *
 * NOTE: v1.2.3 - This now returns a singleton shared signal.
 */
export function useTablet(): Accessor<boolean> {
  return getSharedIsTablet();
}

/**
 * Hook to detect if user is on a mobile device (regardless of current viewport)
 * Useful for determining device capabilities rather than layout
 * @returns Accessor<boolean> - Reactive signal (doesn't change on resize, only on mount)
 */
export function useIsMobileDevice(): Accessor<boolean> {
  const [isMobileDeviceState, setIsMobileDeviceState] = createSignal(false);

  // In SolidJS, we can safely read the shared signal inside a createEffect
  // but this signal is intentionally static (only set once on mount).
  if (typeof window !== 'undefined') {
    setIsMobileDeviceState(isMobileDevice());
  }

  return isMobileDeviceState;
}
