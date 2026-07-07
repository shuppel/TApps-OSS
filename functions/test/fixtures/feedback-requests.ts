/**
 * Feedback Request Test Fixtures
 *
 * Pre-built feedback requests in various states for testing.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type { D1Row } from '../mocks/d1';

// ============================================================================
// Helper Functions
// ============================================================================

function futureDate(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString();
}

function pastDate(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

// ============================================================================
// Feedback Request Fixtures
// ============================================================================

export const FEEDBACK_REQUEST_FIXTURES = {
  /**
   * A pending request (no email sent, just link generated).
   */
  pending: {
    id: 'req-pending-001',
    user_id: 'user-premium-tenure',
    review_cycle_id: 'cycle-001',
    link_token: 'pending-link-token-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    access_code: 'ABC123',
    encrypted_context: 'encrypted-context-base64',
    encryption_iv: '0123456789ab',
    recipient_email: null,
    recipient_name: null,
    source: 'peer',
    status: 'pending',
    created_at: new Date().toISOString(),
    expires_at: futureDate(30),
    sent_at: null,
    viewed_at: null,
    submitted_at: null,
    resend_count: 0,
    last_resend_at: null,
  } as D1Row,

  /**
   * A sent request (email invitation sent).
   */
  sent: {
    id: 'req-sent-001',
    user_id: 'user-premium-tenure',
    review_cycle_id: 'cycle-001',
    link_token: 'sent-link-token-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    access_code: 'DEF456',
    encrypted_context: 'encrypted-context-base64',
    encryption_iv: '0123456789ab',
    recipient_email: 'reviewer@example.com',
    recipient_name: 'Jane Smith',
    source: 'manager',
    status: 'sent',
    created_at: new Date().toISOString(),
    expires_at: futureDate(30),
    sent_at: new Date().toISOString(),
    viewed_at: null,
    submitted_at: null,
    resend_count: 0,
    last_resend_at: null,
  } as D1Row,

  /**
   * A viewed request (reviewer opened the form).
   */
  viewed: {
    id: 'req-viewed-001',
    user_id: 'user-premium-tenure',
    review_cycle_id: 'cycle-001',
    link_token: 'viewed-link-token-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    access_code: 'GHJ789',
    encrypted_context: 'encrypted-context-base64',
    encryption_iv: '0123456789ab',
    recipient_email: 'reviewer@example.com',
    recipient_name: 'Bob Reviewer',
    source: 'peer',
    status: 'viewed',
    created_at: pastDate(5),
    expires_at: futureDate(25),
    sent_at: pastDate(5),
    viewed_at: pastDate(1),
    submitted_at: null,
    resend_count: 1,
    last_resend_at: pastDate(3),
  } as D1Row,

  /**
   * A submitted request (feedback received).
   */
  submitted: {
    id: 'req-submitted-001',
    user_id: 'user-premium-tenure',
    review_cycle_id: 'cycle-001',
    link_token: 'submitted-link-token-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    access_code: 'KLM012',
    encrypted_context: 'encrypted-context-base64',
    encryption_iv: '0123456789ab',
    recipient_email: 'reviewer@example.com',
    recipient_name: 'Carol Contributor',
    source: 'direct-report',
    status: 'submitted',
    created_at: pastDate(10),
    expires_at: futureDate(20),
    sent_at: pastDate(10),
    viewed_at: pastDate(5),
    submitted_at: pastDate(2),
    resend_count: 0,
    last_resend_at: null,
  } as D1Row,

  /**
   * An expired request.
   */
  expired: {
    id: 'req-expired-001',
    user_id: 'user-premium-tenure',
    review_cycle_id: 'cycle-001',
    link_token: 'expired-link-token-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    access_code: 'NOP345',
    encrypted_context: 'encrypted-context-base64',
    encryption_iv: '0123456789ab',
    recipient_email: 'reviewer@example.com',
    recipient_name: null,
    source: 'peer',
    status: 'expired',
    created_at: pastDate(60),
    expires_at: pastDate(30),
    sent_at: pastDate(60),
    viewed_at: null,
    submitted_at: null,
    resend_count: 2,
    last_resend_at: pastDate(35),
  } as D1Row,

  /**
   * A request that has reached max resend limit.
   */
  maxResends: {
    id: 'req-max-resends-001',
    user_id: 'user-premium-tenure',
    review_cycle_id: 'cycle-001',
    link_token: 'max-resend-link-token-xxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    access_code: 'QRS678',
    encrypted_context: 'encrypted-context-base64',
    encryption_iv: '0123456789ab',
    recipient_email: 'reviewer@example.com',
    recipient_name: 'Frequent Reminder',
    source: 'manager',
    status: 'sent',
    created_at: pastDate(20),
    expires_at: futureDate(10),
    sent_at: pastDate(20),
    viewed_at: null,
    submitted_at: null,
    resend_count: 5, // MAX_RESENDS reached
    last_resend_at: pastDate(1),
  } as D1Row,

  /**
   * A request owned by a different user (for ownership tests).
   */
  differentOwner: {
    id: 'req-other-owner-001',
    user_id: 'user-other',
    review_cycle_id: 'cycle-002',
    link_token: 'other-owner-link-token-xxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    access_code: 'TUV901',
    encrypted_context: 'encrypted-context-base64',
    encryption_iv: '0123456789ab',
    recipient_email: 'reviewer@example.com',
    recipient_name: null,
    source: 'peer',
    status: 'sent',
    created_at: new Date().toISOString(),
    expires_at: futureDate(30),
    sent_at: new Date().toISOString(),
    viewed_at: null,
    submitted_at: null,
    resend_count: 0,
    last_resend_at: null,
  } as D1Row,
} as const;

// ============================================================================
// Valid Request Body Fixtures
// ============================================================================

export const VALID_FEEDBACK_REQUEST_BODY = {
  reviewCycleId: 'cycle-001',
  source: 'peer',
  cycleName: 'Q1 2026 Performance Review',
  periodStart: '2026-01-01',
  periodEnd: '2026-03-31',
  questions: [
    {
      id: 'q1',
      text: "What are this person's key strengths?",
      category: 'strengths',
      isRequired: true,
    },
    {
      id: 'q2',
      text: 'What areas could they improve?',
      category: 'development',
      isRequired: true,
    },
  ],
  requestorName: 'Test User',
};

export const VALID_FEEDBACK_REQUEST_WITH_EMAIL = {
  ...VALID_FEEDBACK_REQUEST_BODY,
  recipientEmail: 'reviewer@example.com',
  recipientName: 'Jane Reviewer',
};

export const VALID_FEEDBACK_SUBMISSION = {
  accessCode: 'ABC123',
  submitterName: 'Bob Reviewer',
  submitterEmail: 'bob@example.com',
  relationship: 'Worked together on Project X',
  isAnonymous: false,
  ratings: {
    technicalSkills: 4,
    communication: 5,
    leadership: 3,
    problemSolving: 4,
    collaboration: 5,
    initiative: 4,
  },
  responses: {
    q1: 'Strong technical skills and great communication.',
    q2: 'Could improve delegation.',
  },
  strengths: 'Excellent problem solver and team player.',
  areasForImprovement: 'Sometimes takes on too much work.',
  additionalComments: 'Great to work with overall.',
};

export const ANONYMOUS_FEEDBACK_SUBMISSION = {
  accessCode: 'ABC123',
  isAnonymous: true,
  relationship: 'Peer',
  ratings: {
    communication: 4,
  },
  responses: {},
  strengths: 'Good collaborator.',
  areasForImprovement: 'Could be more proactive.',
};
