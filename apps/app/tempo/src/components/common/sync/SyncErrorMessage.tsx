/**
 * SyncErrorMessage — User-friendly sync error display
 *
 * Translates raw technical error strings into small, actionable notes.
 * Never renders a big red banner. Always inline, small, and calm.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createMemo, Show } from 'solid-js';
import { useNavigate } from '@tanstack/solid-router';
import type { SyncError } from '@shared/sync';

// Known error codes from the sync API (functions/lib/sync-v2-helpers.ts)
type SyncErrorCode =
  | 'subscription_required'
  | 'unauthorized'
  | 'invalid_request'
  | 'version_not_found'
  | 'missing_data'
  | 'conflict'
  | 'rate_limited'
  | 'server_error'
  | 'network_error'
  | 'timeout';

interface SyncErrorData {
  code: SyncErrorCode | string;
  message?: string;
  requestId?: string;
}

interface SyncErrorMessageProps {
  /** Structured sync error from the engine */
  lastError: SyncError | null;
  /** Optional callback when user clicks Retry */
  onRetry?: () => void;
  /** Compact mode: single line, no wrapping. Default false. */
  compact?: boolean;
  /** Custom color for the message text. Defaults to muted gray. */
  color?: string;
}

/**
 * Extract error code and message from a structured SyncError.
 */
function extractErrorData(raw: SyncError | null): SyncErrorData | null {
  if (!raw) return null;

  const codeMap: Record<string, SyncErrorCode> = {
    network: 'network_error',
    auth: 'unauthorized',
    conflict: 'conflict',
    server: 'server_error',
    storage: 'server_error',
    quota: 'server_error',
  };

  return {
    code: codeMap[raw.code] ?? raw.code,
    message: raw.message,
    requestId: raw.requestId,
  };
}

/**
 * Map error codes to user-facing messages and actions.
 */
function getErrorDisplay(data: SyncErrorData): {
  message: string;
  action?: { label: string; href?: string; onClick?: () => void };
  isActionable: boolean;
} {
  switch (data.code) {
    case 'subscription_required':
      return {
        message: 'Cloud sync requires a subscription.',
        // Action is handled by the SyncStatusBar Paywall click, not an inline link
        isActionable: true,
      };

    case 'unauthorized':
      return {
        message: 'Session expired. Sign in again to sync.',
        action: { label: 'Sign In', href: '/login' },
        isActionable: true,
      };

    case 'version_not_found':
      return {
        message: 'Your sync version was not found on the server.',
        isActionable: false,
      };

    case 'invalid_request':
      return {
        message: 'Sync request was invalid. This usually resolves automatically.',
        isActionable: false,
      };

    case 'conflict':
      return {
        message: 'Data conflict between devices.',
        isActionable: false,
      };

    case 'rate_limited':
      return {
        message: 'Sync paused briefly to avoid rate limits. Retrying soon.',
        isActionable: false,
      };

    case 'network_error':
    case 'timeout':
      return {
        message: 'Connection issue. Will retry automatically.',
        isActionable: false,
      };

    case 'server_error':
      return {
        message: 'Server temporarily unavailable. Retrying soon.',
        isActionable: false,
      };

    default:
      return {
        message: 'Sync paused. Will retry automatically.',
        isActionable: false,
      };
  }
}

export const SyncErrorMessage: Component<SyncErrorMessageProps> = (props) => {
  const navigate = useNavigate();
  const errorData = createMemo(() => extractErrorData(props.lastError));
  const display = createMemo(() => {
    const data = errorData();
    return data ? getErrorDisplay(data) : null;
  });

  const textColor = createMemo(() => props.color ?? '#9CA3AF');

  return (
    <Show when={display()}>
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: '6px',
          'font-size': '11px',
          color: display()!.isActionable ? '#D97706' : textColor(),
          'line-height': '1.4',
          'flex-wrap': props.compact ? 'nowrap' : 'wrap',
          'white-space': props.compact ? 'nowrap' : 'normal',
          overflow: 'hidden',
        }}
      >
        <span>{display()!.message}</span>

        <Show when={display()!.action && props.onRetry && !display()!.action!.href}>
          <button
            onClick={() => props.onRetry?.()}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              margin: 0,
              color: 'inherit',
              'font-size': 'inherit',
              'font-weight': '600',
              'text-decoration': 'underline',
              cursor: 'pointer',
              'text-underline-offset': '2px',
            }}
          >
            Retry
          </button>
        </Show>

        <Show when={display()!.action?.href}>
          <button
            onClick={() => navigate(display()!.action!.href!)}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              margin: 0,
              color: 'inherit',
              'font-size': 'inherit',
              'font-weight': '600',
              'text-decoration': 'underline',
              cursor: 'pointer',
              'text-underline-offset': '2px',
            }}
          >
            {display()!.action!.label}
          </button>
        </Show>
      </div>
    </Show>
  );
};

/**
 * Convenience: get just the friendly label text for use in capsules/badges.
 * Returns empty string if no error, so callers can fall back to generic text.
 */
export function getSyncErrorLabel(lastError: SyncError | null): string {
  const data = extractErrorData(lastError);
  if (!data) return '';
  return getErrorDisplay(data).message;
}

export default SyncErrorMessage;
