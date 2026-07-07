# Nurture Implementation Plan

> Detailed task breakdown with priorities, dependencies, and acceptance criteria.

---

## Phase Overview

| Phase     | Focus         | Duration     | Dependencies |
| --------- | ------------- | ------------ | ------------ |
| 1         | Foundation    | 3 days       | None         |
| 2         | Core Features | 4 days       | Phase 1      |
| 3         | Web-Specific  | 3 days       | Phase 1      |
| 4         | Gamification  | 3 days       | Phase 1      |
| 5         | UI Components | 10 days      | All phases   |
| **Total** |               | **~4 weeks** |              |

---

## Phase 1: Foundation (HIGH Priority)

### Task 1.1: Create Zod Schema

**File**: `src/schemas/nurture.schema.ts`
**Effort**: 1 day
**Dependencies**: None

**Acceptance Criteria**:

- [ ] All enums defined (RelationshipType, FamilyTier, ConnectionOrigin, etc.)
- [ ] Contact schema with all fields from original + new web fields
- [ ] Interaction schema with recurringPatternId support
- [ ] RankingSession schema with serializable algorithm state
- [ ] Comparison schema linked to sessions
- [ ] Volition schema with modal configuration
- [ ] Badge schema with unlock tracking
- [ ] RecurringPattern schema (NEW)
- [ ] ImportSource schema (NEW)
- [ ] UserSettings schema
- [ ] DashboardSummary schema
- [ ] NurtureStorage root schema
- [ ] All input types for CRUD operations
- [ ] Exports for all types

**Reference**: `src/schemas/ledger.schema.ts` (1172 lines)

---

### Task 1.2: Create localStorage Service

**File**: `src/components/nurture/services/nurture.service.ts`
**Effort**: 2 days
**Dependencies**: Task 1.1

**Acceptance Criteria**:

- [ ] `STORAGE_KEY = 'nurture_data'`
- [ ] `loadStorage()` with Zod validation and migration
- [ ] `saveStorage()` with backup pattern
- [ ] Contact CRUD: `addContact`, `updateContact`, `deleteContact`, `getContact`, `getContactsByLayer`
- [ ] Interaction CRUD: `addInteraction`, `getInteractionsForContact`, `getRecentInteractions`
- [ ] RankingSession CRUD: `createSession`, `updateSession`, `getActiveSession`, `completeSession`
- [ ] Comparison: `addComparison`, `getComparisonsForSession`
- [ ] Volition CRUD: `activateVolition`, `updateProgress`, `getActiveVolitions`
- [ ] Badge: `unlockBadge`, `getBadges`
- [ ] RecurringPattern CRUD (NEW)
- [ ] ImportSource tracking (NEW)
- [ ] Dashboard summary caching
- [ ] Migration support (version upgrades)
- [ ] Backup before destructive operations
- [ ] **NEVER silently delete user data** (per AGENTS.md)
- [ ] Use TaCo logger (`logger.create('nurture')`)

**Reference**: `src/components/tempo/ledger/services/ledger.service.ts` (1700+ lines)

---

## Phase 2: Core Logic (HIGH Priority)

### Task 2.1: Port Dunbar Calculator

**File**: `src/components/nurture/services/dunbar-calculator.ts`
**Effort**: 0.5 days
**Dependencies**: Task 1.1

**Acceptance Criteria**:

- [ ] `LAYER_THRESHOLDS` constant with correct capacities
- [ ] `calculateInteractionScore(contact)` adapted for manual data
- [ ] `calculateDunbarLayers(contacts)` with bump algorithms
- [ ] Family tier bumps (Nuclear → Layer 0-1, etc.)
- [ ] Quality rating bumps
- [ ] Smart redistribution for Layer 5 overcrowding
- [ ] `analyzeNetworkHealth(contacts)` with recommendations
- [ ] Replace `console.log` with TaCo logger
- [ ] Remove references to callCount/smsCount auto-detection
- [ ] TypeScript strict types

**Source**: `temp/nurture-refactor-1.2/services/dunbarCalculator.ts` (413 lines)

---

