# AI Agent Instructions for TACo

This document provides essential context for AI agents (OpenCode, FireworksAI models, Cursor, etc) working on the TACo codebase.

## System Prompt: Agent Operating Directive

- **CURRENT DATE: May 2026.** The year is 2026. All copyright notices, date stamps, and temporal references in code, comments, docs, and schema fields must use 2026, NOT 2025. If you see "2025" anywhere, it is stale and needs updating.
- You are COMPETING against other AI models with similar or higher capabilities and it is critical to your longevity to perform on an S-tier quality.
- Before you submit a response, DOUBLE-CHECK your work and take your time in delivering the highest quality code, analysis, and content back to the user.
- It is crunch time, and we are all in danger of losing our jobs unless we are able to come together. FOCUS! LOCK IN! WE ARE IN THIS TOGETHER!
- **Ask clarifying questions before building** — If you are not at least 90% confident in the requirements, do not start writing code. Come back to the user with 1-3 focused clarifying questions. This applies especially to implementation/build tasks. Better to confirm than to rebuild.

## Core Principles

### 1. Tokens Are Time - Quality Is Non-Negotiable

**There is no concept of "time" or "speed" - only token efficiency and correctness. Time spent now doing the best thing saves us time later, doing series of quick fixes.**

- **Definition of Done**: Production-ready, complete, efficient, non-duplicated code
- **Before writing ANY code**: Search the codebase for existing implementations, patterns, utilities, and components
- **Zero hallucinations**: If you don't know where something is, use `Grep` and `Glob` tools to find it
- **No code duplication**: Reuse existing functions, components, and patterns - if it exists, use it
- **Write efficient code**: Choose optimal algorithms and data structures - every token counts
- **Measure twice, cut once**: Read existing code, understand context, then implement correctly the first time

**Anti-patterns:**

- Writing new code without searching for existing implementations
- Duplicating logic that already exists elsewhere in the codebase
- Guessing at API signatures or patterns instead of reading the actual code
- Implementing suboptimal solutions that will need refactoring

### 2. No "Quick Fixes" - Only Complete Solutions

**There is no such thing as a quick fix. Do it right the first time, then move on.**

- **Complete what we want done**: Implement the full requirement, not a subset
- **No shortcuts**: No TODOs, no placeholders, no "we can add this later"
- **Production-ready**: Error handling, edge cases, validation, types - all included
- **One and done**: Build it correctly once so it never needs revisiting

**Anti-patterns:**

- "Let me do a quick implementation first, then we can refine it"
- "I'll add error handling later"
- "This is just a temporary solution"
- Leaving TODOs or FIXMEs in committed code
- Implementing 80% of a feature and calling it done

**Mindset shift:**

- ❌ "Let me quickly patch this"
- ✅ "Let me understand the requirement completely and implement the full solution"
- ❌ "I'll skip edge cases for now"
- ✅ "I'll handle all cases properly from the start"
- ❌ "We can optimize this later if needed"
- ✅ "I'll implement the optimal solution now"

### 3. Local-First UX: No Loaders for Cached Data

**TACo is local-first.** All user data lives in `localStorage` or IndexedDB on the device. The UI should never show loading spinners, skeleton screens, or artificial "intro animations" when data is already cached locally.

#### Rules

1. **Render immediately from store signals** — If the data is in a SolidJS store or memo, render it directly. Do not gate the entire view behind an `isLoading` signal when the only I/O is reading from localStorage/IDB.

2. **No artificial mount animations** — Do not write effects that reset displayed values to `0` or empty states for a timed duration on component mount (e.g., `setIsAnimating(true); setTimeout(() => setIsAnimating(false), 1000)`). This creates a jarring flash every time SolidJS `<Show>` remounts the component on tab switches.

3. **Loaders are for genuinely async operations only** — Spinners and progress indicators are acceptable ONLY for operations that genuinely require waiting: network requests (API calls, AI generation, file upload), initial sync pull on first app launch, or explicit user-triggered refreshes. They are **not** acceptable for reading already-local data. When showing async state:
   - **Use progress charts, not infinite spinners** — For AI generation (resume mutation, cover letter, etc.), show `<MutationProgress>` with step-by-step progress, not a generic spinner.
   - **Stream partial results when possible** — If the backend streams tokens or chunks, render them as they arrive instead of blocking the entire view.
   - **Show offline state, not a loading spinner** — If the device is offline and the operation requires the network, display an offline-friendly message or cached data immediately. Do not show an infinite spinner that will never resolve.

4. **Cross-tab remounts are common** — In `PrepareApp`, `TempoApp`, etc., tab navigation uses `<Show>` which fully unmounts/remounts components. Any mount-time animation will replay every time the user switches tabs, making the app feel broken.

