# Nurture Feature Migration Map

> Feature-by-feature status tracking for the Expo → TaCo migration.

---

## Legend

| Status  | Meaning                                |
| ------- | -------------------------------------- |
| PORT    | Direct port from original (pure logic) |
| ADAPT   | Requires modification for web          |
| NEW     | New feature for web platform           |
| DROP    | Not applicable to web                  |
| PENDING | Not yet assessed                       |

---

## Core Features

### Dunbar Layer System

| Feature                       | Status | Source                        | Target                 | Notes                          |
| ----------------------------- | ------ | ----------------------------- | ---------------------- | ------------------------------ |
| 6-layer classification        | PORT   | `dunbarCalculator.ts`         | `dunbar-calculator.ts` | Pure algorithm                 |
| Layer thresholds              | PORT   | `LAYER_THRESHOLDS` const      | Same                   | 5/15/50/150/500/1500           |
| Interaction score calculation | ADAPT  | `calculateInteractionScore()` | Same                   | Remove call/SMS auto-counts    |
| Family tier bumps             | PORT   | `contactsWithBumps` logic     | Same                   | Nuclear/Secondary/Tertiary     |
| Quality rating bumps          | PORT   | Same                          | Same                   | Manual quality signals         |
| Layer redistribution          | PORT   | `SMART REDISTRIBUTION`        | Same                   | Prevent Layer 5 overcrowding   |
| Network health analysis       | PORT   | `analyzeNetworkHealth()`      | Same                   | Balance score, recommendations |

### Contact Management

| Feature                   | Status | Source          | Target               | Notes                     |
| ------------------------- | ------ | --------------- | -------------------- | ------------------------- |
| Contact CRUD              | ADAPT  | Jazz CoValues   | localStorage service | Different storage API     |
| Contact search            | NEW    | N/A             | Search component     | Fuzzy match by name       |
| Contact import (device)   | DROP   | `expo-contacts` | N/A                  | No native contact access  |
| Contact import (vCard)    | NEW    | N/A             | `contact-import.ts`  | Parse .vcf files          |
| Contact import (CSV)      | NEW    | N/A             | `contact-import.ts`  | Parse CSV exports         |
| Contact import (Google)   | NEW    | N/A             | `contact-import.ts`  | OAuth + People API        |
| Contact import (LinkedIn) | NEW    | N/A             | `contact-import.ts`  | Parse LinkedIn export     |
| Duplicate detection       | NEW    | N/A             | `contact-import.ts`  | Match by name/email/phone |
| Contact photos            | ADAPT  | Device photos   | URL/upload           | Different storage         |

### Interaction Logging

| Feature                | Status | Source               | Target                  | Notes                                                       |
| ---------------------- | ------ | -------------------- | ----------------------- | ----------------------------------------------------------- |
| Manual interaction log | PORT   | `Interaction` schema | Same                    | Core feature                                                |
| Auto call detection    | DROP   | `expo-call-log`      | N/A                     | Not available on web                                        |
| Auto SMS detection     | DROP   | `expo-sms`           | N/A                     | Not available on web                                        |
| Quality rating (1-5)   | PORT   | Same                 | Same                    | Required field                                              |
| Interaction types      | PORT   | 7 types              | Same                    | face-to-face, call, text, video, email, social-media, other |
| Platform tracking      | PORT   | `platform` field     | Same                    | WhatsApp, Zoom, etc.                                        |
| Location tracking      | PORT   | `location` field     | Same                    | Optional text field                                         |
| Recurring patterns     | NEW    | N/A                  | `recurring-patterns.ts` | CRITICAL for web UX                                         |

### Tend Garden (Quick Sort)

| Feature                | Status | Source                  | Target            | Notes                     |
| ---------------------- | ------ | ----------------------- | ----------------- | ------------------------- |
| Quick sort modal       | ADAPT  | `QuickSortModal.tsx`    | SolidJS component | UI rewrite                |
| Sort status tracking   | PORT   | `quickSortStatus` field | Same              | not_sorted/sorted/hidden  |
| One-tap categorization | PORT   | Same UX                 | Same              | Family/Friend/Business    |
| Hide to Graveyard      | PORT   | Same                    | Same              | Soft delete               |
| Batch processing       | PORT   | Same                    | Same              | Process multiple contacts |

### Would You Rather (Ranking)

