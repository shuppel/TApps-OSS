/**
 * Engine Storage Service Adapter — Drop-in replacement for StorageService
 *
 * Bridges the existing `StorageService` API to the unified `TacoSyncEngine`.
 * Stores can migrate by swapping:
 *   const storage = new StorageService({ key: 'tempo_queue_tasks', ... })
 * → const storage = new EngineStorageService({ enginePath: 'tempo.queue.tasks', ... })
 *
 * All reads/writes go through the sync engine:
 *   - Read: `engine.read(path)` (in-memory, instant)
 *   - Write: `engine.write(path, value)` (IDB persist + sync scheduling)
 *
 * The adapter validates via the same Zod schema as StorageService and calls
 * the same `onSave` callback (which should be removed once all consumers
 * use the engine directly).
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { getTacoSyncEngine } from './wasm-sync';
import { logger } from './logger';

const log = logger.create('EngineStorage');

export interface EngineStorageServiceOptions<T> {
  /** Engine path, e.g. "tempo.queue.tasks" */
  enginePath: string;
  /** Zod schema for validation */
  schema: z.ZodType<T>;
  /** Factory for empty default value */
  defaultValue: () => T;
  /** Callback after successful save (legacy, will be removed) */
  onSave?: () => void;
  /** Optional version field for optimistic concurrency */
  versionField?: keyof T | null;
}

/**
 * Drop-in StorageService replacement backed by the unified sync engine.
 *
 * Usage:
 *   const tasksStorage = new EngineStorageService({
 *     enginePath: 'tempo.queue.tasks',
 *     schema: QueueTasksStorageSchema,
 *     defaultValue: createEmptyQueueStorage,
 *   });
 *
 *   const tasks = tasksStorage.get();        // reads from engine memory
 *   tasksStorage.save(updated);              // writes to engine + schedules sync
 */
export class EngineStorageService<T> {
  private options: EngineStorageServiceOptions<T>;

  constructor(options: EngineStorageServiceOptions<T>) {
    this.options = options;
  }

  /**
   * Read current value from the engine.
   * Falls back to defaultValue if engine not initialized or path empty.
   */
  get(): T {
    const engine = getTacoSyncEngine();
    if (!engine) {
      log.warn(`Engine not initialized, returning default for ${this.options.enginePath}`);
      return this.options.defaultValue();
    }

    const raw = engine.read(this.options.enginePath);
    if (raw === undefined || raw === null) {
      return this.options.defaultValue();
    }

    const parsed = this.options.schema.safeParse(raw);
    if (!parsed.success) {
      log.error(
        `Validation failed for ${this.options.enginePath}:`,
        parsed.error.issues.slice(0, 3)
      );
      return this.options.defaultValue();
    }

    return parsed.data;
  }

  /**
   * Read current value, or null if engine not available.
   */
  getOrNull(): T | null {
    const engine = getTacoSyncEngine();
    if (!engine) return null;

    const raw = engine.read(this.options.enginePath);
    if (raw === undefined || raw === null) return null;

    const parsed = this.options.schema.safeParse(raw);
    if (!parsed.success) {
      log.error(
        `Validation failed for ${this.options.enginePath}:`,
        parsed.error.issues.slice(0, 3)
      );
      return null;
    }

    return parsed.data;
  }

  /**
   * Save value to the engine.
   * Validates with Zod, writes to engine (IDB + sync), then calls legacy onSave.
   */
  save(value: T): void {
    const parsed = this.options.schema.safeParse(value);
    if (!parsed.success) {
      log.error(
        `Save rejected: validation failed for ${this.options.enginePath}:`,
        parsed.error.issues.slice(0, 3)
      );
      throw new Error(`Validation failed for ${this.options.enginePath}`);
    }

    const engine = getTacoSyncEngine();
    if (!engine) {
      // CRITICAL: Never silently drop user data. Throw so the caller knows.
      log.error(`Engine not initialized, cannot save ${this.options.enginePath}`);
      throw new Error(
        `Sync engine not available. Ensure AuthProvider has mounted and initialized the engine. ` +
          `If you are using Tempo without logging in, the engine should still be initialized with anonymous credentials.`
      );
    }

    engine.write(this.options.enginePath, parsed.data);
    this.options.onSave?.();
    log.debug(`Saved ${this.options.enginePath}`);
  }

  /**
   * Remove data at this path from the engine.
   */
  delete(): void {
    const engine = getTacoSyncEngine();
    if (!engine) {
      log.warn(`Engine not initialized, delete dropped for ${this.options.enginePath}`);
      return;
    }
    engine.delete(this.options.enginePath);
    this.options.onSave?.();
  }

  /**
   * Subscribe to engine changes at this path.
   * Callback fires when the value changes (cross-tab sync, server pull, etc.).
   * Returns an unsubscribe function.
   *
   * @param callback - Called with the new validated value when engine changes
   * @returns Unsubscribe function
   */
  subscribe(callback: (value: T) => void): () => void {
    const engine = getTacoSyncEngine();
    if (!engine) {
      log.warn(`Engine not initialized, subscription dropped for ${this.options.enginePath}`);
      return () => {};
    }

    return engine.onChange(this.options.enginePath, (_path, newValue) => {
      if (newValue === undefined || newValue === null) {
        callback(this.options.defaultValue());
        return;
      }
      const parsed = this.options.schema.safeParse(newValue);
      if (!parsed.success) {
        log.error(
          `Subscription validation failed for ${this.options.enginePath}:`,
          parsed.error.issues.slice(0, 3)
        );
        return;
      }
      callback(parsed.data);
    });
  }
}
