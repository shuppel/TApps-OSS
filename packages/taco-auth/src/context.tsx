/**
 * Authentication Context
 *
 * Solid.js context provider for authentication state.
 * Handles session persistence, validation, and subscription checks.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  createContext,
  useContext,
  createSignal,
  onMount,
  ParentComponent,
  Accessor,
} from 'solid-js';

import { logger } from './logger';

import {
  User,
  SubscriptionProduct,
  handleAuthCallback,
  validateSession,
  requestMagicLink,
  logout as authLogout,
  hasSubscription,
  hasSyncSubscription,
  hasAppSync,
  hasAppExtras,
  isTacoClubMember,
  getAndClearRedirectIntent,
  getStoredToken,
} from './client';
import {
  clearSubscriptionCache,
  clearAllSubscriptionData,
  setSubscriptionCacheFromData,
} from './feature-gates';

import { getTacoSyncEngine, destroyTacoSyncEngine, getOrCreateDeviceId } from '@shared/sync';

// ============================================================================
// TYPES
// ============================================================================

interface AuthContextValue {
  // State
  user: Accessor<User | null>;
  isLoading: Accessor<boolean>;
  isAuthenticated: Accessor<boolean>;

  // Actions
  login: (email: string) => Promise<{ success: boolean; message: string }>;
  logout: (redirectTo?: string) => void;
  refreshSession: () => Promise<void>;

  // Subscription checks
  hasSubscription: (product: SubscriptionProduct) => boolean;
  hasSyncSubscription: () => boolean;
  hasAppSync: (app: 'tempo' | 'tenure') => boolean;
  hasAppExtras: (app: 'tempo' | 'tenure') => boolean;
  isTacoClubMember: () => boolean;
}

// ============================================================================
// CONTEXT
// ============================================================================

const AuthContext = createContext<AuthContextValue>();

// ============================================================================
// PROVIDER
// ============================================================================

export const AuthProvider: ParentComponent = (props) => {
  const [user, setUser] = createSignal<User | null>(null);
  const [isLoading, setIsLoading] = createSignal(true);

  // Derived state
  const isAuthenticated = () => user() !== null;

  /**
   * Initialize auth state on mount
   */
  onMount(async () => {
    try {
      const authStartTime = globalThis.performance.now();

      // First, check for auth callback (user clicking magic link)
      const wasCallback = handleAuthCallback();

      // Validate existing session
      const sessionUser = await validateSession();

      const validateDuration = Math.round(globalThis.performance.now() - authStartTime);
      logger.auth.debug(`Session validation completed in ${validateDuration}ms`);

      // Initialize subscription cache BEFORE setting user signal.
      // Setting the user signal triggers reactive effects in components (e.g.,
      // BrainGateDashboard's canUseBrainGate() check). Those effects read from
      // getCachedSubscriptions() synchronously, so the cache MUST be populated
      // before the signal fires — otherwise gates evaluate against an empty array
      // and incorrectly deny access (e.g., TACo Club not granting BrainGate).
      if (sessionUser) {
        setSubscriptionCacheFromData(sessionUser.subscriptions || []);
      }

      // Defer setUser to avoid triggering reactive re-renders during onMount.
      // SolidJS portal/conditional components in children can't handle signal
      // updates while the reconciler is still mounting. The subscription cache
      // is already populated (above), so effects that read it synchronously
      // will see correct data when they fire after the microtask.
      queueMicrotask(() => setUser(sessionUser));

      // If transitioning from anonymous → authenticated, update engine userId
      if (sessionUser) {
        const engine = getTacoSyncEngine();
        if (engine && engine.getUserId().startsWith('anon-')) {
          engine.updateUserId(sessionUser.userId).catch((err: unknown) => {
            logger.auth.warn('Failed to update engine userId on auth transition:', err);
          });
        }
      }

      // v1.3.0: Initialize unified sync engine for ALL users (authenticated + anonymous).
      // Anonymous users get an engine with a generated anonymous ID so local data
      // persists to IndexedDB. When they later log in, the userId is updated.
      try {
        const deviceId = getOrCreateDeviceId();
        const engineUserId = sessionUser?.userId || `anon-${deviceId}`;
        const engine = getTacoSyncEngine(engineUserId, deviceId);
        if (engine) {
          engine.init().catch((err: unknown) => {
            logger.auth.warn('Unified sync engine init failed:', err);
          });
          logger.auth.debug('Unified sync engine initialized', {
            userType: sessionUser ? 'authenticated' : 'anonymous',
            userId: engineUserId,
          });
        }
      } catch (err) {
        logger.auth.warn('Failed to initialize unified sync engine:', err);
      }

      if (sessionUser) {
        // Authenticated: sync will push/pull when apps are accessed.
        // Anonymous: local-only mode, no server sync.
        logger.auth.debug('Sync will initialize on-demand when apps are accessed');
      }

      const totalAuthDuration = Math.round(globalThis.performance.now() - authStartTime);
      logger.auth.debug(
        `Auth initialization completed in ${totalAuthDuration}ms (user: ${sessionUser ? 'authenticated' : 'anonymous'})`
      );

      // If we just processed a callback and got a valid session,
      // show a success notification and handle redirect
      if (wasCallback && sessionUser) {
        logger.auth.info('Successfully logged in as:', sessionUser.email);

        // Show a temporary success notification
        const notification = document.createElement('div');
        notification.innerHTML = `
          <div style="
            position: fixed;
            top: 80px;
            right: 24px;
            background: linear-gradient(135deg, #10B981 0%, #059669 100%);
            color: white;
            padding: 16px 20px;
            border-radius: 12px;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
            font-family: 'DM Sans', system-ui, sans-serif;
            font-size: 14px;
            font-weight: 500;
            z-index: 10000;
            animation: slideIn 0.3s ease;
            display: flex;
            align-items: center;
            gap: 10px;
          ">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
            <span>Signed in as ${sessionUser.email}</span>
          </div>
          <style>
            @keyframes slideIn {
              from {
                transform: translateX(400px);
                opacity: 0;
              }
              to {
                transform: translateX(0);
                opacity: 1;
              }
            }
          </style>
        `;
        document.body.appendChild(notification);

        // Remove after 4 seconds
        setTimeout(() => {
          notification.style.animation = 'slideIn 0.3s ease reverse';
          setTimeout(() => notification.remove(), 300);
        }, 4000);

        // Handle redirect based on stored intent
        const redirectPath = getAndClearRedirectIntent();
        const currentPath = window.location.pathname;

        if (redirectPath && redirectPath !== currentPath) {
          // User was somewhere specific when they logged in - take them back there
          logger.auth.debug('Redirecting to stored intent:', redirectPath);
          window.location.href = redirectPath;
        } else if (currentPath === '/') {
          // User logged in from landing page - send them to app home
          logger.auth.debug('Redirecting to /home after landing page login');
          window.location.href = '/home';
        }
        // Otherwise, stay on current page (e.g., already in an app)
      }
    } catch (error) {
      logger.auth.error('Auth initialization error:', error);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  });

  /**
   * Request magic link login.
   * In staging/dev mode, the backend returns a session token directly
   * (no email sent). When that happens, we immediately validate the session
   * so the user is authenticated without waiting for a magic link callback.
   */
  async function login(email: string) {
    const result = await requestMagicLink(email);

    // Dev/staging mode: token was already stored by requestMagicLink.
    // Validate session immediately so the UI updates without a page reload.
    if (result.devSessionToken) {
      const sessionUser = await validateSession();
      setUser(sessionUser);

      if (sessionUser) {
        setSubscriptionCacheFromData(sessionUser.subscriptions || []);

        // Update engine userId from anonymous → authenticated
        const engine = getTacoSyncEngine();
        if (engine) {
          engine.updateUserId(sessionUser.userId).catch((err: unknown) => {
            logger.auth.warn('Failed to update engine userId on login:', err);
          });
        }

        logger.auth.info('Dev/staging mode: session established for', sessionUser.email);
      }
    }

    return result;
  }

  /**
   * Log out and optionally redirect
   */
  function logout(redirectTo?: string) {
    setUser(null);
    // Tear down the unified sync engine before clearing subscription data
    destroyTacoSyncEngine();
    // Clear all subscription data including localStorage persistence
    clearAllSubscriptionData();
    authLogout(redirectTo);
  }

  /**
   * Refresh session (re-validate token, get fresh subscription data)
   *
   * IMPORTANT: On server errors, we preserve the current user state rather than
   * setting user to null. The token is still valid (validateSession preserves it
   * on transient errors), so we should not flash the user to an unauthenticated
   * state just because the server had a hiccup. The user will get fresh data
   * on the next successful validation.
   */
  async function refreshSession() {
    setIsLoading(true);
    try {
      // Clear the feature-gates subscription cache so fresh data is fetched
      clearSubscriptionCache();

      const sessionUser = await validateSession();

      // Only update user state if we got a definitive result.
      // If validateSession returns null but we currently have a user,
      // check if the token still exists — if it does, the server had a transient
      // error and validateSession already preserved the token. Keep current user.
      if (sessionUser) {
        setUser(sessionUser);
        setSubscriptionCacheFromData(sessionUser.subscriptions || []);
      } else if (!getStoredToken()) {
        // Token was cleared (expired or definitively invalid) — truly logged out
        setUser(null);
      } else {
        // Token still exists but server couldn't validate — keep current user
        logger.auth.warn(
          'Session refresh returned null but token preserved — keeping current user state'
        );
      }
    } catch (error) {
      logger.auth.error('Session refresh error:', error);
      // Don't setUser(null) — the token may still be valid.
      // validateSession handles token clearing for definitive auth failures.
      // Transient errors should not log the user out.
      if (!getStoredToken()) {
        setUser(null);
      } else {
        logger.auth.warn('Session refresh threw but token preserved — keeping current user state');
      }
    } finally {
      setIsLoading(false);
    }
  }

  // Subscription check helpers (bound to current user)
  const checkHasSubscription = (product: SubscriptionProduct) => hasSubscription(user(), product);

  const checkHasSyncSubscription = () => hasSyncSubscription(user());

  const checkHasAppSync = (app: 'tempo' | 'tenure') => hasAppSync(user(), app);

  const checkHasAppExtras = (app: 'tempo' | 'tenure') => hasAppExtras(user(), app);

  const checkIsTacoClubMember = () => isTacoClubMember(user());

  const value: AuthContextValue = {
    // State
    user,
    isLoading,
    isAuthenticated,

    // Actions
    login,
    logout,
    refreshSession,

    // Subscription checks
    hasSubscription: checkHasSubscription,
    hasSyncSubscription: checkHasSyncSubscription,
    hasAppSync: checkHasAppSync,
    hasAppExtras: checkHasAppExtras,
    isTacoClubMember: checkIsTacoClubMember,
  };

  return <AuthContext.Provider value={value}>{props.children}</AuthContext.Provider>;
};

