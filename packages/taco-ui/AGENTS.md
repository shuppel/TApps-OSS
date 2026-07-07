# @shared/ui Agent Directive

## Scope
SolidJS design system. Shared UI primitives, composite components, tokens, and layout shells.

## Contents
- `src/tokens/` — Design tokens (colors, spacing, typography, radii, shadows)
- `src/primitives/` — Headless/unstyled low-level components (ButtonPrimitive, DialogPrimitive)
- `src/components/` — Styled composite components (Paywall, LoginModal, AppMenuTrigger, Grid)
- `src/layouts/` — Page shells (MobileAppLayout, InfoPageLayout)

## Rules
- NO app-specific business logic.
- NO direct sync engine calls.
- NO auth checks inside generic components (use props/callbacks for those).
- NO raw WASM imports (go through `@shared/wasm` if a component needs compute).
- Components accept callbacks and configuration via props.
- Design tokens are centralized; apps may override via CSS variables but not hardcode values.
- Use CSS Modules with scoped names (hash-based) for style encapsulation.

## Allowed Dependencies
- `solid-js`, `@solidjs/router`
- `@kobalte/core` (headless primitives)
- `@shared/core` (types only, for prop interfaces)
- `@shared/wasm` (only for compute-heavy components like diff engine views)

## Forbidden
- `@shared/auth` (no auth checks in generic UI)
- `@shared/sync` (no sync engine calls in generic UI)
- `@apps/*` (no app imports)
- App-specific stores or state

## Public API
Only `src/index.ts`. Internal modules are private.
