# Onboarding System

> Gradual, non-blocking onboarding that teaches users while they work at full speed.

**Key files:** `src/lib/onboarding/` (shared engine), `src/components/tempo/onboarding/` (Tempo), `src/components/tenure/onboarding/` (Tenure)
**Build guide:** `docs/build/gradual-onboarding.md` — comprehensive implementation reference
**Related:** `docs/core/FEATURE_GATING.md`, `docs/design/DATA_MODEL.md`, `docs/tempo/ONBOARDING_UAT.md`

## Quick Reference

| Item               | Location                                                        |
| ------------------ | --------------------------------------------------------------- |
| Shared engine      | `src/lib/onboarding/onboarding-engine.ts`                       |
| Type contracts     | `src/lib/onboarding/onboarding-types.ts`                        |
| Zod schema         | `src/lib/onboarding/onboarding-schema.ts`                       |
| Storage factory    | `src/lib/onboarding/onboarding-storage.ts`                      |
| Tempo config       | `src/components/tempo/onboarding/tempo-onboarding-config.ts`    |
| Tempo service      | `src/components/tempo/onboarding/tempo-onboarding.service.ts`   |
| Tempo provider     | `src/components/tempo/onboarding/TempoOnboardingProvider.tsx`   |
| Tempo components   | `src/components/tempo/onboarding/*.tsx`                         |
| Tenure config      | `src/components/tenure/onboarding/tenure-onboarding-config.ts`  |
| Tenure service     | `src/components/tenure/onboarding/tenure-onboarding.service.ts` |
| Tenure provider    | `src/components/tenure/onboarding/TenureOnboardingProvider.tsx` |
| Tenure components  | `src/components/tenure/onboarding/*.tsx`                        |
| Unit tests         | `src/test/onboarding-engine.test.ts` (55 tests)                 |
| Tempo integ tests  | `src/test/tempo-onboarding.test.ts` (46 tests)                  |
| Tenure integ tests | `src/test/tenure-onboarding.test.ts` (37 tests)                 |
| localStorage keys  | `tempo_onboarding`, `tenure_onboarding`                         |

## How It Works

The system has two layers: a **shared engine** (`src/lib/onboarding/`) that any TACo app can reuse, and **app-specific components** that provide themed UI (Tempo and Tenure implemented).

The engine manages step lifecycle (available → active → completed/dismissed), prerequisite resolution, milestone tracking, walkthrough sequences, and existing-user detection. It persists state to localStorage via the `StorageService` pattern with Zod validation and backup-before-write.

Each app defines its own `OnboardingConfig` with steps, milestones, and an existing-user detector. The app's provider component evaluates engine state against the current route and renders the appropriate UI.

### Philosophy

- **No blocking.** User dives straight into the real UI. No welcome screens, no gates.
- **Per-tab walkthroughs.** On first visit to each tab, a small prompt asks "New to [tab name]? Quick Tour / I'll Explore". If accepted, a spotlight walkthrough demonstrates real UI elements.
- **Premium promotion is organic.** When users naturally encounter premium features, they see a preview + CTA. Never aggressive, always shows the free path first.
- **Existing users skip entirely.** Auto-detected by checking localStorage for existing data.
- **Everything is dismissable.** Every step has "Got it" and a checkbox opt-out ("Don't show tips again") is in every walkthrough prompt.

### Data Flow

```
User Action → Tempo Service (milestone tracking) → OnboardingEngine
                                                        ↓
Route Change → TempoOnboardingProvider (evaluates) → Engine State
                                                        ↓
                                              UI Components render
                                    (SpotlightOverlay, ContextualHint,
                                     WalkthroughPrompt, PremiumTeaser)
```

## Common Tasks

### How to Add a New Onboarding Step

1. Add step ID to `TEMPO_STEPS` in `tempo-onboarding-config.ts`
2. Add target ID to `TEMPO_TARGETS` if the step highlights a UI element
3. Define the step in the `steps` array with triggers, completion condition, and content
4. If the step needs a milestone, add to the `milestones` array
5. Add `data-onboarding-id` attribute to the target UI element
6. Update tests in `src/test/tempo-onboarding.test.ts`

