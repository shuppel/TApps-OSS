# The Ledger - PRD, Tech Spec & Design Document

**Feature:** The Ledger  
**App:** Tempo  
**Version:** 1.0  
**Date:** January 2026  
**Status:** Implemented (v1.0)

---

## Executive Summary

The Ledger is Tempo's accountability system for tracking people, places, things, organizations, and events that require consistent follow-up. It provides a graph-based data structure for relationships, a vertical timeline for history, comments with nested replies, and integration with The Queue for task linking.

**Key differentiators:**

- **Graph relationships** in data structure (not necessarily visualized as graph)
- **Recurring check-ins** with customizable criteria templates
- **Cadence support** - Events with recurrence become "cadences" with full meeting tracking (see [CADENCE.md](./CADENCE.md))
- **Connected visibility** - Cadences appear on linked Person/Org/Thing pages
- **Independent or session-integrated** - entries can exist standalone or be part of daily Tempo sessions
- **Accountability via timestamps** - every action logged to timeline

> **Related:** For the Cadence system (recurring events with post-meeting flow, calendar widget, and notification escalation), see [CADENCE.md](./CADENCE.md). For the global notification system, see [NOTIFICATION_CENTER.md](./NOTIFICATION_CENTER.md).

---

## 1. Product Requirements

### 1.1 User Stories

| ID   | As a...    | I want to...                                | So that...                                       |
| ---- | ---------- | ------------------------------------------- | ------------------------------------------------ |
| US-1 | Tempo user | Track people I need to follow up with       | I don't lose touch with important contacts       |
| US-2 | Tempo user | Track recurring meetings/events             | I can log outcomes and see patterns over time    |
| US-3 | Tempo user | Track projects/features requiring attention | I maintain accountability on long-running items  |
| US-4 | Tempo user | Link entries to each other                  | I can see relationships and dependencies         |
| US-5 | Tempo user | Log check-ins with structured criteria      | I capture consistent data for analysis           |
| US-6 | Tempo user | Add comments and nested replies             | I can maintain threaded discussions on entries   |
| US-7 | Tempo user | Link tasks from The Queue to entries        | Tasks have context and entries show related work |
| US-8 | Tempo user | See a timeline of all activity on an entry  | I have full accountability and history           |

### 1.2 Entry Types

| Type             | Icon      | Use Cases                       | Default Check-In Criteria                        |
| ---------------- | --------- | ------------------------------- | ------------------------------------------------ |
| **Person**       | User      | Contacts, stakeholders, reports | Did you connect? How? Sentiment?                 |
| **Place**        | MapPin    | Meetings, events, locations     | Did it happen? Were you leading? Punctuality?    |
| **Thing**        | Wrench    | Projects, features, assets      | Progress made? Blockers?                         |
| **Organization** | Buildings | Companies, teams, groups        | Engagement level? Key updates? Contacts current? |

### 1.3 Core Features

#### 1.3.1 Ledger Entry (Card)

- Name and description
- Type (person/place/thing/organization)
- Status (active/on-hold/archived/completed)
- Optional recurrence schedule
- Tags for organization
- Check-in criteria template

#### 1.3.2 Relationships (Graph Edges)

- Bidirectional or unidirectional links
- Relationship type labels (attendee, stakeholder, depends-on, etc.)
- Custom relationship types supported

#### 1.3.3 Timeline

- Auto-logged events: creation, updates, check-ins, links, comments
- Timestamp on every action
- Filterable by event type

#### 1.3.4 Check-Ins

- Triggered by recurrence schedule or manual
- Customizable criteria per entry type
- Structured data capture (yes/no, scale, options, text)
- Can spawn tasks to The Queue

#### 1.3.5 Comments

- Top-level comments on entries
- Nested replies (one level deep)
- Editable and deletable
- Timestamped

#### 1.3.6 Task Integration

- Link existing Queue tasks to entries
- Create new tasks from check-in flow
- Tasks appear in entry timeline when completed

### 1.4 Non-Goals (v1.0)

