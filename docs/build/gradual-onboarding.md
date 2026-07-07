# Gradual Onboarding — Build Guide

> Machine-readable reference for AI agents building or extending the TACo onboarding system. Non-blocking, per-view walkthroughs that teach users while they work at full speed.

**Key files:** `src/lib/onboarding/` (shared engine), `src/components/{app}/onboarding/` (app implementations)
**Related:** `docs/core/ONBOARDING.md` (system overview), `docs/tempo/ONBOARDING_UAT.md` (test plan)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                    Shared Engine                         │
│            src/lib/onboarding/ (5 files)                 │
│  types · schema · storage · engine · index               │
│  Pure logic — no UI, no framework, no theme imports      │
└──────────┬─────────────────────────┬────────────────────┘
           │                         │
    ┌──────▼──────┐          ┌───────▼──────┐
    │  Tempo App  │          │  Tenure App  │
    │  onboarding/│          │  onboarding/ │
    │  7 files    │          │  6 files     │
    └─────────────┘          └──────────────┘
```

Each app owns: config, service, provider, spotlight overlay, walkthrough prompt, barrel export.
The shared engine owns: state machine, persistence, milestone tracking, walkthrough sequences.

---

## File Inventory

### Shared Engine (`src/lib/onboarding/`)

| File                    | Purpose                                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `onboarding-types.ts`   | Type contracts: `OnboardingStep`, `StepTrigger`, `CompletionCondition`, `StepVariant`, `WalkthroughSequenceStep`, `OnboardingConfig`, `OnboardingState` |
| `onboarding-schema.ts`  | Zod schema for `OnboardingState` — validates persisted data, strips unknown fields                                                                      |
| `onboarding-storage.ts` | `StorageService` wrapper — backup-before-write, Zod validation on load                                                                                  |
| `onboarding-engine.ts`  | `OnboardingEngine` class — state machine, step evaluation, walkthrough sequences, milestone tracking, existing-user detection                           |
| `index.ts`              | Barrel export                                                                                                                                           |

### Tempo Implementation (`src/components/tempo/onboarding/`)

| File                          | Purpose                                                                                                                            |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `tempo-onboarding-config.ts`  | `TEMPO_STEPS`, `TEMPO_TARGETS`, step definitions, milestones, `resolveRouteGroup()`, `GROUP_DISPLAY_NAMES`, existing-user detector |
| `tempo-onboarding.service.ts` | Singleton service facade over `OnboardingEngine`                                                                                   |
| `TempoOnboardingProvider.tsx` | SolidJS context provider — evaluates route, renders prompt/spotlight/toasts                                                        |
| `SpotlightOverlay.tsx`        | Portal overlay with SVG cutout, positioned tooltip, fallback centered card                                                         |
| `WalkthroughPrompt.tsx`       | Portal modal lightbox — "Quick Tour" / "I'll explore" + checkbox opt-out                                                           |
| `ContextualHint.tsx`          | Inline hint card for empty states                                                                                                  |
| `PremiumTeaser.tsx`           | Premium feature preview with CTA                                                                                                   |
| `MilestoneToast.tsx`          | Achievement celebration toast                                                                                                      |
| `ProgressBeacon.tsx`          | Pulsing dot indicator                                                                                                              |
| `index.ts`                    | Barrel export                                                                                                                      |

### Tenure Implementation (`src/components/tenure/onboarding/`)

| File                           | Purpose                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `tenure-onboarding-config.ts`  | `TENURE_STEPS`, `TENURE_TARGETS`, step definitions, milestones, `resolveRouteGroup()`, `GROUP_DISPLAY_NAMES` |
| `tenure-onboarding.service.ts` | Singleton service facade                                                                                     |
| `TenureOnboardingProvider.tsx` | SolidJS context provider                                                                                     |
| `TenureSpotlightOverlay.tsx`   | Portal overlay — uses `primaryColor` prop for dynamic RIASEC colors                                          |
| `TenureWalkthroughPrompt.tsx`  | Portal modal — uses `primaryColor` prop                                                                      |
| `index.ts`                     | Barrel export                                                                                                |

### Tests

| File                                 | Count | Covers                                                              |
| ------------------------------------ | ----- | ------------------------------------------------------------------- |
| `src/test/onboarding-engine.test.ts` | 55    | Shared engine: state machine, milestones, walkthroughs, persistence |
| `src/test/tempo-onboarding.test.ts`  | 46    | Tempo config, service, route resolution, walkthrough sequences      |
| `src/test/tenure-onboarding.test.ts` | 37    | Tenure config, service, route resolution, walkthrough sequences     |

---

## How to Add a Walkthrough to an Existing App

### Step 1: Define Targets

Add `data-onboarding-id` attributes to target UI elements:

```tsx
// File: src/components/tempo/queue/components/QueueView.tsx
<div data-onboarding-id="tempo-queue-sort">
  <SortDropdown ... />