### How to Add Milestone Tracking

1. Add a tracking method to `TempoOnboardingService` (e.g., `trackFeatureUsed()`)
2. Call `getEngine().incrementMilestone('milestone_name')` inside it
3. Call the tracking method from the relevant service/hook
4. Add the milestone name to `milestones` in the config with thresholds if needed

### How to Add Onboarding to a New TACo App

1. Create `src/components/{app}/onboarding/` directory
2. Create config file defining steps, milestones, existing-user detector
3. Create a service singleton wrapping `OnboardingEngine`
4. Create a provider component with SolidJS context
5. Create themed UI components (can reuse patterns from Tempo)
6. Add `{app}_onboarding` to AGENTS.md data protection table

### How to Enable/Disable Tips in Settings

The settings sidebar has a "Help & Tips" section with:

- **Show Tips toggle** — calls `TempoOnboardingService.reEnableTips()` / `skipAll()`
- **Restart Tour button** — calls `TempoOnboardingService.reset()` (preserves milestones)

**See:** `src/components/tempo/ui/settings-sidebar.tsx`

## Architecture

### Step Variants

| Variant           | Component              | Use Case                                            |
| ----------------- | ---------------------- | --------------------------------------------------- |
| `spotlight`       | `SpotlightOverlay`     | Portal overlay highlighting UI element with tooltip |
| `hint`            | `ContextualHint`       | Inline card within view (enhanced empty states)     |
| `premium-teaser`  | `PremiumTeaser`        | Premium feature preview with conversion CTA         |
| `milestone-toast` | `showMilestoneToast()` | Achievement celebration via toast                   |
| `beacon`          | `ProgressBeacon`       | Pulsing dot on undiscovered features                |

### Step Triggers

| Trigger       | Fires When                                        |
| ------------- | ------------------------------------------------- |
| `route`       | User navigates to a matching path prefix          |
| `empty-state` | A view is in its empty state                      |
| `milestone`   | A milestone counter crosses a threshold           |
| `manual`      | Programmatically activated (never via evaluation) |

### Completion Conditions

| Type       | Completes When                          |
| ---------- | --------------------------------------- |
| `dismiss`  | User clicks "Got it" / dismiss button   |
| `action`   | A milestone counter crosses a threshold |
| `navigate` | User navigates to a specific route      |

### Tempo Step Groups

| Group        | Route              | Steps                                                                            |
| ------------ | ------------------ | -------------------------------------------------------------------------------- |
| `queue`      | `/tempo/queue`     | Walkthrough (4 spotlight steps), empty state hint                                |
| `sessions`   | `/tempo/sessions`  | Walkthrough (2 spotlight steps), empty state hint                                |
| `ledger`     | `/tempo/ledger`    | Walkthrough (2 spotlight steps), empty state hint                                |
| `braindump`  | `/tempo/braindump` | Intro hint, premium teaser                                                       |
| `insights`   | `/tempo/insights`  | Dashboard intro hint                                                             |
| `milestones` | Any                | First task, 5 tasks, first session, 3 sessions, first debrief, 10 tasks complete |
| `premium`    | Various            | Session AI, weekly reports, cloud sync                                           |

## Troubleshooting

| Problem                        | Cause                        | Solution                                               |
| ------------------------------ | ---------------------------- | ------------------------------------------------------ |
| Onboarding never shows         | User has existing data       | Clear `tempo_onboarding` from localStorage             |
| Step doesn't activate          | Prerequisites not met        | Check `prerequisites` array in config                  |
| Walkthrough prompt not showing | Group already offered        | Check `groupWalkthroughs` in persisted state           |
| Milestone toast not firing     | `lastMilestoneCheck` stale   | Provider compares current vs previous milestone values |
| Spotlight can't find element   | Missing `data-onboarding-id` | Add attribute to target element                        |
