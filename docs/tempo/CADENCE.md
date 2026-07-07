# Cadence System - PRD & Design Document

**Feature:** Cadence (Recurring Events with Connections)  
**App:** Tempo  
**Version:** 1.0  
**Date:** January 2026  
**Status:** Planning

---

## Executive Summary

Cadence is Tempo's system for managing **recurring events with full context**. A Cadence is simply a Ledger Event with recurrence configured—no new data model required. The feature adds:

1. **Calendar widget** in Sessions view showing today's cadences
2. **Post-meeting capture flow** for logging outcomes, attendees, and follow-ups
3. **Occurrence tracking** to record attended/missed/rescheduled status
4. **Connected visibility** so cadences appear on linked Person/Org/Thing Ledger pages
5. **Notification escalation** to ensure users never miss a commitment

**Key Principle:** A Cadence connects people, organizations, and things to a temporal anchor. When you're on a Person's page, you see your recurring meetings with them.

---

## 1. Product Requirements

### 1.1 Definition

**Cadence = Ledger Event with `recurrence` configured**

No new entry type. No new schema. We use the existing:

- `LedgerEntry` with `type: 'event'`
- `recurrence` field (already exists)
- `eventMeta` for start time, duration, virtual link, location
- `LedgerRelation` for connecting to people/orgs/things

### 1.2 User Stories

| ID   | As a...    | I want to...                                     | So that...                                |
| ---- | ---------- | ------------------------------------------------ | ----------------------------------------- |
| US-1 | Tempo user | Create a recurring meeting with attendees linked | I track all my cadences with full context |
| US-2 | Tempo user | See today's cadences in my Sessions view         | I know what's coming while I work         |
| US-3 | Tempo user | Be notified before cadences with escalation      | I never miss a meeting                    |
| US-4 | Tempo user | Log meeting outcomes after a cadence ends        | I have accountability records             |
| US-5 | Tempo user | See cadences on a Person's Ledger page           | I know my recurring touchpoints with them |
| US-6 | Tempo user | Attach documents to meeting records              | I preserve meeting materials              |
| US-7 | Tempo user | Track who attended and if they were on time      | I have full meeting accountability        |
| US-8 | Tempo user | Create follow-up tasks from post-meeting flow    | Actions don't fall through cracks         |

### 1.3 Core Features

#### 1.3.1 Calendar Widget (Sessions View)

A compact calendar display in the Sessions view (top-right panel) showing:

- Today's cadences as time blocks
- Current time indicator
- Next upcoming cadence highlighted
- Click to view cadence details