</div>
```

**Rules:**

- ID convention: `{app}-{view}-{element}` (e.g., `tempo-ledger-search`)
- Place on a **wrapping div**, not the component itself (unless the component forwards `data-*` attrs)
- The element must be **in the DOM** when the spotlight fires — conditionally rendered elements get the fallback centered card

### Step 2: Add Constants

```typescript
// File: src/components/tempo/onboarding/tempo-onboarding-config.ts

export const TEMPO_STEPS = {
  // ...existing
  NEW_VIEW_WALKTHROUGH: 'tempo-new-view-walkthrough',
} as const;

export const TEMPO_TARGETS = {
  // ...existing
  NEW_VIEW_HEADER: 'tempo-new-view-header',
  NEW_VIEW_ACTIONS: 'tempo-new-view-actions',
} as const;
```

### Step 3: Define the Step

Add to the `steps` array in config:

```typescript
{
  id: TEMPO_STEPS.NEW_VIEW_WALKTHROUGH,
  variant: 'spotlight',
  triggers: [{ type: 'route', path: '/tempo/new-view' }],
  completion: { type: 'dismiss' },
  prerequisites: [],
  group: 'new-view',
  isPremium: false,
  content: {
    title: 'New View',
    description: 'Overview of what this view does.',
    targetId: TEMPO_TARGETS.NEW_VIEW_HEADER,
    sequence: [
      {
        targetId: TEMPO_TARGETS.NEW_VIEW_HEADER,
        title: 'Step 1 Title',
        description: 'What this element does.',
        position: 'bottom',
      },
      {
        targetId: TEMPO_TARGETS.NEW_VIEW_ACTIONS,
        title: 'Step 2 Title',
        description: 'What this element does.',
        position: 'bottom',
      },
    ],
  },
},
```

### Step 4: Register the Route Group

```typescript
// In ROUTE_TO_GROUP:
'/tempo/new-view': 'new-view',

// In GROUP_DISPLAY_NAMES:
'new-view': 'the New View',
```

For pattern-based routes (e.g., `/tempo/entries/{id}`), add to `resolveRouteGroup()`:

```typescript
if (/^\/tempo\/entries\/[a-f0-9-]{36}/.test(route)) {
  return 'entry-detail';
}
```

### Step 5: Update Tests

```typescript
// File: src/test/tempo-onboarding.test.ts

it('should show prompt for New View route', async () => {
  const { TenureOnboardingService } = await import('...');
  TenureOnboardingService._resetInstance();
  const prompt = TenureOnboardingService.shouldShowWalkthroughPrompt('/tempo/new-view');
  expect(prompt?.group).toBe('new-view');
});
```

---

## How to Add Onboarding to a New TACo App

### 1. Create Directory

```
src/components/{app}/onboarding/
  {app}-onboarding-config.ts
  {app}-onboarding.service.ts
  {App}OnboardingProvider.tsx
  {App}SpotlightOverlay.tsx
  {App}WalkthroughPrompt.tsx
  index.ts
```

### 2. Config File

Must export:

```typescript
export const {APP}_STEPS = { ... } as const;
export const {APP}_TARGETS = { ... } as const;
export const {APP}_ONBOARDING_STORAGE_KEY = '{app}_onboarding';

export const {app}OnboardingConfig: OnboardingConfig = {
  storageKey: {APP}_ONBOARDING_STORAGE_KEY,
  steps: [...],
  milestones: [...],
  version: 1,
  detectExistingUser: () => boolean, // Check localStorage for app data
};

export const ROUTE_TO_GROUP: Record<string, string> = { ... };
export function resolveRouteGroup(route: string): string | undefined { ... }
export const GROUP_DISPLAY_NAMES: Record<string, string> = { ... };
```

### 3. Service File

Singleton wrapping `OnboardingEngine`:

```typescript
import { OnboardingEngine } from '../../../lib/onboarding';

let engineInstance: OnboardingEngine | null = null;
function getEngine(): OnboardingEngine {
  if (!engineInstance) {
    engineInstance = new OnboardingEngine(config);
  }
  return engineInstance;
}

