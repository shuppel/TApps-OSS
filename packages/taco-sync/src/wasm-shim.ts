/**
 * WASM Shim — Minimal placeholder for taco-sync WASM bindings.
 *
 * The real implementation lives in @shared/wasm. This shim prevents import
 * errors until the WASM package is fully wired.
 */

export enum WasmModule {
  Sync = 'sync',
  Compress = 'compress',
  Text = 'text',
}

export interface WasmModuleOptions {
  fallback?: boolean;
}

export async function getWasmModule<T = unknown>(
  _module: WasmModule,
  _options?: WasmModuleOptions
): Promise<T> {
  throw new Error(
    'WASM module not available. Ensure @shared/wasm is built and initialized.'
  );
}

export function isModuleInitialized(_module: WasmModule): boolean {
  return false;
}

export function preloadWasm(_modules: WasmModule[]): void {
  // no-op
}
