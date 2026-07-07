/**
 * StorageEventBus - Centralized cross-tab storage event listener
 *
 * v1.2.3: Replaces per-component `window.addEventListener('storage', ...)` with
 * a single centralized listener that dispatches to registered callbacks.
 *
 * Problem: 10+ Tempo components each register their own storage listener,
 * causing 10+ redundant data reloads on every cross-tab sync.
 *
 * Solution: One listener, many subscribers. Each subscriber is called only
 * for the keys it cares about. Subscriptions are debounced to prevent
 * cascading reloads.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { logger } from '../logger';

type StorageCallback = (event: StorageEvent) => void;

interface Subscriber {
  callback: StorageCallback;
  debounceMs: number;
  timer: ReturnType<typeof setTimeout> | null;
}

const subscribers = new Map<string, Set<Subscriber>>();
let isListening = false;

/**
 * Get or create the subscriber set for a key.
 */
function getSubscribersForKey(key: string): Set<Subscriber> {
  let set = subscribers.get(key);
  if (!set) {
    set = new Set();
    subscribers.set(key, set);
  }
  return set;
}

/**
 * The single storage event listener.
 */
function handleStorageEvent(event: StorageEvent): void {
  const key = event.key;
  if (!key) return;

  // Find all subscribers that care about this key
  const subs = subscribers.get(key);
  if (!subs || subs.size === 0) return;

  for (const sub of subs) {
    // Clear existing debounce timer
    if (sub.timer) {
      clearTimeout(sub.timer);
    }

    // Schedule the callback with debounce
    sub.timer = setTimeout(() => {
      sub.timer = null;
      try {
        sub.callback(event);
      } catch (err) {
        logger.sync.warn('StorageEventBus subscriber threw', err);
      }
    }, sub.debounceMs);
  }
}

/**
 * Start the centralized storage listener if not already running.
 */
function ensureListening(): void {
  if (isListening || typeof window === 'undefined') return;
  window.addEventListener('storage', handleStorageEvent);
  isListening = true;
}

/**
 * BroadcastChannel listener for engine-backed cross-tab sync.
 * The engine uses BroadcastChannel (not localStorage) for cross-tab updates.
 * This listener bridges engine messages to the existing subscriber callbacks.
 */
let bcListening = false;
let _bcUnsubscribe: (() => void) | null = null;

function ensureBroadcastChannelListening(): void {
  if (bcListening || typeof BroadcastChannel === 'undefined') return;
  try {
    const channel = new BroadcastChannel('taco-sync');
    _bcUnsubscribe = () => channel.close();

    channel.addEventListener('message', (event: MessageEvent) => {
      const data = event.data as { type?: string; key?: string } | null;
      if (!data || data.type !== 'DATA_CHANGED') return;

      // Fire all subscribers for the relevant key, or all tempo subscribers
      // if the key matches tempo_sync_updated or a tempo path
      const key = data.key || 'tempo_sync_updated';
      const subs = subscribers.get(key);
      if (!subs || subs.size === 0) return;

      for (const sub of subs) {
        if (sub.timer) clearTimeout(sub.timer);
        sub.timer = setTimeout(() => {
          sub.timer = null;
          try {
            // Synthesize a minimal StorageEvent-like object
            sub.callback({ key } as StorageEvent);
          } catch (err) {
            logger.sync.warn('StorageEventBus BroadcastChannel subscriber threw', err);
          }
        }, sub.debounceMs);
      }
    });

    bcListening = true;
  } catch (error) {
    logger.sync.warn('Failed to subscribe to BroadcastChannel for event bus', error);
  }
}

/**
 * Stop the centralized storage listener (primarily for tests/hot reload).
 */
export function stopStorageEventBus(): void {
  if (!isListening || typeof window === 'undefined') return;
  window.removeEventListener('storage', handleStorageEvent);
  isListening = false;

  // Clear all pending timers
  for (const subs of subscribers.values()) {
    for (const sub of subs) {
      if (sub.timer) {
        clearTimeout(sub.timer);
        sub.timer = null;
      }
    }
  }

  subscribers.clear();
}

/**
 * Subscribe to a specific storage key.
 *
 * @param key The storage key to watch (e.g., 'tempo_sync_updated')
 * @param callback Called when a storage event for this key fires
 * @param options.debounceMs Minimum time between callbacks (default: 50ms)
 * @returns Unsubscribe function
 */
export function subscribeToStorageKey(
  key: string,
  callback: StorageCallback,
  options?: { debounceMs?: number }
): () => void {
  ensureListening();
  ensureBroadcastChannelListening();

  const subscriber: Subscriber = {
    callback,
    debounceMs: options?.debounceMs ?? 50,
    timer: null,
  };

  getSubscribersForKey(key).add(subscriber);

  return () => {
    const subs = subscribers.get(key);
    if (subs) {
      if (subscriber.timer) {
        clearTimeout(subscriber.timer);
      }
      subs.delete(subscriber);
      if (subs.size === 0) {
        subscribers.delete(key);
      }
    }
  };
}

/**
 * Convenience: subscribe to `tempo_sync_updated` with a callback.
 * Most Tempo components use this exact pattern.
 */
export function subscribeToTempoSync(
  callback: () => void,
  options?: { debounceMs?: number }
): () => void {
  return subscribeToStorageKey('tempo_sync_updated', () => callback(), options);
}
