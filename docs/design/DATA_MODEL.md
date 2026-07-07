# TACo Data Model & Entity Relations

**Single Source of Truth for all data structures in Tempo**

Last Updated: 2026-02-04

---

## Core Principle

**ONE TASK TYPE, MULTIPLE CONTEXTS**

There is only ONE type of task in the system: `QueueTask`. It appears in different views (Queue, Session, Composition), but it's the same underlying entity stored in `tempo_queue_tasks`.

---

## Entity Relationship Diagram

```
┌─────────────────┐
│   QueueTask     │ ◄─────────────────┐
│  (Central Hub)  │                   │
└────────┬────────┘                   │
         │                            │
         │ tags[]                     │ mentions[]
         │ stageId                    │
         │ scheduledSessionId         │
         │                            │
         ├─────────────┐              │
         │             │              │
         ▼             ▼              │
┌────────────┐  ┌──────────────┐     │
│  TagMeta   │  │ ProjectStage │     │
│  (Ledger)  │  │   (Ledger)   │     │
└────────────┘  └──────────────┘     │
                                     │
                                     │
┌──────────────┐                     │
│ LedgerEntry  │─────────────────────┘
│ (person/org/ │
│ event/place/ │
│   thing)     │
└──────┬───────┘
       │
       │ linkedTasks[]
       │ checkInLogs[]
       │ comments[]
       │
       ▼
┌──────────────┐
│ CheckInLog   │
└──────────────┘

┌──────────────┐      scheduledTasks[]
│   Session    │◄──────────────────────┐
│  (Sessions)  │                       │
└──────────────┘                       │
                                       │
                                       │
                            ┌──────────┴────────┐
                            │    QueueTask      │
                            │ scheduledSessionId│
                            └───────────────────┘
```

---

## Primary Entities

### 1. QueueTask (Central)

**Storage:** `localStorage['tempo_queue_tasks']`  
**Schema:** `src/schemas/queue.schema.ts` → `QueueTaskSchema`  
**Interface:** `src/components/tempo/queue/types.ts` → `QueueTask`

```typescript
interface QueueTask {
  // Identity
  id: string;
  title: string;
  description?: string;

  // Execution
  duration: number; // minutes
  priority: 'urgent' | 'high' | 'medium' | 'low';
  isFrog: boolean;

  // Status
  status: 'backlog' | 'scheduled' | 'completed' | 'discarded';
  scheduledFor?: string; // YYYY-MM-DD
  scheduledSessionId?: string; // FK → Session

  // Metadata
  tags?: string[]; // FK → TagMetadata[]
  difficulty?: 'low' | 'medium' | 'high';
  taskCategory?: 'focus' | 'learning' | 'review' | 'break' | 'research' | 'social';
  projectType?: string;

  // Composition Integration
  stageId?: string; // FK → ProjectStage.id
  mentions?: Array<{ entryId: string; entryName: string }>; // FK → LedgerEntry[]

  // Timestamps
  createdAt: string;
  lastUpdated?: string;
  completedAt?: string;
  dueDate?: string; // YYYY-MM-DD

  // Source tracking
  source: TaskSource;

  // Ordering
  sortOrder?: number;
}
```

**Relationships:**

- `tags[]` → Many-to-Many with `TagMetadata`
- `stageId` → Many-to-One with `ProjectStage`
- `mentions[]` → Many-to-Many with `LedgerEntry`
- `scheduledSessionId` → Many-to-One with `Session`

---

### 2. LedgerEntry

**Storage:** `localStorage['tempo_ledger']` → `entries[]`  
**Schema:** `src/schemas/ledger.schema.ts` → `LedgerEntrySchema`

```typescript
interface LedgerEntry {
  // Identity
  id: string;
  type: 'person' | 'organization' | 'event' | 'place' | 'thing';
  name: string;
  description?: string;
  status: 'active' | 'inactive' | 'archived';

  // Metadata
  tags: string[]; // FK → TagMetadata[]
  links?: ExternalLink[];

  // Type-specific metadata
  personMeta?: PersonMeta;
  organizationMeta?: OrganizationMeta;
  eventMeta?: EventMeta;
  placeMeta?: PlaceMeta;
  thingMeta?: ThingMeta;

  // Check-in system
  recurrence?: RecurrenceConfig;
  nextCheckIn?: string; // YYYY-MM-DD
  lastCheckIn?: string; // YYYY-MM-DD
  checkInTemplate?: CheckInCriterion[];

  // Task integration
  linkedTasks?: LedgerTaskLink[]; // Many-to-Many with QueueTask

  // Timestamps
  createdAt: string;
  updatedAt: string;
}

interface LedgerTaskLink {
  taskId: string; // FK → QueueTask.id
  linkedAt: string;
  linkType: 'assigned' | 'mentioned' | 'related';
}
```

