# Notification Center - PRD & Design Document

**Feature:** Global Notification Center  
**App:** Tempo  
**Version:** 1.0  
**Date:** January 2026  
**Status:** Planning

---

## Executive Summary

The Notification Center is Tempo's global system for **threat detection and follow-up tracking**. It lives at the `/tempo` app level and surfaces things that need immediate attention, tracks incomplete commitments, and provides accountability metrics.

**Philosophy:** The system treats missed commitments like threats to your reputation and relationships. It creates healthy urgency without anxiety. Not a nag—a guardian.

---

## 1. Product Requirements

### 1.1 Core Concept: Threat Response

The Notification Center creates a "threat response" to ensure users:

- Hit their meetings on time
- Don't miss recurring commitments
- Complete follow-ups they committed to
- Maintain accountability on promises made

**Threat Levels:**

| Level        | Icon   | Trigger                                       | Behavior                                |
| ------------ | ------ | --------------------------------------------- | --------------------------------------- |
| **Critical** | Red    | Meeting in <5 min, overdue follow-up          | Persistent, sound, can't dismiss easily |
| **Warning**  | Orange | Missing notes (2+ days), approaching deadline | Prominent but dismissible               |
| **Info**     | Blue   | Upcoming in 24h, FYI items                    | Low priority, batched                   |

### 1.2 User Stories

| ID   | As a...    | I want to...                                       | So that...                             |
| ---- | ---------- | -------------------------------------------------- | -------------------------------------- |
| US-1 | Tempo user | See all threats in one place                       | I know what needs attention NOW        |
| US-2 | Tempo user | Be alerted when cadences are starting soon         | I never miss a meeting                 |
| US-3 | Tempo user | See cadences I attended but never logged notes for | I complete my accountability records   |
| US-4 | Tempo user | See overdue follow-up tasks from meetings          | Promises don't fall through cracks     |
| US-5 | Tempo user | View upcoming cadences for next 24 hours           | I can mentally prepare                 |
| US-6 | Tempo user | See my accountability metrics                      | I understand my patterns and improve   |
| US-7 | Tempo user | Snooze notifications temporarily                   | I can focus when needed                |
| US-8 | Tempo user | Configure notification preferences                 | I control how aggressive the system is |

### 1.3 Core Features

#### 1.3.1 Threats Panel (Act Now)

Items requiring immediate attention:

```
⚠️  THREATS (Act Now)
┌─────────────────────────────────────────────────────────────┐
│ 🔴 Client Sync starts in 5 minutes                          │
│    Attendees: Sarah, Mike | Acme Corp                       │
│    [Join Meeting]  [Snooze 5m]  [Skip This Occurrence]      │
├─────────────────────────────────────────────────────────────┤
│ 🟠 1:1 with Sarah - No post-meeting notes (2 days ago)      │
│    You marked as attended but never logged notes            │
│    [Add Notes Now]  [Dismiss]                               │
├─────────────────────────────────────────────────────────────┤
│ 🟠 Follow-up: Send proposal to Mike (due yesterday)         │
│    Created from: Client Sync on Jan 20                      │
│    [Mark Complete]  [Reschedule]  [Add to Today's Session]  │
└─────────────────────────────────────────────────────────────┘
```

**Threat Sources:**

- Cadences starting within 15 minutes
- Cadences with unlogged occurrences (attended but no notes)
- Follow-up tasks that are overdue
- Ledger entries due for check-in (recurrence triggered)
- Queue tasks past due date

#### 1.3.2 Upcoming Panel

Next 24 hours of cadences:

```
📅 UPCOMING (Next 24 Hours)
┌─────────────────────────────────────────────────────────────┐
│ ○ Team Standup - Tomorrow 9:00am                            │
│   Attendees: Team                                           │
├─────────────────────────────────────────────────────────────┤
│ ○ 1:1 with Sarah - Tomorrow 10:00am                         │
│   Prep: Review Q1 goals doc                                 │
├─────────────────────────────────────────────────────────────┤
│ ○ Weekly Review - Tomorrow 4:00pm                           │
│   30 minutes, Self                                          │
└─────────────────────────────────────────────────────────────┘
```

#### 1.3.3 Accountability Dashboard

Weekly metrics at a glance:

```
📊 ACCOUNTABILITY (This Week)
┌─────────────────────────────────────────────────────────────┐
│ Cadences attended:     8/10 (80%)  ████████░░               │
│ On-time rate:          7/8 (87%)   ███████░░░               │
│ Notes logged:          5/8 (62%)   ██████░░░░               │
│ Follow-ups completed:  3/5 (60%)   ██████░░░░               │
│                                                             │
│ Streak: 🔥 3 days perfect attendance                        │
└─────────────────────────────────────────────────────────────┘
```

**Metrics tracked:**

- Cadence attendance rate
- On-time percentage
- Post-meeting notes logging rate
- Follow-up task completion rate
- Consecutive days with 100% attendance (streak)

#### 1.3.4 Notification Bell & Badge

