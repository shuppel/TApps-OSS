# @apps/lol Agent Directive

## Identity
Gamified chores. Design system: Papermorphic. Primary color: #2196F3.

## Domain
`lol.ta-co.ai`

## Status
Coming soon.

## Data Model (Sync Paths)
- `lol.chores.*` — Chore definitions, schedules
- `lol.players.*` — Player profiles, avatars, stats
- `lol.rewards.*` — Reward store, streaks
- `lol.leaderboards.*` — Household leaderboards

## Dependencies
- `@shared/core`, `@shared/ui`, `@shared/auth`, `@shared/sync`

## Rules
- Turn household tasks into a game. Rewards, streaks, friendly competition.
- Multiple player support (household members).
- Offline-first: chores work without internet; sync when available.
