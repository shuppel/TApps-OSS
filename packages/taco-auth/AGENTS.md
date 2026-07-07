# @shared/auth Agent Directive

## Scope
Authentication and authorization client layer. AuthProvider, hooks, feature gates, and API client wrappers.

## Contents
- `src/context.tsx` — AuthProvider, useAuth hook
- `src/client.ts` — authFetch, magic link helpers, token management
- `src/feature-gates.ts` — Subscription checks, app access control
- `src/encryption.tsx` — EncryptionProvider (if extracted from lib/crypto)

## Rules
- AuthProvider accepts an `apiBase` prop so apps can point to `api.ta-co.ai`.
- All auth state is reactive via SolidJS signals.
- Feature gates are computed signals, not functions called in effects.
- Token refresh and validation happen transparently in authFetch.
- Never store plaintext tokens in localStorage. Use httpOnly cookies where possible.

## Allowed Dependencies
- `solid-js`
- `jose` (JWT handling)
- `@shared/core` (types, schemas)
- `idb-keyval` (secure token storage fallback)

## Forbidden
- `@shared/sync` (auth must not depend on sync)
- `@shared/ui` (auth must not depend on UI)
- `@apps/*`
- DOM manipulation outside of SolidJS context

## Public API
Only `src/index.ts`.
