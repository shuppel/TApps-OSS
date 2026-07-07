/**
 * Tenure Onboarding - Public API
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// Provider & context
export { TenureOnboardingProvider, useTenureOnboarding } from './TenureOnboardingProvider';

// UI components
export { TenureSpotlightOverlay } from './TenureSpotlightOverlay';
export { TenureWalkthroughPrompt } from './TenureWalkthroughPrompt';

// Service
export { TenureOnboardingService } from './tenure-onboarding.service';

// Config & constants
export {
  TENURE_STEPS,
  TENURE_TARGETS,
  ROUTE_TO_GROUP,
  resolveRouteGroup,
  GROUP_DISPLAY_NAMES,
} from './tenure-onboarding-config';