// ============================================================================
// HOOK
// ============================================================================

/**
 * Hook to access authentication state and actions
 *
 * @example
 * ```tsx
 * const auth = useAuth();
 *
 * if (auth.isAuthenticated()) {
 *   console.log('User:', auth.user()?.email);
 * }
 *
 * if (auth.hasAppExtras('tenure')) {
 *   // Show premium features
 * }
 * ```
 */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
}

// ============================================================================
// UTILITY COMPONENTS
// ============================================================================

/**
 * Component that only renders children if user is authenticated
 */
export const AuthenticatedOnly: ParentComponent<{
  fallback?: unknown;
}> = (props) => {
  const auth = useAuth();

  return <>{auth.isLoading() ? null : auth.isAuthenticated() ? props.children : props.fallback}</>;
};

/**
 * Component that only renders children if user is NOT authenticated
 */
export const UnauthenticatedOnly: ParentComponent = (props) => {
  const auth = useAuth();

  return <>{auth.isLoading() ? null : !auth.isAuthenticated() ? props.children : null}</>;
};

/**
 * Component that only renders children if user has a specific subscription
 */
export const SubscribedOnly: ParentComponent<{
  product: SubscriptionProduct;
  fallback?: unknown;
}> = (props) => {
  const auth = useAuth();

  return (
    <>
      {auth.isLoading()
        ? null
        : auth.hasSubscription(props.product)
          ? props.children
          : props.fallback}
    </>
  );
};