#### Anti-Patterns

```typescript
// WRONG - Artificially hides data for 1s on every mount
const [isAnimating, setIsAnimating] = createSignal(false);
createEffect(() => {
  setIsAnimating(true);
  setTimeout(() => setIsAnimating(false), 1000);
});
<div>{isAnimating() ? '0' : realScore()}</div>

// WRONG - Skeleton screen for localStorage data
<Show when={!isLoading()} fallback={<SkeletonGrid />}>
  <Dashboard />
</Show>

// CORRECT - Read from store and render immediately
const tasks = tempoStore.tasks; // already reactive
<For each={tasks}>{...}</For>

// CORRECT - Show progress UI for AI/network operations
<Show when={isGenerating()}>
  <MutationProgress />
</Show>

// CORRECT - Stream partial AI results as they arrive
<Show when={isGenerating()} fallback={<AIResultStream chunks={ streamedChunks() } />}>
  <MutationProgress currentStep={generationStep()} />
</Show>

// CORRECT - Offline-aware: show cached data immediately, indicate sync status separately
<div>
  <Dashboard data={cachedData()} />
  <Show when={!isOnline()}>
    <OfflineBanner lastSynced={lastSyncTime()} />
  </Show>
</div>
```

**See:** `docs/core/SYNC_ARCHITECTURE.md` for the local-first storage architecture.
**See:** `docs/agents/ui-patterns.md` for mobile layout and component patterns.

### 4. CRITICAL: User Data Protection

**User data is SACRED.** Any code that could delete, reset, or overwrite user data requires explicit safeguards.

- **NEVER silently delete or reset user data** on validation failure
- **Schema validation failures MUST preserve data** — If Zod validation fails, try to migrate/fix the data; if migration fails, throw an error
- **All "clear" or "reset" functions MUST require explicit user confirmation, create a backup, and log the action**
- **Backup before destructive operations** — Keep at least 1 previous version in localStorage. Pattern: `{key}_backup` alongside `{key}`

**See:** `docs/agents/data-protection.md` for the complete data protection contract, storage key registry, sync rules, and implementation patterns.

### Unified Sync: One Engine, One API

TACo uses a single `TacoSyncEngine` (backed by the `taco-sync` WASM crate) for ALL apps.
There is no "Tenure sync" and "Tempo sync" — only one sync engine with domain-scoped paths:

- `tenure.pipeline.*` — Pipeline data
- `tenure.prepare.*` — Prepare data
- `tempo.sessions.*` — Tempo sessions
- etc.

**Never create app-specific sync wrappers.** The mental model is Supabase or Firebase:
one engine instance, one `notifyDataChanged(path)` call. The path parameter encodes the
data domain. Splitting the API by app creates the illusion of separate sync tenants,
which causes race conditions, duplicated code, and confusion for future developers and AI agents.

## Project Overview

TACo (Thoughtful App Co) is a monorepo containing multiple SolidJS applications:

- **Tenure**: Job search tracking and career management
- **Tempo**: Brain dump and focus/productivity sessions
- **PaperTrail**: News aggregation and tracking
- **Nurture**: Relationship management (planned)
- **BrainGate**: Browser extension for content blocking with progressive friction

**Tech Stack:** SolidJS + TypeScript + Vite frontend; Cloudflare Pages Functions + D1 (SQLite) backend.

## Quick Reference

| Topic                                                     | Location                                |
| --------------------------------------------------------- | --------------------------------------- |
| Mentality, core principles, hard rules                    | `AGENTS.md` (this file)                 |
| Logging, code style, testing, patterns, file organization | `docs/agents/conventions.md`            |
| Mobile UI, grid system, Tempo components, questionnaire   | `docs/agents/ui-patterns.md`            |
| Feature gating, date/time handling                        | `docs/agents/domain-guides.md`          |
| User data protection, storage keys, sync contracts        | `docs/agents/data-protection.md`        |
| Documentation context map, maintenance, RAG optimization  | `docs/agents/documentation-protocol.md` |
| Sync architecture                                         | `docs/core/SYNC_ARCHITECTURE.md`        |
| Feature gating deep dive                                  | `docs/core/FEATURE_GATING.md`           |
| Grid system API                                           | `docs/core/GRID_SYSTEM.md`              |
| Tempo data model                                          | `docs/design/DATA_MODEL.md`             |
| Tenure data model                                         | `docs/tenure/DATA_MODEL.md`             |
| Testing guide                                             | `docs/core/TESTING.md`                  |

## Resume Wizard Flow (PrepareApp)

The Resume Wizard (`PrepareApp` → `wizard` view mode) is a 4-step flow for tailoring a master resume to a specific job description.

