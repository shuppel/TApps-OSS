import init, * as compressModule from '../wasm/taco-compress/taco_compress.js';

let initialized = false;

export async function initCompress(): Promise<void> {
  if (initialized) return;
  await init();
  initialized = true;
}

export * from '../wasm/taco-compress/taco_compress.js';
