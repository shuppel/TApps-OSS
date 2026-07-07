/**
 * Vite Plugin for WASM Integration
 *
 * Handles WASM module loading, bundling, and development server support.
 * Automatically configures WASM file serving and optimizes for production.
 *
 * Usage:
 *   // vite.config.ts
 *   import { wasmPlugin } from './wasm/vite-plugin';
 *
 *   export default defineConfig({
 *     plugins: [wasmPlugin()],
 *   });
 *
 * File: wasm/vite-plugin.ts
 */

import type { Plugin, ResolvedConfig } from 'vite';
import { promises as fs } from 'fs';
import { resolve, join, relative } from 'path';

// =============================================================================
// TYPES
// =============================================================================

export interface WasmPluginOptions {
  /** Path to WASM build output (default: './wasm/pkg') */
  wasmPath?: string;
  /** Public path for WASM files (default: '/wasm/') */
  publicPath?: string;
  /** Enable debug logging (default: false) */
  debug?: boolean;
  /** Compress WASM files in production (default: true) */
  compress?: boolean;
  /** Modules to include (default: all) */
  include?: string[];
  /** Modules to exclude */
  exclude?: string[];
  /** Lazy load WASM modules (default: true) */
  lazy?: boolean;
}

interface WasmModuleInfo {
  name: string;
  path: string;
  size: number;
  dependencies: string[];
}

// =============================================================================
// CONSTANTS
// =============================================================================

const DEFAULT_OPTIONS: Required<WasmPluginOptions> = {
  wasmPath: './wasm/pkg',
  publicPath: '/wasm/',
  debug: false,
  compress: true,
  include: [],
  exclude: [],
  lazy: true,
};

const WASM_MIME_TYPE = 'application/wasm';
const JS_MIME_TYPE = 'application/javascript';

// =============================================================================
// PLUGIN IMPLEMENTATION
// =============================================================================