| Feature                 | Status | Source                    | Target                 | Notes                      |
| ----------------------- | ------ | ------------------------- | ---------------------- | -------------------------- |
| Pairwise comparisons    | PORT   | `rankingAlgorithm.ts`     | `ranking-algorithm.ts` | Pure algorithm             |
| Merge sort algorithm    | PORT   | Same                      | Same                   | O(n log n) optimal         |
| Swiss tournament (>50)  | PORT   | Same                      | Same                   | For large lists            |
| Transitive inference    | PORT   | `hasTransitiveResult()`   | Same                   | Skip known comparisons     |
| Question bank           | PORT   | `questionBank.ts`         | `question-bank.ts`     | 29 questions, 8 categories |
| Question rotation       | PORT   | `getRotatedQuestion()`    | Same                   | Seeded randomization       |
| Contradiction detection | PORT   | `detectContradiction()`   | Same                   | Direct contradictions only |
| Session persistence     | ADAPT  | Jazz auto-sync            | localStorage           | Manual save                |
| Session resumability    | PORT   | Same                      | Same                   | Save after each comparison |
| Progress tracking       | PORT   | Same                      | Same                   | Completion percentage      |
| Time estimation         | PORT   | `estimateTimeRemaining()` | Same                   | Based on avg response time |

### Layer Reallocation

| Feature                   | Status | Source                          | Target                  | Notes                      |
| ------------------------- | ------ | ------------------------------- | ----------------------- | -------------------------- |
| Post-ranking reallocation | PORT   | `layerReallocation.ts`          | `layer-reallocation.ts` | Pure algorithm             |
| Capacity enforcement      | PORT   | Same                            | Same                    | Top N stay, rest move down |
| Locked layer respect      | PORT   | Same                            | Same                    | Manual overrides honored   |
| Reallocation summary      | PORT   | `generateReallocationSummary()` | Same                    | User-friendly text         |
| Analytics tracking        | ADAPT  | Console logs                    | TaCo logger             | Use logger namespace       |

### Volitions (Quests)

| Feature              | Status | Source             | Target        | Notes                    |
| -------------------- | ------ | ------------------ | ------------- | ------------------------ |
| Volition CRUD        | ADAPT  | Jazz               | localStorage  | Different storage        |
| Volition presets     | PORT   | `VOLITION_PRESETS` | Same          | 6 preset quests          |
| Daily targets        | PORT   | Same               | Same          | Tasks per day            |
| Total targets        | PORT   | Same               | Same          | Overall goal             |
| Streak tracking      | PORT   | Same               | Same          | Consecutive days         |
| Progress calculation | PORT   | Same               | Same          | currentProgress / target |
| Daily modal triggers | ADAPT  | Same               | Browser modal | Native vs web modal      |

### Badges (Achievements)

| Feature           | Status | Source              | Target | Notes                  |
| ----------------- | ------ | ------------------- | ------ | ---------------------- |
| Badge definitions | PORT   | `BADGE_DEFINITIONS` | Same   | 12 badges              |
| Badge unlocking   | PORT   | Same                | Same   | Based on requirements  |
| Completion badges | PORT   | Same                | Same   | Milestone achievements |
| Streak badges     | PORT   | Same                | Same   | 7/30/365 day streaks   |
| Action badges     | PORT   | Same                | Same   | Relationship actions   |
| Quality badges    | PORT   | Same                | Same   | Data quality           |
| Feature unlocks   | PORT   | Same                | Same   | Badges unlock features |

### Dashboard

| Feature              | Status | Source             | Target | Notes                       |
| -------------------- | ------ | ------------------ | ------ | --------------------------- |
| Layer summary counts | PORT   | `DashboardSummary` | Same   | Pre-computed for perf       |
| Unsorted count       | PORT   | Same               | Same   | Contacts needing Quick Sort |
| Layer violations     | PORT   | Same               | Same   | Detect overcrowded layers   |
| Action suggestions   | ADAPT  | Algorithm-based    | Same   | Based on manual data now    |
| Weekly insights      | PORT   | Same               | Same   | Interaction patterns        |

---

## UI Components