Global notification indicator in Tempo header:

```
┌──────────────────────────────────────────────────────────────┐
│  TEMPO                                        🔔 3  [Profile] │
└──────────────────────────────────────────────────────────────┘
                                                  │
                                            Badge shows count
                                            of critical/warning items
```

Clicking bell opens Notification Center panel.

#### 1.3.5 Push Notification Integration

Web push notifications fire for threats:

| Trigger                   | Title                            | Body                            | Action                   |
| ------------------------- | -------------------------------- | ------------------------------- | ------------------------ |
| 15 min before cadence     | "1:1 with Sarah in 15 min"       | "Starts at 10:00am"             | Opens cadence detail     |
| 5 min before cadence      | "Starting soon: 1:1 with Sarah"  | "Join now or snooze"            | Join meeting link        |
| 1 min before cadence      | "NOW: 1:1 with Sarah"            | "Click to join"                 | Join meeting link        |
| Overdue follow-up         | "Overdue: Send proposal to Mike" | "Created from Client Sync"      | Opens task               |
| Unlogged meeting (2 days) | "Missing notes: 1:1 with Sarah"  | "You attended but never logged" | Opens post-meeting modal |

### 1.4 Non-Goals (v1)

- Native mobile push (PWA web push only)
- IoT device notifications
- AI-generated meeting prep
- Team notifications
- Email notifications

---

## 2. Technical Specification

### 2.1 Architecture

The Notification Center aggregates threats from multiple sources:

```
┌─────────────────────────────────────────────────────────────┐
│                   NOTIFICATION CENTER                        │
│                                                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │  Cadence    │  │   Queue     │  │   Ledger    │         │
│  │  Service    │  │  Service    │  │  Service    │         │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘         │
│         │                │                │                 │
│         ▼                ▼                ▼                 │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Threat Aggregation Service              │   │
│  │                                                      │   │
│  │  • Upcoming cadences (from Ledger events)           │   │
│  │  • Unlogged occurrences (from occurrence history)   │   │
│  │  • Overdue tasks (from Queue)                       │   │
│  │  • Due check-ins (from Ledger recurrence)           │   │
│  └──────────────────────────────────────────────────────┘   │
│                          │                                  │
│                          ▼                                  │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Notification UI Components              │   │
│  │  • NotificationBell (header badge)                  │   │
│  │  • NotificationCenter (slide-out panel)             │   │
│  │  • ThreatCard (individual threat display)           │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 Data Model

No new persistent storage. Notification Center queries existing data:

```typescript
interface Threat {
  id: string;
  type: 'cadence-upcoming' | 'cadence-unlogged' | 'task-overdue' | 'checkin-due';
  level: 'critical' | 'warning' | 'info';
  title: string;
  description: string;
  sourceId: string; // Ledger entry ID or Queue task ID
  sourceType: 'event' | 'task' | 'entry';
  timestamp: Date; // When threat becomes relevant
  actions: ThreatAction[]; // Available actions
  dismissible: boolean;
  snoozeable: boolean;
}

interface ThreatAction {
  label: string;
  action: 'open' | 'complete' | 'snooze' | 'dismiss' | 'join' | 'add-notes';
  payload?: Record<string, unknown>;
}

interface AccountabilityMetrics {
  period: 'day' | 'week' | 'month';
  cadencesScheduled: number;
  cadencesAttended: number;
  onTimeCount: number;
  notesLoggedCount: number;
  followUpsCreated: number;
  followUpsCompleted: number;
  currentStreak: number;
}
```

### 2.3 File Structure

```
src/components/tempo/
├── notifications/                    # New notification system
│   ├── index.ts
│   ├── NotificationCenter.tsx        # Main slide-out panel
│   ├── NotificationBell.tsx          # Header bell with badge
│   ├── ThreatCard.tsx                # Individual threat display
│   ├── UpcomingCard.tsx              # Upcoming cadence card
│   ├── AccountabilityDashboard.tsx   # Metrics display
│   ├── services/
│   │   ├── threat-aggregation.service.ts   # Queries all sources
│   │   ├── accountability.service.ts       # Calculates metrics
│   │   └── notification-scheduler.service.ts # Schedules web push
│   └── hooks/
│       ├── useThreats.ts             # Reactive threat list
│       └── useAccountability.ts      # Reactive metrics
├── TempoApp.tsx                      # Add NotificationBell to header
```

### 2.4 Service Layer

#### 2.4.1 Threat Aggregation Service

```typescript
// src/components/tempo/notifications/services/threat-aggregation.service.ts

export class ThreatAggregationService {
  /**
   * Get all current threats, sorted by severity and time
   */
  getThreats(): Threat[];

  /**
   * Get threats of a specific type
   */
  getThreatsByType(type: Threat['type']): Threat[];

  /**
   * Get count of critical + warning threats (for badge)
   */
  getThreatCount(): number;

  /**
   * Dismiss a threat (temporarily hidden)
   */
  dismissThreat(threatId: string): void;