### Task 2.2: Port Ranking Algorithm

**File**: `src/components/nurture/services/ranking-algorithm.ts`
**Effort**: 1 day
**Dependencies**: Task 1.1

**Acceptance Criteria**:

- [ ] `RankingState` interface with serializable algorithm state
- [ ] `initializeRanking(contacts, violatedLayer, capacity)`
- [ ] `getNextPair(state)` with merge sort implementation
- [ ] `recordComparison(state, contactAId, contactBId, result)`
- [ ] `hasTransitiveResult(state, aId, bId)` for skipping
- [ ] `finalizeRanking(state)`
- [ ] `detectContradiction(state, aId, bId, chosenId)`
- [ ] `calculateProgress(state)` percentage
- [ ] `estimateTimeRemaining(state, avgResponseTime)`
- [ ] Swiss tournament fallback for >50 contacts
- [ ] Serializable state for session persistence
- [ ] Replace console.log with TaCo logger
- [ ] TypeScript strict types

**Source**: `temp/nurture-refactor-1.2/services/rankingAlgorithm.ts` (436 lines)

---

### Task 2.3: Port Question Bank

**File**: `src/components/nurture/services/question-bank.ts`
**Effort**: 0.5 days
**Dependencies**: None

**Acceptance Criteria**:

- [ ] `Question` interface with id, text, category, crossCategoryFriendly
- [ ] `QUESTION_BANK` array with all 29 questions
- [ ] 8 categories: emergency, time, emotional, reciprocity, loyalty, intent, energy, trust
- [ ] `getRotatedQuestion(index, seed, usedIds)` with category rotation
- [ ] `getRandomQuestion(seed, excludeIds)` with LCG randomization
- [ ] `getCrossCategoryQuestion(index, seed, usedIds)`
- [ ] `getQuestionStats(usedIds)` for analytics
- [ ] TypeScript strict types

**Source**: `temp/nurture-refactor-1.2/services/questionBank.ts` (337 lines)

---

### Task 2.4: Port Layer Reallocation

**File**: `src/components/nurture/services/layer-reallocation.ts`
**Effort**: 0.5 days
**Dependencies**: Task 1.1

**Acceptance Criteria**:

- [ ] `LayerReallocationResult` interface
- [ ] `ContactUpdate` interface for tracking changes
- [ ] `reallocateContacts(rankedIds, contacts, layer, capacity, layerName)`
- [ ] Respect `lockedLayer` and `manualLayerOverride`
- [ ] `generateReallocationSummary(result)` user-friendly text
- [ ] `getContactsToMove(rankedIds, contacts, capacity)` preview
- [ ] `validateReallocation(rankedIds, capacity, layer)` sanity checks
- [ ] `LayerReallocationAnalytics` interface
- [ ] `trackLayerReallocation(...)` analytics event
- [ ] Replace console.log with TaCo logger
- [ ] TypeScript strict types

**Source**: `temp/nurture-refactor-1.2/services/layerReallocation.ts` (257 lines)

---

## Phase 3: Web-Specific Features (HIGH Priority)

### Task 3.1: Create Contact Import Service

**File**: `src/components/nurture/services/contact-import.ts`
**Effort**: 2 days
**Dependencies**: Task 1.1

**Acceptance Criteria**:

- [ ] `ImportSourceType` enum
- [ ] `parseVCard(content: string): ContactInput[]`
- [ ] `parseCSV(content: string, mapping?: ColumnMapping): ContactInput[]`
- [ ] `parseLinkedInCSV(content: string): ContactInput[]`
- [ ] `normalizePhone(phone: string): string` for deduplication
- [ ] `findDuplicates(newContact, existingContacts): Contact[]`
- [ ] `stringSimilarity(a, b): number` for fuzzy name matching
- [ ] `importContacts(contacts: ContactInput[], source: ImportSourceType): ImportResult`
- [ ] Handle multi-value fields (multiple phones/emails)
- [ ] Support vCard 3.0 and 4.0 formats
- [ ] Auto-detect CSV delimiter
- [ ] Column mapping for non-standard CSV headers
- [ ] Progress callback for large imports
- [ ] Error handling for malformed files
- [ ] TypeScript strict types

