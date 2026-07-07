# @apps/brain-gate Agent Directive

## Identity
Distraction Blocking. Design system: Nightfall + Papermorphic. Primary color: #D84727.

## Domain
`brain-gate.ta-co.ai`

## Data Model (Sync Paths)
- `brain-gate.settings.*` — Block lists, friction levels
- `brain-gate.stats.*` — Usage statistics, streaks
- `brain-gate.buddies.*` — Accountability buddy relationships

## Dependencies
- `@shared/core`, `@shared/ui`, `@shared/auth`, `@shared/sync`

## Routes
| Route | Feature |
|-------|---------|
| `/` | Dashboard / block status |
| `/settings` | Block list and friction config |
| `/connect` | Buddy connection |
| `/dashboard` | Stats and analytics |
| `/verify-buddy` | Buddy verification flow |

## Rules
- Progressive friction: puzzles, delays, confirmations to unblock sites.
- Works as browser extension AND web app. Extension code may diverge but shares sync paths.
- Buddy system uses cryptographic verification.
- Stats are local-first; sync is optional.
