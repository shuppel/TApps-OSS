# Celander - Product Requirements Document

**Version:** 1.0  
**Last Updated:** February 4, 2026  
**Status:** Pre-Development

---

## Executive Summary

**Celander** is a revolutionary calendar coordination system built on asymmetric multiplayer architecture. Unlike traditional calendars that require all participants to install an app, Celander works with **just one user** having the app. Family members, friends, and groups can participate via **SMS/email**, with natural language responses automatically converted to calendar events.

**Core Innovation:** "Farm out" coordination to non-users. Send weekly check-ins ("Any plans for the next two weeks?"), parse text responses ("Thursday 3pm dentist, Friday dinner with Sarah"), and create calendar invites—all without forcing others to adopt new software.

---

## Vision Statement

> **"Only one person needs Celander to coordinate everyone."**

Celander removes the friction of calendar adoption by meeting people where they are—text messages and email. It's the **asymmetric multiplayer calendar** that makes family scheduling, group coordination, and social planning effortless.

---

## Problem Statement

### Current Pain Points

1. **Adoption Friction:** Traditional calendars require everyone to install the same app, create accounts, and learn new interfaces.
2. **Context Switching:** Families juggle Google Calendar, iCal, text threads, email chains, and sticky notes.
3. **Implicit Dependencies:** "Wife out = Dad has kids" logic isn't captured anywhere—it's tribal knowledge.
4. **Coordination Tax:** Weekly check-ins ("What's your schedule?") happen via text but never sync to calendars.
5. **Group Scheduling Hell:** Sports teams, book clubs, rugby friends—coordinating with 10+ people via text is chaos.

### What Users Actually Do

- Text family: "Any plans Thursday?"
- Get response: "Dentist at 3, dinner at 6"
- Manually add to calendar
- Forget to factor in dependencies (spouse unavailable = I have the kids)
- Repeat every week

---

## Solution Overview

### Asymmetric Multiplayer Model

**Primary User (Celander App Owner):**

- Has full Celander app installed
- Creates events, manages family/group coordination
- Sends SMS/email "farm outs" to participants
- Receives structured or unstructured responses
- Calendar auto-populates based on responses

**Secondary Participants (No App Required):**

- Receive SMS/email prompts ("Plans for next 2 weeks?")
- Reply with natural language ("Thursday 3pm dentist, Friday dinner")
- Receive calendar invites (iCal format via email/SMS)
- Can accept/decline via standard calendar apps
- **Optional:** Can sign up for Celander later for full features

### Core Workflows

#### 1. **Solo Mode (Single Player)**

- User creates personal events (dentist, gym, work meetings)
- View today's schedule + free time blocks
- Set recurring events (weekly rugby practice)
- Track downtime trends

#### 2. **Family Coordination (Asymmetric Multiplayer)**

- **Farm Out Request:** "Hey family, any plans for Feb 10-24?"
- **Response Parsing:** Wife texts back: "Feb 14 dinner with Lisa, Feb 18 book club"
- **Auto-Populate:** Events added to Celander with dependency logic
- **Dependency Inference:** "Wife out Feb 14 7pm-10pm" = "Erikk has kids Feb 14 7pm-10pm"
- **Calendar Invite Sent:** Wife receives iCal invite to confirm

#### 3. **Group Management (Circles)**

- **Rugby Team Example:**
  - Erikk creates "Rugby Friends" circle
  - Adds players (phone numbers/emails)
  - Sends match invitation via SMS
  - Players respond: "In", "Out", "Maybe"
  - Erikk sees RSVP status in Celander
  - Non-responders get reminder SMS

#### 4. **Event Farming (Delegation)**

- **Pattern A:** "Who wants to take kids to soccer Saturday?"
  - Broadcast to family group
  - First to claim gets the event
  - Others see it's covered

- **Pattern B:** "Erikk, can you do school pickup Thursday?"
  - Direct assignment to specific person
  - Recipient must accept/decline
  - Counter-offer option ("Can't do Thursday, but Friday works")

---

## User Personas

### Primary User: "The Coordinator" (Erikk)

- Has Celander app installed
- Manages family schedule (spouse, 2 kids)
- Coordinates rugby team (15 friends)
- Wants to reduce coordination tax
- Doesn't want to force everyone to install an app

### Secondary User: "The Participant" (Spouse/Friend)

