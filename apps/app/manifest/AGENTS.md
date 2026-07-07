# @apps/manifest Agent Directive

## Identity
Picky matchmaking. Design system: Brutalistic. Primary color: #000000.

## Domain
`manifest.ta-co.ai`

## Status
Coming soon.

## Data Model (Sync Paths)
- `manifest.profiles.*` — User profiles, preferences
- `manifest.matches.*` — Match suggestions, compatibility scores
- `manifest.conversations.*` — Chat threads

## Dependencies
- `@shared/core`, `@shared/ui`, `@shared/auth`, `@shared/sync`

## Rules
- Detailed compatibility matching (values, lifestyle, goals).
- Privacy is paramount: profile data encrypted at rest.
- No swiping. Intentional, slow matching.
