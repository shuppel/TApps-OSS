/**
 * Engine Reactive Bridge — SolidJS signal ↔ TacoSyncEngine
 *
 * Provides `createEngineSignal` and `createEngineStore` so TACo stores can
 * read from and write to the unified sync engine instead of localStorage.
 *
 * Design principles:
 *   - Local-first: read from engine immediately, no loading spinners
 *   - Reactive: engine pull updates signal automatically
 *   - Non-blocking: engine.write() persists in background
 *   - Deduplicated: engine change notifications are filtered to avoid double-updates
 *
 * Usage:
 *   const [tasks, setTasks] = createEngineSignal<Task[]>('tempo.queue.tasks', []);
 *   setTasks(newTasks); // updates signal + engine + schedules sync
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { createSignal, type Accessor, untrack } from 'solid-js';
import { getTacoSyncEngine, onEngineCreated, onEngineReady } from './wasm-sync';
import { logger } from './logger';

export { getTacoSyncEngine, onEngineCreated, onEngineReady };

const log = logger.create('EngineBridge');

// ============================================================================
// CREATE ENGINE SIGNAL
// ============================================================================

/**
 * Create a SolidJS signal backed by the unified sync engine.
 *
 * Reads the initial value from the engine (or uses default). Subscribes to
 * engine changes so sync pulls update the signal. Writing to the signal writes
 * to the engine and schedules sync.
 *
 * @param path    Dot-separated engine path, e.g. "tempo.queue.tasks"
 * @param defaultValue  Fallback when engine has no data at this path
 * @returns [accessor, setter] — same shape as createSignal
 */
export function createEngineSignal<T>(
  path: string,
  defaultValue: T
): [Accessor<T>, (v: T | ((prev: T) => T)) => void] {
  const engine = getTacoSyncEngine();

  // Read from engine or fall back to default
  const engineValue = engine?.read(path);
  const initialValue = engineValue !== undefined ? (engineValue as T) : defaultValue;

  const [value, setValue] = createSignal<T>(initialValue, { equals: false });

  // Subscribe to engine changes (sync pull, other tab via BroadcastChannel, etc.)
  let unsubscribe: (() => void) | undefined;
  if (engine) {
    unsubscribe = engine.onChange(path, (_changedPath, newValue) => {
      // Avoid double-update: if the new value is identical to the current
      // signal value, skip. Uses JSON comparison for object equality.
      const current = untrack(() => value());
      if (JSON.stringify(newValue) === JSON.stringify(current)) {
        return;
      }
      setValue(() => newValue as T);
    });
  }

  // Wrapped setter: updates signal + engine + schedules sync
  const setEngineValue = (newValue: T | ((prev: T) => T)) => {
    const resolved =
      typeof newValue === 'function' ? (newValue as (prev: T) => T)(value()) : newValue;

    // Update signal first (local-first: UI reflects change immediately)
    setValue(() => resolved);

    // Write to engine (persists to IDB + schedules sync in background)
    engine?.write(path, resolved);
  };

  // Return accessor + wrapped setter; also expose unsubscribe for cleanup
  (setEngineValue as { _unsubscribe?: () => void })._unsubscribe = unsubscribe;

  return [value, setEngineValue];
}

// ============================================================================
// MIGRATION HELPERS
// ============================================================================

/**
 * Migrate a localStorage-backed signal to an engine-backed signal.
 *
 * On first call:
 *   1. Reads current localStorage value
 *   2. Writes it to the engine at the given path
 *   3. Returns engine-backed signal
 *
 * Subsequent calls return the same engine-backed signal (memoized by path).
 *
 * @param lsKey          localStorage key to read from
 * @param enginePath     Engine path to write to, e.g. "tempo.sessions"
 * @param defaultValue   Fallback if neither localStorage nor engine has data
 * @param parser         Optional parser (e.g. JSON.parse, custom fn)
 * @returns [accessor, setter] backed by engine
 */
const migratedSignals = new Map<
  string,
  [Accessor<unknown>, (v: unknown | ((prev: unknown) => unknown)) => void]
