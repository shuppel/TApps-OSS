# Documentation Protocol: Context Map, Maintenance, RAG Optimization

## Documentation Context Map

This section defines the documentation graph for AI agents. **AGENTS.md is the root node** - all other docs are referenced from here.

### Node Types

| Type          | Description                                           | Mutability                  |
| ------------- | ----------------------------------------------------- | --------------------------- |
| **Root**      | AGENTS.md - primary AI context                        | Update frequently           |
| **Core**      | System-critical patterns and architecture             | Update with features        |
| **Reference** | Deep-dive guides for specific topics                  | Update as needed            |
| **Static**    | `context_engineering/*` - historical design decisions | **Read-only**               |
| **Legal**     | `public/*.md` - terms and policies                    | Update with product changes |

### Documentation Nodes

```
AGENTS.md (ROOT)
│
├─► Core System Docs
│   ├── docs/core/TESTING.md ............... Test patterns, Vitest setup
│   ├── docs/core/FEATURE_GATING.md ........ Paywall & subscription checks
│   ├── docs/core/ONBOARDING.md ............ Onboarding system overview
│   ├── docs/core/SYNC_ARCHITECTURE.md ..... Multi-device sync + TACoSync Platform
│   ├── docs/core/ENCRYPTION.md ............ Data security patterns
│   ├── docs/core/GRID_SYSTEM.md .......... Grid system API & layout library
│   └── docs/product/PRDs/TACO_WASM_V130.md  WASM-First Internal Platform (v1.3.0)
│
├─► Data Models
│   ├── docs/design/DATA_MODEL.md .......... Tempo entity relationships
│   ├── docs/tenure/DATA_MODEL.md .......... Tenure entity relationships
│   └── docs/braingate/DATA_MODEL.md ....... BrainGate entities
│
├─► Branding
│   └── docs/branding/COLOR_PALETTES.md .... App color systems
│
├─► Operations
│   ├── docs/operations/DATABASE_SETUP.md .. D1 schema & migrations
│   └── docs/operations/SECRETS_REFERENCE.md Environment variables
│
├─► Tempo
│   ├── docs/tempo/VISION.md ............... Philosophy & goals
│   └── docs/tempo/SYNC_INTEGRATION.md ..... Sync implementation
│
├─► Tenure
│   ├── docs/tenure/VISION.md .............. Philosophy & goals
│   ├── docs/tenure/DATA_MODEL.md .......... Entity relationships
│   └── docs/tenure/SYNC_INTEGRATION.md .... Sync implementation
│
├─► BrainGate (Browser Extension)
│   ├── docs/braingate/VISION.md ........... Philosophy & goals
│   ├── docs/braingate/SYNC_INTEGRATION.md . Extension sync protocol
│   └── docs/braingate/DATA_MODEL.md ....... Extension entities
│
├─► Nurture
│   └── docs/nurture/migration/README.md ... Migration plan
│
├─► Build Guides
│   ├── docs/build/gradual-onboarding.md ... Onboarding implementation reference
│   └── docs/product/buildbooks/v1.3.0-WASM/ WASM v1.3.0 implementation buildbook
│
├─► Developer Guides (Root Level)
│   ├── DEVELOPER_SETUP.md ................. Environment setup
│   └── CONTRIBUTING.md .................... Git workflow, PR process
│
├─► Static Context (READ-ONLY)
│   └── docs/context_engineering/
│       ├── development/ARCHITECTURE.md .... System architecture
│       ├── development/DEVELOPMENT.md ..... Dev workflow
│       └── design/DESIGN_SYSTEM.md ........ UI component specs
│
└─► Legal (Update with product)
    ├── public/terms-of-service.md ......... ToS
    └── public/privacy-policy.md ........... Privacy policy
```

### Edge Relationships

| From                             | To                                      | Relationship           |
| -------------------------------- | --------------------------------------- | ---------------------- |
| AGENTS.md                        | docs/core/\*                            | Primary reference      |
| AGENTS.md                        | docs/design/DATA_MODEL.md               | Tempo entities         |
| AGENTS.md                        | docs/tenure/DATA_MODEL.md               | Tenure entities        |
| docs/core/SYNC_ARCHITECTURE.md   | docs/tempo/SYNC_INTEGRATION.md          | App-specific sync      |
| docs/core/SYNC_ARCHITECTURE.md   | docs/tenure/SYNC_INTEGRATION.md         | App-specific sync      |
| docs/core/SYNC_ARCHITECTURE.md   | docs/braingate/SYNC_INTEGRATION.md      | Extension sync         |
| docs/core/FEATURE_GATING.md      | docs/core/billing/STRIPE_INTEGRATION.md | Backend billing        |
| docs/design/DATA_MODEL.md        | src/schemas/\*.ts                       | Schema implementations |
| docs/tenure/DATA_MODEL.md        | src/schemas/pipeline.schema.ts          | Prospect entities      |
| docs/core/ONBOARDING.md          | docs/build/gradual-onboarding.md        | Build guide            |
| docs/build/gradual-onboarding.md | src/lib/onboarding/                     | Engine implementation  |
| docs/build/gradual-onboarding.md | src/components/\*/onboarding/           | App implementations    |
| DEVELOPER_SETUP.md               | docs/operations/DATABASE_SETUP.md       | DB setup details       |

