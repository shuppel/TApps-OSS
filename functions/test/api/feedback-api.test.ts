/**
 * Feedback API Tests
 *
 * Tests for all feedback request endpoints, converted from UAT test plan:
 * docs/tenure/testing/FEEDBACK_REQUEST_UAT.md
 *
 * Covers:
 * - POST /api/feedback/request - Create feedback request (auth + premium gate)
 * - GET /api/feedback/:token - Check request status (public)
 * - POST /api/feedback/:token/unlock - Unlock form with access code (public)
 * - POST /api/feedback/:token - Submit feedback (public)
 * - POST /api/feedback/:requestId/resend - Resend request (auth + premium gate)
 *
 * Run: pnpm test:api
 * See: docs/core/TESTING.md
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createD1Mock, createD1MockWithSubscriptions, type D1Mock } from '../mocks/d1';
import {
  createTestJWT,
  createExpiredJWT,
  createAuthenticatedRequest,
  createPublicRequest,
  createTestEnv,
  TEST_USERS,
  type TestEnv,
} from '../mocks/auth';
import { clearCapturedEmails } from '../mocks/resend';
import {
  FEEDBACK_REQUEST_FIXTURES,
  VALID_FEEDBACK_REQUEST_BODY,
  VALID_FEEDBACK_REQUEST_WITH_EMAIL,
  VALID_FEEDBACK_SUBMISSION,
  ANONYMOUS_FEEDBACK_SUBMISSION,
} from '../fixtures/feedback-requests';

// Import API handlers
import { onRequestPost as createFeedbackRequest } from '../../api/feedback/request';
import {
  onRequestGet as getFeedbackStatus,
  onRequestPost as submitFeedback,
} from '../../api/feedback/[token]';
import { onRequestPost as unlockFeedback } from '../../api/feedback/[token]/unlock';
import { onRequestPost as resendFeedback } from '../../api/feedback/[requestId]/resend';

// ============================================================================
// TEST SETUP
// ============================================================================

let db: D1Mock;
let env: TestEnv;

beforeEach(() => {
  db = createD1Mock();
  env = createTestEnv(db);
  clearCapturedEmails();
  vi.clearAllMocks();
});

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

async function createContext(
  request: Request,
  testEnv: TestEnv,
  params: Record<string, string> = {}
) {
  return { request, env: testEnv, params };
}

async function parseResponse<T>(response: Response): Promise<T> {
  return response.json() as Promise<T>;
}

// ============================================================================
// POST /api/feedback/request - CREATE FEEDBACK REQUEST
// ============================================================================

describe('POST /api/feedback/request - Create Feedback Request', () => {
  // ==========================================================================
  // UAT Section 1: Premium Gating
  // ==========================================================================

  describe('Premium Gating (UAT Section 1)', () => {
    it('should return 401 when no auth header (1.5)', async () => {
      const request = createPublicRequest('http://localhost/api/feedback/request', {
        method: 'POST',
        body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
      });

      const context = await createContext(request, env);
      const response = await createFeedbackRequest(context);
      const body = await parseResponse<{ error: string; code: string }>(response);

      expect(response.status).toBe(401);
      expect(body.code).toBe('MISSING_AUTH');
      expect(body.error).toContain('Authentication required');
    });

    it('should return 403 when authenticated but no tenure_extras subscription (1.5)', async () => {
      // Set up DB with no subscriptions for this user
      const token = await createTestJWT(TEST_USERS.freeUser);
      const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
        method: 'POST',
        body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
      });

      const context = await createContext(request, env);
      const response = await createFeedbackRequest(context);
      const body = await parseResponse<{ error: string; code: string }>(response);

      expect(response.status).toBe(403);
      expect(body.code).toBe('SUBSCRIPTION_REQUIRED');
    });

    it('should return 403 when user has wrong subscription (tempo_extras only)', async () => {
      // Set up DB with tempo_extras subscription
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.wrongSubscription.userId,
        product: 'tempo_extras',
        status: 'active',
      });

      const token = await createTestJWT(TEST_USERS.wrongSubscription);
      const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
        method: 'POST',
        body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
      });

      const context = await createContext(request, env);
      const response = await createFeedbackRequest(context);
      const body = await parseResponse<{ error: string; code: string }>(response);

      expect(response.status).toBe(403);
      expect(body.code).toBe('SUBSCRIPTION_REQUIRED');
    });

    it('should return 201 when user has tenure_extras subscription (1.9)', async () => {
      // Set up DB with tenure_extras subscription
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });

      const token = await createTestJWT(TEST_USERS.premiumTenure);
      const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
        method: 'POST',
        body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
      });

      const context = await createContext(request, env);
      const response = await createFeedbackRequest(context);
      const body = await parseResponse<{
        id: string;
        linkToken: string;
        accessCode: string;
        feedbackUrl: string;
        expiresAt: string;
      }>(response);

      expect(response.status).toBe(201);
      expect(body.id).toBeDefined();
      expect(body.linkToken).toBeDefined();
      expect(body.accessCode).toBeDefined();
      expect(body.feedbackUrl).toContain(body.linkToken);
    });

    it('should return 201 when user has taco_club subscription (1.9)', async () => {
      // Set up DB with taco_club subscription
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.tacoClub.userId,
        product: 'taco_club',
        status: 'active',
      });

      const token = await createTestJWT(TEST_USERS.tacoClub);
      const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
        method: 'POST',
        body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
      });

      const context = await createContext(request, env);
      const response = await createFeedbackRequest(context);

      expect(response.status).toBe(201);
    });

    it('should return 401 for expired JWT token', async () => {
      const token = await createExpiredJWT(TEST_USERS.premiumTenure);
      const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
        method: 'POST',
        body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
      });

      const context = await createContext(request, env);
      const response = await createFeedbackRequest(context);
      const body = await parseResponse<{ code: string }>(response);

      expect(response.status).toBe(401);
      expect(body.code).toBe('SESSION_EXPIRED');
    });
  });

  // ==========================================================================
  // UAT Section 2: Create Request - No Email
  // ==========================================================================

  describe('Create Request - No Email (UAT Section 2)', () => {
    let token: string;

    beforeEach(async () => {
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });
      token = await createTestJWT(TEST_USERS.premiumTenure);
    });

    it('should create request without email and return pending status (2.4, 2.9)', async () => {
      const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
        method: 'POST',
        body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
      });

      const context = await createContext(request, env);
      const response = await createFeedbackRequest(context);
      const body = await parseResponse<{ status: string; emailSent: boolean }>(response);

      expect(response.status).toBe(201);
      expect(body.status).toBe('pending');
      expect(body.emailSent).toBe(false);
    });

    it('should return linkToken >= 20 chars (URL-safe) (2.6)', async () => {
      const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
        method: 'POST',
        body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
      });

      const context = await createContext(request, env);
      const response = await createFeedbackRequest(context);
      const body = await parseResponse<{ linkToken: string }>(response);

      expect(body.linkToken.length).toBeGreaterThanOrEqual(20);
      // URL-safe base64: alphanumeric, -, _
      expect(body.linkToken).toMatch(/^[A-Za-z0-9_-]+$/);
    });

    it('should return accessCode = 6 chars uppercase (2.9)', async () => {
      const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
        method: 'POST',
        body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
      });

      const context = await createContext(request, env);
      const response = await createFeedbackRequest(context);
      const body = await parseResponse<{ accessCode: string }>(response);

      expect(body.accessCode).toHaveLength(6);
      // Uppercase letters and digits (no I, O, 0, 1)
      expect(body.accessCode).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    });

    it('should write to D1 with correct fields (2.10)', async () => {
      const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
        method: 'POST',
        body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
      });

      const context = await createContext(request, env);
      await createFeedbackRequest(context);

      const rows = db._getTable('feedback_requests');
      expect(rows).toHaveLength(1);

      const row = rows[0];
      expect(row.user_id).toBe(TEST_USERS.premiumTenure.userId);
      expect(row.review_cycle_id).toBe(VALID_FEEDBACK_REQUEST_BODY.reviewCycleId);
      expect(row.source).toBe(VALID_FEEDBACK_REQUEST_BODY.source);
      expect(row.status).toBe('pending');
      expect(row.link_token).toBeDefined();
      expect(row.access_code).toBeDefined();
      expect(row.encrypted_context).toBeDefined();
      expect(row.encryption_iv).toBeDefined();
      expect(row.sent_at).toBeNull();
      expect(row.resend_count).toBe(0);
    });
  });

  // ==========================================================================
  // UAT Section 3: Create Request - With Email
  // ==========================================================================

  describe('Create Request - With Email (UAT Section 3)', () => {
    let token: string;

    beforeEach(async () => {
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });
      token = await createTestJWT(TEST_USERS.premiumTenure);
    });

    it('should return sent status when email provided (3.6)', async () => {
      const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
        method: 'POST',
        body: JSON.stringify(VALID_FEEDBACK_REQUEST_WITH_EMAIL),
      });

      const context = await createContext(request, env);
      const response = await createFeedbackRequest(context);
      const body = await parseResponse<{ status: string }>(response);

      expect(response.status).toBe(201);
      expect(body.status).toBe('sent');
    });

    it('should set sent_at timestamp when email provided (3.13)', async () => {
      const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
        method: 'POST',
        body: JSON.stringify(VALID_FEEDBACK_REQUEST_WITH_EMAIL),
      });

      const context = await createContext(request, env);
      await createFeedbackRequest(context);

      const rows = db._getTable('feedback_requests');
      expect(rows[0].sent_at).toBeDefined();
      expect(rows[0].sent_at).not.toBeNull();
    });

    it('should set resend_count=0 on new request (3.13)', async () => {
      const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
        method: 'POST',
        body: JSON.stringify(VALID_FEEDBACK_REQUEST_WITH_EMAIL),
      });

      const context = await createContext(request, env);
      await createFeedbackRequest(context);

      const rows = db._getTable('feedback_requests');
      expect(rows[0].resend_count).toBe(0);
    });

    it('should return emailSent: false when TACO_ENV=development (3.12)', async () => {
      // env.TACO_ENV is already 'development' in createTestEnv
      const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
        method: 'POST',
        body: JSON.stringify(VALID_FEEDBACK_REQUEST_WITH_EMAIL),
      });

      const context = await createContext(request, env);
      const response = await createFeedbackRequest(context);
      const body = await parseResponse<{ emailSent: boolean }>(response);

      // In development mode, email is not actually sent
      expect(body.emailSent).toBe(false);
    });
  });

  // ==========================================================================
  // Validation Tests
  // ==========================================================================

  describe('Request Validation', () => {
    let token: string;

    beforeEach(async () => {
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });
      token = await createTestJWT(TEST_USERS.premiumTenure);
    });

    it('should return 400 for missing required fields', async () => {
      const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
        method: 'POST',
        body: JSON.stringify({ reviewCycleId: 'cycle-001' }), // Missing other required fields
      });

      const context = await createContext(request, env);
      const response = await createFeedbackRequest(context);

      expect(response.status).toBe(400);
    });

    it('should return 400 for invalid source type', async () => {
      const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
        method: 'POST',
        body: JSON.stringify({
          ...VALID_FEEDBACK_REQUEST_BODY,
          source: 'invalid-source',
        }),
      });

      const context = await createContext(request, env);
      const response = await createFeedbackRequest(context);
      const body = await parseResponse<{ error: string }>(response);

      expect(response.status).toBe(400);
      expect(body.error).toContain('Invalid source');
    });

    it('should return 400 for invalid email format', async () => {
      const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
        method: 'POST',
        body: JSON.stringify({
          ...VALID_FEEDBACK_REQUEST_BODY,
          recipientEmail: 'not-an-email',
        }),
      });

      const context = await createContext(request, env);
      const response = await createFeedbackRequest(context);
      const body = await parseResponse<{ error: string }>(response);

      expect(response.status).toBe(400);
      expect(body.error).toContain('Invalid recipient email');
    });

    it('should accept all valid source types', async () => {
      const validSources = ['manager', 'peer', 'client', 'direct-report', 'other'];

      for (const source of validSources) {
        const request = createAuthenticatedRequest('http://localhost/api/feedback/request', token, {
          method: 'POST',
          body: JSON.stringify({
            ...VALID_FEEDBACK_REQUEST_BODY,
            source,
          }),
        });

        const context = await createContext(request, env);
        const response = await createFeedbackRequest(context);

        expect(response.status).toBe(201);
      }
    });
  });
});

// ============================================================================
// GET /api/feedback/:token - CHECK REQUEST STATUS
// ============================================================================

describe('GET /api/feedback/:token - Check Request Status', () => {
  // ==========================================================================
  // UAT Section 4: Two-Step Access - Status Check
  // ==========================================================================

  describe('Status Check (UAT Section 4)', () => {
    it('should return request status without auth (public endpoint) (4.1)', async () => {
      db._insertRow('feedback_requests', FEEDBACK_REQUEST_FIXTURES.pending);

      const request = createPublicRequest(
        `http://localhost/api/feedback/${FEEDBACK_REQUEST_FIXTURES.pending.link_token}`,
        { method: 'GET' }
      );

      const context = await createContext(request, env, {
        token: FEEDBACK_REQUEST_FIXTURES.pending.link_token as string,
      });
      const response = await getFeedbackStatus(context);
      const body = await parseResponse<{
        requestId: string;
        status: string;
        requiresCode: boolean;
      }>(response);

      expect(response.status).toBe(200);
      expect(body.requestId).toBe(FEEDBACK_REQUEST_FIXTURES.pending.id);
      expect(body.status).toBe('pending');
      expect(body.requiresCode).toBe(true);
    });

    it('should NOT return context/form data on GET (4.3)', async () => {
      db._insertRow('feedback_requests', FEEDBACK_REQUEST_FIXTURES.pending);

      const request = createPublicRequest(
        `http://localhost/api/feedback/${FEEDBACK_REQUEST_FIXTURES.pending.link_token}`,
        { method: 'GET' }
      );

      const context = await createContext(request, env, {
        token: FEEDBACK_REQUEST_FIXTURES.pending.link_token as string,
      });
      const response = await getFeedbackStatus(context);
      const body = await parseResponse<Record<string, unknown>>(response);

      expect(body.context).toBeUndefined();
      expect(body.questions).toBeUndefined();
      expect(body.cycleName).toBeUndefined();
    });
  });

  // ==========================================================================
  // UAT Section 9: Link Token Validation
  // ==========================================================================

  describe('Link Token Validation (UAT Section 9)', () => {
    it('should return 400 for token < 20 chars (9.1)', async () => {
      const request = createPublicRequest('http://localhost/api/feedback/SHORT', {
        method: 'GET',
      });

      const context = await createContext(request, env, { token: 'SHORT' });
      const response = await getFeedbackStatus(context);
      const body = await parseResponse<{ error: string }>(response);

      expect(response.status).toBe(400);
      expect(body.error).toContain('Invalid feedback link');
    });

    it('should return 404 for non-existent token (9.2)', async () => {
      const validLengthToken = 'this-is-a-valid-length-token-that-does-not-exist';
      const request = createPublicRequest(`http://localhost/api/feedback/${validLengthToken}`, {
        method: 'GET',
      });

      const context = await createContext(request, env, { token: validLengthToken });
      const response = await getFeedbackStatus(context);
      const body = await parseResponse<{ error: string }>(response);

      expect(response.status).toBe(404);
      expect(body.error).toContain('not found');
    });

    it('should return 409 for already-submitted request (9.4)', async () => {
      db._insertRow('feedback_requests', FEEDBACK_REQUEST_FIXTURES.submitted);

      const request = createPublicRequest(
        `http://localhost/api/feedback/${FEEDBACK_REQUEST_FIXTURES.submitted.link_token}`,
        { method: 'GET' }
      );

      const context = await createContext(request, env, {
        token: FEEDBACK_REQUEST_FIXTURES.submitted.link_token as string,
      });
      const response = await getFeedbackStatus(context);
      const body = await parseResponse<{ status: string; error: string }>(response);

      expect(response.status).toBe(409);
      expect(body.status).toBe('submitted');
      expect(body.error).toContain('already been submitted');
    });

    it('should return 410 for expired request (9.5)', async () => {
      db._insertRow('feedback_requests', FEEDBACK_REQUEST_FIXTURES.expired);

      const request = createPublicRequest(
        `http://localhost/api/feedback/${FEEDBACK_REQUEST_FIXTURES.expired.link_token}`,
        { method: 'GET' }
      );

      const context = await createContext(request, env, {
        token: FEEDBACK_REQUEST_FIXTURES.expired.link_token as string,
      });
      const response = await getFeedbackStatus(context);
      const body = await parseResponse<{ status: string; error: string }>(response);

      expect(response.status).toBe(410);
      expect(body.status).toBe('expired');
    });

    it('should update status to expired in D1 when expired request is accessed (9.6)', async () => {
      // Create a request that's expired but not yet marked as such
      const expiredButPending = {
        ...FEEDBACK_REQUEST_FIXTURES.pending,
        id: 'req-expired-pending',
        link_token: 'expired-pending-link-token-xxxxxxxxxxxxxxxx',
        expires_at: new Date(Date.now() - 86400000).toISOString(), // 1 day ago
        status: 'sent', // Not yet marked as expired
      };
      db._insertRow('feedback_requests', expiredButPending);

      const request = createPublicRequest(
        `http://localhost/api/feedback/${expiredButPending.link_token}`,
        { method: 'GET' }
      );

      const context = await createContext(request, env, {
        token: expiredButPending.link_token as string,
      });
      await getFeedbackStatus(context);

      const rows = db._getTable('feedback_requests');
      const updatedRow = rows.find((r) => r.id === expiredButPending.id);
      expect(updatedRow?.status).toBe('expired');
    });
  });
});

// ============================================================================
// POST /api/feedback/:token/unlock - UNLOCK FORM
// ============================================================================

describe('POST /api/feedback/:token/unlock - Unlock Form', () => {
  // ==========================================================================
  // UAT Section 4/5: Two-Step Access - Unlock
  // ==========================================================================

  describe('Unlock Flow (UAT Section 4/5)', () => {
    it('should uppercase and trim access code (4.6)', async () => {
      // This test verifies that the access code is normalized (uppercased, trimmed)
      // We create a real request so we have a properly encrypted context
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });

      const jwtToken = await createTestJWT(TEST_USERS.premiumTenure);
      const createRequest = createAuthenticatedRequest(
        'http://localhost/api/feedback/request',
        jwtToken,
        {
          method: 'POST',
          body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
        }
      );

      const createCtx = { request: createRequest, env, params: {} };
      const createResponse = await createFeedbackRequest(createCtx);
      const { linkToken, accessCode } = await parseResponse<{
        linkToken: string;
        accessCode: string;
      }>(createResponse);

      // Now try to unlock with lowercase code and spaces
      const unlockRequest = createPublicRequest(
        `http://localhost/api/feedback/${linkToken}/unlock`,
        {
          method: 'POST',
          body: JSON.stringify({
            accessCode: `  ${accessCode.toLowerCase()}  `, // Should be normalized
          }),
        }
      );

      const unlockCtx = { request: unlockRequest, env, params: { token: linkToken } };
      const response = await unlockFeedback(unlockCtx);

      // Should succeed because the code is normalized before comparison
      expect(response.status).toBe(200);
    });

    it('should return decrypted context on valid unlock (4.7)', async () => {
      // We need to create a request with properly encrypted context
      // For this test, we'll verify the response structure
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });

      // First create a real request
      const token = await createTestJWT(TEST_USERS.premiumTenure);
      const createRequest = createAuthenticatedRequest(
        'http://localhost/api/feedback/request',
        token,
        {
          method: 'POST',
          body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
        }
      );

      const createContext = await (async () => ({
        request: createRequest,
        env,
        params: {},
      }))();
      const createResponse = await createFeedbackRequest(createContext);
      const createBody = await parseResponse<{
        linkToken: string;
        accessCode: string;
      }>(createResponse);

      // Now try to unlock it
      const unlockRequest = createPublicRequest(
        `http://localhost/api/feedback/${createBody.linkToken}/unlock`,
        {
          method: 'POST',
          body: JSON.stringify({ accessCode: createBody.accessCode }),
        }
      );

      const unlockContext = {
        request: unlockRequest,
        env,
        params: { token: createBody.linkToken },
      };
      const response = await unlockFeedback(unlockContext);
      const body = await parseResponse<{
        requestId: string;
        context: { cycleName: string; questions: unknown[] };
      }>(response);

      expect(response.status).toBe(200);
      expect(body.context).toBeDefined();
      expect(body.context.cycleName).toBe(VALID_FEEDBACK_REQUEST_BODY.cycleName);
      expect(body.context.questions).toHaveLength(VALID_FEEDBACK_REQUEST_BODY.questions.length);
    });

    it('should update status to viewed on first unlock (5.5)', async () => {
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });

      // Create request
      const jwtToken = await createTestJWT(TEST_USERS.premiumTenure);
      const createRequest = createAuthenticatedRequest(
        'http://localhost/api/feedback/request',
        jwtToken,
        {
          method: 'POST',
          body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
        }
      );

      const createCtx = { request: createRequest, env, params: {} };
      const createResponse = await createFeedbackRequest(createCtx);
      const { linkToken, accessCode } = await parseResponse<{
        linkToken: string;
        accessCode: string;
      }>(createResponse);

      // Verify status is pending before unlock
      let rows = db._getTable('feedback_requests');
      expect(rows[0].status).toBe('pending');
      // viewed_at is null/undefined before first view
      expect(rows[0].viewed_at == null).toBe(true);

      // Unlock
      const unlockRequest = createPublicRequest(
        `http://localhost/api/feedback/${linkToken}/unlock`,
        {
          method: 'POST',
          body: JSON.stringify({ accessCode }),
        }
      );

      const unlockCtx = { request: unlockRequest, env, params: { token: linkToken } };
      await unlockFeedback(unlockCtx);

      // Verify status updated
      rows = db._getTable('feedback_requests');
      expect(rows[0].status).toBe('viewed');
      expect(rows[0].viewed_at).toBeDefined();
    });
  });

  // ==========================================================================
  // UAT Section 9: Access Code Validation
  // ==========================================================================

  describe('Access Code Validation (UAT Section 9)', () => {
    beforeEach(async () => {
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });
    });

    it('should return 403 for wrong access code (9.7)', async () => {
      // Create a request first
      const jwtToken = await createTestJWT(TEST_USERS.premiumTenure);
      const createRequest = createAuthenticatedRequest(
        'http://localhost/api/feedback/request',
        jwtToken,
        {
          method: 'POST',
          body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
        }
      );

      const createCtx = { request: createRequest, env, params: {} };
      const createResponse = await createFeedbackRequest(createCtx);
      const { linkToken } = await parseResponse<{ linkToken: string }>(createResponse);

      // Try to unlock with wrong code
      const unlockRequest = createPublicRequest(
        `http://localhost/api/feedback/${linkToken}/unlock`,
        {
          method: 'POST',
          body: JSON.stringify({ accessCode: 'ZZZZZZ' }),
        }
      );

      const unlockCtx = { request: unlockRequest, env, params: { token: linkToken } };
      const response = await unlockFeedback(unlockCtx);
      const body = await parseResponse<{ error: string }>(response);

      expect(response.status).toBe(403);
      expect(body.error).toContain('Invalid access code');
    });

    it('should return 400 for code != 6 chars (9.8)', async () => {
      // Create a request first
      const jwtToken = await createTestJWT(TEST_USERS.premiumTenure);
      const createRequest = createAuthenticatedRequest(
        'http://localhost/api/feedback/request',
        jwtToken,
        {
          method: 'POST',
          body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
        }
      );

      const createCtx = { request: createRequest, env, params: {} };
      const createResponse = await createFeedbackRequest(createCtx);
      const { linkToken } = await parseResponse<{ linkToken: string }>(createResponse);

      // Try to unlock with short code
      const unlockRequest = createPublicRequest(
        `http://localhost/api/feedback/${linkToken}/unlock`,
        {
          method: 'POST',
          body: JSON.stringify({ accessCode: 'ABC' }),
        }
      );

      const unlockCtx = { request: unlockRequest, env, params: { token: linkToken } };
      const response = await unlockFeedback(unlockCtx);
      const body = await parseResponse<{ error: string }>(response);

      expect(response.status).toBe(400);
      expect(body.error).toContain('6 characters');
    });

    it('should return 400 for missing access code', async () => {
      const jwtToken = await createTestJWT(TEST_USERS.premiumTenure);
      const createRequest = createAuthenticatedRequest(
        'http://localhost/api/feedback/request',
        jwtToken,
        {
          method: 'POST',
          body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
        }
      );

      const createCtx = { request: createRequest, env, params: {} };
      const createResponse = await createFeedbackRequest(createCtx);
      const { linkToken } = await parseResponse<{ linkToken: string }>(createResponse);

      const unlockRequest = createPublicRequest(
        `http://localhost/api/feedback/${linkToken}/unlock`,
        {
          method: 'POST',
          body: JSON.stringify({}), // No accessCode
        }
      );

      const unlockCtx = { request: unlockRequest, env, params: { token: linkToken } };
      const response = await unlockFeedback(unlockCtx);
      const body = await parseResponse<{ error: string }>(response);

      expect(response.status).toBe(400);
      expect(body.error).toContain('required');
    });

    it('should return 410 for expired request even with correct code (9.10)', async () => {
      db._insertRow('feedback_requests', {
        ...FEEDBACK_REQUEST_FIXTURES.pending,
        expires_at: new Date(Date.now() - 86400000).toISOString(), // Expired
      });

      const unlockRequest = createPublicRequest(
        `http://localhost/api/feedback/${FEEDBACK_REQUEST_FIXTURES.pending.link_token}/unlock`,
        {
          method: 'POST',
          body: JSON.stringify({ accessCode: FEEDBACK_REQUEST_FIXTURES.pending.access_code }),
        }
      );

      const unlockCtx = {
        request: unlockRequest,
        env,
        params: { token: FEEDBACK_REQUEST_FIXTURES.pending.link_token as string },
      };
      const response = await unlockFeedback(unlockCtx);
      const body = await parseResponse<{ error: string }>(response);

      expect(response.status).toBe(410);
      expect(body.error).toContain('expired');
    });

    it('should return 409 for already-submitted request (9.11)', async () => {
      db._insertRow('feedback_requests', FEEDBACK_REQUEST_FIXTURES.submitted);

      const unlockRequest = createPublicRequest(
        `http://localhost/api/feedback/${FEEDBACK_REQUEST_FIXTURES.submitted.link_token}/unlock`,
        {
          method: 'POST',
          body: JSON.stringify({ accessCode: FEEDBACK_REQUEST_FIXTURES.submitted.access_code }),
        }
      );

      const unlockCtx = {
        request: unlockRequest,
        env,
        params: { token: FEEDBACK_REQUEST_FIXTURES.submitted.link_token as string },
      };
      const response = await unlockFeedback(unlockCtx);
      const body = await parseResponse<{ error: string }>(response);

      expect(response.status).toBe(409);
      expect(body.error).toContain('already been submitted');
    });
  });
});

// ============================================================================
// POST /api/feedback/:token - SUBMIT FEEDBACK
// ============================================================================

describe('POST /api/feedback/:token - Submit Feedback', () => {
  // ==========================================================================
  // UAT Section 6: Submit Feedback
  // ==========================================================================

  describe('Submit Flow (UAT Section 6)', () => {
    it('should accept valid feedback and return success (6.10)', async () => {
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });

      // Create and get access credentials
      const jwtToken = await createTestJWT(TEST_USERS.premiumTenure);
      const createRequest = createAuthenticatedRequest(
        'http://localhost/api/feedback/request',
        jwtToken,
        {
          method: 'POST',
          body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
        }
      );

      const createCtx = { request: createRequest, env, params: {} };
      const createResponse = await createFeedbackRequest(createCtx);
      const { linkToken, accessCode } = await parseResponse<{
        linkToken: string;
        accessCode: string;
      }>(createResponse);

      // Submit feedback
      const submitRequest = createPublicRequest(`http://localhost/api/feedback/${linkToken}`, {
        method: 'POST',
        body: JSON.stringify({
          ...VALID_FEEDBACK_SUBMISSION,
          accessCode,
        }),
      });

      const submitCtx = { request: submitRequest, env, params: { token: linkToken } };
      const response = await submitFeedback(submitCtx);
      const body = await parseResponse<{ success: boolean; message: string }>(response);

      expect(response.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.message).toContain('Thank you');
    });

    it('should update request status to submitted (6.12)', async () => {
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });

      const jwtToken = await createTestJWT(TEST_USERS.premiumTenure);
      const createRequest = createAuthenticatedRequest(
        'http://localhost/api/feedback/request',
        jwtToken,
        {
          method: 'POST',
          body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
        }
      );

      const createCtx = { request: createRequest, env, params: {} };
      const createResponse = await createFeedbackRequest(createCtx);
      const { linkToken, accessCode } = await parseResponse<{
        linkToken: string;
        accessCode: string;
      }>(createResponse);

      const submitRequest = createPublicRequest(`http://localhost/api/feedback/${linkToken}`, {
        method: 'POST',
        body: JSON.stringify({
          ...VALID_FEEDBACK_SUBMISSION,
          accessCode,
        }),
      });

      const submitCtx = { request: submitRequest, env, params: { token: linkToken } };
      await submitFeedback(submitCtx);

      const rows = db._getTable('feedback_requests');
      expect(rows[0].status).toBe('submitted');
      expect(rows[0].submitted_at).toBeDefined();
    });

    it('should create encrypted response row (6.13)', async () => {
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });

      const jwtToken = await createTestJWT(TEST_USERS.premiumTenure);
      const createRequest = createAuthenticatedRequest(
        'http://localhost/api/feedback/request',
        jwtToken,
        {
          method: 'POST',
          body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
        }
      );

      const createCtx = { request: createRequest, env, params: {} };
      const createResponse = await createFeedbackRequest(createCtx);
      const { linkToken, accessCode } = await parseResponse<{
        linkToken: string;
        accessCode: string;
      }>(createResponse);

      const submitRequest = createPublicRequest(`http://localhost/api/feedback/${linkToken}`, {
        method: 'POST',
        body: JSON.stringify({
          ...VALID_FEEDBACK_SUBMISSION,
          accessCode,
        }),
      });

      const submitCtx = { request: submitRequest, env, params: { token: linkToken } };
      await submitFeedback(submitCtx);

      const responses = db._getTable('feedback_responses');
      expect(responses).toHaveLength(1);
      expect(responses[0].encrypted_response).toBeDefined();
      expect(responses[0].encryption_iv).toBeDefined();
      expect(responses[0].submitter_name).toBe(VALID_FEEDBACK_SUBMISSION.submitterName);
      expect(responses[0].is_anonymous).toBe(0);
    });
  });

  // ==========================================================================
  // UAT Section 7: Anonymous Submission
  // ==========================================================================

  describe('Anonymous Submission (UAT Section 7)', () => {
    it('should store null submitter_name when anonymous (7.6)', async () => {
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });

      const jwtToken = await createTestJWT(TEST_USERS.premiumTenure);
      const createRequest = createAuthenticatedRequest(
        'http://localhost/api/feedback/request',
        jwtToken,
        {
          method: 'POST',
          body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
        }
      );

      const createCtx = { request: createRequest, env, params: {} };
      const createResponse = await createFeedbackRequest(createCtx);
      const { linkToken, accessCode } = await parseResponse<{
        linkToken: string;
        accessCode: string;
      }>(createResponse);

      const submitRequest = createPublicRequest(`http://localhost/api/feedback/${linkToken}`, {
        method: 'POST',
        body: JSON.stringify({
          ...ANONYMOUS_FEEDBACK_SUBMISSION,
          accessCode,
        }),
      });

      const submitCtx = { request: submitRequest, env, params: { token: linkToken } };
      await submitFeedback(submitCtx);

      const responses = db._getTable('feedback_responses');
      expect(responses[0].submitter_name).toBeNull();
      expect(responses[0].is_anonymous).toBe(1);
    });
  });

  // ==========================================================================
  // UAT Section 8: Form Validation
  // ==========================================================================

  describe('Form Validation (UAT Section 8)', () => {
    let linkToken: string;
    let accessCode: string;

    beforeEach(async () => {
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });

      const jwtToken = await createTestJWT(TEST_USERS.premiumTenure);
      const createRequest = createAuthenticatedRequest(
        'http://localhost/api/feedback/request',
        jwtToken,
        {
          method: 'POST',
          body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
        }
      );

      const createCtx = { request: createRequest, env, params: {} };
      const createResponse = await createFeedbackRequest(createCtx);
      const result = await parseResponse<{ linkToken: string; accessCode: string }>(createResponse);
      linkToken = result.linkToken;
      accessCode = result.accessCode;
    });

    it('should require at least strengths OR areasForImprovement (8.1)', async () => {
      const submitRequest = createPublicRequest(`http://localhost/api/feedback/${linkToken}`, {
        method: 'POST',
        body: JSON.stringify({
          accessCode,
          isAnonymous: false,
          ratings: {},
          responses: {},
          // No strengths, no areasForImprovement
        }),
      });

      const submitCtx = { request: submitRequest, env, params: { token: linkToken } };
      const response = await submitFeedback(submitCtx);
      const body = await parseResponse<{ error: string }>(response);

      expect(response.status).toBe(400);
      expect(body.error).toContain('at least one');
    });

    it('should accept strengths only (no areasForImprovement) (8.2)', async () => {
      const submitRequest = createPublicRequest(`http://localhost/api/feedback/${linkToken}`, {
        method: 'POST',
        body: JSON.stringify({
          accessCode,
          isAnonymous: true,
          relationship: 'Colleague',
          ratings: {},
          responses: {},
          strengths: 'Great team player.',
          // No areasForImprovement
        }),
      });

      const submitCtx = { request: submitRequest, env, params: { token: linkToken } };
      const response = await submitFeedback(submitCtx);

      expect(response.status).toBe(200);
    });
  });

  // ==========================================================================
  // UAT Section 9: Cross-Factor Validation
  // ==========================================================================

  describe('Access Code Validation on Submit (UAT Section 9)', () => {
    it('should return 403 for wrong access code on submit (9.14)', async () => {
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });

      const jwtToken = await createTestJWT(TEST_USERS.premiumTenure);
      const createRequest = createAuthenticatedRequest(
        'http://localhost/api/feedback/request',
        jwtToken,
        {
          method: 'POST',
          body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
        }
      );

      const createCtx = { request: createRequest, env, params: {} };
      const createResponse = await createFeedbackRequest(createCtx);
      const { linkToken } = await parseResponse<{ linkToken: string }>(createResponse);

      const submitRequest = createPublicRequest(`http://localhost/api/feedback/${linkToken}`, {
        method: 'POST',
        body: JSON.stringify({
          ...VALID_FEEDBACK_SUBMISSION,
          accessCode: 'WRONG1',
        }),
      });

      const submitCtx = { request: submitRequest, env, params: { token: linkToken } };
      const response = await submitFeedback(submitCtx);
      const body = await parseResponse<{ error: string }>(response);

      expect(response.status).toBe(403);
      expect(body.error).toContain('Invalid access code');
    });

    it('should return 401 for missing access code on submit (9.15)', async () => {
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });

      const jwtToken = await createTestJWT(TEST_USERS.premiumTenure);
      const createRequest = createAuthenticatedRequest(
        'http://localhost/api/feedback/request',
        jwtToken,
        {
          method: 'POST',
          body: JSON.stringify(VALID_FEEDBACK_REQUEST_BODY),
        }
      );

      const createCtx = { request: createRequest, env, params: {} };
      const createResponse = await createFeedbackRequest(createCtx);
      const { linkToken } = await parseResponse<{ linkToken: string }>(createResponse);

      // Explicitly exclude accessCode from the submission
      const { accessCode: _omit, ...submissionWithoutCode } = VALID_FEEDBACK_SUBMISSION;

      const submitRequest = createPublicRequest(`http://localhost/api/feedback/${linkToken}`, {
        method: 'POST',
        body: JSON.stringify(submissionWithoutCode),
      });

      const submitCtx = { request: submitRequest, env, params: { token: linkToken } };
      const response = await submitFeedback(submitCtx);
      const body = await parseResponse<{ error: string }>(response);

      expect(response.status).toBe(401);
      expect(body.error).toContain('required');
    });
  });
});

// ============================================================================
// POST /api/feedback/:requestId/resend - RESEND REQUEST
// ============================================================================

describe('POST /api/feedback/:requestId/resend - Resend Request', () => {
  // ==========================================================================
  // UAT Section 10: Resend Functionality
  // ==========================================================================

  describe('Resend Flow (UAT Section 10)', () => {
    let jwtToken: string;

    beforeEach(async () => {
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });
      jwtToken = await createTestJWT(TEST_USERS.premiumTenure);
    });

    it('should require authentication for resend', async () => {
      db._insertRow('feedback_requests', FEEDBACK_REQUEST_FIXTURES.sent);

      const request = createPublicRequest(
        `http://localhost/api/feedback/${FEEDBACK_REQUEST_FIXTURES.sent.id}/resend`,
        { method: 'POST' }
      );

      const context = {
        request,
        env,
        params: { requestId: FEEDBACK_REQUEST_FIXTURES.sent.id as string },
      };
      const response = await resendFeedback(context);

      expect(response.status).toBe(401);
    });

    it('should return 404 for non-existent request', async () => {
      const request = createAuthenticatedRequest(
        'http://localhost/api/feedback/non-existent-id/resend',
        jwtToken,
        { method: 'POST' }
      );

      const context = {
        request,
        env,
        params: { requestId: 'non-existent-id' },
      };
      const response = await resendFeedback(context);
      const body = await parseResponse<{ error: string }>(response);

      expect(response.status).toBe(404);
      expect(body.error).toContain('not found');
    });

    it('should return 404 for request owned by different user (ownership isolation)', async () => {
      db._insertRow('feedback_requests', FEEDBACK_REQUEST_FIXTURES.differentOwner);

      const request = createAuthenticatedRequest(
        `http://localhost/api/feedback/${FEEDBACK_REQUEST_FIXTURES.differentOwner.id}/resend`,
        jwtToken,
        { method: 'POST' }
      );

      const context = {
        request,
        env,
        params: { requestId: FEEDBACK_REQUEST_FIXTURES.differentOwner.id as string },
      };
      const response = await resendFeedback(context);

      expect(response.status).toBe(404);
    });

    it('should return 429 after 5 resends (10.14)', async () => {
      db._insertRow('feedback_requests', FEEDBACK_REQUEST_FIXTURES.maxResends);

      const request = createAuthenticatedRequest(
        `http://localhost/api/feedback/${FEEDBACK_REQUEST_FIXTURES.maxResends.id}/resend`,
        jwtToken,
        { method: 'POST' }
      );

      const context = {
        request,
        env,
        params: { requestId: FEEDBACK_REQUEST_FIXTURES.maxResends.id as string },
      };
      const response = await resendFeedback(context);
      const body = await parseResponse<{ error: string }>(response);

      expect(response.status).toBe(429);
      expect(body.error).toContain('Maximum resend limit');
    });
  });

  // ==========================================================================
  // UAT Section 11: Resend for Submitted Requests
  // ==========================================================================

  describe('Resend for Submitted (UAT Section 11)', () => {
    it('should return 409 when resending submitted request (11.1)', async () => {
      db._insertRow('subscriptions', {
        id: 'sub-1',
        user_id: TEST_USERS.premiumTenure.userId,
        product: 'tenure_extras',
        status: 'active',
      });
      db._insertRow('feedback_requests', FEEDBACK_REQUEST_FIXTURES.submitted);

      const jwtToken = await createTestJWT(TEST_USERS.premiumTenure);
      const request = createAuthenticatedRequest(
        `http://localhost/api/feedback/${FEEDBACK_REQUEST_FIXTURES.submitted.id}/resend`,
        jwtToken,
        { method: 'POST' }
      );

      const context = {
        request,
        env,
        params: { requestId: FEEDBACK_REQUEST_FIXTURES.submitted.id as string },
      };
      const response = await resendFeedback(context);
      const body = await parseResponse<{ error: string }>(response);

      expect(response.status).toBe(409);
      expect(body.error).toContain('already been submitted');
    });
  });
});