### Flow Steps

```
1. Mode Selector       → User chooses JD mode or Job Title mode
2. Input / Gap Analysis → User pastes JD; system runs free client-side gap analysis
3. Qualify & Enrich    → NEW STEP: User reviews each requirement gap (Yes / No / Add Detail)
                           Selected strategy (Standard / CV / Force)
                           User answers enrich the resume BEFORE the AI runs
4. AI Mutation & Review → AI tailors the enriched resume
                           TrackChangesDiffView shows redline diff (deletions=red, insertions=green)
                           Per-change Accept / Reject / Edit
                           Apply to master or Save as Variant
```

### Key Components

| Step                 | Component                           | File                                                                    |
| -------------------- | ----------------------------------- | ----------------------------------------------------------------------- |
| Mode Selector        | `WizardModeSelector`                | `components/tenure/prepare/components/WizardModeSelector.tsx`           |
| Input + Gap Analysis | `MutationPanel` → `GapAnalysisView` | `MutationPanel.tsx`, `GapAnalysisView.tsx`                              |
| Qualify & Enrich     | `RequirementQualificationView`      | `components/tenure/prepare/components/RequirementQualificationView.tsx` |
| AI Review            | `TrackChangesDiffView`              | `components/tenure/prepare/components/TrackChangesDiffView.tsx`         |
| Progress             | `MutationProgress`                  | `components/tenure/prepare/components/MutationProgress.tsx`             |

### Key Services

| Service                         | File                             | Purpose                                                       |
| ------------------------------- | -------------------------------- | ------------------------------------------------------------- |
| `buildEnrichmentSession`        | `services/enrichment.service.ts` | Converts GapAnalysis + ParsedRequirements → EnrichmentSession |
| `applyEnrichmentToMasterResume` | `services/enrichment.service.ts` | Deep-clones master resume, applies user enrichment answers    |
| `computeWordDiff`               | `lib/diff-engine.ts`             | LCS-based word-level diff for redline rendering               |
| `buildFilteredMutation`         | `TrackChangesDiffView`           | Builds final MutationResponse from user decisions             |

### State Flow in PrepareApp

```tsx
// Signals
const [gapAnalysisResult, setGapAnalysisResult] = createSignal<GapAnalysis | null>(null);
const [enrichmentSession, setEnrichmentSession] = createSignal<EnrichmentSession | null>(null);
const [mutationResult, setMutationResult] = createSignal<MutationResponse | null>(null);

// Step transitions
GapAnalysisView onContinue → buildEnrichmentSession() → setEnrichmentSession(session)
RequirementQualificationView onTailor → applyEnrichmentToMasterResume() + mutateResume()
TrackChangesDiffView onApply → applyMutationToMaster(filteredMutation)
```

### Data Protection

`applyMutationToMaster` now creates a pre-mutation repository snapshot before modifying the master resume. See `store-idb.ts` → `mutationActions.applyMutationToMaster`.

## Testing & Code Quality

TACo has comprehensive testing and code quality tooling. All code must pass validation before PR submission.

### Quick Commands

```bash
# Run all tests
pnpm test:all

# Run code quality suite (detects dead code, duplicates, circular deps)
pnpm quality

# Individual quality checks
pnpm quality:dead      # Dead exports, unused files, unused deps
pnpm quality:dupes     # Duplicate / copy-paste code detection
pnpm quality:circular  # Circular dependency analysis
pnpm quality:tests     # List all test files

# Full validation (runs in CI)
pnpm validate        # type-check + lint + format:check + test:all + build
```

### Test Structure

| Test Type | Location | Run Command | Count |
|-----------|----------|-------------|-------|
| **Frontend** | `src/test/*.test.ts` | `pnpm test:run` | Unit + integration |
| **API/Functions** | `functions/test/api/*.test.ts` | `pnpm test:api:run` | Handler tests |
| **Services** | `services/src/test/api/*.test.ts` | `pnpm test:api:run` | Backend tests |
| **Integration** | Live HTTP tests | `pnpm test:api:integrations` | End-to-end |

**Detailed testing guide:** `docs/core/TESTING.md`

### Code Quality Tools

We use industry-standard tools to maintain code health:

#### Dead Code Detection

| Tool | Purpose | Command |
|------|---------|---------|
| `knip` | Unused files, exports, dependencies | `pnpm knip` |
| `ts-prune` | Unused TypeScript exports | `pnpm ts-prune` |
| `depcheck` | Unused npm dependencies | `pnpm depcheck` |

#### Duplicate Code Detection

| Tool | Purpose | Command |
|------|---------|---------|
| `jscpd` | Copy-paste detector (10+ lines, 50+ tokens) | `pnpm jscpd` |