export const {App}OnboardingService = {
  // Delegate all methods to getEngine()
  isActive: () => getEngine().isActive(),
  shouldShowWalkthroughPrompt(route: string) { ... },
  acceptGroupWalkthrough(group: string) { ... },
  // ...milestone tracking methods
  _resetInstance(): void { engineInstance = null; }, // Testing only
};
```

### 4. Provider Component

```tsx
export function {App}OnboardingProvider(props: { currentRoute: string; children: JSX.Element }) {
  // Signals: walkthroughPrompt, walkthroughStatus
  // createEffect on route change → check shouldShowWalkthroughPrompt
  // Handlers: accept, decline, next, back, close, skipAll, triggerSubViewWalkthrough
  // Render: <Context.Provider> + <Show when={prompt}><WalkthroughPrompt/></Show> + children + <Show when={spotlight}><SpotlightOverlay/></Show>
}
```

### 5. UI Components

**SpotlightOverlay must handle:**

- Target element lookup via `document.querySelector('[data-onboarding-id="..."]')`
- SVG mask with cutout for target rect
- Positioned tooltip (bottom/top/left/right) with overflow clamping
- **Fallback centered card** when target is missing (same styling, not stripped-down)
- Step counter, progress dots, Back/Skip Tour/Next buttons
- Keyboard nav: Escape (close), ArrowRight/Enter (next), ArrowLeft (back)
- Scroll-into-view for off-screen targets
- Resize/scroll listeners to reposition

**WalkthroughPrompt must have:**

- Portal-based modal with backdrop blur
- "Quick Tour" primary CTA + "I'll explore on my own" secondary
- Checkbox opt-out ("Don't show tips again") — visually separated below a divider
- When checkbox is checked, either button triggers `skipAll()`

### 6. Theme Integration

**Tempo:** Uses `tempoDesign` tokens directly (static import).

**Tenure:** Uses `primaryColor: () => string` prop threaded from `TenureApp`'s reactive `currentTheme` signal. Does NOT use `useTenureTheme()` — the context provider evaluates once and goes stale. The `currentTheme` signal is the reactive source of truth for RIASEC colors.

### 7. Mandatory Post-Creation Steps

1. Add `{app}_onboarding` to AGENTS.md User Data Protection table
2. Add to AGENTS.md Documentation Context Map tree
3. Create tests in `src/test/{app}-onboarding.test.ts`
4. Run `pnpm validate`

---

## Milestone Tracking Pattern

Services that perform trackable user actions call the onboarding service:

```typescript
// File: src/components/tempo/queue/services/queue.service.ts
import { TempoOnboardingService } from '../../onboarding';

