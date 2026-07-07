/**
 * Adapter for Cloudflare Pages Functions → Hono handlers.
 *
 * Pages Functions export `onRequestGet`, `onRequestPost`, etc.
 * This adapter wraps them in Hono-compatible handlers while preserving
 * the `{ request, env }` context shape that the handlers expect.
 */

import { Hono, Context } from 'hono';

interface PagesFunctionContext {
  request: Request;
  env: Record<string, unknown>;
}

type PagesHandler = (context: PagesFunctionContext) => Promise<Response>;

/**
 * Adapts a Pages Function handler to a Hono handler.
 */
export function adaptHandler(handler: PagesHandler) {
  return async (c: Context) => {
    const context: PagesFunctionContext = {
      request: c.req.raw,
      env: c.env as Record<string, unknown>,
    };
    return handler(context);
  };
}

/**
 * Creates a Hono route handler from a module that exports Pages Functions.
 * Automatically wires GET, POST, PUT, DELETE, PATCH, OPTIONS based on exports.
 */
export function createRouteFromModule(
  module: Record<string, unknown>,
  path: string,
  router: Hono
): void {
  const methodMap: Record<string, string> = {
    onRequestGet: 'GET',
    onRequestPost: 'POST',
    onRequestPut: 'PUT',
    onRequestDelete: 'DELETE',
    onRequestPatch: 'PATCH',
    onRequestOptions: 'OPTIONS',
  };

  for (const [exportName, handler] of Object.entries(module)) {
    const method = methodMap[exportName];
    if (method && typeof handler === 'function') {
      const honoHandler = adaptHandler(handler as PagesHandler);
      switch (method) {
        case 'GET':
          router.get(path, honoHandler);
          break;
        case 'POST':
          router.post(path, honoHandler);
          break;
        case 'PUT':
          router.put(path, honoHandler);
          break;
        case 'DELETE':
          router.delete(path, honoHandler);
          break;
        case 'PATCH':
          router.patch(path, honoHandler);
          break;
        case 'OPTIONS':
          router.options(path, honoHandler);
          break;
      }
    }
  }
}
