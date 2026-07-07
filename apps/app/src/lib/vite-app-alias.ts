import type { Plugin } from 'vite';
import path from 'node:path';

/**
 * Resolves `@/` imports inside individual app packages (apps/app/{app}/src)
 * to that app's src directory. This lets the unified SPA import app source
 * files without conflicting with the unified app's own `@/` alias.
 */
export function appRelativeAliasPlugin(): Plugin {
  return {
    name: 'taco-app-relative-alias',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!source.startsWith('@/') || !importer) return null;

      // Match paths like .../apps/app/{appId}/src/...
      const match = importer.match(/[\/\\]apps[\/\\]app[\/\\]([^\/\\]+)[\/\\]src[\/\\]/);
      if (match) {
        const appId = match[1];
        const resolved = path.resolve(
          process.cwd(),
          'apps/app',
          appId,
          'src',
          source.slice(2)
        );
        return resolved;
      }

      return null;
    },
  };
}
