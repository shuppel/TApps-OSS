/**
 * Crypto Shim — Minimal passthrough for encryption helpers.
 *
 * Encryption is treated as "not configured" in the package by default.
 * Apps that need encryption should inject real crypto services at runtime.
 */

import { z } from 'zod';

// Types (mirrored from original crypto/types.ts)
export interface EncryptedPayload {
  __encrypted: true;
  iv: string;
  ct: string;
  v: number;
}

export const EncryptedPayloadSchema = z.object({
  __encrypted: z.literal(true),
  iv: z.string().min(1),
  ct: z.string().min(1),
  v: z.number().int().min(1),
});

// Key service shims
export function getMasterKey(): globalThis.CryptoKey | null {
  return null;
}

export function isUnlocked(): boolean {
  return false;
}

export function isEncryptionConfigured(): boolean {
  return false;
}

// Crypto service shims
export async function encrypt(data: string, _key: globalThis.CryptoKey): Promise<EncryptedPayload> {
  throw new Error('Encryption not configured in @shared/sync. Inject real crypto service at runtime.');
}

export async function decrypt(payload: EncryptedPayload, _key: globalThis.CryptoKey): Promise<string> {
  throw new Error('Decryption not configured in @shared/sync. Inject real crypto service at runtime.');
}

export function isEncryptedPayload(value: unknown): value is EncryptedPayload {
  return (
    typeof value === 'object' &&
    value !== null &&
    '__encrypted' in value &&
    (value as Record<string, unknown>).__encrypted === true &&
    'iv' in value &&
    'ct' in value &&
    'v' in value
  );
}

// Field encryption shims (passthrough — no encryption active)
export async function encryptFields<T extends Record<string, unknown>>(
  data: T,
  _fieldPaths: string[],
  _key: globalThis.CryptoKey
): Promise<T> {
  return data;
}

export async function decryptFields<T extends Record<string, unknown>>(
  data: T,
  _fieldPaths: string[],
  _key: globalThis.CryptoKey,
  _failedFields: string[]
): Promise<T> {
  return data;
}

export function containsEncryptedPayloads(_data: unknown, _fieldPaths: string[]): boolean {
  return false;
}