  /**
   * Snooze a threat for N minutes
   */
  snoozeThreat(threatId: string, minutes: number): void;

  /**
   * Get upcoming cadences for next N hours
   */
  getUpcoming(hours: number): LedgerEntry[];
}
```

#### 2.4.2 Accountability Service

```typescript
// src/components/tempo/notifications/services/accountability.service.ts

export class AccountabilityService {
  /**
   * Get accountability metrics for a time period
   */
  getMetrics(period: 'day' | 'week' | 'month'): AccountabilityMetrics;

  /**
   * Get current attendance streak (consecutive perfect days)
   */
  getCurrentStreak(): number;

  /**
   * Get historical trend data
   */
  getTrend(metric: string, days: number): TrendData[];
}
```

### 2.5 UI Integration

| Location              | Component            | Integration                         |
| --------------------- | -------------------- | ----------------------------------- |
| `TempoApp.tsx` header | `NotificationBell`   | Shows badge, opens panel on click   |
| Global overlay        | `NotificationCenter` | Slide-out panel with all sections   |
| Sessions view         | Alert banner         | Shows next cadence if within 30 min |

---

## 3. Implementation Phases

### Phase 1: Threat Aggregation (Week 1)

- [ ] Create `threat-aggregation.service.ts`
- [ ] Query cadences from Ledger (events with recurrence)
- [ ] Query overdue tasks from Queue
- [ ] Query unlogged occurrences from event history
- [ ] Query due check-ins from Ledger

### Phase 2: Notification UI (Week 2)

- [ ] Create `NotificationBell.tsx` with badge
- [ ] Create `NotificationCenter.tsx` slide-out panel
- [ ] Create `ThreatCard.tsx` component
- [ ] Integrate into `TempoApp.tsx` header

### Phase 3: Actions & Interactions (Week 3)

- [ ] Implement dismiss functionality (session storage)
- [ ] Implement snooze functionality (with timer)
- [ ] Add action handlers (open, complete, join, add-notes)
- [ ] Add post-meeting modal trigger from threat card

### Phase 4: Accountability Dashboard (Week 4)

- [ ] Create `accountability.service.ts`
- [ ] Calculate attendance metrics from occurrence history
- [ ] Calculate follow-up completion from Queue
- [ ] Create `AccountabilityDashboard.tsx` component
- [ ] Implement streak tracking

### Phase 5: Push Notifications (Week 5)

- [ ] Extend `notification-scheduler.service.ts`
- [ ] Schedule notifications for upcoming cadences
- [ ] Add notification for overdue items (daily digest)
- [ ] Add notification for unlogged meetings (2 day delay)

### Phase 6: Polish (Week 6)

- [ ] Notification sound effects
- [ ] Animation for new threats appearing
- [ ] Settings panel for notification preferences
- [ ] Performance optimization (polling vs reactive)

---

## 4. User Flows

### 4.1 Morning Check-In

1. User opens Tempo
2. Notification bell shows badge with count
3. User clicks bell, sees Notification Center
4. Threats panel shows: "1:1 with Sarah in 30 min"
5. Upcoming panel shows: rest of day's cadences
6. Accountability shows: "Week so far: 5/6 attended"
7. User acknowledges upcoming meeting, starts session work

### 4.2 Missing Meeting Notes

1. User attended "Client Sync" 2 days ago
2. User marked it as attended but closed modal without notes
3. Notification Center shows: "Client Sync - No notes (2 days ago)"
4. User clicks "Add Notes Now"
5. Post-Meeting Modal opens with that occurrence
6. User adds notes, saves
7. Threat disappears from Notification Center

### 4.3 Overdue Follow-Up

1. User created follow-up task "Send proposal" from meeting
2. Task due date was yesterday
3. Notification Center shows: "Overdue: Send proposal to Mike"
4. User can: Mark Complete, Reschedule, or Add to Today's Session
5. User clicks "Add to Today's Session"
6. Task added to current session, threat cleared

---

## 5. Success Criteria

| Metric                          | Target                                          |
| ------------------------------- | ----------------------------------------------- |
| Threat acknowledgment rate      | > 80% of critical threats acted on within 5 min |
| Notification center usage       | > 50% of users check daily                      |
| Accountability improvement      | Users show improving trends over first month    |
| Push notification click-through | > 30% of push notifications clicked             |

---

## 6. Future Considerations

See [ROADMAP.md](./ROADMAP.md) for:

- Native mobile push notifications
- IoT device notifications (smartwatch, pager)
- AI-generated daily briefing
- Team notifications and shared accountability
- Email digest option

---

## Related Documentation

- [Vision](./VISION.md) - Overall Tempo vision and philosophy
- [Cadence](./CADENCE.md) - Recurring events (primary threat source)
- [The Ledger](./THE_LEDGER.md) - Entry check-ins (threat source)
- [Roadmap](./ROADMAP.md) - Future features

---

## Document History

| Date         | Author       | Change      |
| ------------ | ------------ | ----------- |
| January 2026 | Product Team | Initial PRD |
