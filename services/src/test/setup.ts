/**
 * Vitest Global Setup for API/Functions Tests
 *
 * Provides mocks for Cloudflare Workers runtime APIs:
 * - crypto.subtle (Web Crypto API for encryption)
 * - crypto.randomUUID
 * - crypto.getRandomValues
 *
 * See: docs/core/TESTING.md
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { vi, beforeEach, afterEach } from 'vitest';
import { webcrypto } from 'node:crypto';

// ============================================================================
// Web Crypto API (required for feedback encryption)
// ============================================================================

// Use Node.js webcrypto which is compatible with Web Crypto API
Object.defineProperty(globalThis, 'crypto', {
  value: webcrypto,
  writable: true,
  configurable: true,
});

// ============================================================================
// TextEncoder/TextDecoder (Node.js has these but ensure they're global)
// ============================================================================

if (typeof globalThis.TextEncoder === 'undefined') {
  const { TextEncoder, TextDecoder } = await import('node:util');
  Object.defineProperty(globalThis, 'TextEncoder', { value: TextEncoder });
  Object.defineProperty(globalThis, 'TextDecoder', { value: TextDecoder });
}

// ============================================================================
// Reset between tests
// ============================================================================

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ============================================================================
// Export test utilities
// ============================================================================

export { vi, beforeEach, afterEach };
