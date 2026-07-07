/**
 * Resend Email Service Mock
 *
 * Captures emails that would be sent during tests.
 * Allows assertions on email content without actual sending.
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { vi } from 'vitest';

export interface CapturedEmail {
  from: string;
  to: string;
  subject: string;
  html: string;
  sentAt: Date;
}

/**
 * In-memory store for captured emails.
 * Reset this between tests.
 */
export const capturedEmails: CapturedEmail[] = [];

/**
 * Mock Resend class that captures emails instead of sending.
 */
export class MockResend {
  constructor(_apiKey: string) {
    // API key not needed for mock
  }

  emails = {
    send: vi.fn(async (params: { from: string; to: string; subject: string; html: string }) => {
      const email: CapturedEmail = {
        from: params.from,
        to: params.to,
        subject: params.subject,
        html: params.html,
        sentAt: new Date(),
      };
      capturedEmails.push(email);
      return { id: `mock-email-${Date.now()}` };
    }),
  };
}

/**
 * Clears all captured emails.
 * Call this in beforeEach.
 */
export function clearCapturedEmails(): void {
  capturedEmails.length = 0;
}

/**
 * Gets the last captured email.
 */
export function getLastEmail(): CapturedEmail | undefined {
  return capturedEmails[capturedEmails.length - 1];
}

/**
 * Gets all emails sent to a specific address.
 */
export function getEmailsTo(address: string): CapturedEmail[] {
  return capturedEmails.filter((e) => e.to === address);
}

/**
 * Asserts that an email was sent with specific subject.
 */
export function expectEmailWithSubject(subject: string): CapturedEmail {
  const email = capturedEmails.find((e) => e.subject.includes(subject));
  if (!email) {
    throw new Error(
      `Expected email with subject containing "${subject}", but none found. ` +
        `Sent: ${capturedEmails.map((e) => e.subject).join(', ') || 'none'}`
    );
  }
  return email;
}