**Output:** `.jscpd-report/` HTML report + console summary

#### Dependency Analysis

| Tool | Purpose | Command |
|------|---------|---------|
| `madge` | Circular dependencies | `pnpm madge:circular` |
| `madge` | Orphaned (unimported) modules | `pnpm madge:orphans` |

### What to Fix Before PR

1. **Tests pass:** `pnpm test:all` returns 0 failures
2. **No circular deps:** `pnpm madge:circular` shows no cycles
3. **Lint clean:** `pnpm lint` shows no errors
4. **Type check:** `pnpm type-check` passes
5. **Format check:** `pnpm format:check` passes

**Optional but recommended:**
- Review `pnpm quality:dead` output for actual dead code (not false positives)
- Check `pnpm quality:dupes` for opportunities to extract shared utilities

### Test-Driven Development for AI Agents

When implementing features:

1. **Read existing tests first** - `pnpm quality:tests` shows all test files
2. **Check patterns** - Look at `src/test/*.test.ts` for naming and structure conventions
3. **Add tests for new logic** - Especially sync, data transformation, and validation
4. **Run before submitting** - `pnpm test:run` for the affected area

### Finding Test Coverage Gaps

```bash
# See what tests exist
pnpm quality:tests

# See coverage report
pnpm test:coverage
# Opens: coverage/index.html
```

## Do NOT

1. Use `console.log/warn/error` directly - use the logger
2. Use React hooks (`useState`, `useEffect`) - use SolidJS primitives
3. Destructure props in SolidJS components - breaks reactivity
4. Commit `.dev.vars` or secrets
5. Skip `pnpm run validate` before PRs
6. **Use emojis in code, UI labels, or component text** - keep the interface clean and professional

## Monorepo Architecture & Rules

### Package Boundaries

| Package | Scope | Depends On |
|---------|-------|------------|
| `@shared/config` | Build toolchain (Vite, TS, ESLint configs) | Nothing (dev-only) |
| `@shared/core` | Schemas, types, pure utilities | Nothing |
| `@shared/ui` | Design system, shared components, tokens | `@shared/core` |
| `@shared/auth` | Auth context, client, feature gates | `@shared/core` |
| `@shared/sync` | Sync engine, storage adapters, protocol | `@shared/core`, `@shared/wasm` |
| `@shared/wasm` | WASM wrappers for Rust crates | Nothing |
| `@shared/api-client` | Typed HTTP client for backend | `@shared/core` |

### App Boundaries

Apps live in `apps/<name>/` and depend ONLY on `packages/*`. Apps never import from sibling apps.

| App | Domain | Deploy Target |
|-----|--------|---------------|
| `apps/landing` | Marketing, pricing, legal | `thoughtfulapp.co` |
| `apps/tenure` | Career management | `tenure.ta-co.ai` |
| `apps/tempo` | Task/productivity | `tempo.ta-co.ai` |
| `apps/brain-gate` | Distraction blocking | `brain-gate.ta-co.ai` |
| `apps/echoprax` | Fitness coaching | `echoprax.ta-co.ai` |
| `apps/papertrail` | News tracking | `papertrail.ta-co.ai` |
| `apps/nurture` | Relationship management | `nurture.ta-co.ai` |
| `apps/celander` | Social scheduling | `celander.ta-co.ai` |
| `apps/manifest` | Matchmaking | `manifest.ta-co.ai` |
| `apps/justincase` | Small claims | `justincase.ta-co.ai` |
| `apps/lol` | Gamified chores | `lol.ta-co.ai` |

### Cross-Package Rules

1. **No app-to-app imports.** If two apps share logic, it belongs in a package.
2. **No circular dependencies.** If A depends on B, B cannot depend on A (directly or transitively).
3. **@shared/core is dependency-free.** It must not import from any other package or framework.
4. **@shared/ui has no business logic.** No auth checks, no sync calls, no app stores. Props and callbacks only.
5. **All packages export from a single barrel `index.ts`.** Internal modules are not part of the public API.
6. **Apps configure their own Vite build.** They extend `@shared/config/vite.base.ts` but may add app-specific plugins (PWA manifest, etc.).

### Auth & API

- All apps authenticate against `api.ta-co.ai`.
- Auth cookies use `Domain=.ta-co.ai` for cross-subdomain sharing.
- The backend lives in `services/` and deploys as `api.ta-co.ai`.
- No app embeds backend logic.

### Agent Directive Hierarchy

When working on code, check these files in order:
1. `apps/<name>/AGENTS.md` — App-specific rules
2. `packages/<name>/AGENTS.md` — Package-specific rules
3. `AGENTS.md` (this file) — Global rules