### When to Update Each Node

| Trigger                  | Update These Docs                                                           |
| ------------------------ | --------------------------------------------------------------------------- |
| New localStorage key     | AGENTS.md (User Data Protection table), relevant DATA_MODEL.md              |
| New IndexedDB store      | AGENTS.md (User Data Protection table), SYNC_ARCHITECTURE.md (TACoSync)     |
| New premium feature      | FEATURE_GATING.md, AGENTS.md (Feature Gating section)                       |
| New app added            | AGENTS.md (Project Overview), legal files, create VISION.md + DATA_MODEL.md |
| Schema change            | Relevant DATA_MODEL.md, relevant app sync doc                               |
| New UI component (Tempo) | AGENTS.md (Tempo UI Components section)                                     |
| New layout component     | GRID_SYSTEM.md, AGENTS.md (Grid System section)                             |
| Auth/billing change      | SYNC_ARCHITECTURE.md, FEATURE_GATING.md                                     |
| New sync engine          | SYNC_ARCHITECTURE.md (TACoSync Platform section)                            |

### Documentation Maintenance Protocol

**You are responsible for keeping documentation accurate.** When you make changes that affect documented behavior, update the docs in the same commit.

#### When to Update (Mandatory)

| Code Change                 | Required Doc Update                                          |
| --------------------------- | ------------------------------------------------------------ |
| Add/remove localStorage key | AGENTS.md User Data Protection table                         |
| Add/remove IndexedDB store  | AGENTS.md User Data Protection table, SYNC_ARCHITECTURE.md   |
| Add/change API endpoint     | Relevant SYNC_INTEGRATION.md or API docs                     |
| Add premium feature gate    | FEATURE_GATING.md, AGENTS.md Feature Gating section          |
| Add/modify schema field     | Relevant DATA_MODEL.md, schema JSDoc                         |
| Add/modify local-first UX pattern | AGENTS.md (Local-First UX section)                        |
| Add UI component (Tempo)    | AGENTS.md Tempo UI Components section                        |
| Add layout component        | GRID_SYSTEM.md, AGENTS.md Grid System section                |
| Change auth/billing flow    | SYNC_ARCHITECTURE.md, FEATURE_GATING.md                      |
| Add new app/module          | AGENTS.md Project Overview, create VISION.md + DATA_MODEL.md |
| Add sync engine             | SYNC_ARCHITECTURE.md TACoSync section, engine README         |

#### How to Write RAG-Optimized Documentation

**Goal:** Minimize tokens while maximizing retrieval accuracy. RAG systems chunk documents and match queries to chunks—write so the right chunk gets found.

##### 1. Front-Load Context (Inverted Pyramid)

Put the most important information first. RAG retrieval scores decay with distance from query match.

```markdown
<!-- WRONG - Buries the key info -->

## Session Storage

The session storage system was designed in Q3 2025 to handle...
[3 paragraphs of history]
...sessions are stored in localStorage with key `session-{YYYY-MM-DD}`.

<!-- CORRECT - Key info immediately retrievable -->

## Session Storage

**Key:** `session-{YYYY-MM-DD}` in localStorage
**Schema:** `SessionSchema` in `src/schemas/session.schema.ts`

Sessions store daily focus blocks with tasks and time tracking.
```

##### 2. Use Semantic Headers (Query-Matchable)

Headers should match how developers ask questions.

```markdown
<!-- WRONG - Vague headers -->

## Overview

## Details

## More Information

<!-- CORRECT - Question-shaped headers -->

## How to Add a New Queue Task Field

## Where Sessions Are Stored

## Why Validation Strips Unknown Fields
```

##### 3. Dense Reference Blocks (Scannable Tables)

Tables compress information and enable fast scanning. Prefer tables over prose for reference material.

```markdown
<!-- WRONG - Prose that wastes tokens -->

The tempo_ledger key stores ledger entries. The tempo_queue_tasks key
stores queue tasks. The session keys follow the pattern session-{date}.

<!-- CORRECT - Dense, scannable table -->

| Key                    | Contains       | Schema            |
| ---------------------- | -------------- | ----------------- |
| `tempo_ledger`         | Ledger entries | `LedgerSchema`    |
| `tempo_queue_tasks`    | Queue tasks    | `QueueTaskSchema` |
| `session-{YYYY-MM-DD}` | Daily sessions | `SessionSchema`   |
```

