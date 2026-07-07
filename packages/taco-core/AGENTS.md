# @shared/core Agent Directive

## Scope
Domain primitives. Schemas, types, and pure utility functions. Zero framework dependencies.

## Contents
- `src/schemas/` — Zod schemas for ALL app data models
- `src/types/` — Shared TypeScript types, interfaces, enums
- `src/utils/` — Pure utility functions (date math, ID generation, validators)

## Rules
- ZERO framework dependencies. No SolidJS, no React, no DOM APIs.
- ZERO package imports from other `@shared/*` packages.
- All exports must be pure and side-effect-free.
- Zod schemas must be complete and include `.describe()` for complex fields.
- Date handling uses `date-fns` (already in root dependencies).

## Public API
Only `src/index.ts` is public. All schemas, types, and utils are re-exported from there.

## Consumers
Every other package and app in the monorepo.

## Forbidden
- `solid-js`
- `@solidjs/router`
- `idb-keyval`
- Any DOM or Web API usage
- Any `console.*` (use a logger parameter if needed)
