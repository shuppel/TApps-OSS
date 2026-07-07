/**
 * Tempo Onboarding - Public API
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// Provider & context
export { TempoOnboardingProvider, useOnboarding } from './TempoOnboardingProvider';

// UI components
export { SpotlightOverlay } from './SpotlightOverlay';
export { ContextualHint } from './ContextualHint';
export { WalkthroughPrompt } from './WalkthroughPrompt';
export { PremiumTeaser } from './PremiumTeaser';
export { ProgressBeacon } from './ProgressBeacon';
export { showMilestoneToast } from './MilestoneToast';

// Service
export { TempoOnboardingService } from './tempo-onboarding.service';

// Config & constants
export {
  TEMPO_STEPS,
  TEMPO_TARGETS,
  ROUTE_TO_GROUP,
  resolveRouteGroup,
  GROUP_DISPLAY_NAMES,
} from './tempo-onboarding-config';