export function wasmPlugin(options: WasmPluginOptions = {}): Plugin {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  let config: ResolvedConfig;
  let wasmModules: WasmModuleInfo[] = [];

  return {
    name: 'vite-plugin-wasm',
    enforce: 'pre',

    configResolved(resolvedConfig) {
      config = resolvedConfig;
    },

    // ========================================================================
    // BUILD HOOKS
    // ========================================================================

    async buildStart() {
      if (opts.debug) {
        console.log('[WASM Plugin] Build starting...');
      }

      try {
        wasmModules = await scanWasmModules(opts.wasmPath, opts);

        if (opts.debug) {
          console.log('[WASM Plugin] Found modules:', wasmModules.map(m => m.name));
        }
      } catch (error) {
        console.warn('[WASM Plugin] Failed to scan WASM modules:', error);
      }
    },

    async generateBundle(_outputOptions, bundle) {
      if (wasmModules.length === 0) return;

      // Copy WASM + JS glue files to output directory
      for (const module of wasmModules) {
        const filesToEmit = [
          { file: `${module.name}_bg.wasm`, mime: WASM_MIME_TYPE },
          { file: 'index.js', mime: JS_MIME_TYPE },
          { file: `${module.name.replace(/-/g, '_')}.js`, mime: JS_MIME_TYPE },
        ];

        for (const { file, mime } of filesToEmit) {
          const filePath = join(module.path, file);

          try {
            const content = await fs.readFile(filePath);

            this.emitFile({
              type: 'asset',
              fileName: `wasm/${module.name}/${file}`,
              source: content,
            });

            if (opts.debug) {
              console.log(`[WASM Plugin] Bundled ${file} (${content.length} bytes, ${mime})`);
            }
          } catch (error) {
            if (opts.debug) {
              console.warn(`[WASM Plugin] Failed to bundle ${file}:`, error);
            }
          }
        }
      }

      // Inject WASM runtime helper
      const wasmRuntime = generateWasmRuntime(wasmModules, opts);
      bundle['wasm-runtime.js'] = {
        type: 'chunk',
        code: wasmRuntime,
        fileName: 'wasm/runtime.js',
        isEntry: false,
        name: 'wasm-runtime',
      } as typeof bundle[string];
    },

    // ========================================================================
    // TRANSFORM HOOKS
    // ========================================================================

    transform(code, id) {
      // Transform WASM imports to use our runtime
      if (id.includes('src/lib/wasm') && code.includes('import(') && code.includes('wasm/pkg')) {
        if (opts.debug) {
          console.log('[WASM Plugin] Transforming:', id);
        }

        // Replace dynamic imports with runtime-loaded versions
        const transformed = code.replace(
          /import\(\s*\/\*\s*@vite-ignore\s*\*\/\s*[`'"]([^`'"]*wasm\/pkg\/[^`'"]*)[`'"]\s*\)/g,
          (match, importPath) => {
            const moduleName = extractModuleName(importPath);
            return `__wasmRuntime.loadModule('${moduleName}')`;
          }
        );

        return {
          code: transformed,
          map: null,
        };
      }

      return null;
    },

    // ========================================================================
    // RESOLVE HOOKS
    // ========================================================================

    resolveId(id) {
      // Resolve @wasm/ imports
      if (id.startsWith('@wasm/')) {
        const moduleName = id.replace('@wasm/', '');
        return { id: `${opts.publicPath}${moduleName}/index.js`, external: true };
      }

      return null;
    },

    // ========================================================================
    // SERVER HOOKS (Development)
    // ========================================================================

    configureServer(server) {
      // Serve WASM files in development
      server.middlewares.use(opts.publicPath, async (req, res, next) => {
        const url = req.url || '';

        // Skip if not a WASM/JS request
        if (!url.endsWith('.wasm') && !url.endsWith('.js')) {
          return next();
        }

        try {
          const filePath = resolve(opts.wasmPath, url.replace(opts.publicPath, ''));

          // Security: Ensure path is within wasm directory
          const resolvedPath = resolve(filePath);
          const wasmRoot = resolve(opts.wasmPath);
          if (!resolvedPath.startsWith(wasmRoot)) {
            res.statusCode = 403;
            res.end('Forbidden');
            return;
          }

          const content = await fs.readFile(filePath);
          const mimeType = url.endsWith('.wasm') ? WASM_MIME_TYPE : JS_MIME_TYPE;

          res.setHeader('Content-Type', mimeType);
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.end(content);
        } catch (error) {
          if (opts.debug) {
            console.warn('[WASM Plugin] Failed to serve:', url, error);
          }
          next();
        }
      });
    },

    // ========================================================================
    // OUTPUT HOOKS
    // ========================================================================

    writeBundle() {
      if (opts.debug) {
        console.log('[WASM Plugin] Build complete');
        console.log('[WASM Plugin] WASM modules:', wasmModules.map(m => `${m.name} (${m.size} bytes)`));
      }
    },
  };
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Scan for available WASM modules
 */
async function scanWasmModules(wasmPath: string, opts: Required<WasmPluginOptions>): Promise<WasmModuleInfo[]> {
  const modules: WasmModuleInfo[] = [];

  try {
    const entries = await fs.readdir(wasmPath, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;

      const name = entry.name;

      // Apply include/exclude filters
      if (opts.include.length > 0 && !opts.include.includes(name)) continue;
      if (opts.exclude.includes(name)) continue;

      const modulePath = join(wasmPath, name);
      const wasmFile = join(modulePath, `${name}_bg.wasm`);
      const indexJsFile = join(modulePath, 'index.js');

      try {
        const stats = await fs.stat(wasmFile);
        // Verify index.js exists — this is the dynamic-import entry point
        await fs.access(indexJsFile);
        const jsContent = await fs.readFile(indexJsFile, 'utf-8');

        // Extract dependencies from JS file
        const dependencies = extractDependencies(jsContent);

        modules.push({
          name,
          path: modulePath,
          size: stats.size,
          dependencies,
        });
      } catch {
        // Not a valid WASM module, skip
      }
    }
  } catch (error) {
    console.warn('[WASM Plugin] Failed to scan WASM directory:', error);
  }

  return modules;
}

/**
 * Extract module name from import path
 */
function extractModuleName(importPath: string): string {
  const match = importPath.match(/taco-[^/]+/);
  return match ? match[0] : 'unknown';
}

/**
 * Extract dependencies from JS file content
 */
function extractDependencies(content: string): string[] {
  const deps: string[] = [];
  const importRegex = /from\s+['"]([^'"]+)['"]/g;
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    deps.push(match[1]!);
  }
  return deps;
}

