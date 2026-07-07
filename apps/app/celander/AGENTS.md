# @apps/celander Agent Directive

## Identity
Social scheduling. Design system: Celander (Japandi/Ember). Primary color: #F59E0B.

## Domain
`celander.ta-co.ai`

## Status
Coming soon.

## Data Model (Sync Paths)
- `celander.events.*` — Events, availability windows
- `celander.groups.*` — Friend groups, scheduling circles
- `celander.bookings.*` — Public booking slots

## Dependencies
- `@shared/core`, `@shared/ui`, `@shared/auth`, `@shared/sync`

## Routes
| Route | Feature |
|-------|---------|
| `/` | Dashboard |
| `/b/:slug` | Public booking page (no auth required) |

## Rules
- Public booking pages must work without auth.
- Group scheduling finds consensus times algorithmically.
- Minimal UI: no group chat chaos, just decisions.
