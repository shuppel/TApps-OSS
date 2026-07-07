/**
 * Authentication Mocks for API Tests
 *
 * Provides utilities for creating test JWTs and mocking auth middleware.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { SignJWT } from 'jose';

// ============================================================================
// Test JWT Secret (matches what we use in tests)
// ============================================================================

export const TEST_JWT_SECRET = 'test-jwt-secret-for-api-testing-32chars!';
export const TEST_JWT_SECRET_ENCODED = new TextEncoder().encode(TEST_JWT_SECRET);

// ============================================================================
// JWT Generation
// ============================================================================

export interface TestUserPayload {
  userId: string;
  email: string;
  subscriptions?: string[];
}

/**
 * Creates a valid JWT token for testing authenticated endpoints.
 */
export async function createTestJWT(
  payload: TestUserPayload,
  options: { expiresIn?: string } = {}
): Promise<string> {
  const { expiresIn = '1h' } = options;

  const jwt = await new SignJWT({
    userId: payload.userId,
    email: payload.email,
    subscriptions: payload.subscriptions || [],
    type: 'session',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(TEST_JWT_SECRET_ENCODED);

  return jwt;
}

/**
 * Creates an expired JWT for testing session expiration handling.
 */
export async function createExpiredJWT(payload: TestUserPayload): Promise<string> {
  const jwt = await new SignJWT({
    userId: payload.userId,
    email: payload.email,
    subscriptions: payload.subscriptions || [],
    type: 'session',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt(Math.floor(Date.now() / 1000) - 7200) // 2 hours ago
    .setExpirationTime(Math.floor(Date.now() / 1000) - 3600) // 1 hour ago
    .sign(TEST_JWT_SECRET_ENCODED);

  return jwt;
}

// ============================================================================
// Test Users (Personas from UAT)
// ============================================================================

export const TEST_USERS: Record<string, TestUserPayload> = {
  /**
   * Premium user with tenure_extras subscription.
   * Can create feedback requests.
   */
  premiumTenure: {
    userId: 'user-premium-tenure',
    email: 'premium-tenure@test.com',
    subscriptions: ['tenure_extras'],
  },

  /**
   * Premium user with taco_club subscription.
   * Has access to all features.
   */
  tacoClub: {
    userId: 'user-taco-club',
    email: 'taco-club@test.com',
    subscriptions: ['taco_club'],
  },

  /**
   * Free user with no subscriptions.
   * Should be blocked from premium features.
   */
  freeUser: {
    userId: 'user-free',
    email: 'free@test.com',
    subscriptions: [],
  },

  /**
   * User with only tempo_extras (wrong subscription).
   * Should be blocked from tenure features.
   */
  wrongSubscription: {
    userId: 'user-tempo-only',
    email: 'tempo-only@test.com',
    subscriptions: ['tempo_extras'],
  },
};

// ============================================================================
// Request Helpers
// ============================================================================

/**
 * Creates a Request object with Authorization header.
 */
export function createAuthenticatedRequest(
  url: string,
  token: string,
  options: RequestInit = {}
): Request {
  return new Request(url, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });
}

/**
 * Creates a Request object without auth (public endpoint).
 */
export function createPublicRequest(url: string, options: RequestInit = {}): Request {
  return new Request(url, {
    ...options,
    headers: {
      ...options.headers,
      'Content-Type': 'application/json',
    },
  });
}

// ============================================================================
// Environment Helpers
// ============================================================================

export interface TestEnv {
  BILLING_DB: unknown;
  AUTH_DB: unknown;
  TACO_ENV: string;
  JWT_SECRET_TEST: string;
  JWT_SECRET_PROD: string;
  FEEDBACK_ENCRYPTION_SECRET: string;
  RESEND_FEEDBACK_API_KEY: string;
  RESEND_FROM_EMAIL: string;
  FRONTEND_URL: string;
}

/**
 * Creates a test environment with all required secrets.
 */
export function createTestEnv(billingDb: unknown, authDb?: unknown): TestEnv {
  return {
    BILLING_DB: billingDb,
    AUTH_DB: authDb || billingDb,
    TACO_ENV: 'development', // Prevents actual email sending
    JWT_SECRET_TEST: TEST_JWT_SECRET,
    JWT_SECRET_PROD: TEST_JWT_SECRET,
    FEEDBACK_ENCRYPTION_SECRET: 'test-encryption-secret-32-chars-long!',
    RESEND_FEEDBACK_API_KEY: 're_test_key',
    RESEND_FROM_EMAIL: 'Test <test@example.com>',
    FRONTEND_URL: 'http://localhost:5173',
  };
}