**External Dependencies**:

- Consider `vcard-parser` npm package or implement basic parser
- Consider `papaparse` for CSV parsing or use native

---

### Task 3.2: Create Recurring Patterns Service

**File**: `src/components/nurture/services/recurring-patterns.ts`
**Effort**: 1 day
**Dependencies**: Task 1.1, Task 1.2

**Acceptance Criteria**:

- [ ] `RecurringPattern` type from schema
- [ ] `createPattern(input: CreatePatternInput): RecurringPattern`
- [ ] `updatePattern(id, updates): RecurringPattern`
- [ ] `deletePattern(id): void`
- [ ] `getActivePatterns(): RecurringPattern[]`
- [ ] `getPatternById(id): RecurringPattern | undefined`
- [ ] `logPatternInteraction(patternId, date, notes?, qualityOverrides?): Interaction[]`
- [ ] `calculateNextOccurrence(pattern): string` (ISO date)
- [ ] `getDuePatterns(): RecurringPattern[]` patterns due today
- [ ] `suggestPatterns(interactions): PatternSuggestion[]` based on history
- [ ] TypeScript strict types

---

## Phase 4: Gamification (MEDIUM Priority)

### Task 4.1: Port Volition Manager

**File**: `src/components/nurture/services/volition-manager.ts`
**Effort**: 1.5 days
**Dependencies**: Task 1.1, Task 1.2

**Acceptance Criteria**:

- [ ] `VOLITION_PRESETS` constant with 6 preset volitions
- [ ] `BADGE_DEFINITIONS` constant with 12 badges
- [ ] `activateVolition(volitionId): Volition`
- [ ] `pauseVolition(volitionId): Volition`
- [ ] `completeVolitionTask(volitionId): { volition: Volition, badgeUnlocked?: Badge }`
- [ ] `getActiveVolitions(): Volition[]`
- [ ] `getVolitionProgress(volitionId): { current, target, percentage }`
- [ ] `updateStreak(volitionId): Volition` handle streak logic
- [ ] `checkBadgeUnlock(volitionId): Badge | null`
- [ ] `unlockBadge(badgeId): Badge`
- [ ] `getBadges(): Badge[]`
- [ ] `getUnlockedBadges(): Badge[]`
- [ ] `getTodayProgress(): { completed, total }`
- [ ] TypeScript strict types

**Source**: `temp/nurture-refactor-1.2/services/volitionManager.ts` (532 lines)

---

## Phase 5: UI Components (MEDIUM Priority)

### Task 5.1: Dashboard Component

**File**: `src/components/nurture/Dashboard.tsx`
**Effort**: 2 days
**Dependencies**: All services

**Acceptance Criteria**:

- [ ] Layer summary cards (counts per layer)
- [ ] Layer violation warnings
- [ ] Unsorted contacts indicator
- [ ] Active volition progress
- [ ] Recent interactions list
- [ ] Quick actions (Log, Sort, Rank)
- [ ] Responsive layout (mobile/desktop)
- [ ] Use TaCo design tokens
- [ ] SolidJS reactivity (signals, not React hooks)

---

### Task 5.2: Layer View Component

**File**: `src/components/nurture/LayerView.tsx`
**Effort**: 1.5 days
**Dependencies**: nurture.service.ts

**Acceptance Criteria**:

- [ ] List contacts in selected layer
- [ ] Sort by: name, last interaction, quality
- [ ] Filter by: family, friends, business
- [ ] Contact card with key info
- [ ] Tap to view details
- [ ] Infinite scroll or pagination
- [ ] Empty state

---

### Task 5.3: Contact Detail Component

**File**: `src/components/nurture/ContactDetail.tsx`
**Effort**: 1.5 days
**Dependencies**: nurture.service.ts

**Acceptance Criteria**:

- [ ] Full contact info display
- [ ] Edit mode
- [ ] Interaction history
- [ ] Layer assignment (with override toggle)
- [ ] Tags/notes
- [ ] Quick log button
- [ ] Delete with confirmation

