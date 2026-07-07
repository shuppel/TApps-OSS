import init, * as syncModule from '../wasm/taco-sync/taco_sync.js';

let initialized = false;

export async function initSync(): Promise<void> {
  if (initialized) return;
  await init();
  initialized = true;
}

export * from '../wasm/taco-sync/taco_sync.js';