- Receives SMS/email prompts
- Replies with schedule updates
- Gets calendar invites
- **May never install Celander** (and that's fine)
- Can opt-in later if they want full features

### Power User: "The Family Admin"

- Spouse installs Celander too
- Both can create/farm events
- Shared family calendar
- Kids' activities visible to both parents
- Dependency logic: "If one parent out, other has kids"

---

## Core Features (V1)

### 1. Calendar View (Mobile-First)

**Today View (Home Screen):**

```
┌────────────────────────────────┐
│  Tuesday, Feb 4                │
│  ───────────────────────       │
│  🌅 6:00 AM - 8:00 AM         │
│     FREE TIME                  │
│                                │
│  💼 8:00 AM - 9:00 AM         │
│     Standup (Work)             │
│                                │
│  🌅 9:00 AM - 12:00 PM        │
│     FREE TIME (3 hours)        │
│                                │
│  🍽️ 12:00 PM - 1:00 PM       │
│     Lunch with Sarah           │
│                                │
│  🏉 6:00 PM - 8:00 PM         │
│     Rugby Practice             │
│                                │
│  👶 8:00 PM - 9:00 PM         │
│     Kids Bedtime (Wife Out)    │
└────────────────────────────────┘
```

**Features:**

- Events AND free time blocks visible
- Visual distinction: Events = solid blocks, Free Time = subtle gradient
- Dependency indicators ("Wife Out" = implicit kid duty)
- Quick actions: Tap to edit, long-press to farm out

### 2. Event Farming (SMS/Email Coordination)

**Farm Out Dialog:**

```
┌────────────────────────────────┐
│  Farm Out Event                │
│  ───────────────────────       │
│  To: [Family Group ▼]          │
│  Message:                      │
│  "Any plans for Feb 10-24?"    │
│                                │
│  [ ] Send via SMS              │
│  [x] Send via Email            │
│                                │
│  [Cancel]  [Send Request]      │
└────────────────────────────────┘
```

**Response Parsing (NLP):**

- "Thursday 3pm dentist" → Event: Feb 6, 3:00 PM, Dentist
- "Dinner Friday 6-9" → Event: Feb 7, 6:00 PM - 9:00 PM, Dinner
- "Book club next Tuesday" → Event: Feb 11, 7:00 PM (default time), Book Club
- "Nothing planned" → No events added

**Calendar Invite Generation:**

- Auto-generates `.ics` file
- Sent via email with "Add to Calendar" button
- SMS includes Google Calendar link (gcal.google.com/event?...)
- Recipient can accept/decline from native calendar app

### 3. Trust & Circles

**Trust Model:**

- **Bidirectional Trust Required:** Both parties must accept
- **Trust Tiers:**
  - **Family:** See all events, can farm out, dependency logic enabled
  - **Friends:** See availability (free/busy), can request hangouts
  - **Acquaintances:** See public events only

**Circle Management:**

```
┌────────────────────────────────┐
│  Circles                       │
│  ───────────────────────       │
│  👨‍👩‍👧‍👦 Family (4 members)  │
│     - Spouse, Kid 1, Kid 2     │
│                                │
│  🏉 Rugby Friends (15)         │
│     - 12 signed up, 3 via SMS  │
│                                │
│  📚 Book Club (8)              │
│     - 5 signed up, 3 via Email │
│                                │
│  [+ Create New Circle]         │
└────────────────────────────────┘
```

**Adding Participants:**

- **Option A (QR Code):** In-person pairing, instant trust
- **Option B (Email):** Send invite link via Resend
- **Option C (SMS):** Send invite link via SMS gateway
- **Option D (Manual):** Add phone/email, farm out without signup

### 4. Dependency Logic (Implicit Scheduling)

**Example: Spouse Out = Parent Has Kids**

```typescript
// Spouse creates event: "Dinner with Lisa, Feb 14, 7pm-10pm"
// System detects:
// - Spouse = primary caregiver
// - Kids exist in family (Kid 1, Kid 2)
// - No conflicting parent event
// Auto-creates:
Event {
  title: "Kids (Spouse Out)",
  owner: "Erikk",
  start: "Feb 14, 7pm",
  end: "Feb 14, 10pm",
  type: "dependency",
  parent_event_id: spouse_dinner_event.id,
  participants: ["Kid 1", "Kid 2"]
}
```

**Dependency Rules (Configurable):**

- "If Spouse out, I have kids"
- "If I have rugby, Spouse has kids"
- "If both parents out, Grandma has kids" (fallback dependency)

### 5. Event Delegation (Both Patterns)

**Pattern A: "Who Wants This?"**

```
┌────────────────────────────────┐
│  Delegate Task                 │
│  ───────────────────────       │
│  "Who can take kids to soccer  │
│   practice Saturday 9am?"      │
│                                │
│  Send to: [Family Group ▼]    │
│                                │
│  [Broadcast to All]            │
└────────────────────────────────┘

// Family members reply:
// - Spouse: "I can do it"
// - Erikk sees: "Spouse claimed event"
// - Event assigned to Spouse
```

**Pattern B: "Can You Do This?"**

```
┌────────────────────────────────┐
│  Assign Task                   │
│  ───────────────────────       │
│  "Can you do school pickup     │
│   Thursday 3pm?"               │
│                                │
│  Assign to: [Spouse ▼]         │
│                                │
│  [Send Request]                │
└────────────────────────────────┘

// Spouse replies:
// - "Yes" → Event assigned
// - "No" → Erikk gets notification
// - "Friday works better" → Counter-offer
```

### 6. Multiplayer Event Ownership

**Write/Read Permissions:**

- **Owner (Creator):** Can edit, delete, reschedule
- **Participants:** Can read, accept/decline, request changes
- **No True Collaboration:** Users can't edit others' events (prevents conflicts)

**Conflict Detection:**

```
// Erikk creates: "Rugby Practice, Feb 10, 6pm-8pm"
// Spouse creates: "Family Dinner, Feb 10, 6:30pm-9pm"
// System detects conflict:

┌────────────────────────────────┐
│  ⚠️ Schedule Conflict          │
│  ───────────────────────       │
│  Rugby Practice (You)          │
│  6:00 PM - 8:00 PM             │
│                                │
│  Family Dinner (Spouse)        │
│  6:30 PM - 9:00 PM             │
│                                │
│  [Keep Both]  [Resolve]        │
└────────────────────────────────┘
```

---

## Technical Architecture

### Data Model (Simplified)

```typescript
// User (Celander App Owner)
User {
  id: UUID
  email: string
  phone: string?
  circles: Circle[]
  trust_relationships: Trust[]
}

// Circle (Family, Friends, Groups)
Circle {
  id: UUID
  name: string
  emoji: string?
  members: Participant[]
  trust_tier: 'family' | 'friends' | 'acquaintances'
}

// Participant (May or May Not Have Celander)
Participant {
  id: UUID
  name: string
  email: string?
  phone: string?
  has_celander_account: boolean
  user_id: UUID? // If signed up
  added_by: UUID // Who added them
}

// Event
Event {
  id: UUID
  title: string
  start: DateTime
  end: DateTime
  owner_id: UUID
  participants: UUID[]
  type: 'personal' | 'family' | 'circle' | 'dependency'
  parent_event_id: UUID? // For dependencies
  farmed_out: boolean
  rsvps: RSVP[]
}

// RSVP (From SMS/Email Responses)
RSVP {
  participant_id: UUID
  status: 'accepted' | 'declined' | 'tentative'
  response_text: string // Raw SMS/email reply
  response_time: DateTime
}

// Farm Out Request (Coordination Log)
FarmOutRequest {
  id: UUID
  event_id: UUID?
  message: string
  sent_to: UUID[] // Participants
  sent_via: 'sms' | 'email'
  sent_at: DateTime
  responses: Response[]
}

// Response (Parsed from SMS/Email)
Response {
  participant_id: UUID
  raw_text: string
  parsed_events: Event[]
  confidence: number // NLP confidence score
  needs_review: boolean // Low confidence = manual review
}
```

### SMS/Email Farming Architecture

**Outbound Flow (Farm Out Request):**

```
Celander App
    ↓
  [SolidJS Store]
    ↓
  [POST /api/celander/farm-out]
    ↓
  Cloudflare Worker
    ↓
  ┌─────────────────────────────┐
  │  Resend (Email)             │
  │  OR                         │
  │  Twilio/AWS SNS (SMS)       │
  └─────────────────────────────┘
    ↓
  Participant's Phone/Email
```

**Inbound Flow (Response Parsing):**

```
Participant replies via SMS/Email
    ↓
  Twilio Webhook (SMS)
  OR
  Resend Webhook (Email)
    ↓
  [POST /api/celander/response-webhook]
    ↓
  Cloudflare Worker
    ↓
  ┌─────────────────────────────┐
  │  NLP Parsing Layer          │
  │  (Anthropic Claude API)     │
  │  - Extract dates/times      │
  │  - Infer event titles       │
  │  - Detect conflicts         │
  └─────────────────────────────┘
    ↓
  ┌─────────────────────────────┐
  │  Event Creation Worker      │
  │  - Create Event objects     │
  │  - Apply dependency rules   │
  │  - Generate calendar invites│
  └─────────────────────────────┘
    ↓
  ┌─────────────────────────────┐
  │  Sync to User's Celander    │
  │  (via Cloudflare KV/R2)     │
  └─────────────────────────────┘
    ↓
  User's Celander app refreshes
```

### Sync Strategy (Multiplayer Data)

**Avoid Server Dependency (Where Possible):**

- Primary user's events = localStorage (local-first)
- Farmed responses = Cloudflare Workers + R2 (ephemeral, not core data)
- Family events = Shared R2 bucket (family-specific namespace)

**Sharding by Circle:**

```
R2 Bucket Structure:
/celander/
  /{user_id}/
    /personal/      # Solo events (localStorage + R2 backup)
    /family/        # Family events (R2 shared namespace)
    /circles/
      /{circle_id}/ # Group events (R2 shared namespace)
```

**Conflict Resolution:**

- Last-write-wins for personal events (user owns them)
- CRDT-style merge for circle events (append-only log)
- Dependency events auto-regenerate on conflict (recalculate based on parent)

**Offline Support:**

- Queue farm-out requests in localStorage
- Sync when back online
- Show "Pending Sync" badge on events

---

## User Experience (UX) Flows

### Flow 1: First-Time Setup (Primary User)

1. **Install Celander** → Sign up with email (TACo Auth)
2. **Create First Circle** → "Family" (default)
3. **Add Family Members:**
   - "Spouse" (phone: +1-555-0100, email: spouse@example.com)
   - "Kid 1" (no contact info yet)
   - "Kid 2" (no contact info yet)
4. **Set Dependency Rules:**
   - ✅ "If Spouse out, I have kids"
   - ✅ "If I'm out, Spouse has kids"
5. **Create First Event:**
   - "Rugby Practice" (Thursdays 6pm-8pm, recurring)
6. **Farm Out to Spouse:**
   - "Any plans for next 2 weeks?"
   - Send via SMS

### Flow 2: Spouse Receives Farm-Out (No App)

1. **Receives SMS:** "Hey! 🗓️ Any plans for Feb 10-24? Reply with your schedule."
2. **Replies:** "Feb 14 dinner with Lisa 7-10pm, Feb 18 book club 6:30pm"
3. **Receives Confirmation SMS:** "Got it! Added to calendar. Check your email for invite."
4. **Receives Email:** Calendar invite (.ics file) for both events
5. **Adds to Apple Calendar** → Done (never installs Celander)

### Flow 3: Erikk Views Updated Calendar

1. **Celander app auto-refreshes** (background sync)
2. **Feb 14 now shows:**
   - 7:00 PM - 10:00 PM: Spouse - Dinner with Lisa
   - 7:00 PM - 10:00 PM: You - Kids (Spouse Out) ← Auto-generated dependency
3. **Feb 18 shows:**
   - 6:30 PM: Spouse - Book Club
   - 6:30 PM: You - Kids (Spouse Out)

### Flow 4: Rugby Match Coordination

1. **Erikk creates event:** "Rugby Match, Feb 15, 2pm-4pm"
2. **Selects Circle:** "Rugby Friends"
3. **Farms out via SMS:** "Match on Feb 15 at 2pm. In or out?"
4. **Responses come in:**
   - Player 1: "In"
   - Player 2: "Out, injured"
   - Player 3: "Maybe, depends on work"
   - Players 4-8: _no response_
5. **Erikk views RSVP status:**
   - ✅ In: 1 player
   - ❌ Out: 1 player
   - ❓ Maybe: 1 player
   - ⏳ Pending: 5 players
6. **Sends reminder:** "Match tomorrow! Need headcount by tonight."

### Flow 5: Delegate Task (Pattern A)

1. **Erikk creates:** "Take kids to soccer Saturday 9am"
2. **Broadcasts to Family:** "Who wants this?"
3. **Spouse replies:** "I got it"
4. **Event auto-assigns to Spouse**
5. **Erikk sees:** "Soccer - Spouse (Claimed)"

### Flow 6: Assign Task (Pattern B)

1. **Erikk creates:** "School pickup Thursday 3pm"
2. **Assigns to Spouse:** "Can you do this?"
3. **Spouse replies:** "Can't Thursday, but Friday works"
4. **Erikk sees counter-offer:**
   - ❌ Thursday 3pm (Declined)
   - ✅ Friday 3pm (Counter-offer)
5. **Erikk accepts counter-offer** → Event moved to Friday

---

## Design System (High-Level)

**Theme: Duotone Japandi (Light) / Ember Hearthfire (Dark)**

**Light Mode:**

- Warm paper background (#FFF8F0)
- Amber accents (#F59E0B)
- Crimson highlights (#DC2626)
- Soft shadows (papermorphic)

**Dark Mode:**

- Charred wood background (#1A1410)
- Glowing ember accents (#FF8C42)
- Crimson highlights (#FF6B6B)
- Subtle inner glow on events

**Typography:**

- Headers: Inter Variable (bold, 24-32px)
- Body: Inter Variable (regular, 16-18px)
- Monospace: JetBrains Mono (event times, durations)

**Atomic Design:**

- Atoms: Button, Input, Badge, TimeBlock
- Molecules: EventCard, CircleAvatar, RSVPList
- Organisms: CalendarView, FarmOutDialog, TrustManager
- Views: TodayView, WeekView, CirclesView, SettingsView

---

## Success Metrics (V1)

### Adoption Metrics

- **Primary Goal:** 1,000 active users (app installed) in 6 months
- **Secondary Participants:** 5,000 SMS/email participants (no app) in 6 months
- **Ratio Target:** 1:5 (1 app user coordinates 5 non-users)

### Engagement Metrics

- **Farm-Out Frequency:** Avg 2-3 farm-outs per user per week
- **Response Rate:** 60%+ of SMS/email prompts get replies within 48 hours
- **Calendar Invite Acceptance:** 70%+ of generated invites accepted

### Product-Market Fit Indicators

- **Net Promoter Score (NPS):** Target 50+ (measured via in-app survey)
- **Retention:** 40%+ of users active after 30 days
- **Circle Size:** Avg 8-12 participants per primary user

---

## Out of Scope (V1)

### Not Building Yet:

- ❌ **Calendar Import/Sync** (Google Calendar, iCal) - Future feature
- ❌ **Real-Time Collaboration** (Live cursors, simultaneous editing) - Overkill for use case
- ❌ **Video/Voice Calls** - Not a communication platform
- ❌ **Payment/Billing for Events** - Not a marketplace
- ❌ **Public Event Discovery** - Not a social network
- ❌ **AI-Suggested Events** - Future enhancement
- ❌ **Location Tracking** - Privacy concern, not needed
- ❌ **Push Notifications (Mobile)** - Desktop/web-first launch

### Future Considerations (Post-V1):

- **Google Calendar Sync:** Import work events, avoid conflicts
- **Trend Analytics:** "You've had 8 hours of free time this week" (vs last week)
- **Family Activity Dashboard:** Kids' sports schedules, school events
- **Smart Suggestions:** "Friday 6pm is usually free for both of you"
- **Bulk Event Import:** Upload CSV of kids' soccer season schedule

---

## Technical Constraints

### Infrastructure

- **Backend:** Cloudflare Workers (serverless, edge compute)
- **Storage:** R2 (object storage), KV (key-value cache), D1 (SQLite for auth/metadata)
- **SMS:** Twilio or AWS SNS
- **Email:** Resend (already integrated in TACo)
- **NLP:** Anthropic Claude API (for response parsing)

### Scalability Limits (V1)

- **Max Participants per Circle:** 100 (UI and SMS cost constraints)
- **Max Farm-Out Requests per Month:** 500 per user (SMS cost limit)
- **Max Events per User:** 10,000 (localStorage + R2 limits)

### Privacy & Security

- **GDPR Compliance:** Users own their data, can export/delete
- **Phone Number Privacy:** Hash phone numbers, never exposed to other participants
- **Email Privacy:** Use reply-to aliases (Resend feature)
- **Data Retention:** Farm-out responses deleted after 90 days (unless converted to events)

---

## Open Questions / Decisions Needed

### 1. SMS/Email Gateway Choice

- **Option A (Twilio):** More reliable, higher cost ($0.01/SMS)
- **Option B (AWS SNS):** Lower cost ($0.006/SMS), more setup
- **Decision:** Start with Twilio for reliability, optimize costs later

### 2. NLP Parsing Accuracy

- **Claude API costs:** ~$0.01 per farm-out response parsed
- **Fallback:** If confidence < 70%, show user preview before creating events
- **Trade-off:** Cost vs. accuracy

### 3. Calendar Invite Format

- **iCal (.ics) via Email:** Works with all calendar apps
- **Google Calendar Links via SMS:** More convenient for mobile
- **Decision:** Both—email gets .ics, SMS gets gcal link

### 4. Dependency Logic Complexity

- **V1 (Simple):** "Spouse out = I have kids" (hardcoded rules)
- **V2 (Advanced):** Custom rules engine ("If X happens, then Y")
- **Decision:** Start simple, add rule builder in V2

### 5. Offline Sync Strategy

- **Option A (Optimistic UI):** Show events immediately, sync in background
- **Option B (Pessimistic UI):** Wait for server confirmation before showing
- **Decision:** Optimistic for better UX, with "Syncing..." indicator

---

## Roadmap (Phases)

### Phase 1: MVP (Months 1-3)

- [ ] Solo calendar view (personal events)
- [ ] Create/edit/delete events
- [ ] Basic SMS farm-out (one-time prompts)
- [ ] NLP response parsing (Claude API)
- [ ] Calendar invite generation (.ics)
- [ ] Family circle (hardcoded dependency logic)
- [ ] Today view (events + free time)

### Phase 2: Multiplayer (Months 4-6)

- [ ] Trust system (QR code pairing)
- [ ] Multiple circles (Friends, Groups)
- [ ] Event delegation (both patterns)
- [ ] RSVP tracking
- [ ] Conflict detection
- [ ] Email farm-out (Resend integration)

### Phase 3: Polish (Months 7-9)

- [ ] Week/month views
- [ ] Recurring events
- [ ] Free time analytics ("8 hours this week")
- [ ] Reminder system (SMS/email)
- [ ] Export calendar (CSV, iCal)
- [ ] Mobile-responsive design

### Phase 4: Scale (Months 10-12)

- [ ] Google Calendar import
- [ ] Smart suggestions ("Friday 6pm usually works")
- [ ] Family activity dashboard
- [ ] Bulk event import (CSV)
- [ ] Trend analytics (downtime, free time)
- [ ] Push notifications (if mobile app launched)

---

## Competitive Landscape

### Traditional Calendars

- **Google Calendar, Apple Calendar, Outlook:** Require all participants to have accounts, no SMS coordination
- **Celander Advantage:** Asymmetric multiplayer, no adoption friction

### Family Coordination Apps

- **Cozi, FamCal:** Require everyone to install app
- **Celander Advantage:** SMS/email farm-out, no forced adoption

### Scheduling Tools

- **Calendly, Doodle:** Poll-based, manual coordination
- **Celander Advantage:** Automated NLP parsing, dependency logic

### Social Calendars

- **Facebook Events, Partiful:** Public event discovery, RSVP tracking
- **Celander Advantage:** Private family coordination, SMS-first

---

## Conclusion

Celander solves a fundamental problem: **calendar coordination requires forcing others to adopt your system.** By leveraging SMS and email—tools everyone already uses—Celander removes the adoption friction and makes family/group coordination effortless.

The asymmetric multiplayer model is the killer feature: **only one person needs the app, but everyone benefits.**

**Next Steps:**

1. Finalize technical spec (data model, API endpoints, NLP pipeline)
2. Design mockups (Today view, farm-out dialog, circle management)
3. Prototype NLP parsing (Claude API experiments)
4. Build MVP (Phase 1 features)

---

**Document Owner:** Erikk Shupp  
**Reviewers:** TACo Engineering Team  
**Status:** Ready for Technical Spec
