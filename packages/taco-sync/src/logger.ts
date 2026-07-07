export const logger = {
  create: (namespace: string) => ({
    trace: (...args: unknown[]) => console.trace(`[${namespace}]`, ...args),
    debug: (...args: unknown[]) => console.debug(`[${namespace}]`, ...args),
    info: (...args: unknown[]) => console.info(`[${namespace}]`, ...args),
    warn: (...args: unknown[]) => console.warn(`[${namespace}]`, ...args),
    error: (...args: unknown[]) => console.error(`[${namespace}]`, ...args),
  }),
  sync: {
    trace: (...args: unknown[]) => console.trace('[sync]', ...args),
    debug: (...args: unknown[]) => console.debug('[sync]', ...args),
    info: (...args: unknown[]) => console.info('[sync]', ...args),
    warn: (...args: unknown[]) => console.warn('[sync]', ...args),
    error: (...args: unknown[]) => console.error('[sync]', ...args),
  },
  storage: {
    trace: (...args: unknown[]) => console.trace('[storage]', ...args),
    debug: (...args: unknown[]) => console.debug('[storage]', ...args),
    info: (...args: unknown[]) => console.info('[storage]', ...args),
    warn: (...args: unknown[]) => console.warn('[storage]', ...args),
    error: (...args: unknown[]) => console.error('[storage]', ...args),
  },
};
