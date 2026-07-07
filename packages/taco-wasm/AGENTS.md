# @shared/wasm Agent Directive

## Scope
Rust-powered compute layer. Thin TypeScript wrappers around compiled WASM modules.

## Contents
- `wasm/` — Compiled `.wasm` and `.js` glue files (from Rust crates)
- `src/sync.ts` — taco-sync WASM bindings (conflict resolution, protocol)
- `src/compress.ts` — taco-compress WASM bindings
- `src/text.ts` — taco-text WASM bindings (diff engine, parsing)
- `src/index.ts` — Unified re-exports

## Rules
- WASM initialization is lazy. Each module initializes on first use.
- Provide TypeScript types matching Rust FFI signatures exactly.
- Handle WASM memory growth gracefully (re-create buffers when needed).
- Keep wasm/ directory in sync with `../../wasm/pkg/` via build script or CI.

## Allowed Dependencies
- None (pure WASM + TS wrappers)

## Forbidden
- Any UI framework
- Any DOM APIs (except for WebAssembly global)
- Any network calls

## Build Integration
The `wasm/build.sh` script at repo root should output compiled artifacts to both:
- `public/wasm/pkg/` (legacy, for current SPA)
- `packages/taco-wasm/wasm/` (new, for packages)

## Public API
Only `src/index.ts`.
