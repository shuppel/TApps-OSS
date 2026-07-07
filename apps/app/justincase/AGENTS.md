# @apps/justincase Agent Directive

## Identity
Small claims helper. Design system: Daylight Reading. Primary color: #64748B.

## Domain
`justincase.ta-co.ai`

## Status
Coming soon.

## Data Model (Sync Paths)
- `justincase.cases.*` — Case documents, evidence
- `justincase.timeline.*` — Event timelines
- `justincase.templates.*` — Legal document templates

## Dependencies
- `@shared/core`, `@shared/ui`, `@shared/auth`, `@shared/sync`

## Rules
- Document everything, stress about nothing.
- Legal document templates are state-specific and updateable.
- Evidence upload supports photos, receipts, emails.
