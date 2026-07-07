# @shared/sync Agent Directive

## Scope
Universal sync engine. One engine, one API, domain-scoped paths.

## Contents
- `src/engine.ts` — TacoSyncEngine class
- `src/protocol.ts` — Sync protocol types, messages, resolution strategies
- `src/storage.ts` — Storage adapters (IDB, engine-solidjs-storage)
- `src/reactivity.ts` — Sync reactivity hooks (useTacoSync, notifyDataChanged)
- `src/event-bus.ts` — Cross-app sync event bus

## Rules
- The sync engine is a SINGLE instance per app, scoped by path prefix.
- Paths encode the domain: `tenure.pipeline.*`, `tempo.sessions.*`, etc.
- NEVER create app-specific sync wrappers. The engine is universal.
- Conflict resolution is deterministic (LWW with vector clocks or custom resolvers).
- All storage operations are async and IndexedDB-backed.
- The engine bridges to `@shared/wasm` for binary protocol encoding/decoding.

## Allowed Dependencies
- `solid-js` (reactivity layer)
- `idb-keyval`
- `@shared/core` (schemas, types)
- `@shared/wasm` (binary protocol)

## Forbidden
- `@shared/auth` (sync must not depend on auth; auth is injected at runtime)
- `@shared/ui` (no UI in sync engine)
- `@apps/*`

## Public API
Only `src/index.ts`.
