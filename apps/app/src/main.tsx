/* @refresh reload */
import { render } from 'solid-js/web';
import {
  createRouter,
  createRoute,
  createRootRoute,
  RouterProvider,
  lazyRouteComponent,
} from '@tanstack/solid-router';
import { AuthProvider } from '@shared/auth';
import { App } from './App';
import { LandingPage } from './pages/LandingPage';
import { PricingPage } from './pages/PricingPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { TermsPage } from './pages/TermsPage';
import { SupportPage } from './pages/SupportPage';
import { InvestorsPage } from './pages/InvestorsPage';
import { PartnersPage } from './pages/PartnersPage';
import ComingSoonApp from './apps/coming-soon/ComingSoonApp';

// =============================================================================
// Route Tree
// =============================================================================
const rootRoute = createRootRoute({
  component: App,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: LandingPage,
});

const pricingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'pricing',
  component: PricingPage,
});

const privacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'privacy',
  component: PrivacyPage,
});

const termsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'terms',
  component: TermsPage,
});

const supportRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'support',
  component: SupportPage,
});

const investorsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'investors',
  component: InvestorsPage,
});

const partnersRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'partners',
  component: PartnersPage,
});

const tempoRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'tempo/*',
  component: lazyRouteComponent(() => import('./apps/tempo/TempoApp')),
});

const tenureRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'tenure/*',
  component: lazyRouteComponent(() => import('./apps/tenure/TenureApp')),
});

const brainGateRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'brain-gate/*',
  component: lazyRouteComponent(() => import('./apps/brain-gate/BrainGateApp')),
});

const echopraxRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'echoprax/*',
  component: () => (
    <ComingSoonApp
      appId="echoprax"
      name="Echoprax"
      description="Voice-guided boutique fitness workouts."
    />
  ),
});

const nurtureRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'nurture/*',
  component: () => (
    <ComingSoonApp
      appId="nurture"
      name="Nurture"
      description="Relationship management for the people who matter."
    />
  ),
});

const paperTrailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'papertrail/*',
  component: () => (
    <ComingSoonApp
      appId="papertrail"
      name="PaperTrail"
      description="Personal news aggregation and curation."
    />
  ),
});

const celanderRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'celander/*',
  component: () => (
    <ComingSoonApp
      appId="celander"
      name="Celander"
      description="Asymmetric multiplayer calendar."
    />
  ),
});

const justInCaseRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'justincase/*',
  component: () => (
    <ComingSoonApp
      appId="justincase"
      name="JustInCase"
      description="Small claims helper."
    />
  ),
});

const manifestRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'manifest/*',
  component: () => (
    <ComingSoonApp
      appId="manifest"
      name="Manifest"
      description="Picky matchmaking."
    />
  ),
});

const lolRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'lol/*',
  component: () => (
    <ComingSoonApp
      appId="lol"
      name="LoL"
      description="Gamified chores."
    />
  ),
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  pricingRoute,
  privacyRoute,
  termsRoute,
  supportRoute,
  investorsRoute,
  partnersRoute,
  tempoRoute,
  tenureRoute,
  brainGateRoute,
  echopraxRoute,
  nurtureRoute,
  paperTrailRoute,
  celanderRoute,
  justInCaseRoute,
  manifestRoute,
  lolRoute,
]);

const router = createRouter({ routeTree });

declare module '@tanstack/solid-router' {
  interface Register {
    router: typeof router;
  }
}

const root = document.getElementById('root');
if (root) {
  render(
    () => (
      <AuthProvider apiBase="https://api.ta-co.ai">
        <RouterProvider router={router} />
      </AuthProvider>
    ),
    root
  );
}
