# @apps/tempo Agent Directive

## Identity
A.D.H.D Task Master. Design system: Dark Mode. Primary color: #5E6AD2.

## Domain
`tempo.ta-co.ai`

## Data Model (Sync Paths)
- `tempo.sessions.*` — Focus sessions, brain dumps
- `tempo.queue.*` — Task queue
- `tempo.ledger.*` — Task ledger, completed items
- `tempo.cadence.*` — Meeting cadences
- `tempo.settings.*` — App settings

## Dependencies
- `@shared/core`, `@shared/ui`, `@shared/auth`, `@shared/sync`, `@shared/wasm`

## Routes
| Route | Feature |
|-------|---------|
| `/` | Redirect to `/queue` |
| `/queue` | Task queue |
| `/sessions` | Session history |
| `/sessions/:date` | Specific date sessions |
| `/ledger` | Completed task ledger |
| `/ledger/:id` | Ledger item detail |
| `/braindump` | Brain dump (feature-gated) |

## Rules
- Render tasks immediately from store signals. No loading spinners for cached data.
- "Annoy Me Mode" is a premium feature behind feature gate.
- AI generation shows `<MutationProgress>` with step-by-step progress.
- Meeting transitions show transition banners, not blocking modals.
- Cross-tab remounts happen frequently; never use mount-time animations that reset state.
