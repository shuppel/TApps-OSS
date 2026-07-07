/// <reference types="vitest" />
/**
 * Vitest Configuration for API/Functions Tests
 *
 * Separate config for testing Cloudflare Workers functions.
 * Uses Node environment (not jsdom) since we're testing server-side code.
 *
 * Run: pnpm test:api
 * See: docs/core/TESTING.md
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['./functions/test/setup.ts'],
    include: ['functions/test/**/*.test.ts'],
    exclude: ['node_modules', 'dist'],
    testTimeout: 10000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['functions/api/**/*.ts', 'functions/lib/**/*.ts'],
      exclude: ['**/*.d.ts', '**/types.ts'],
    },
  },
  resolve: {
    alias: {
      '@functions': new URL('./functions', import.meta.url).pathname,
    },
  },
});
