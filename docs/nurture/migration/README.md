# Nurture Migration: Expo/Jazz → TACo/SolidJS

> **Status**: Planning Complete | Implementation Pending
> **Last Updated**: January 2026

## Overview

Nurture is a relationship cultivation app based on Dunbar's Number theory. This document tracks the migration from the original Expo/React Native + Jazz stack to the TaCo ecosystem (SolidJS web application).

### What is Nurture?

Nurture helps users organize their relationships into 6 Dunbar layers:

- **Layer 0**: Loved Ones (5 people)
- **Layer 1**: Inner Circle (15 people)
- **Layer 2**: Clan (50 people)
- **Layer 3**: Tribe (150 people)
- **Layer 4**: Acquaintances (500 people)
- **Layer 5**: Social Nebula (1500 people)
- **Hidden**: Graveyard (archived contacts)

### Core Philosophy

From the original CORE_TENETS.md:

1. **Intentional Cultivation** - Quality over quantity in relationships
2. **Privacy First** - User data stays local
3. **Gamified Progress** - Volitions (quests) and badges for engagement
4. **Data-Driven Insights** - Understand your relationship patterns

---

## Migration Documents

| Document                                           | Description                                     |
| -------------------------------------------------- | ----------------------------------------------- |
| [TECH_SPEC.md](./TECH_SPEC.md)                     | Architecture comparison and technical decisions |
| [SCHEMA_MIGRATION.md](./SCHEMA_MIGRATION.md)       | Jazz → Zod schema mapping                       |
| [FEATURE_MAP.md](./FEATURE_MAP.md)                 | Feature-by-feature migration status             |
| [BROWSER_FEATURES.md](./BROWSER_FEATURES.md)       | New web-specific features                       |
| [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) | Task breakdown and priorities                   |
| [DECISIONS.md](./DECISIONS.md)                     | Key decisions and open questions                |

---

## Critical Challenge: No Native APIs

The original Nurture app relied heavily on mobile-native APIs:

- **expo-contacts**: Read device contacts
- **expo-call-log**: Detect calls automatically
- **expo-sms**: Detect SMS messages

**These APIs do not exist on the web.** The migration requires:

1. **Contact Import Wizard** - Manual import via vCard, CSV, Google Contacts OAuth
2. **Manual Interaction Logging** - Primary data source (was secondary before)
3. **Recurring Patterns** - Reduce friction for regular interactions
4. **Push Notifications** - Browser-based reminders for check-ins

---

## Quick Start for Developers

### Source Files (Original)

```
temp/nurture-refactor-1.2/
├── jazz/
│   ├── schema.ts          # Jazz CoValue models
│   └── harvestSchema.ts   # Volition/quest schemas
├── services/
│   ├── dunbarCalculator.ts    # Layer assignment
│   ├── rankingAlgorithm.ts    # Merge sort ranking
│   ├── questionBank.ts        # Would You Rather questions
│   ├── layerReallocation.ts   # Layer violation resolution
│   ├── volitionManager.ts     # Quest/badge management
│   └── dataMining.ts          # Native API mining (NOT PORTABLE)
└── components/
    └── relationships/
        ├── QuickSortModal.tsx      # Tend Garden UI
        └── WouldYouRatherModal.tsx # Ranking UI
```

### Target Files (TaCo)

```
src/
├── schemas/
│   └── nurture.schema.ts       # Zod schemas
└── components/
    └── nurture/
        └── services/
            ├── nurture.service.ts     # localStorage CRUD
            ├── dunbar-calculator.ts   # Port from original
            ├── ranking-algorithm.ts   # Port from original
            ├── question-bank.ts       # Port from original
            ├── layer-reallocation.ts  # Port from original
            ├── volition-manager.ts    # Port from original
            ├── contact-import.ts      # NEW: Import wizard
            └── recurring-patterns.ts  # NEW: Reduce friction
```

---

## Implementation Priority

### Phase 1: Foundation (HIGH)

1. `nurture.schema.ts` - Zod schemas
2. `nurture.service.ts` - localStorage service
3. `dunbar-calculator.ts` - Core algorithm
4. `ranking-algorithm.ts` - Comparison system

### Phase 2: Features (HIGH)

5. `contact-import.ts` - Import wizard (CRITICAL for web)
6. `recurring-patterns.ts` - Reduce manual logging friction

### Phase 3: Gamification (MEDIUM)

7. `question-bank.ts` - Would You Rather
8. `layer-reallocation.ts` - Violation resolution
9. `volition-manager.ts` - Quests/badges

### Phase 4: UI Components (MEDIUM)

10. Dashboard component
11. Layer view component
12. Contact detail component
13. Quick Sort modal
14. Would You Rather modal
15. Interaction logging modal

---

## Related TaCo Patterns

Reference these existing implementations:

- **Schema**: `src/schemas/ledger.schema.ts` (1172 lines)
- **Service**: `src/components/tempo/ledger/services/ledger.service.ts` (1700+ lines)
- **Backup**: See ledger.service.ts for backup/migration patterns

---

## Contact

Questions about this migration? Check [DECISIONS.md](./DECISIONS.md) for open questions and assumed defaults.
