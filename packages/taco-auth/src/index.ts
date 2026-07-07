// @shared/auth — Authentication & Authorization Client
// AuthProvider, hooks, feature gates, authFetch.

export * from './client';
export * from './context';
export * from './feature-gates';
export * from './geolocation';
export * from './logger';
export * from './notifications';
export * from './stripe-prices';

// Auth-coupled UI components (moved from @shared/ui)
export * from './components/LoginModal';
export * from './components/AppMenuTrigger';
export * from './components/Paywall';
export * from './components/ProfileBadges';
export * from './stores/app-menu-store';