>();

export function migrateSignalFromLocalStorage<T>(
  lsKey: string,
  enginePath: string,
  defaultValue: T,
  parser: (raw: string) => T = JSON.parse.bind(JSON)
): [Accessor<T>, (v: T | ((prev: T) => T)) => void] {
  if (migratedSignals.has(enginePath)) {
    return migratedSignals.get(enginePath) as [Accessor<T>, (v: T | ((prev: T) => T)) => void];
  }

  const engine = getTacoSyncEngine();

  // Seed engine from localStorage if engine is empty
  if (engine) {
    const engineValue = engine.read(enginePath);
    if (engineValue === undefined) {
      try {
        const raw = localStorage.getItem(lsKey);
        if (raw !== null) {
          const parsed = parser(raw);
          engine.write(enginePath, parsed);
          log.info('Migrated localStorage → engine', { lsKey, enginePath });
        }
      } catch (e) {
        log.warn(`Failed to migrate ${lsKey} to engine:`, e);
      }
    }
  }

  const pair = createEngineSignal<T>(enginePath, defaultValue);
  migratedSignals.set(
    enginePath,
    pair as [Accessor<unknown>, (v: unknown | ((prev: unknown) => unknown)) => void]
  );
  return pair;
}

/**
 * Migrate multiple localStorage keys to engine paths in one call.
 *
 * @param mappings  Array of { lsKey, enginePath, defaultValue, parser? }
 * @returns Record of enginePath → [accessor, setter]
 */
export function migrateSignalsBatch<T extends Record<string, unknown>>(
  mappings: Array<{
    lsKey: string;
    enginePath: string;
    defaultValue: unknown;
    parser?: (raw: string) => unknown;
  }>
): { [K in keyof T]: [Accessor<T[K]>, (v: T[K] | ((prev: T[K]) => T[K])) => void] } {
  const result = {} as {
    [K in keyof T]: [Accessor<T[K]>, (v: T[K] | ((prev: T[K]) => T[K])) => void];
  };
  for (const m of mappings) {
    // Dynamic property assignment using index signature
    (result as { [key: string]: unknown })[m.enginePath] = migrateSignalFromLocalStorage(
      m.lsKey,
      m.enginePath,
      m.defaultValue,
      m.parser
    );
  }
  return result;
}

// ============================================================================
// SESSION-SPECIFIC: TEMPO
// ============================================================================

/**
 * Read a single session from the engine.
 *
 * Tempo sessions are keyed by date: "tempo.sessions.{date}".
 * This reads the full sessions object and extracts the date.
 */
export function readEngineSession(date: string): unknown {
  const engine = getTacoSyncEngine();
  const sessions = (engine?.read('tempo.sessions') ?? {}) as Record<string, unknown>;
  return sessions[date];
}

/**
 * Write a single session to the engine.
 *
 * Merges into the existing sessions object so other dates are preserved.
 */
export function writeEngineSession(date: string, session: unknown): void {
  const engine = getTacoSyncEngine();
  if (!engine) return;
  const sessions = { ...((engine.read('tempo.sessions') ?? {}) as Record<string, unknown>) };
  sessions[date] = session;
  engine.write('tempo.sessions', sessions);
}

/**
 * Delete a single session from the engine.
 */
export function deleteEngineSession(date: string): void {
  const engine = getTacoSyncEngine();
  if (!engine) return;
  const sessions = { ...((engine.read('tempo.sessions') ?? {}) as Record<string, unknown>) };
  delete sessions[date];
  engine.write('tempo.sessions', sessions);
}

// ============================================================================
// CLEANUP
// ============================================================================

/**
 * Unsubscribe all engine-backed signals.
 *
 * Call on app destroy / logout to prevent memory leaks.
 */
export function destroyEngineSignals(): void {
  for (const [, setter] of migratedSignals.values()) {
    const unsub = (setter as { _unsubscribe?: () => void })._unsubscribe;
    if (typeof unsub === 'function') {
      unsub();
    }
  }
  migratedSignals.clear();
}
