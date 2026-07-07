/**
 * Feedback Encryption Utilities
 *
 * Provides AES-256-GCM encryption/decryption for feedback request context
 * and response data. Uses a per-request encryption key derived from the
 * feedback encryption secret + access code.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createLogger } from './logger';

const log = createLogger('FeedbackCrypto');

// ============================================================================
// TYPES
// ============================================================================

export interface EncryptedPayload {
  ciphertext: string; // Base64-encoded
  iv: string; // Hex-encoded
}

export interface FeedbackContext {
  /** Review cycle name */
  cycleName: string;
  /** Review period start (ISO date) */
  periodStart: string;
  /** Review period end (ISO date) */
  periodEnd: string;
  /** Questions to answer */
  questions: Array<{
    id: string;
    text: string;
    category: string;
    isRequired: boolean;
  }>;
  /** Requesting user's display name (for "Provide feedback for [Name]") */
  requestorName?: string;
  /** Feedback source type */
  source: string;
}

export interface FeedbackResponseData {
  /** Submitter info */
  submitterName?: string;
  submitterEmail?: string;
  relationship: string;
  isAnonymous: boolean;
  /** Skill ratings (1-5) */
  ratings: {
    technicalSkills?: number;
    communication?: number;
    leadership?: number;
    problemSolving?: number;
    collaboration?: number;
    initiative?: number;
  };
  /** Text responses keyed by question ID */
  responses: Record<string, string>;
  /** Free-form text */
  strengths: string;
  areasForImprovement: string;
  additionalComments?: string;
}

// ============================================================================
// TOKEN & CODE GENERATION
// ============================================================================

const ACCESS_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No I, O, 0, 1 (ambiguous)
const ACCESS_CODE_LENGTH = 6;

/**
 * Generate a 6-character alphanumeric access code (the "password").
 * Uses characters that are unambiguous when read aloud or typed.
 */
export function generateAccessCode(): string {
  const array = new Uint8Array(ACCESS_CODE_LENGTH);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => ACCESS_CODE_CHARS[byte % ACCESS_CODE_CHARS.length]).join('');
}

/**
 * Generate a long URL-safe token for the feedback form route.
 * Like a Google Forms ID — 48 characters of URL-safe base64.
 * This is the public-facing URL identifier; the access code is still
 * required to unlock the form.
 */
export function generateLinkToken(): string {
  const array = new Uint8Array(36); // 36 bytes = 48 base64 chars
  crypto.getRandomValues(array);
  // URL-safe base64: replace + with -, / with _, remove padding =
  return btoa(String.fromCharCode(...array))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

// ============================================================================
// ENCRYPTION / DECRYPTION
// ============================================================================

/**
 * Derive an AES-256 key from the feedback secret and access code.
 * Uses PBKDF2 with the access code as salt for per-request key derivation.
 */
async function deriveKey(secret: string, accessCode: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: encoder.encode(`taco-feedback-${accessCode}`),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt data using AES-256-GCM with a key derived from the secret + access code.
 */
export async function encryptData(
  data: unknown,
  secret: string,
  accessCode: string
): Promise<EncryptedPayload> {
  const key = await deriveKey(secret, accessCode);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoder = new TextEncoder();
  const plaintext = encoder.encode(JSON.stringify(data));

  const cipherBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);

  const ciphertext = btoa(String.fromCharCode(...new Uint8Array(cipherBuffer)));
  const ivHex = Array.from(iv, (b) => b.toString(16).padStart(2, '0')).join('');

  return { ciphertext, iv: ivHex };
}

/**
 * Decrypt data using AES-256-GCM with a key derived from the secret + access code.
 */
export async function decryptData<T = unknown>(
  payload: EncryptedPayload,
  secret: string,
  accessCode: string
): Promise<T> {
  const key = await deriveKey(secret, accessCode);

  // Parse IV from hex
  const ivBytes = new Uint8Array(payload.iv.match(/.{1,2}/g)!.map((byte) => parseInt(byte, 16)));

  // Parse ciphertext from base64
  const cipherBytes = Uint8Array.from(atob(payload.ciphertext), (c) => c.charCodeAt(0));

  const plainBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBytes },
    key,
    cipherBytes
  );

  const decoder = new TextDecoder();
  const json = decoder.decode(plainBuffer);
  return JSON.parse(json) as T;
}

/**
 * Hash an access code for safe logging (never log raw codes).
 */
export async function hashAccessCode(code: string): Promise<string> {
  const encoder = new TextEncoder();
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(code));
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Check if a feedback request has expired.
 */
export function isExpired(expiresAt: string): boolean {
  return new Date(expiresAt).getTime() < Date.now();
}

/**
 * Calculate expiration date (30 days from now).
 */
export function getExpirationDate(): string {
  const expires = new Date();
  expires.setDate(expires.getDate() + 30);
  return expires.toISOString();
}
