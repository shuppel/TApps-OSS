import { defineConfig } from 'vite';
import solidPlugin from 'vite-plugin-solid';
import { appRelativeAliasPlugin } from './src/lib/vite-app-alias';

export default defineConfig({
  plugins: [appRelativeAliasPlugin(), solidPlugin()],
  resolve: {
    alias: {
      '@': new URL('./src', import.meta.url).pathname,
      '@shared/core': new URL('../../../packages/taco-core/src', import.meta.url).pathname,
      '@shared/ui': new URL('../../../packages/taco-ui/src', import.meta.url).pathname,
      '@shared/auth': new URL('../../../packages/taco-auth/src', import.meta.url).pathname,
      '@shared/sync': new URL('../../../packages/taco-sync/src', import.meta.url).pathname,
      '@shared/wasm': new URL('../../../packages/taco-wasm/src', import.meta.url).pathname,
      '@shared/api-client': new URL('../../../packages/taco-api-client/src', import.meta.url).pathname,
    },
  },
  optimizeDeps: {
    include: ['@tanstack/solid-router', 'solid-js', 'solid-js/web'],
  },
  server: {
    port: 3002,
    strictPort: true,
  },
  build: {
    target: 'esnext',
    sourcemap: 'hidden',
  },
});
