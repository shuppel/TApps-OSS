/**
 * R2 Bucket Mock for API Tests
 *
 * Provides an in-memory mock of Cloudflare R2 that tracks blob state.
 * Supports get/put/delete/list operations needed for sync tests.
 *
 * Usage:
 *   const bucket = createR2Mock();
 *   const env = { BACKUPS: bucket };
 *   // ... call API handler
 *   expect(bucket._getObject('key')).toBeDefined();
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

export interface R2ObjectMetadata {
  contentType?: string;
  customMetadata?: Record<string, string>;
}

export interface R2Object {
  key: string;
  size: number;
  httpMetadata: R2ObjectMetadata;
  customMetadata: Record<string, string>;
  text(): Promise<string>;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface R2Mock {
  get(key: string): Promise<R2Object | null>;
  put(
    key: string,
    value: string | ArrayBuffer,
    options?: { httpMetadata?: R2ObjectMetadata; customMetadata?: Record<string, string> }
  ): Promise<void>;
  delete(key: string): Promise<void>;
  list(options?: { prefix?: string }): Promise<{ objects: R2Object[] }>;
  _getObject(key: string): { body: string; metadata: R2ObjectMetadata; customMetadata: Record<string, string> } | undefined;
  _setObject(
    key: string,
    body: string,
    options?: { httpMetadata?: R2ObjectMetadata; customMetadata?: Record<string, string> }
  ): void;
  _reset(): void;
  _objects: Map<string, { body: string; metadata: R2ObjectMetadata; customMetadata: Record<string, string> }>;
}

export function createR2Mock(): R2Mock {
  const objects = new Map<string, { body: string; metadata: R2ObjectMetadata; customMetadata: Record<string, string> }>();

  const createR2Object = (
    key: string,
    entry: { body: string; metadata: R2ObjectMetadata; customMetadata: Record<string, string> }
  ): R2Object => ({
    key,
    size: entry.body.length,
    httpMetadata: entry.metadata,
    customMetadata: entry.customMetadata,
    text: async () => entry.body,
    arrayBuffer: async () => new TextEncoder().encode(entry.body).buffer,
  });

  return {
    async get(key: string): Promise<R2Object | null> {
      const entry = objects.get(key);
      if (!entry) return null;
      return createR2Object(key, entry);
    },

    async put(
      key: string,
      value: string | ArrayBuffer,
      options?: { httpMetadata?: R2ObjectMetadata; customMetadata?: Record<string, string> }
    ): Promise<void> {
      const body = typeof value === 'string' ? value : new TextDecoder().decode(value);
      objects.set(key, {
        body,
        metadata: options?.httpMetadata ?? {},
        customMetadata: options?.customMetadata ?? {},
      });
    },

    async delete(key: string): Promise<void> {
      objects.delete(key);
    },

    async list(options?: { prefix?: string }): Promise<{ objects: R2Object[] }> {
      const prefix = options?.prefix ?? '';
      const matches = Array.from(objects.entries())
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, entry]) => createR2Object(key, entry));
      return { objects: matches };
    },

    _getObject(key: string) {
      return objects.get(key);
    },

    _setObject(key, body, options) {
      objects.set(key, {
        body,
        metadata: options?.httpMetadata ?? {},
        customMetadata: options?.customMetadata ?? {},
      });
    },

    _reset() {
      objects.clear();
    },

    _objects: objects,
  };
}