| Component              | Status | Source                    | Target  | Notes              |
| ---------------------- | ------ | ------------------------- | ------- | ------------------ |
| Dashboard screen       | ADAPT  | `dashboard.tsx`           | SolidJS | Full rewrite       |
| Layer list view        | ADAPT  | Various                   | SolidJS | New component      |
| Contact detail         | ADAPT  | Various                   | SolidJS | New component      |
| Quick Sort modal       | ADAPT  | `QuickSortModal.tsx`      | SolidJS | UI rewrite         |
| Would You Rather modal | ADAPT  | `WouldYouRatherModal.tsx` | SolidJS | UI rewrite         |
| Interaction log modal  | NEW    | N/A                       | SolidJS | Quick-log anywhere |
| Import wizard          | NEW    | N/A                       | SolidJS | Multi-step import  |
| Settings screen        | ADAPT  | Various                   | SolidJS | New component      |

---

## Settings & Configuration

| Feature               | Status | Source               | Target                | Notes                       |
| --------------------- | ------ | -------------------- | --------------------- | --------------------------- |
| Notification settings | ADAPT  | Native push          | Web Push API          | Browser notifications       |
| Dark mode             | PORT   | `UserSettings`       | TaCo theme            | Use existing theme system   |
| Check-in reminders    | ADAPT  | Native notifications | Browser notifications | Service worker              |
| Weekly review day     | PORT   | Same                 | Same                  | Day preference              |
| Privacy level         | ADAPT  | Same                 | Same                  | May need rethinking for web |
| Contacts per page     | PORT   | Same                 | Same                  | Pagination config           |
| Family names          | PORT   | `FamilyNames`        | Same                  | For smart matching          |
| Data sharing consent  | PORT   | Same                 | Same                  | Opt-in for anonymized data  |

---

## Data Mining (DROPPED)

These features relied on native APIs and are **not portable to web**:

| Feature                     | Original Source    | Replacement                         |
| --------------------------- | ------------------ | ----------------------------------- |
| Device contact sync         | `expo-contacts`    | Import wizard                       |
| Call log mining             | `expo-call-log`    | Manual logging + recurring patterns |
| SMS mining                  | `expo-sms`         | Manual logging + recurring patterns |
| Contact frequency detection | Auto from call/SMS | Manual input                        |
| Reciprocity calculation     | Auto from call/SMS | Estimated from manual logs          |
| Response time tracking      | Auto from SMS      | Not available                       |

---

## New Web Features

| Feature                    | Priority | Description                                      |
| -------------------------- | -------- | ------------------------------------------------ |
| Contact Import Wizard      | HIGH     | vCard, CSV, Google, LinkedIn import              |
| Recurring Patterns         | HIGH     | "Tuesday Soccer" - log multiple contacts at once |
| Browser Push Notifications | MEDIUM   | Check-in reminders                               |
| Keyboard Shortcuts         | LOW      | Power user navigation                            |
| Export/Backup              | MEDIUM   | Download all data as JSON                        |
| PWA Support                | MEDIUM   | Install as app, offline access                   |

---

## Migration Complexity Assessment

| Category            | Files | Complexity | Effort   |
| ------------------- | ----- | ---------- | -------- |
| Schemas             | 1     | LOW        | 1 day    |
| Storage Service     | 1     | MEDIUM     | 2 days   |
| Pure Logic Services | 5     | LOW        | 2 days   |
| New Web Services    | 2     | HIGH       | 3 days   |
| UI Components       | 10+   | HIGH       | 2 weeks  |
| **Total**           | ~20   | -          | ~3 weeks |

---

## Dependencies

### Implementation Order

```
1. nurture.schema.ts (foundation)
   │
   ├── 2. nurture.service.ts (depends on schema)
   │
   ├── 3. dunbar-calculator.ts (pure logic, no deps)
   │
   ├── 4. ranking-algorithm.ts (pure logic, no deps)
   │
   ├── 5. question-bank.ts (pure data, no deps)
   │
   ├── 6. layer-reallocation.ts (depends on Contact type)
   │
   ├── 7. volition-manager.ts (depends on Volition/Badge types)
   │
   ├── 8. contact-import.ts (depends on Contact type)
   │
   └── 9. recurring-patterns.ts (depends on Interaction type)
```

### External Dependencies

| Dependency        | Purpose           | Already in TaCo?              |
| ----------------- | ----------------- | ----------------------------- |
| `zod`             | Schema validation | Yes                           |
| `solid-js`        | UI framework      | Yes                           |
| `@solidjs/router` | Navigation        | Yes                           |
| `vcard-parser`    | vCard import      | No (need to add or implement) |
| `papaparse`       | CSV parsing       | No (need to add)              |
| Google People API | Contact import    | No (need OAuth setup)         |
