/**
 * Sync Error Mapping
 *
 * HTTP status codes and generic error strings → structured SyncError.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type { SyncError } from './types';

/**
 * Map an HTTP response status to a structured SyncError.
 */
export function mapHttpError(
  status: number,
  message: string,
  body?: { error?: string; requestId?: string }
): SyncError {
  const requestId = body?.requestId;
  switch (status) {
    case 401:
    case 403:
      return {
        code: 'auth',
        message: body?.error ?? 'Session expired — please log in again',
        retryable: false,
        requestId,
      };
    case 408:
      return {
        code: 'network',
        message: body?.error ?? 'Request timed out. Retrying...',
        retryable: true,
        requestId,
      };
    case 409:
      return {
        code: 'conflict',
        message: body?.error ?? 'Data conflict detected',
        retryable: true,
        requestId,
      };
    case 422:
      return {
        code: 'server',
        message: body?.error ?? 'Server validation failed',
        retryable: false,
        requestId,
      };
    case 429:
      return {
        code: 'network',
        message: body?.error ?? 'Rate limited. Retrying...',
        retryable: true,
        requestId,
      };
    case 500:
    case 502:
    case 503:
    case 504:
      return {
        code: 'server',
        message: body?.error ?? 'Server error. Retrying...',
        retryable: true,
        requestId,
      };
    default:
      return {
        code: 'network',
        message: body?.error ?? message,
        retryable: status < 500,
        requestId,
      };
  }
}

/**
 * Map a generic error string (from fetch failure, IDB error, etc.) to a SyncError.
 */
export function mapGenericError(message: string): SyncError {
  if (message.includes('quota') || message.includes('QuotaExceededError')) {
    return { code: 'quota', message: 'Storage full — export data to free space', retryable: false };
  }
  if (
    message.includes('network') ||
    message.includes('fetch') ||
    message.includes('Failed to fetch')
  ) {
    return {
      code: 'network',
      message: 'Network unavailable. Will retry automatically.',
      retryable: true,
    };
  }
  if (message.includes('auth') || message.includes('unauthorized') || message.includes('JWT')) {
    return { code: 'auth', message: 'Session expired — please log in again', retryable: false };
  }
  if (message.includes('IDB') || message.includes('indexeddb') || message.includes('transaction')) {
    return {
      code: 'storage',
      message: 'Local storage error. Data is safe on the server.',
      retryable: true,
    };
  }
  return { code: 'server', message, retryable: false };
}