```
┌─────────────────────────────────────────────────────────────────┐
│  TEMPO - Sessions                                    [Calendar] │
│ ─────────────────────────────────────────────────── ┌─────────┐ │
│                                                     │ TODAY   │ │
│  ┌─────────────────────────────────────────────┐   │         │ │
│  │  Current Session: Deep Work Block           │   │ 9:00 ●──│ Standup
│  │  ████████████░░░░░░░░  45min remaining      │   │10:00 ●──│ 1:1 Sarah
│  │                                             │   │11:00    │ │
│  │  Tasks:                                     │   │12:00    │ │
│  │  ☑ Review pitch deck                        │   │ 1:00    │ │
│  │  ☐ Prepare meeting notes                    │   │ 2:00 ●──│ Client Sync
│  └─────────────────────────────────────────────┘   │ NOW ▼   │ │
│                                                     └─────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

#### 1.3.2 Post-Meeting Capture Modal

When a cadence's scheduled end time passes (or user triggers manually), a modal appears:

```
┌─────────────────────────────────────────────────────────┐
│  Meeting Complete: 1:1 with Sarah                       │
│ ───────────────────────────────────────────────────────│
│                                                         │
│  Did this meeting happen?   ○ Yes  ○ No  ○ Rescheduled │
│                                                         │
│  Attendees:                                             │
│    ☑ Sarah Chen        ○ On time  ○ Late  ○ No-show   │
│    ☑ You               ○ On time  ○ Late              │
│                                                         │
│  Actual duration:  [30 min ▼]  (scheduled: 30 min)     │
│                                                         │
│  Quick notes:                                           │
│  ┌─────────────────────────────────────────────────┐   │
│  │ Discussed Q1 goals, agreed on timeline...       │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  Attachments:  [+ Add file] (max 5MB per file)         │
│    📎 meeting-notes.pdf (234KB)                        │
│                                                         │
│  Follow-up tasks:  [+ Add task]                        │
│    ☐ Send proposal to Sarah (due: Jan 28)             │
│                                                         │
│  [Skip]                              [Save & Close]    │
└─────────────────────────────────────────────────────────┘
```

**Data captured:**

- Occurrence status (attended/rescheduled/cancelled)
- Attendee presence and punctuality
- Actual vs scheduled duration
- Notes (stored as comment on event)
- Attachments (blob storage with size limit)
- Follow-up tasks (created in Queue, linked to event)

#### 1.3.3 Connected Visibility

On any Ledger entry page, show cadences where that entry is linked:

**On Person "Sarah Chen" page:**

```
┌─ Cadences with Sarah ────────────────────────┐
│ ● 1:1 with Sarah - Weekly, Tue 10:00am       │
│   Next: Tomorrow                              │
│   Last: Jan 21 - Attended, 32min             │
│                                               │
│ ● Project Sync - Biweekly, Thu 2:00pm        │
│   Also with: Mike, Acme Corp                 │
│   Next: Jan 30                               │
└───────────────────────────────────────────────┘
```

**On Organization "Acme Corp" page:**

```
┌─ Cadences with Acme Corp ────────────────────┐
│ ● Client Sync - Weekly, Wed 2:00pm           │
│   Attendees: Sarah, Mike, You                │
│   Next: Jan 29                               │
│   Last 4 meetings: ✓ ✓ ✓ ✗ (75% attended)   │
└───────────────────────────────────────────────┘
```

#### 1.3.4 Notification Escalation

Cadences trigger notifications at multiple intervals:

| Tier     | Timing        | Style                               |
| -------- | ------------- | ----------------------------------- |
| Heads up | 15 min before | Standard notification               |
| Warning  | 5 min before  | Notification + sound                |
| Urgent   | 1 min before  | Persistent, requires acknowledgment |
| Overdue  | At start time | Critical alert if not acknowledged  |

Users can customize per-cadence.

### 1.4 Non-Goals (v1)

- External calendar sync (Google, Outlook) - see Roadmap
- AI-suggested meeting times
- Shared/team cadences
- Video conferencing integration
- Native mobile app push (PWA only)

---

## 2. Technical Specification

### 2.1 Data Model

**No new entry type.** Cadences use existing Ledger infrastructure:

```typescript
// Existing: LedgerEntry with type: 'event' and recurrence set
{
  id: "evt_123",
  type: "event",
  name: "1:1 with Sarah",
  recurrence: {
    frequency: "weekly",
    dayOfWeek: 2, // Tuesday
    time: "10:00"
  },
  eventMeta: {
    startDate: "2026-01-28T10:00:00Z",
    durationMinutes: 30,
    isVirtual: true,
    virtualLink: "https://zoom.us/j/123456"
  }
}

// Existing: Relations connect people/orgs/things to event
{
  sourceId: "person_sarah",
  targetId: "evt_123",
  sourceToTargetLabel: "attends",
  targetToSourceLabel: "attended-by"
}
```

### 2.2 Schema Additions

Add to `EventMetaSchema` in `src/schemas/ledger.schema.ts`:

```typescript
// Occurrence tracking for recurring events
occurrences: z.array(z.object({
  date: z.string(), // ISO date of this occurrence
  status: z.enum(['attended', 'missed', 'rescheduled', 'cancelled']),
  actualDurationMinutes: z.number().optional(),
  attendeeStatus: z.array(z.object({
    entryId: z.string(), // Linked person's Ledger ID
    attended: z.boolean(),
    punctuality: z.enum(['on-time', 'late', 'no-show']).optional(),
  })).optional(),
  notes: z.string().max(2000).optional(),
  attachmentIds: z.array(z.string()).optional(),
  followUpTaskIds: z.array(z.string()).optional(),
  loggedAt: z.string(), // When this was recorded
})).optional(),

