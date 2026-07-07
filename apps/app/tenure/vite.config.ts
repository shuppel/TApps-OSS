import { defineConfig } from 'vite';
import solidPlugin from 'vite-plugin-solid';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    solidPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['tenure/**/*', 'icons/**/*', '*.png', '*.ico'],
      manifest: false,
    }),
  ],
  resolve: {
    alias: {
      '@': new URL('./src', import.meta.url).pathname,
      '@shared/core': new URL('../../../packages/taco-core/src', import.meta.url).pathname,
      '@shared/ui': new URL('../../../packages/taco-ui/src', import.meta.url).pathname,
      '@shared/auth': new URL('../../../packages/taco-auth/src', import.meta.url).pathname,
      '@shared/sync': new URL('../../../packages/taco-sync/src', import.meta.url).pathname,
      '@shared/wasm': new URL('../../../packages/taco-wasm/src', import.meta.url).pathname,
    },
  },
  build: {
    target: 'esnext',
    sourcemap: 'hidden',
  },
});
