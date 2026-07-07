/* @refresh reload */
import { render } from 'solid-js/web';
import { createRouter, createRootRoute, RouterProvider } from '@tanstack/solid-router';
import { AuthProvider } from '@shared/auth';
import { BrainGateApp } from './components/brain-gate/BrainGateApp';

const rootRoute = createRootRoute({
  component: BrainGateApp,
});

const router = createRouter({
  routeTree: rootRoute,
});

declare module '@tanstack/solid-router' {
  interface Register {
    router: typeof router;
  }
}

const root = document.getElementById('root');
if (root) {
  render(() => (
    <AuthProvider apiBase="https://api.ta-co.ai">
      <RouterProvider router={router} />
    </AuthProvider>
  ), root);
}