/**
 * Generate WASM runtime helper code
 */
function generateWasmRuntime(modules: WasmModuleInfo[], opts: Required<WasmPluginOptions>): string {
  const moduleNames = modules.map(m => `'${m.name}'`).join(', ');

  return `
/**
 * Auto-generated WASM Runtime
 * Generated by vite-plugin-wasm
 */

const WASM_MODULES = [${moduleNames}];
const WASM_BASE_PATH = '${opts.publicPath}';
const LAZY_LOAD = ${opts.lazy};

// Module cache
const moduleCache = new Map();
const loadPromises = new Map();

/**
 * Load a WASM module
 * @param {string} name - Module name (e.g., 'taco-text')
 * @returns {Promise<any>} - Loaded module
 */
export async function loadModule(name) {
  // Return cached module
  if (moduleCache.has(name)) {
    return moduleCache.get(name);
  }

  // Return existing promise if loading
  if (loadPromises.has(name)) {
    return loadPromises.get(name);
  }

  // Start loading
  const loadPromise = doLoadModule(name);
  loadPromises.set(name, loadPromise);

  return loadPromise;
}

async function doLoadModule(name) {
  try {
    const wasmPath = \`\${WASM_BASE_PATH}\${name}/index.js\`;
    const module = await import(/* @vite-ignore */ wasmPath);

    // Initialize WASM
    if (module.default && typeof module.default.init === 'function') {
      await module.default.init();
    }

    moduleCache.set(name, module);
    return module;
  } catch (error) {
    console.error(\`Failed to load WASM module: \${name}\`, error);
    throw error;
  }
}

/**
 * Preload WASM modules during idle time
 * @param {string[]} names - Module names to preload
 */
export function preloadModules(names) {
  const schedule = typeof requestIdleCallback !== 'undefined'
    ? requestIdleCallback
    : (fn) => setTimeout(fn, 1);

  schedule(() => {
    names.forEach(name => {
      if (!moduleCache.has(name)) {
        loadModule(name).catch(err => {
          console.warn(\`Preload failed for \${name}:\`, err);
        });
      }
    });
  });
}

/**
 * Get loaded module (sync)
 * @param {string} name - Module name
 * @returns {any|null} - Module or null if not loaded
 */
export function getModule(name) {
  return moduleCache.get(name) || null;
}

/**
 * Check if module is loaded
 * @param {string} name - Module name
 * @returns {boolean}
 */
export function isLoaded(name) {
  return moduleCache.has(name);
}

// Expose for debugging
if (typeof window !== 'undefined') {
  window.__wasmRuntime = {
    loadModule,
    preloadModules,
    getModule,
    isLoaded,
    WASM_MODULES,
  };
}
`;
}

// =============================================================================
// CONFIGURATION HELPERS
// =============================================================================

/**
 * Create optimized WASM plugin for production
 */
export function wasmProductionPlugin(): Plugin {
  return wasmPlugin({
    debug: false,
    compress: true,
    lazy: true,
  });
}

/**
 * Create debug WASM plugin for development
 */
export function wasmDevelopmentPlugin(): Plugin {
  return wasmPlugin({
    debug: true,
    compress: false,
    lazy: false,
  });
}

/**
 * Create selective WASM plugin (only include specific modules)
 */
export function wasmSelectivePlugin(modules: string[]): Plugin {
  return wasmPlugin({
    include: modules,
    lazy: true,
  });
}

// =============================================================================
// DEFAULT EXPORT
// =============================================================================

export default wasmPlugin;