// Attachments for events
attachments: z.array(z.object({
  id: z.string(),
  name: z.string().max(255),
  size: z.number().max(5 * 1024 * 1024), // 5MB limit
  mimeType: z.string(),
  blobKey: z.string(), // Reference to blob storage
  uploadedAt: z.string(),
})).max(20).optional(),

// Notification preferences for this event
notificationConfig: z.object({
  enabled: z.boolean().default(true),
  tiers: z.array(z.object({
    minutesBefore: z.number(),
    enabled: z.boolean(),
  })).default([
    { minutesBefore: 15, enabled: true },
    { minutesBefore: 5, enabled: true },
    { minutesBefore: 1, enabled: true },
  ]),
}).optional(),
```

### 2.3 File Structure

```
src/components/tempo/
├── cadence/                          # New cadence-specific components
│   ├── index.ts
│   ├── CalendarWidget.tsx            # Compact calendar for Sessions view
│   ├── PostMeetingModal.tsx          # Post-meeting capture flow
│   ├── CadenceCard.tsx               # Card for connected visibility
│   ├── OccurrenceHistory.tsx         # Past occurrences list
│   └── services/
│       ├── occurrence.service.ts     # Track/query occurrences
│       └── cadence-notification.service.ts  # Escalating notifications
├── ledger/
│   └── components/
│       └── LedgerCadences.tsx        # Cadences section on entry detail
├── session-manager/
│   └── components/
│       └── session-view.tsx          # Add CalendarWidget integration
```

### 2.4 Service Layer

#### 2.4.1 Occurrence Service

```typescript
// src/components/tempo/cadence/services/occurrence.service.ts

export class OccurrenceService {
  /**
   * Get cadences (events with recurrence) for a specific date
   */
  getCadencesForDate(date: Date): LedgerEntry[];

  /**
   * Get cadences linked to a specific Ledger entry
   */
  getCadencesForEntry(entryId: string): LedgerEntry[];

  /**
   * Calculate next occurrence date for a cadence
   */
  getNextOccurrence(cadence: LedgerEntry): Date;

  /**
   * Log an occurrence (post-meeting capture)
   */
  logOccurrence(cadenceId: string, occurrence: Occurrence): void;

  /**
   * Get occurrence history for a cadence
   */
  getOccurrenceHistory(cadenceId: string): Occurrence[];
}
```

#### 2.4.2 Notification Integration

Extend existing `browser-notification.service.ts`:

```typescript
// Schedule notifications for upcoming cadences
scheduleCadenceNotifications(cadence: LedgerEntry, occurrenceDate: Date): void;

// Clear scheduled notifications for a cadence
clearCadenceNotifications(cadenceId: string): void;