- Graph visualization UI (data structure supports it, UI doesn't show it)
- AI-powered suggestions
- Multi-user/sharing (see [LEDGER_COLLABORATION.md](./LEDGER_COLLABORATION.md) for future plans)
- ~~Cloud sync (localStorage only for v1)~~ - Now available via R2 sync
- ~~Calendar integration~~ - Now available via Cadence system (see [CADENCE.md](./CADENCE.md))

### 1.5 Planned Enhancements (v1.1+)

See [ROADMAP.md](./ROADMAP.md) for full timeline. Key upcoming features:

- **Cadence System** - Calendar widget, post-meeting capture, occurrence tracking
- **Notification Center** - Global threat detection, follow-up tracking
- **External Calendar Sync** - Google, Outlook, Apple (read-only)
- **Attachments** - File uploads on events (meeting materials)

---

## 2. Technical Specification

### 2.1 File Structure

```
src/components/tempo/ledger/
├── index.ts                      # Public exports
├── types.ts                      # TypeScript interfaces
├── LedgerView.tsx                # Main view container
├── components/
│   ├── LedgerList.tsx            # Entry list with filters
│   ├── LedgerEntryCard.tsx       # Card component for list
│   ├── LedgerEntryDetail.tsx     # Full entry detail view
│   ├── LedgerTimeline.tsx        # Timeline component
│   ├── LedgerComments.tsx        # Comments with nesting
│   ├── LedgerLinkedEntries.tsx   # Linked entries section
│   ├── LedgerLinkedTasks.tsx     # Linked tasks section
│   ├── CheckInFlow.tsx           # Check-in modal flow
│   └── modals/
│       ├── CreateEntryModal.tsx  # Create/edit entry
│       ├── LinkEntryModal.tsx    # Link entries together
│       └── CheckInCriteriaModal.tsx # Edit criteria template
├── services/
│   └── ledger.service.ts         # localStorage CRUD operations
└── hooks/
    └── useLedger.ts              # SolidJS reactive state hook
```

### 2.2 Data Schema

#### 2.2.1 Core Types (src/schemas/ledger.schema.ts)

```typescript
import { z } from 'zod';

// =============================================================================
// THE LEDGER - Tempo's Accountability System
// =============================================================================

// -----------------------------------------------------------------------------
// Entry Types & Status
// -----------------------------------------------------------------------------

export const LedgerEntryTypeSchema = z.enum(['person', 'place', 'thing']);
export type LedgerEntryType = z.infer<typeof LedgerEntryTypeSchema>;

export const LedgerEntryStatusSchema = z.enum(['active', 'on-hold', 'archived', 'completed']);
export type LedgerEntryStatus = z.infer<typeof LedgerEntryStatusSchema>;

// -----------------------------------------------------------------------------
// Recurrence Configuration
// -----------------------------------------------------------------------------

export const RecurrenceFrequencySchema = z.enum([
  'daily',
  'weekly',
  'biweekly',
  'monthly',
  'custom',
]);

export const RecurrenceSchema = z.object({
  frequency: RecurrenceFrequencySchema,
  interval: z.number().optional(), // e.g., every 2 weeks
  dayOfWeek: z.number().min(0).max(6).optional(), // 0=Sun, 6=Sat
  dayOfMonth: z.number().min(1).max(31).optional(),
  time: z.string().optional(), // "09:00" for timed events
});

export type Recurrence = z.infer<typeof RecurrenceSchema>;

// -----------------------------------------------------------------------------
// Check-In Criteria
// -----------------------------------------------------------------------------

export const CriterionTypeSchema = z.enum([
  'yes-no',
  'yes-no-partial',
  'scale-1-5',
  'options',
  'text',
]);

export const CheckInCriterionSchema = z.object({
  id: z.string(),
  question: z.string(),
  type: CriterionTypeSchema,
  options: z.array(z.string()).optional(), // For 'options' type
  required: z.boolean(),
});

export type CheckInCriterion = z.infer<typeof CheckInCriterionSchema>;

// -----------------------------------------------------------------------------
// Ledger Entry (The Card/Node)
// -----------------------------------------------------------------------------

export const LedgerEntrySchema = z.object({
  id: z.string(),
  type: LedgerEntryTypeSchema,
  name: z.string().min(1),
  description: z.string().optional(),
  status: LedgerEntryStatusSchema,

  // Recurrence & Follow-up
  recurrence: RecurrenceSchema.optional(),
  nextCheckIn: z.string().optional(), // ISO date
  lastCheckIn: z.string().optional(), // ISO date

  // Check-in criteria template
  checkInTemplate: z.array(CheckInCriterionSchema).optional(),

  // Metadata
  tags: z.array(z.string()).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type LedgerEntry = z.infer<typeof LedgerEntrySchema>;

// -----------------------------------------------------------------------------
// Relationships (Graph Edges)
// -----------------------------------------------------------------------------

export const LedgerRelationSchema = z.object({
  id: z.string(),
  sourceId: z.string(),
  targetId: z.string(),

  // Relationship labels
  sourceToTargetLabel: z.string(), // "attendee", "stakeholder", etc.
  targetToSourceLabel: z.string().optional(), // If different label for reverse

  bidirectional: z.boolean(),

  createdAt: z.string(),
});

export type LedgerRelation = z.infer<typeof LedgerRelationSchema>;

// -----------------------------------------------------------------------------
// Check-In Log
// -----------------------------------------------------------------------------

export const CheckInOccurredSchema = z.enum(['yes', 'skipped', 'moved']);

export const CheckInLogSchema = z.object({
  id: z.string(),
  entryId: z.string(),
  scheduledFor: z.string(), // When it was due
  loggedAt: z.string(), // When user logged it

  // Standard fields
  occurred: CheckInOccurredSchema,
  movedTo: z.string().optional(), // ISO date if moved

  // Dynamic responses to template criteria
  responses: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),

  // Notes & follow-up
  notes: z.string().optional(),
  createdTaskIds: z.array(z.string()).optional(),
});

export type CheckInLog = z.infer<typeof CheckInLogSchema>;

// -----------------------------------------------------------------------------
// Timeline Events
// -----------------------------------------------------------------------------

export const TimelineEventTypeSchema = z.enum([
  'created',
  'updated',
  'status_change',
  'check_in',
  'comment_added',
  'comment_reply',
  'link_added',
  'link_removed',
  'task_linked',
  'task_completed',
]);

export const TimelineEventSchema = z.object({
  id: z.string(),
  entryId: z.string(),
  type: TimelineEventTypeSchema,

  // Contextual data
  data: z.object({
    checkInId: z.string().optional(),
    commentId: z.string().optional(),
    relationId: z.string().optional(),
    taskId: z.string().optional(),
    previousStatus: LedgerEntryStatusSchema.optional(),
    newStatus: LedgerEntryStatusSchema.optional(),
    linkedEntryId: z.string().optional(),
    linkedEntryName: z.string().optional(),
    summary: z.string().optional(),
  }),

  createdAt: z.string(),
});

export type TimelineEvent = z.infer<typeof TimelineEventSchema>;

// -----------------------------------------------------------------------------
// Comments
// -----------------------------------------------------------------------------

export const LedgerCommentSchema = z.object({
  id: z.string(),
  entryId: z.string(),
  parentId: z.string().optional(), // For nested replies
  content: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
});

export type LedgerComment = z.infer<typeof LedgerCommentSchema>;

// -----------------------------------------------------------------------------
// Task Links
// -----------------------------------------------------------------------------

export const LedgerTaskLinkSchema = z.object({
  id: z.string(),
  taskId: z.string(), // References QueueTask
  entryId: z.string(), // References LedgerEntry
  createdAt: z.string(),
  createdFromCheckIn: z.string().optional(), // CheckInLog ID if spawned from check-in
});

export type LedgerTaskLink = z.infer<typeof LedgerTaskLinkSchema>;

// -----------------------------------------------------------------------------
// Storage Shape
// -----------------------------------------------------------------------------

export const LedgerStorageSchema = z.object({
  entries: z.array(LedgerEntrySchema),
  relations: z.array(LedgerRelationSchema),
  checkIns: z.array(CheckInLogSchema),
  events: z.array(TimelineEventSchema),
  comments: z.array(LedgerCommentSchema),
  taskLinks: z.array(LedgerTaskLinkSchema),
  lastUpdated: z.string(),
});

export type LedgerStorage = z.infer<typeof LedgerStorageSchema>;
```

#### 2.2.2 Default Check-In Templates

```typescript
export const DEFAULT_CHECKIN_TEMPLATES: Record<LedgerEntryType, CheckInCriterion[]> = {
  person: [
    { id: 'connected', question: 'Did you connect?', type: 'yes-no', required: true },
    {
      id: 'method',
      question: 'How?',
      type: 'options',
      options: ['In-person', 'Call', 'Video', 'Message', 'Email'],
      required: false,
    },
    {
      id: 'sentiment',
      question: 'How did it go?',
      type: 'options',
      options: ['Great', 'Good', 'Neutral', 'Difficult'],
      required: false,
    },
  ],
  place: [
    {
      id: 'occurred',
      question: 'Did this happen?',
      type: 'options',
      options: ['Yes', 'Skipped', 'Moved'],
      required: true,
    },
    { id: 'leading', question: 'Were you leading?', type: 'yes-no', required: false },
    {
      id: 'punctuality',
      question: 'Attendee punctuality?',
      type: 'options',
      options: ['On-time', 'Partial', 'Late'],
      required: false,
    },
    { id: 'effectiveness', question: 'Effectiveness (1-5)', type: 'scale-1-5', required: false },
  ],
  thing: [
    { id: 'progress', question: 'Progress made?', type: 'yes-no', required: true },
    { id: 'blockers', question: 'Any blockers?', type: 'yes-no', required: false },
    { id: 'notes', question: 'Details', type: 'text', required: false },
  ],
};
```

### 2.3 Storage Service

**File:** `src/components/tempo/ledger/services/ledger.service.ts`

```typescript
const STORAGE_KEY = 'tempo_ledger';

export class LedgerService {
  // Entry CRUD
  static async getAllEntries(): Promise<LedgerEntry[]>;
  static async getEntryById(id: string): Promise<LedgerEntry | null>;
  static async createEntry(data: CreateEntryInput): Promise<LedgerEntry>;
  static async updateEntry(id: string, updates: Partial<LedgerEntry>): Promise<LedgerEntry | null>;
  static async deleteEntry(id: string): Promise<boolean>;

  // Relations
  static async getRelationsForEntry(entryId: string): Promise<LedgerRelation[]>;
  static async createRelation(data: CreateRelationInput): Promise<LedgerRelation>;
  static async deleteRelation(id: string): Promise<boolean>;

  // Check-Ins
  static async getCheckInsForEntry(entryId: string): Promise<CheckInLog[]>;
  static async logCheckIn(data: CreateCheckInInput): Promise<CheckInLog>;
  static async getEntriesDueForCheckIn(): Promise<LedgerEntry[]>;

  // Timeline
  static async getTimelineForEntry(entryId: string): Promise<TimelineEvent[]>;
  static async addTimelineEvent(data: CreateTimelineEventInput): Promise<TimelineEvent>;

  // Comments
  static async getCommentsForEntry(entryId: string): Promise<LedgerComment[]>;
  static async addComment(data: CreateCommentInput): Promise<LedgerComment>;
  static async updateComment(id: string, content: string): Promise<LedgerComment | null>;
  static async deleteComment(id: string): Promise<boolean>;

  // Task Links
  static async getTaskLinksForEntry(entryId: string): Promise<LedgerTaskLink[]>;
  static async linkTask(
    taskId: string,
    entryId: string,
    checkInId?: string
  ): Promise<LedgerTaskLink>;
  static async unlinkTask(taskId: string, entryId: string): Promise<boolean>;

  // Utilities
  static calculateNextCheckIn(entry: LedgerEntry): string | undefined;
  static async exportToJSON(): Promise<string>;
  static async importFromJSON(json: string): Promise<boolean>;
}
```

### 2.4 Component Hierarchy

```
TempoApp
└── LedgerView (route: /tempo/ledger)
    ├── LedgerList
    │   ├── FilterTabs (All/People/Places/Things)
    │   ├── SearchInput
    │   └── LedgerEntryCard[] (mapped)
    │       ├── TypeIcon
    │       ├── EntryInfo (name, description)
    │       ├── StatusBadge
    │       ├── MetaBadges (tasks, links, recurrence)
    │       └── NextCheckInIndicator
    │
    └── LedgerEntryDetail (route: /tempo/ledger/:id)
        ├── EntryHeader
        │   ├── TypeIcon + Name
        │   ├── Status + Recurrence
        │   └── EditButton
        ├── CheckInBanner (if due)
        ├── LedgerLinkedEntries
        │   └── LinkedEntryRow[] (with relationship labels)
        ├── LedgerTimeline
        │   └── TimelineItem[] (grouped by date)
        ├── LedgerLinkedTasks
        │   └── TaskRow[] (from Queue)
        └── LedgerComments
            └── CommentThread[]
                └── CommentReply[]
```

### 2.5 Routes

Add to Tempo routing:

```typescript
// In App.tsx or router config
<Route path="/tempo/ledger" component={LedgerView} />
<Route path="/tempo/ledger/:id" component={LedgerEntryDetail} />
```

### 2.6 State Management

Using SolidJS signals and stores:

```typescript
// useLedger.ts
export function useLedger() {
  const [entries, setEntries] = createSignal<LedgerEntry[]>([]);
  const [selectedEntry, setSelectedEntry] = createSignal<LedgerEntry | null>(null);
  const [filter, setFilter] = createSignal<LedgerEntryType | 'all'>('all');
  const [searchQuery, setSearchQuery] = createSignal('');

  const filteredEntries = createMemo(() => {
    let result = entries();
    if (filter() !== 'all') {
      result = result.filter((e) => e.type === filter());
    }
    if (searchQuery()) {
      const q = searchQuery().toLowerCase();
      result = result.filter(
        (e) => e.name.toLowerCase().includes(q) || e.description?.toLowerCase().includes(q)
      );
    }
    return result;
  });

  const entriesDueForCheckIn = createMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return entries().filter(
      (e) => e.nextCheckIn && e.nextCheckIn <= today && e.status === 'active'
    );
  });

  // ... CRUD operations wrapping LedgerService
}
```

---

## 3. Design Specification

### 3.1 Design Tokens (Tempo Theme)

Using existing `tempoDesign` tokens:

```typescript
// From tempo-design.ts
colors: {
  background: '#0A0A0F',      // Dark background
  foreground: '#FAFAFA',      // Light text
  card: '#1A1A24',            // Card background
  cardBorder: '#2A2A3A',      // Card border
  primary: '#5E6AD2',         // Primary accent (purple)
  muted: '#1A1A24',           // Muted background
  mutedForeground: '#707080', // Muted text
}

// Entry type colors (new)
entryTypeColors: {
  person: { bg: 'rgba(59, 130, 246, 0.1)', border: '#3B82F6', icon: '#3B82F6' },
  place: { bg: 'rgba(16, 185, 129, 0.1)', border: '#10B981', icon: '#10B981' },
  thing: { bg: 'rgba(245, 158, 11, 0.1)', border: '#F59E0B', icon: '#F59E0B' },
}

// Status colors
statusColors: {
  active: '#10B981',    // Green
  'on-hold': '#F59E0B', // Amber
  archived: '#6B7280',  // Gray
  completed: '#3B82F6', // Blue
}
```

### 3.2 Component Specifications

#### 3.2.1 LedgerEntryCard

```
┌─────────────────────────────────────────────────────────────┐
│  [Icon]  Entry Name                              Status     │
│          Description text (truncated to 2 lines)            │
│                                                             │
│  [3 tasks] [2 links] [↻ Weekly]                             │
│                                                             │
│  Next check-in: Tomorrow                           ●━━━━━━  │
└─────────────────────────────────────────────────────────────┘

Dimensions:
- Padding: 16px
- Border radius: 12px
- Gap between elements: 8px
- Icon size: 24px
- Name font: 15px semibold
- Description: 13px normal, mutedForeground
- Meta badges: 12px, secondary background
```

#### 3.2.2 LedgerTimeline

```
● Today
│
├─ [icon] Event summary text
│  12:34pm · Additional details
│
├─ [icon] Another event
│  10:15am
│
● Yesterday
│
├─ [icon] Event from yesterday
│  3:45pm · Details here
│
● Jan 20
│
└─ [icon] Entry created

Visual specs:
- Timeline line: 2px, cardBorder color
- Dot: 12px circle, primary color for today, muted for past
- Event card: 1px border, card background
- Date header: 13px semibold, uppercase
```

#### 3.2.3 CheckInFlow Modal

```
┌─────────────────────────────────────────────────────────────┐
│  Log Check-In                                          [✕]  │
│  ═══════════════════════════════════════════════════════   │
│                                                             │
│  📍 Weekly Standup                                          │
│  Monday, Jan 27, 2026                                       │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Did this happen?                                           │
│  [Yes] [Skipped] [Moved]                                    │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Were you leading?                                          │
│  [Yes] [No]                                                 │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Quick notes (optional)                                     │
│  ┌─────────────────────────────────────────────────────┐   │
│  │                                                     │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Add tasks to Queue?                                        │
│  [+ Add task...]                                            │
│                                                             │
│                              [Cancel]  [Log Check-In]       │
└─────────────────────────────────────────────────────────────┘

Modal specs:
- Max width: 480px
- Padding: 24px
- Section dividers: 1px cardBorder
- Button spacing: 8px gap
```

### 3.3 Mobile Responsiveness

All components mobile-first with stacked layouts:

```css
/* Breakpoints */
@media (max-width: 768px) {
  /* Entry detail: stack all sections vertically */
  /* Entry cards: full width */
  /* Modals: full screen with safe area padding */
}

@media (max-width: 480px) {
  /* Reduce padding to 12px */
  /* Smaller font sizes */
  /* Touch-friendly tap targets (min 44px) */
}
```

---

## 4. Implementation Plan

### Phase 1: Foundation (Priority: High)

1. Create Zod schemas (`src/schemas/ledger.schema.ts`)
2. Create LedgerService with localStorage persistence
3. Create base types file
4. Add route to TempoApp

### Phase 2: Core UI (Priority: High)

5. Build LedgerView container
6. Build LedgerList with filters
7. Build LedgerEntryCard
8. Build CreateEntryModal
9. Add "The Ledger" tab to Tempo navigation

### Phase 3: Detail View (Priority: High)

10. Build LedgerEntryDetail view
11. Build LedgerTimeline component
12. Build LedgerLinkedEntries component
13. Build LinkEntryModal

### Phase 4: Check-Ins (Priority: Medium)

14. Build CheckInFlow modal
15. Build CheckInCriteriaModal (template editing)
16. Implement recurrence calculation
17. Add check-in due notifications

### Phase 5: Comments & Tasks (Priority: Medium)

18. Build LedgerComments with nesting
19. Build LedgerLinkedTasks
20. Integrate with QueueService for task linking

### Phase 6: Polish (Priority: Low)

21. Add notification badges to tab
22. Export/import functionality
23. Keyboard shortcuts
24. Accessibility audit

---

## 5. Success Metrics

| Metric           | Target                    | Measurement            |
| ---------------- | ------------------------- | ---------------------- |
| Entries created  | 5+ per active user        | localStorage analytics |
| Check-ins logged | 80% completion rate       | checkIns / scheduled   |
| Task links       | 2+ tasks linked per entry | Average links          |
| Return usage     | 3+ days/week              | Session tracking       |

---

## 6. Implementation Status

### 6.1 Completed Features (v1.0)

| Feature                                          | Status      | Notes                                       |
| ------------------------------------------------ | ----------- | ------------------------------------------- |
| Entry Types (Person, Place, Thing, Organization) | ✅ Complete | All four types with icons and colors        |
| Entry CRUD                                       | ✅ Complete | Create, read, update, delete entries        |
| Relationships/Links                              | ✅ Complete | Bidirectional with preset and custom labels |
| Check-in Flow                                    | ✅ Complete | Dynamic criteria based on entry type        |
| Timeline                                         | ✅ Complete | Auto-logged events grouped by date          |
| Comments                                         | ✅ Complete | Nested replies (one level deep)             |
| Task Links                                       | ✅ Complete | Link/unlink Queue tasks                     |
| Notification Badges                              | ✅ Complete | Due/overdue check-ins shown on tab          |
| List View with Filters                           | ✅ Complete | Filter by type, search by name/tags         |
| Detail View                                      | ✅ Complete | Stacked sections with all features          |
| localStorage Persistence                         | ✅ Complete | Full Zod validation                         |

### 6.2 File Structure (Implemented)

```
src/components/tempo/ledger/
├── index.ts                          # Public exports
├── LedgerView.tsx                    # Main container with routing
├── components/
│   ├── LedgerEntryCard.tsx           # List item card
│   ├── LedgerEntryDetail.tsx         # Detail view
│   ├── LedgerList.tsx                # List with filters
│   ├── LedgerTimeline.tsx            # Activity timeline
│   ├── LedgerComments.tsx            # Comments with nesting
│   ├── LedgerLinkedEntries.tsx       # Relationship display
│   └── LedgerLinkedTasks.tsx         # Task links display
├── modals/
│   ├── CreateEntryModal.tsx          # Create/edit entry
│   ├── LinkEntryModal.tsx            # Link entries
│   └── CheckInModal.tsx              # Check-in flow
└── services/
    └── ledger.service.ts             # localStorage CRUD
```

### 6.3 Future Enhancements (Post-v1)

- Edit entry modal
- Graph visualization UI
- Calendar integration
- AI-powered suggestions
- Cloud sync
- Export/import data
- Bulk operations

### 6.4 Premium Feature: Organization Website Intelligence [Paywall]

**Subscription Required:** `tempo_extras`

**Objective:** Automatically scrape organization websites to provide AI-generated summaries and extract all relevant links.

#### Feature Overview

When a user adds a website URL to an Organization entry, a Cloudflare Worker will:

1. Fetch the website content
2. Extract meta description, key content, and all links
3. Generate an AI summary (via Claude API)
4. Store the scraped data with the organization

#### Implementation Plan

**Phase 1: Schema & UI**

- Add `website` field to `OrganizationMetaSchema`
- Add website input to Create/Edit Entry modals for organizations
- Display website link in entry detail view

**Phase 2: Worker Development**

- Create `functions/api/ledger/org-intelligence.ts` Cloudflare Worker
- Endpoint: `POST /api/ledger/org-intelligence`
- Input: `{ organizationId: string, websiteUrl: string }`
- Output:
  ```typescript
  {
    summary: string;           // AI-generated 2-3 sentence summary
    links: ExternalLink[];     // All extracted links with auto-labeled types
    industry?: string;         // Auto-detected industry
    lastScraped: string;       // ISO timestamp
  }
  ```

**Phase 3: Integration**

- Add "Analyze Website" button to organization detail view (paywalled)
- Store scraped data in `organizationMeta.websiteData`
- Auto-refresh on check-in or manual trigger
- Cache results with 24-48 hour TTL

#### Technical Considerations

- **Rate Limiting:** Limit to 10 scrapes per user per day
- **Content Extraction:** Use Mozilla Readability or similar for clean content
- **AI Summary:** Use Claude API with structured output for consistent formatting
- **Error Handling:** Graceful fallback if website unreachable or blocked
- **Privacy:** Only scrape publicly accessible pages, no login-gated content

#### UI/UX

- Website field appears in Organization Details section of modals
- "Analyze Website" button with sparkle icon indicates AI feature
- Paywall modal shows when non-subscriber clicks button
- Loading state shows progress: "Fetching website... Analyzing content..."
- Results displayed in a collapsible "Website Intelligence" section

---

## 7. V2 Enhancements: Relationships & Groups

### 7.1 Opinionated Relationship Matrix

**Problem:** Current relationship labels are freeform, leading to inconsistency. The valid relationships between two entities depend on their types.

**Solution:** Define a type-pair constrained relationship matrix where:

1. Available labels are determined by `sourceType → targetType` combination
2. Each label has a known reverse label (may be symmetric or asymmetric)
3. Multiple relationships between the same entities are allowed (David can be John's `manager` AND `friend`)

#### 7.1.1 Relationship Type Definitions

```typescript
interface RelationshipDefinition {
  label: string; // e.g., "manages"
  reverseLabel: string; // e.g., "reports-to"
  symmetric: boolean; // true if label === reverseLabel (e.g., "colleague")
  category?: string; // Optional grouping: "professional", "personal", "role"
}

// Matrix indexed by [sourceType][targetType]
type RelationshipMatrix = Record<
  LedgerEntryType,
  Record<LedgerEntryType, RelationshipDefinition[]>
>;
```

#### 7.1.2 The Relationship Matrix

**Person → Person**
| Label | Reverse Label | Symmetric | Category |
|-------|--------------|-----------|----------|
| manages | reports-to | No | professional |
| mentors | mentored-by | No | professional |
| colleague | colleague | Yes | professional |
| collaborates-with | collaborates-with | Yes | professional |
| friend | friend | Yes | personal |
| spouse | spouse | Yes | personal |
| family | family | Yes | personal |
| referred | referred-by | No | professional |

**Person → Organization**
| Label | Reverse Label | Symmetric | Category |
|-------|--------------|-----------|----------|
| works-at | employs | No | employment |
| founded | founded-by | No | founder |
| advises | advised-by | No | advisor |
| invested-in | investor | No | investor |
| board-member | has-board-member | No | governance |
| customer-of | has-customer | No | business |
| vendor-of | has-vendor | No | business |

**Person → Event**
| Label | Reverse Label | Symmetric | Category |
|-------|--------------|-----------|----------|
| organizes | organized-by | No | role |
| attends | attended-by | No | role |
| speaks-at | features-speaker | No | role |
| hosts | hosted-by | No | role |
| sponsors | sponsored-by | No | role |

**Person → Place**
| Label | Reverse Label | Symmetric | Category |
|-------|--------------|-----------|----------|
| works-at | workplace-of | No | location |
| lives-at | home-of | No | location |
| frequents | frequented-by | No | location |
| owns | owned-by | No | ownership |

**Person → Thing**
| Label | Reverse Label | Symmetric | Category |
|-------|--------------|-----------|----------|
| owns | owned-by | No | ownership |
| manages | managed-by | No | responsibility |
| created | created-by | No | authorship |
| uses | used-by | No | usage |
| stakeholder-of | has-stakeholder | No | interest |

**Organization → Organization**
| Label | Reverse Label | Symmetric | Category |
|-------|--------------|-----------|----------|
| subsidiary-of | parent-of | No | structure |
| partner | partner | Yes | partnership |
| competitor | competitor | Yes | market |
| acquired | acquired-by | No | m&a |
| invested-in | investor-of | No | investment |
| client-of | vendor-of | No | business |

**Organization → Event**
| Label | Reverse Label | Symmetric | Category |
|-------|--------------|-----------|----------|
| hosts | hosted-by | No | role |
| sponsors | sponsored-by | No | role |
| attends | attended-by | No | participation |

**Organization → Place**
| Label | Reverse Label | Symmetric | Category |
|-------|--------------|-----------|----------|
| headquartered-at | headquarters-of | No | location |
| office-at | office-of | No | location |
| operates-at | operated-by | No | operations |

**Organization → Thing**
| Label | Reverse Label | Symmetric | Category |
|-------|--------------|-----------|----------|
| owns | owned-by | No | ownership |
| produces | produced-by | No | production |
| uses | used-by | No | usage |

**Event → Place**
| Label | Reverse Label | Symmetric | Category |
|-------|--------------|-----------|----------|
| held-at | hosts-event | No | venue |

**Event → Thing**
| Label | Reverse Label | Symmetric | Category |
|-------|--------------|-----------|----------|
| about | subject-of | No | topic |
| produces | produced-at | No | output |

**Place → Thing**
| Label | Reverse Label | Symmetric | Category |
|-------|--------------|-----------|----------|
| contains | located-at | No | location |

**Thing → Thing**
| Label | Reverse Label | Symmetric | Category |
|-------|--------------|-----------|----------|
| depends-on | dependency-of | No | technical |
| blocks | blocked-by | No | technical |
| related-to | related-to | Yes | general |
| component-of | has-component | No | structure |

#### 7.1.3 UI Changes

1. **LinkEntryModal**: When selecting target entry, filter available relationship labels based on source→target type pair
2. **Relationship Picker**: Show labels grouped by category (professional, personal, role, etc.)
3. **Multiple Relationships**: Allow adding multiple relationship types between same two entities
4. **Reverse Label Display**: When viewing from target's perspective, show the reverse label automatically

#### 7.1.4 Schema Changes

```typescript
// New: Relationship type enum per type-pair
export const RELATIONSHIP_MATRIX: Record<
  LedgerEntryType,
  Partial<Record<LedgerEntryType, RelationshipDefinition[]>>
> = {
  person: {
    person: [
      { label: 'manages', reverseLabel: 'reports-to', symmetric: false, category: 'professional' },
      { label: 'colleague', reverseLabel: 'colleague', symmetric: true, category: 'professional' },
      { label: 'friend', reverseLabel: 'friend', symmetric: true, category: 'personal' },
      // ... etc
    ],
    organization: [
      { label: 'works-at', reverseLabel: 'employs', symmetric: false, category: 'employment' },
      // ... etc
    ],
    // ... etc
  },
  // ... other source types
};

// Updated relation schema
export const LedgerRelationSchema = z.object({
  id: z.string(),
  sourceId: z.string(),
  targetId: z.string(),
  sourceType: LedgerEntryTypeSchema, // NEW: Store types for validation
  targetType: LedgerEntryTypeSchema, // NEW: Store types for validation
  relationshipType: z.string(), // The label from matrix (replaces sourceToTargetLabel)
  createdAt: z.string(),
});
```

---

### 7.2 Enhanced Tags (Smart Grouping)

**Problem:** Users need to cluster entries for specific initiatives (e.g., "VC Outreach for Company A") and later find/hide them as a unit.

**Solution:** Keep the data flat. Enhance tags to support grouping and filtering at the view layer.

#### 7.2.1 Why Tags Over Collections

| Approach          | Data Model               | Complexity               | Flexibility            |
| ----------------- | ------------------------ | ------------------------ | ---------------------- |
| Collections       | New entity + memberships | High (joins, extra CRUD) | Medium                 |
| **Enhanced Tags** | Flat tags on entries     | Low (filter by tag)      | High (ad-hoc grouping) |

**Decision: Enhanced Tags** - Keeps data flat, filtering happens at view layer, no extra entities.

#### 7.2.2 Tag Enrichment Schema

Tags can optionally have metadata stored separately:

```typescript
export const TagMetadataSchema = z.object({
  name: z.string().min(1).max(50), // The tag itself (e.g., "vc-search")

  // Visual
  color: z.string().optional(), // Hex color for UI badges
  icon: z.string().optional(), // Phosphor icon name

  // Temporal (for project-like tags)
  startDate: z.string().optional(), // When initiative started
  endDate: z.string().optional(), // Target/actual end date
  isArchived: z.boolean().default(false), // Hide from default views

  // Descriptive
  description: z.string().max(500).optional(),

  createdAt: z.string(),
});
export type TagMetadata = z.infer<typeof TagMetadataSchema>;
```

**Storage:**

```typescript
export const LedgerStorageSchema = z.object({
  // ... existing fields
  tagMetadata: z.array(TagMetadataSchema).optional(), // NEW: enrichment for tags
});
```

#### 7.2.3 How It Works

1. **Create entries as normal** with tags like `vc-search`, `series-a`, `company-a`
2. **Optional enrichment**: Add metadata to a tag (color, dates, description)
3. **Filter by tag**: View all entries with `#vc-search` tag
4. **Archive tag**: Set `isArchived: true` to hide tagged entries from default views
5. **No joins needed**: Everything is flat, filtering is client-side

#### 7.2.4 Example Use Cases

**VC Outreach Initiative:**

```typescript
// Tag metadata (optional enrichment)
{
  name: "vc-search",
  color: "#8B5CF6",
  description: "Series A VC outreach Q1 2026",
  startDate: "2026-01-15",
  endDate: "2026-03-31",
  isArchived: false
}

// Entries just have the tag
{ name: "Sequoia", type: "organization", tags: ["vc-search", "tier-1"] }
{ name: "Sarah Chen", type: "person", tags: ["vc-search", "intro-contact"] }
{ name: "a16z", type: "organization", tags: ["vc-search", "tier-1"] }
{ name: "Pitch Meeting", type: "event", tags: ["vc-search", "milestone"] }
```

**Filtering (view layer):**

```typescript
// Get all entries for a project
const vcSearchEntries = entries.filter((e) => e.tags?.includes('vc-search'));

// Filter out archived tags from default view
const activeTags = tagMetadata.filter((t) => !t.isArchived);
const visibleEntries = entries.filter(
  (e) => !e.tags?.every((tag) => tagMetadata.find((m) => m.name === tag)?.isArchived)
);
```

#### 7.2.5 UI Components

1. **Tag Filter Dropdown**: In list view, filter by any tag
2. **Smart Tag Pills**: Show enriched tags with color + icon
3. **Tag Manager**: View/edit tag metadata (dates, description, archive)
4. **"Projects" View**: Filter to show only tags with startDate/endDate (temporal tags)
5. **Archive Toggle**: Show/hide archived tag content

#### 7.2.6 Benefits of Flat Data

- **No migrations**: Tags already exist on entries
- **No joins**: Filtering is simple array operations
- **Flexible grouping**: Same entry can be in multiple "projects" via multiple tags
- **Optional enrichment**: Tags work without metadata, enrichment is progressive
- **Easy sync**: Just entries + optional tag metadata

---

### 7.3 Implementation Priority

| Feature                        | Priority | Complexity | Dependencies      |
| ------------------------------ | -------- | ---------- | ----------------- |
| Relationship Matrix Definition | P0       | Low        | None              |
| LinkEntryModal Type Filtering  | P0       | Medium     | Matrix definition |
| Multiple Relationships Support | P1       | Low        | Matrix definition |
| Collection Schema              | P1       | Low        | None              |
| Collection CRUD UI             | P1       | Medium     | Schema            |
| Add to Collection Action       | P1       | Low        | Collection CRUD   |
| Collection Filtering           | P2       | Medium     | Memberships       |
| Archive/Temporal Control       | P2       | Low        | Filtering         |
| Nested Collections             | P3       | Medium     | All above         |

---

## 8. Open Questions

1. **Session Integration**: How should Ledger entries appear in daily Tempo sessions? As a separate section? As tasks?
2. **Notifications**: Browser notifications for due check-ins? Push notifications later?
3. **Premium Gating**: Any Ledger features behind Tempo Extras paywall?

---

## 9. Appendix

### A. Relationship Type Presets

```typescript
const RELATIONSHIP_PRESETS = [
  'attendee',
  'stakeholder',
  'owner',
  'reports-to',
  'depends-on',
  'blocks',
  'related-to',
  'collaborator',
  'sponsor',
  'customer',
];
```

### B. Icon Mapping

```typescript
const ENTRY_TYPE_ICONS = {
  person: User, // from phosphor-solid
  place: MapPin, // from phosphor-solid
  thing: Wrench, // from phosphor-solid
};

const TIMELINE_EVENT_ICONS = {
  created: Plus,
  updated: Pencil,
  check_in: CheckCircle,
  comment_added: ChatCircle,
  link_added: Link,
  task_linked: ListChecks,
  task_completed: CheckSquare,
  status_change: ArrowsClockwise,
};
```

### C. Keyboard Shortcuts

| Shortcut  | Action                |
| --------- | --------------------- |
| `n`       | New entry             |
| `f`       | Focus search          |
| `1/2/3/4` | Filter tabs           |
| `Escape`  | Close modal / Go back |
| `Enter`   | Submit form           |
