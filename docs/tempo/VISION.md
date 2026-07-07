# Tempo Vision Document

**App:** Tempo  
**Version:** 2.0 Vision  
**Date:** January 2026  
**Status:** Living Document

---

## The Promise

**Tempo is the centralized action node for people who need to focus, crush tasks, and never miss a commitment.**

Whether you have ADHD, juggle multiple roles, or simply refuse to let life's complexity defeat you—Tempo is your external brain for temporal accountability.

> **Help Type B personalities be Type A.**

Tempo blends flow state with organized meetings. Your creative work sessions and your recurring commitments live in the same system—connected, visible, never forgotten.

---

## The Problem We Solve

### The Attention Fragmentation Crisis

Modern knowledge workers face an unprecedented assault on their attention:

| Challenge                | Traditional Tools                          | Tempo's Answer                                                              |
| ------------------------ | ------------------------------------------ | --------------------------------------------------------------------------- |
| **Task overload**        | Static to-do lists that grow forever       | AI-powered brain dump that transforms chaos into time-boxed sessions        |
| **Meeting chaos**        | Calendar grids across 3+ accounts          | Cadence system with connected people/orgs/things + aggressive notifications |
| **Context switching**    | Tab soup, app switching, lost threads      | Single pane of glass for tasks, commitments, and accountability             |
| **Time blindness**       | "It's already 3pm?!"                       | Proactive notifications across every device you own                         |
| **Accountability gaps**  | Promises made, promises forgotten          | The Ledger tracks every commitment with timestamped history                 |
| **Post-meeting amnesia** | What did we discuss? What's the follow-up? | Mandatory post-meeting capture with attendee tracking                       |

### Who Tempo Serves

1. **ADHD professionals** - Time blindness is real. Tempo compensates with multi-device, escalating notifications that refuse to be ignored.

2. **Multi-role jugglers** - The engineering manager who's also a parent, a side project founder, and responsible for remembering birthdays. One system, all roles.

3. **Remote workers** - When every meeting is a Zoom link and "quick syncs" multiply like rabbits, Tempo ensures nothing falls through the cracks.

4. **Type B personalities who need Type A outcomes** - Creative, flexible thinkers who still need to show up on time and follow through on commitments.

---

## Core Philosophy

### 1. Centralized Action Node

Tempo is not another app in your stack—it's the **hub** that makes sense of your commitments.

```
                         ┌─────────────────┐
                         │     TEMPO       │
                         │   (The Hub)     │
                         └────────┬────────┘
                                  │
         ┌────────────────────────┼────────────────────────┐
         │                        │                        │
         ▼                        ▼                        ▼
   ┌───────────┐           ┌────────────┐           ┌────────────┐
   │   Tasks   │           │  Cadences  │           │   People   │
   │  (Queue)  │◄─────────►│  (Events)  │◄─────────►│  (Ledger)  │
   └───────────┘           └────────────┘           └────────────┘
         │                        │                        │
         │                        ▼                        │
         │               ┌────────────────┐                │
         └──────────────►│  Notification  │◄───────────────┘
                         │    Center      │
                         └───────┬────────┘
                                 │
                  ┌──────────────┼──────────────┐
                  ▼              ▼              ▼
              Computer        Phone          IoT*
              (Browser)       (PWA)      (Watch/Pager)

              * Future roadmap
```

### 2. Cadences as Connective Tissue

A **Cadence** is a recurring event that connects:

- **People** who attend
- **Organizations** involved
- **Things** being discussed (pitch deck, project, document)
- **Places** where it happens

When you're on a Person's Ledger page, you see their upcoming cadences. When you're on an Organization page, you see all recurring meetings with them. Everything is connected.

### 3. Never Miss a Commitment

The core promise is **temporal accountability**:

- **Threat-level notifications** - The system treats missed commitments like threats to your reputation
- **Escalating alerts** - If you haven't acknowledged a meeting 5 minutes before, we escalate
- **Multi-device reach** - Computer, phone, and eventually a pager on your nightstand
- **Redundancy by design** - If one notification channel fails, another catches you

### 4. Work With Your Brain, Not Against It

Traditional productivity tools assume neurotypical attention patterns. Tempo doesn't.

| ADHD Challenge    | Tempo's Design Response                                 |
| ----------------- | ------------------------------------------------------- |
| Time blindness    | Visual countdown timers, calendar widget always visible |
| Hyperfocus traps  | Automatic break prompts, session boundaries             |
| Task paralysis    | AI groups tasks into manageable stories                 |
| Forgetfulness     | Everything logged to timeline, nothing lost             |
| Meeting amnesia   | Post-meeting capture modal with attendee tracking       |
| Follow-up failure | Notification center surfaces incomplete commitments     |

### 5. Post-Meeting Accountability

When a cadence ends, Tempo prompts:

- Did the meeting happen?
- Who attended? Were they on time?
- How long did it actually run?
- What are the key notes/takeaways?
- Any attachments to preserve?
- What follow-ups were created?

This data flows back to the connected Ledger entries, building a complete history.

