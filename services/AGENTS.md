# @shared/api Agent Directive

## Scope
Unified backend API for all TACo apps. Deployed as a Cloudflare Worker at `api.ta-co.ai`.

## Contents
- `src/index.ts` — Hono router entry point
- `src/lib/` — Shared utilities (auth middleware, logger, Stripe client, sync helpers)
- `src/api/` — Domain-specific route handlers (auth, billing, sync, tasks, etc.)

## Rules
- All endpoints are prefixed with `/api/<domain>/`
- CORS allows `*.ta-co.ai` origins and `localhost` for dev
- Auth middleware validates JWT tokens via `TACO_AUTH_DB` D1 binding
- Each domain handler is mounted as a Hono sub-router
- NEVER import frontend code (SolidJS, DOM APIs, etc.)
- Use the Workers logger (`src/lib/logger.ts`) instead of `console.*`
- Return JSON responses with consistent error shapes

## Allowed Dependencies
- `hono` — HTTP router
- `jose` — JWT handling
- `stripe` — Billing
- `resend` — Email
- `zod` — Validation

## Database Bindings
- `TACO_AUTH_DB` — Users, sessions, magic links
- `TACO_BILLING_DB` — Subscriptions, payments, credits

## Public API
Only `src/index.ts` exports the Hono app. Internal modules are private.
