import * as textModule from '../wasm/taco-text/taco_text.js';

let initialized = false;

export async function initText(): Promise<void> {
  if (initialized) return;
  if (typeof textModule.start === 'function') {
    textModule.start();
  }
  initialized = true;
}

export * from '../wasm/taco-text/taco_text.js';