**Relationships:**

- `tags[]` → Many-to-Many with `TagMetadata`
- `linkedTasks[]` → Many-to-Many with `QueueTask`
- Reverse relation: `QueueTask.mentions[]` → points back to LedgerEntry

---

### 3. TagMetadata

**Storage:** `localStorage['tempo_ledger']` → `tags[]`  
**Schema:** `src/schemas/ledger.schema.ts` → `TagMetadataSchema`

```typescript
interface TagMetadata {
  // Identity
  name: string; // Primary key (unique)
  type: 'tag' | 'project' | 'collection';

  // Display
  color?: string;
  description?: string;
  icon?: string;

  // Status
  status?: 'active' | 'on-hold' | 'completed' | 'cancelled';
  isPinned?: boolean;

  // Project-specific
  stages?: ProjectStage[]; // For type='project'

  // Timestamps
  createdAt: string;
  updatedAt?: string;
  completedAt?: string;
}

interface ProjectStage {
  id: string; // Referenced by QueueTask.stageId
  name: string;
  order: number;
  color?: string;
}
```

**Relationships:**

- `name` ← Referenced by `QueueTask.tags[]`
- `name` ← Referenced by `LedgerEntry.tags[]`
- `stages[].id` ← Referenced by `QueueTask.stageId`

---

### 4. Session

**Storage:** `localStorage['session-{date}']`  
**Schema:** `src/schemas/tempo.schema.ts` → `SessionSchema`

```typescript
interface Session {
  id: string;
  date: string; // YYYY-MM-DD
  status: 'planned' | 'in-progress' | 'completed' | 'incomplete' | 'archived';

  // Scheduled tasks
  storyBlocks: StoryBlock[];

  // Metadata
  startTime?: string;
  endTime?: string;
  totalPlannedMinutes: number;
  actualMinutes?: number;

  // Timestamps
  createdAt: string;
  updatedAt?: string;
}

interface StoryBlock {
  id: string;
  title: string;
  timeBoxes: TimeBox[];
  taskIds: string[]; // FK → QueueTask[]
}
```

**Relationships:**

- `taskIds[]` → Many-to-Many with `QueueTask`
- Reverse relation: `QueueTask.scheduledSessionId` → points back to Session

---

### 5. CheckInLog

**Storage:** `localStorage['tempo_ledger']` → `checkInLogs[]`  
**Schema:** `src/schemas/ledger.schema.ts` → `CheckInLogSchema`

```typescript
interface CheckInLog {
  id: string;
  entryId: string; // FK → LedgerEntry.id
  scheduledFor: string; // YYYY-MM-DD
  loggedAt: string; // ISO datetime

  occurred: 'yes' | 'skipped' | 'moved';
  movedTo?: string; // YYYY-MM-DD

  responses: Record<string, string | number | boolean>; // Dynamic Q&A
  notes?: string;
  createdTaskIds?: string[]; // FK → QueueTask[]
}
```

**Relationships:**

- `entryId` → Many-to-One with `LedgerEntry`
- `createdTaskIds[]` → Many-to-Many with `QueueTask`

---

### 6. RecurrenceConfig

**Storage:** Part of `LedgerEntry.recurrence`  
**Schema:** `src/schemas/ledger.schema.ts` → `RecurrenceSchema`

Defines recurring event patterns (cadences) for automatic check-in scheduling.

```typescript
interface RecurrenceConfig {
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'custom';

  // Interval multiplier (e.g., every 2 weeks)
  interval?: number;

  // Array of days of week for weekly/biweekly recurrence (0=Sunday, 6=Saturday)
  // Supports multiple days: [1, 3, 5] = Monday, Wednesday, Friday
  daysOfWeek?: number[];

  // Day of month for monthly/quarterly recurrence (1-31)
  dayOfMonth?: number;

  // Time of day for timed events (HH:MM format)
  time?: string;
}
```

**Examples:**

```typescript
// Weekly team standup: M, T, W, Th, F
{
  frequency: 'weekly',
  daysOfWeek: [1, 2, 3, 4, 5],
  time: '09:00'
}

// Biweekly 1:1 meeting: Every other Monday
{
  frequency: 'biweekly',
  daysOfWeek: [1],
  time: '14:00'
}

// Client check-in: Monday and Thursday
{
  frequency: 'weekly',
  daysOfWeek: [1, 4],
  time: '10:00'
}

// Monthly review: 1st of each month
{
  frequency: 'monthly',
  dayOfMonth: 1,
  time: '09:00'
}
```

**Migration Note:**

