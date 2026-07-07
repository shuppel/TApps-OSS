# @apps/echoprax Agent Directive

## Identity
Portable Boutique Fitness. Design system: Aurora + Glass. Primary color: #FF6B6B.

## Domain
`echoprax.ta-co.ai`

## Data Model (Sync Paths)
- `echoprax.workouts.*` — Workout definitions, exercises
- `echoprax.areas.*` — Workout areas/body focus
- `echoprax.sessions.*` — Completed sessions, timer logs
- `echoprax.settings.*` — App preferences

## Dependencies
- `@shared/core`, `@shared/ui`, `@shared/auth`, `@shared/sync`

## Routes
| Route | Feature |
|-------|---------|
| `/` | Workout library |
| `/workout/:workoutId` | Active workout session |
| `/builder` | Workout builder |
| `/builder/:workoutId` | Edit workout |
| `/generator` | AI workout generator |
| `/areas` | Body area manager |
| `/areas/:areaId` | Area detail |
| `/settings` | User settings |

## Rules
- Timer-driven voice coaching works offline (PWA essential).
- BPM-matched playlist suggestions are optional and feature-gated.
- Wall-mounted tablet mode is a first-class target.
- Session player uses large, high-contrast UI for visibility at distance.
