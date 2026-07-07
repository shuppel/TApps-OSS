// Minimal logger for @shared/auth - replace with proper logger integration later
export const logger = {
  auth: {
    info: (...args: unknown[]) => console.log('[Auth]', ...args),
    debug: (...args: unknown[]) => console.debug('[Auth]', ...args),
    warn: (...args: unknown[]) => console.warn('[Auth]', ...args),
    error: (...args: unknown[]) => console.error('[Auth]', ...args),
  },
  api: {
    info: (...args: unknown[]) => console.log('[API]', ...args),
    debug: (...args: unknown[]) => console.debug('[API]', ...args),
    warn: (...args: unknown[]) => console.warn('[API]', ...args),
    error: (...args: unknown[]) => console.error('[API]', ...args),
  },
  features: {
    info: (...args: unknown[]) => console.log('[Features]', ...args),
    debug: (...args: unknown[]) => console.debug('[Features]', ...args),
    warn: (...args: unknown[]) => console.warn('[Features]', ...args),
    error: (...args: unknown[]) => console.error('[Features]', ...args),
  },
  create: (namespace: string) => ({
    info: (...args: unknown[]) => console.log(`[${namespace}]`, ...args),
    debug: (...args: unknown[]) => console.debug(`[${namespace}]`, ...args),
    warn: (...args: unknown[]) => console.warn(`[${namespace}]`, ...args),
    error: (...args: unknown[]) => console.error(`[${namespace}]`, ...args),
  }),
};
