# @apps/papertrail Agent Directive

## Identity
News changelog. Design system: Paper Trail. Primary color: #FFE500.

## Domain
`papertrail.ta-co.ai`

## Status
Coming soon / Alpha.

## Data Model (Sync Paths)
- `papertrail.sources.*` — News sources, feeds
- `papertrail.stories.*` — Tracked stories, claims, corrections
- `papertrail.clusters.*` — Story cluster graphs

## Dependencies
- `@shared/core`, `@shared/ui`, `@shared/auth`, `@shared/sync`

## Rules
- Graph-first news aggregation. Show connections between claims.
- Correction tracking: what was said vs. what was true.
- Public data sources only; no user-generated news content.
