/**
 * Auth Shim — Placeholder for runtime-injected auth fetch.
 *
 * The real `authFetch` must be injected at runtime by the app layer.
 * Sync engine never depends on @shared/auth directly (package rule).
 */

export async function authFetch(_url: string, _options?: RequestInit): Promise<Response> {
  throw new Error(
    'authFetch is not configured. Call setAuthFetch(fetchFn) from the app before using sync protocol.'
  );
}

let _authFetch: ((url: string, options?: RequestInit) => Promise<Response>) | null = null;

export function setAuthFetch(fn: (url: string, options?: RequestInit) => Promise<Response>): void {
  _authFetch = fn;
}

export function getAuthFetch(): (url: string, options?: RequestInit) => Promise<Response> {
  return _authFetch ?? authFetch;
}