---

## The Four Pillars + Two New Systems

### Pillar 1: Brain Dump → Sessions

**Transform chaos into structure.**

1. Dump everything in your head (raw text, no formatting required)
2. AI groups related items into "stories" (focus areas)
3. Stories become time-boxed sessions with breaks built in
4. Execute sessions with Pomodoro-style timers

### Pillar 2: The Queue

**Your prioritized backlog.**

- Tasks live here until scheduled or completed
- FROG designation for tasks you're avoiding
- Due dates with overdue tracking
- Schedule tasks into today's session with one click

### Pillar 3: The Ledger

**Accountability for people, places, things, organizations, and events.**

- Track contacts, organizations, events, places, and projects
- Graph-based relationships between entries
- Recurring check-ins with structured criteria
- Full timeline of every interaction
- **Cadences visible on connected entries** (see a person's upcoming meetings)

### Pillar 4: Sessions View

**Execute your plan.**

- Active session with timer
- Task completion tracking
- **Calendar widget (top-right)** showing today's cadences
- Upcoming cadence alerts integrated into session flow

### New System: Cadences

**Recurring events with full context.**

- Events with recurrence = Cadences
- Connected to attendees (people), organizations, materials (things)
- Calendar widget in Sessions view
- Post-meeting capture flow
- Occurrence tracking (attended/missed/rescheduled)
- Attachments support (meeting notes, documents)

### New System: Notification Center

**Global threat detection and follow-up tracking.**

- Lives at `/tempo` app level
- Surfaces things needing immediate attention
- Tracks incomplete follow-ups
- Shows accountability metrics
- Escalating alert system

---

## Device Strategy

### Today (v1)

| Device            | Implementation            | Status |
| ----------------- | ------------------------- | ------ |
| **Desktop**       | Web app (browser)         | Live   |
| **Mobile**        | PWA (installable web app) | Live   |
| **Notifications** | Web Push API              | Live   |

### Tomorrow (Roadmap)

| Device                 | Implementation                     | Status      |
| ---------------------- | ---------------------------------- | ----------- |
| **External Calendars** | Google, Outlook, Apple (read-only) | Planned     |
| **Mobile Native**      | iOS + Android apps                 | Planned     |
| **Smartwatch**         | Wear OS / watchOS apps             | Planned     |
| **Pager/IoT**          | Custom hardware or integrations    | Exploratory |
| **Desktop Native**     | Electron or Tauri app              | Planned     |

The goal: **No matter where you are or what you're doing, Tempo can reach you.**

---

## Success Metrics

### For Users

1. **Zero missed meetings** - If you set a cadence, you make that cadence
2. **Complete meeting records** - Every meeting has notes, attendee status, follow-ups logged
3. **Reduced anxiety** - Knowing everything is captured and scheduled
4. **Increased focus** - Time-boxed sessions reduce context switching
5. **Maintained relationships** - Ledger check-ins prevent dropped connections

### For Tempo

1. **Daily active users** - Are people using this every day?
2. **Session completion rate** - Do users finish what they start?
3. **Cadence adherence** - Are users making their commitments?
4. **Post-meeting capture rate** - Are users logging meeting outcomes?
5. **Multi-device engagement** - Are notifications reaching users across devices?

---

## Competitive Positioning

| Tool                | Focus                   | Tempo's Differentiation                                                                          |
| ------------------- | ----------------------- | ------------------------------------------------------------------------------------------------ |
| **Todoist/Things**  | Task lists              | Tempo adds time-boxing, sessions, AI grouping, and meeting integration                           |
| **Google Calendar** | Event scheduling        | Tempo adds task integration, accountability tracking, ADHD-friendly design, post-meeting capture |
| **Notion**          | All-in-one workspace    | Tempo is laser-focused on temporal accountability, not general docs                              |
| **Focusmate**       | Accountability partners | Tempo is self-accountability with aggressive notifications                                       |
| **Sunsama**         | Daily planning          | Tempo adds graph-based relationships, Ledger accountability, notification center                 |

**Tempo's unique position:** The only tool designed specifically for people who need external structure to manage time, with connected relationship tracking and a threat-level notification system.

---

## The Vision Statement

> **Tempo: Your external brain for time.**
>
> Focus on what matters. Never miss what's important. Crush your commitments.
>
> Help Type B personalities be Type A.

---

## Related Documentation

- [The Ledger](./THE_LEDGER.md) - Accountability system for people, places, things
- [Cadence System](./CADENCE.md) - Recurring events with connections and post-meeting flow
- [Notification Center](./NOTIFICATION_CENTER.md) - Global threat detection and follow-up tracking
- [Session Components](./SESSION_COMPONENTS.md) - Task and timer completion flows
- [Roadmap](./ROADMAP.md) - Future features and timeline

---

## Document History

| Date         | Author      | Change                  |
| ------------ | ----------- | ----------------------- |
| January 2026 | Vision Team | Initial vision document |

---

_This is a living document. As Tempo evolves, so does this vision._