##### 4. Explicit Cross-References (Graph Edges)

Help RAG systems find related documents. Use **See:** prefix for consistency.

```markdown
**See:** `docs/core/SYNC_ARCHITECTURE.md` for encryption details
**See:** `src/schemas/queue.schema.ts` for field definitions
**Implements:** `docs/tenure/DATA_MODEL.md` Prospect entity
```

##### 5. Code Examples with Context Comments

Include file paths and purpose in code blocks so RAG can match implementation queries.

```typescript
// File: src/components/tempo/queue/types.ts
// Purpose: QueueTask interface - add new task fields here
export interface QueueTask {
  id: string;
  title: string;
  // ...
}
```

##### 6. Keyword Anchoring

Include synonyms and related terms that developers might search for.

```markdown
## Queue Task Scheduling

<!-- Keywords: schedule, plan, assign, session planning, task assignment -->

Tasks can be scheduled to sessions using `scheduledSessionId`.
```

#### Anti-Patterns (Never Do)

| Anti-Pattern       | Why It's Bad                           | Fix                                 |
| ------------------ | -------------------------------------- | ----------------------------------- |
| Wall of prose      | Low information density, poor chunking | Use tables, lists, headers          |
| Buried key info    | RAG may not retrieve the right chunk   | Front-load critical facts           |
| Vague headers      | Won't match developer queries          | Use question-shaped headers         |
| Missing file paths | Can't locate implementation            | Always include `src/...` paths      |
| Stale examples     | Misleads agent, causes errors          | Update examples with code changes   |
| Duplicated info    | Inconsistency risk, token waste        | Single source of truth + cross-refs |

#### Document Structure Template

Use this structure for new documentation files:

```markdown
# [Feature/System Name]

> One-line summary for RAG snippet extraction.

**Key files:** `src/path/to/main.ts`, `src/path/to/types.ts`
**Related:** `docs/other/RELATED.md`

## Quick Reference

[Table of most-queried information: keys, schemas, endpoints]

## How It Works

[2-3 paragraphs max - conceptual overview]

## Common Tasks

### How to [Do X]

### How to [Do Y]

## Troubleshooting

| Problem | Cause | Solution |
| ------- | ----- | -------- |
```

#### Validation Checklist

Before committing documentation changes:

- [ ] Headers match likely developer queries
- [ ] Key facts appear in first 100 words of each section
- [ ] All file paths are accurate (verify with glob/grep)
- [ ] Cross-references use `**See:**` prefix
- [ ] Tables used for reference data (not prose)
- [ ] No duplicated information (use cross-refs instead)
- [ ] Code examples include file path comments

---

## Data Model & Entity Relations

**CRITICAL: ONE TASK TYPE, MULTIPLE CONTEXTS**

There is only ONE type of task in TACo: `QueueTask`. It appears in different views (Queue, Session Planning, Composition), but it's the same underlying entity.

**See:** `docs/design/DATA_MODEL.md` - Complete entity relationship diagram and data flow patterns

### Key Constraints

1. **Schema-Interface Alignment**: Any field in `QueueTask` TypeScript interface MUST exist in `QueueTaskSchema` Zod schema, or it will be stripped on validation.

2. **Foreign Key Relations**:
   - `QueueTask.tags[]` → references `TagMetadata.name`
   - `QueueTask.stageId` → references `ProjectStage.id` (within TagMetadata)
   - `QueueTask.mentions[]` → references `LedgerEntry.id`
   - `QueueTask.scheduledSessionId` → references `Session.id`

3. **Storage Keys**:
   - Tasks: `localStorage['tempo_queue_tasks']`
   - Ledger: `localStorage['tempo_ledger']`
   - Sessions: `localStorage['session-{YYYY-MM-DD}']`

### Adding New Task Fields

When adding a field to `QueueTask`:

1. Add to TypeScript interface: `src/components/tempo/queue/types.ts`
2. Add to Zod schema: `src/schemas/queue.schema.ts` → `QueueTaskSchema`
3. Update `docs/design/DATA_MODEL.md` with relationship info
4. Consider migration if existing data affected

**Example:**

```typescript
// 1. Add to interface (queue/types.ts)
export interface QueueTask {
  // ... existing fields
  newField?: string;
}

// 2. Add to schema (schemas/queue.schema.ts)
export const QueueTaskSchema = z.object({
  // ... existing fields
  newField: z.string().optional(),
});
```
