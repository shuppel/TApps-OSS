# @apps/tenure Agent Directive

## Identity
Eternal Career Companion. Design system: Maximalist. Primary color: #9333EA.

## Domain
`tenure.ta-co.ai`

## Data Model (Sync Paths)
- `tenure.pipeline.*` — Job pipeline (prospects, stages, notes)
- `tenure.prepare.*` — Resume wizard state, master resume, variants
- `tenure.discover.*` — Career assessments (RIASEC, Jungian, etc.)
- `tenure.prosper.*` — Coaching and feedback

## Dependencies
- `@shared/core`, `@shared/ui`, `@shared/auth`, `@shared/sync`, `@shared/wasm`

## Routes
| Route | Feature |
|-------|---------|
| `/` | Dashboard |
| `/pipeline` | Prospect job pipeline |
| `/prepare` | Resume wizard (PrepareApp) |
| `/discover` | Career assessments |
| `/prosper` | Coaching/feedback |

## Rules
- All resume mutations must create a backup snapshot before applying (see data protection contract).
- TrackChangesDiffView shows redline diff (deletions=red, insertions=green).
- Per-change Accept / Reject / Edit in wizard.
- Pipeline uses Kanban-style drag-and-drop (solid-dnd).
- NEVER show skeleton screens for cached IDB pipeline data.
