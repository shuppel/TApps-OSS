# @apps/nurture Agent Directive

## Identity
Relationship Management. Design system: Biophilic. Primary color: #2D5A45.

## Domain
`nurture.ta-co.ai`

## Status
Alpha — early development.

## Data Model (Sync Paths)
- `nurture.contacts.*` — Contact list, birthdays, notes
- `nurture.interactions.*` — Interaction log
- `nurture.reminders.*` — Gentle reminder config

## Dependencies
- `@shared/core`, `@shared/ui`, `@shared/auth`, `@shared/sync`

## Rules
- Gentle reminders, not aggressive notifications.
- Privacy-first: contact data never leaves device unless sync is explicitly enabled.
- Import flow must preserve all data and create backups before transformation.