function addTask(task: QueueTask): void {
  // ...business logic
  TempoOnboardingService.trackTaskCreated(); // Increments 'tasks_created' milestone
}
```

The engine automatically checks milestone thresholds and marks corresponding milestone-toast steps as ready. The provider detects the change and fires the toast.

---

## Sub-View Walkthrough Pattern

For views that can't be resolved from URL alone (e.g., tag type in Tempo):

1. Add `triggerSubViewWalkthrough(group: string)` to the context
2. The sub-view component calls it on mount:

```tsx
const onboarding = useOnboarding();
onMount(() => {
  onboarding?.triggerSubViewWalkthrough('entry-detail');
});
```

3. Or with reactive data (tag type resolved after load):

```tsx
createEffect(() => {
  const type = tagType();
  if (!metadata()) return;
  const group = type === 'composition' ? 'composition' : 'tag-view';
  onboarding?.triggerSubViewWalkthrough(group);
});
```

---

## Current Coverage

### Tempo Walkthroughs (6 main + 4 sub-views)

| Group            | Route                      | Steps                                                                                   |
| ---------------- | -------------------------- | --------------------------------------------------------------------------------------- |
| `queue`          | `/tempo/queue`             | 9 (quick-add, priority, frog, tags, sort, group-by, view, filter, import)               |
| `sessions`       | `/tempo/sessions`          | 3 (new session, filter, list)                                                           |
| `active-session` | `/tempo/sessions/{date}`   | 4 (header, timer, calendar, timeline)                                                   |
| `ledger`         | `/tempo/ledger`            | 9 (create, search, type-filters, view, sort, compositions, collections, pinned, import) |
| `braindump`      | `/tempo/brain-dump`        | 4 (input, voice, analyze, pull-queue)                                                   |
| `insights`       | `/tempo/your-tempo`        | 5 (summary, trends, debriefs, accomplishments, weekly)                                  |
| `entry-detail`   | `/tempo/ledger/{uuid}`     | 6 (header, about, connections, tasks, timeline, comments)                               |
| `composition`    | `/tempo/ledger/tag/{name}` | 5 (tabs, stats, stages, plan, activity)                                                 |
| `collection`     | `/tempo/ledger/tag/{name}` | 4 (header, view-toggle, graph, legend)                                                  |
| `tag-view`       | `/tempo/ledger/tag/{name}` | 4 (header, tasks, mentions, entries)                                                    |

### Tenure Walkthroughs (9 groups)

| Group                | Route                        | Steps                                              |
| -------------------- | ---------------------------- | -------------------------------------------------- |
| `discover`           | `/tenure/discover`           | 4 (progress, RIASEC, OCEAN, Jungian)               |
| `prepare`            | `/tenure/prepare`            | 4 (upload, tabs, wizard, repository)               |
| `prospect-dashboard` | `/tenure/prospect/dashboard` | 4 (stats, activity, quick-actions, labor-market)   |
| `prospect-pipeline`  | `/tenure/prospect/pipeline`  | 4 (add-job, view-toggle, search, board)            |
| `prospect-insights`  | `/tenure/prospect/insights`  | 3 (flow, analytics, trends)                        |
| `prosper`            | `/tenure/prosper`            | 2 (sidebar, content)                               |
| `prosper-worth`      | `/tenure/prosper/your-worth` | 3 (add-salary, chart-tabs, chart)                  |
| `prosper-journal`    | `/tenure/prosper/journal`    | 2 (actions, timeline)                              |
| `prosper-reviews`    | `/tenure/prosper/reviews`    | 5 (tabs, cycles, self-review, feedback, accolades) |

### Tempo Milestones

| Milestone            | Thresholds |
| -------------------- | ---------- |
| `tasks_created`      | 1, 5, 10   |
| `sessions_completed` | 1, 3       |
| `debriefs_created`   | 1          |

### Tenure Milestones

| Milestone               | Thresholds |
| ----------------------- | ---------- |
| `assessments_completed` | 1, 3       |
| `resumes_uploaded`      | 1          |
| `jobs_added`            | 1, 5       |
| `salary_entries_added`  | 1          |

---

## Conventions

| Convention           | Rule                                                                                         |
| -------------------- | -------------------------------------------------------------------------------------------- |
| Step ID format       | `{app}-{concept}` e.g., `tempo-queue-walkthrough`                                            |
| Target ID format     | `{app}-{view}-{element}` e.g., `tempo-ledger-search`                                         |
| Storage key          | `{app}_onboarding`                                                                           |
| Config exports       | `{APP}_STEPS`, `{APP}_TARGETS`, `ROUTE_TO_GROUP`, `resolveRouteGroup`, `GROUP_DISPLAY_NAMES` |
| Service export       | `{App}OnboardingService` with `_resetInstance()` for tests                                   |
| Provider export      | `{App}OnboardingProvider` + `use{App}Onboarding` context hook                                |
| Test file            | `src/test/{app}-onboarding.test.ts`                                                          |
| `data-onboarding-id` | On wrapping div, never on component (unless it forwards `data-*`)                            |
| Spotlight fallback   | Centered card with SAME styling as positioned tooltip (never stripped-down)                  |
| WalkthroughPrompt    | Checkbox opt-out, not a button — separated below divider                                     |
| Theme in Tenure      | Pass `primaryColor: () => string` prop, never use `useTenureTheme()` in Portals              |

---

## Troubleshooting

| Problem                                 | Cause                                               | Solution                                                |
| --------------------------------------- | --------------------------------------------------- | ------------------------------------------------------- |
| Onboarding never shows                  | Existing user detected                              | Clear `{app}_onboarding` from localStorage              |
| Spotlight shows plain centered card     | Target `data-onboarding-id` missing from DOM        | Add attribute, or element is conditionally rendered     |
| Step 2 looks different from 1,3,4,5     | Target not in DOM → fallback card was stripped-down | Fixed: fallback now has full styling                    |
| Purple instead of RIASEC color (Tenure) | Used `useTenureTheme()` which is stale              | Use `primaryColor` prop from `currentTheme` signal      |
| Walkthrough prompt doesn't appear       | Group already offered                               | Check `groupWalkthroughs` in persisted state            |
| Milestone toast doesn't fire            | Milestone not incremented                           | Verify service `track*()` method is called              |
| Tests fail after adding steps           | Config correctness test catches orphaned IDs        | Ensure all `STEPS` values exist in config `steps` array |
