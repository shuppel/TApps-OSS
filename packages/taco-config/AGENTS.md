# @shared/config Agent Directive

## Scope
Build toolchain configuration. Zero runtime code. Dev dependency only.

## Contents
- `vite.base.ts` — Shared Vite configuration (SolidJS plugin, WASM plugin, CSS modules, console stripper, dev proxy)
- `tsconfig.base.json` — Shared TypeScript strict configuration
- `eslint.base.js` — Shared ESLint + Prettier configuration

## Rules
- NEVER import app-specific code.
- NEVER import runtime libraries (SolidJS, etc.).
- Configs must be framework-agnostic except where required (e.g., `jsxImportSource: "solid-js"`).
- Use `import.meta.url` for path resolution, not `__dirname`.

## Allowed Dependencies
- `vite`, `vite-plugin-solid`, `vite-plugin-pwa`
- `typescript`
- `@eslint/js`, `@typescript-eslint/*`, `eslint`, `eslint-config-prettier`, `eslint-plugin-*`, `prettier`

## Forbidden
- Any runtime framework (SolidJS, React, Vue)
- Any app-specific logic
- Any data schemas or types