---

### Task 5.4: Quick Sort Modal

**File**: `src/components/nurture/QuickSortModal.tsx`
**Effort**: 1.5 days
**Dependencies**: nurture.service.ts

**Acceptance Criteria**:

- [ ] Show unsorted contact
- [ ] One-tap categorization (Family/Friend/Business)
- [ ] Family tier selection
- [ ] Connection origin selection
- [ ] Hide to Graveyard option
- [ ] Skip option
- [ ] Progress indicator
- [ ] Batch navigation

---

### Task 5.5: Would You Rather Modal

**File**: `src/components/nurture/WouldYouRatherModal.tsx`
**Effort**: 2 days
**Dependencies**: ranking-algorithm.ts, question-bank.ts

**Acceptance Criteria**:

- [ ] Display two contacts side-by-side
- [ ] Question from bank
- [ ] Tap to choose
- [ ] Skip option
- [ ] Progress indicator
- [ ] Time estimation
- [ ] Contradiction feedback
- [ ] Session pause/resume
- [ ] Results summary

---

### Task 5.6: Interaction Log Modal

**File**: `src/components/nurture/InteractionLogModal.tsx`
**Effort**: 1 day
**Dependencies**: nurture.service.ts, recurring-patterns.ts

**Acceptance Criteria**:

- [ ] Contact autocomplete
- [ ] Interaction type selection
- [ ] Date/time picker
- [ ] Quality rating (1-5 stars)
- [ ] Notes field
- [ ] Pattern quick-select
- [ ] Save/cancel

---

### Task 5.7: Import Wizard Component

**File**: `src/components/nurture/ImportWizard.tsx`
**Effort**: 2 days
**Dependencies**: contact-import.ts

**Acceptance Criteria**:

- [ ] Step 1: Source selection
- [ ] Step 2: File upload / Google OAuth
- [ ] Step 3: Preview & column mapping
- [ ] Step 4: Duplicate resolution
- [ ] Step 5: Import progress
- [ ] Error handling
- [ ] Success summary

---

## File Structure Summary

```
src/
├── schemas/
│   └── nurture.schema.ts           # Task 1.1
│
└── components/
    └── nurture/
        ├── services/
        │   ├── nurture.service.ts      # Task 1.2
        │   ├── dunbar-calculator.ts    # Task 2.1
        │   ├── ranking-algorithm.ts    # Task 2.2
        │   ├── question-bank.ts        # Task 2.3
        │   ├── layer-reallocation.ts   # Task 2.4
        │   ├── contact-import.ts       # Task 3.1
        │   ├── recurring-patterns.ts   # Task 3.2
        │   └── volition-manager.ts     # Task 4.1
        │
        ├── Dashboard.tsx               # Task 5.1
        ├── LayerView.tsx               # Task 5.2
        ├── ContactDetail.tsx           # Task 5.3
        ├── QuickSortModal.tsx          # Task 5.4
        ├── WouldYouRatherModal.tsx     # Task 5.5
        ├── InteractionLogModal.tsx     # Task 5.6
        └── ImportWizard.tsx            # Task 5.7
```

---

## Definition of Done (All Tasks)

- [ ] TypeScript strict mode passes
- [ ] ESLint passes (no console.log, use TaCo logger)
- [ ] Prettier formatted
- [ ] Unit tests for pure logic functions
- [ ] No destructured props in SolidJS components
- [ ] Follows TaCo design patterns
- [ ] User data protection (backup before destructive ops)
- [ ] Documentation updated if needed

---

## Risk Mitigation

| Risk                                   | Mitigation                                       |
| -------------------------------------- | ------------------------------------------------ |
| Large file imports crash browser       | Chunked processing with progress                 |
| localStorage size limit (5MB)          | Monitor size, IndexedDB fallback plan            |
| Complex merge sort state serialization | Thorough testing, fallback to restart            |
| Google OAuth complexity                | Server-side token exchange, clear error handling |
| User expects auto-detection            | Clear onboarding, recurring patterns feature     |