// Handle notification acknowledgment
acknowledgeCadenceNotification(cadenceId: string, tier: number): void;
```

### 2.5 UI Integration Points

| Location            | Component               | Integration                                             |
| ------------------- | ----------------------- | ------------------------------------------------------- |
| Sessions view       | `session-view.tsx`      | Add `CalendarWidget` in top-right panel                 |
| Sessions view       | Global                  | Trigger `PostMeetingModal` when cadence ends            |
| Ledger entry detail | `LedgerEntryDetail.tsx` | Add `LedgerCadences` section showing connected cadences |
| Notification center | New component           | Show upcoming cadences and missed occurrences           |

---

## 3. Implementation Phases

### Phase 1: Core Infrastructure (Week 1)

- [ ] Add schema fields to `EventMetaSchema` (occurrences, attachments, notificationConfig)
- [ ] Create `occurrence.service.ts` with basic CRUD
- [ ] Create `getCadencesForDate()` utility

### Phase 2: Calendar Widget (Week 2)

- [ ] Create `CalendarWidget.tsx` component
- [ ] Integrate into `session-view.tsx`
- [ ] Add current time indicator
- [ ] Add click-to-view cadence detail

### Phase 3: Post-Meeting Flow (Week 3)

- [ ] Create `PostMeetingModal.tsx` component
- [ ] Implement occurrence logging
- [ ] Add attendee status tracking
- [ ] Add notes capture (creates comment on event)
- [ ] Add follow-up task creation (creates Queue task, links to event)

### Phase 4: Attachments (Week 4)

- [ ] Design blob storage approach (localStorage base64 for v1, or R2)
- [ ] Add file upload UI to `PostMeetingModal`
- [ ] Implement size validation (5MB limit)
- [ ] Display attachments on event detail

### Phase 5: Connected Visibility (Week 5)

- [ ] Create `LedgerCadences.tsx` component
- [ ] Add to `LedgerEntryDetail.tsx` for Person/Org/Thing types
- [ ] Show next occurrence and last occurrence status
- [ ] Calculate attendance rate

### Phase 6: Notification Escalation (Week 6)

- [ ] Extend `cadence-notification.service.ts`
- [ ] Implement tiered scheduling (15m, 5m, 1m)
- [ ] Add acknowledgment tracking
- [ ] Integrate with Notification Center

---

## 4. User Flows

### 4.1 Creating a Cadence

1. User creates Event in Ledger
2. User sets recurrence (weekly, biweekly, etc.)
3. User links attendees (Person entries) via relationships
4. User optionally links Organization, Thing (pitch deck, project)
5. Cadence now appears in Calendar Widget on scheduled days

### 4.2 Session Day with Cadences

1. User opens Sessions view
2. Calendar Widget shows today's cadences
3. 15 minutes before cadence: notification appears
4. 5 minutes before: more urgent notification
5. User acknowledges or joins meeting
6. After scheduled end time: Post-Meeting Modal appears
7. User logs outcome, attendees, notes, follow-ups
8. Data saved to occurrence history

### 4.3 Viewing Connected Cadences

1. User opens Person's Ledger page (e.g., "Sarah Chen")
2. "Cadences with Sarah" section shows all recurring events where Sarah is linked
3. User can see next occurrence, last attendance, attendance rate
4. Click cadence to view full details and history

---

## 5. Success Criteria

| Metric                      | Target                                    |
| --------------------------- | ----------------------------------------- |
| Post-meeting capture rate   | > 70% of cadences have logged occurrences |
| Notification acknowledgment | > 90% acknowledged before start time      |
| Missed cadence rate         | < 5%                                      |
| Attachment usage            | Track adoption (no target for v1)         |
| Follow-up task creation     | Track adoption (no target for v1)         |

---

## 6. Future Considerations

See [ROADMAP.md](./ROADMAP.md) for:

- External calendar integration (Google, Outlook, Apple)
- Native mobile push notifications
- IoT device notifications (smartwatch, pager)
- AI-powered meeting prep and summaries
- Team/shared cadences

---

## Related Documentation

- [Vision](./VISION.md) - Overall Tempo vision and philosophy
- [The Ledger](./THE_LEDGER.md) - Core Ledger system (Events live here)
- [Notification Center](./NOTIFICATION_CENTER.md) - Global notification system
- [Session Components](./SESSION_COMPONENTS.md) - Session modals and flows
- [Roadmap](./ROADMAP.md) - Future features

---

## Document History

| Date         | Author       | Change      |
| ------------ | ------------ | ----------- |
| January 2026 | Product Team | Initial PRD |