Pre-production versions used `dayOfWeek: number` (single day). This was migrated to `daysOfWeek: number[]` in the ledger service migration function to support multiple days per week.

---

## Critical Constraints

### Schema-Interface Alignment

**CRITICAL:** `QueueTaskSchema` (Zod) MUST include ALL fields from `QueueTask` (TypeScript interface).

If a field exists in the interface but not the schema, **Zod will strip it on validation**.

**Current Fix Applied:**

- Added `stageId?: z.string().optional()` to schema
- Added `mentions` array to schema

**Ongoing Requirement:** Any new field added to `QueueTask` interface MUST be added to `QueueTaskSchema`.

---

## Storage Keys Reference

| Key Pattern            | Contents      | Schema Location                     |
| ---------------------- | ------------- | ----------------------------------- |
| `tempo_queue_tasks`    | QueueTask[]   | `schemas/queue.schema.ts`           |
| `tempo_ledger`         | LedgerStorage | `schemas/ledger.schema.ts`          |
| `session-{YYYY-MM-DD}` | Session       | `schemas/tempo.schema.ts`           |
| `tempo_queue_settings` | QueueSettings | `schemas/queue.schema.ts`           |
| `tempo_profile`        | TempoProfile  | `services/tempo-profile.service.ts` |

---

## Data Flow Examples

### Example 1: Create Task in Composition

```
1. User creates task in ProjectDashboard → CompositionPlanView
2. Task created with:
   - tags: ['project-name']
   - stageId: 'stage-uuid'
3. Saved to tempo_queue_tasks
4. Task appears in:
   - The Queue (filtered by tag)
   - Composition Plan View (filtered by tag + grouped by stageId)
   - Session planning (available for scheduling)
```

### Example 2: Task Mentions Entry

```
1. User types "Follow up with @Mom" in task title
2. Parser detects @Mom → finds LedgerEntry (type=person, name="Mom")
3. Task saved with:
   - mentions: [{ entryId: 'mom-uuid', entryName: 'Mom' }]
4. Entry's linkedTasks updated:
   - linkedTasks: [{ taskId: 'task-uuid', linkType: 'mentioned' }]
5. Task appears in:
   - Entry detail view → "Linked Tasks" section
   - Entry check-in → can be marked done
```

### Example 3: Schedule Task to Session

```
1. User schedules task from Queue to session
2. QueueTask updated:
   - status: 'scheduled'
   - scheduledFor: '2026-02-03'
   - scheduledSessionId: 'session-uuid'
3. Session updated:
   - storyBlocks[].taskIds.push(taskId)
4. Task appears in:
   - Session planning view
   - Session active view
   - Removed from backlog (status != 'backlog')
```

---

## Migration Guide

If schema changes affect stored data:

1. **Add migration function** in StorageService
2. **Bump version** in storage metadata
3. **Preserve old data** - never silent delete
4. **Log migration** for debugging

Example:

```typescript
// In queue.service.ts
static migrateV1toV2(tasks: any[]): QueueTask[] {
  return tasks.map(task => ({
    ...task,
    stageId: task.stageId || undefined, // Preserve if exists
    mentions: task.mentions || [],      // Add if missing
  }));
}
```

---

## OnboardingState

**Storage:** `localStorage['tempo_onboarding']`
**Schema:** `src/lib/onboarding/onboarding-schema.ts` → `OnboardingStateSchema`
**Interface:** `src/lib/onboarding/onboarding-types.ts` → `OnboardingState`

```typescript
interface OnboardingState {
  version: number; // Schema version for migrations
  walkthroughOffered: boolean; // Whether initial prompt was shown
  walkthroughAccepted: boolean; // Whether user accepted the tour
  steps: Record<string, StepState>; // Per-step completion tracking
  milestones: Record<string, number>; // Counters (tasks_created, etc.)
  premiumSpotlights: Record<string, PremiumSpotlightState>; // Premium feature tracking
  completedAt?: string; // ISO timestamp when all steps done
  skippedAt?: string; // ISO timestamp when user skipped all
  groupWalkthroughs: Record<string, boolean>; // Per-tab walkthrough acceptance
}
```

**Relationships:**

- Milestone counters are incremented by Tempo services (queue, session, ledger, brain dump)
- Step IDs reference constants in `tempo-onboarding-config.ts`
- No foreign keys to other entities — onboarding state is self-contained

**See:** `docs/core/ONBOARDING.md` for full system documentation

---

## See Also

- **AGENTS.md** - Instructions for AI agents working on this codebase
- **ARCHITECTURE.md** - High-level system design
- **ledger.schema.ts** - Ledger entity definitions
- **queue.schema.ts** - Queue entity definitions
